import logging
from urllib.parse import urlparse

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import exceptions

from apps.communities.models import Community, CommunityJoinRequest, CommunityMember
from apps.communities.permissions import get_active_member
from apps.core.storage import (
    build_media_upload_path,
    get_media_storage,
    validate_image_file,
)
from apps.posts.services import create_post as create_base_post

logger = logging.getLogger('vibe_circle')

ROLE_RANK = {
    CommunityMember.ROLE_OWNER: 4,
    CommunityMember.ROLE_ADMIN: 3,
    CommunityMember.ROLE_MODERATOR: 2,
    CommunityMember.ROLE_MEMBER: 1,
}


def _delete_local_media_if_managed(media_url: str) -> None:
    if not media_url:
        return
    media_prefix = settings.MEDIA_URL.rstrip('/') + '/'
    parsed_path = urlparse(media_url).path
    if not parsed_path.startswith(media_prefix):
        return
    relative_path = parsed_path[len(media_prefix):]
    storage = get_media_storage()
    if relative_path and storage.exists(relative_path):
        storage.delete(relative_path)


def _require_role(community: Community, user, allowed_roles: tuple[str, ...]) -> CommunityMember:
    member = get_active_member(community, user)
    if not member or member.role not in allowed_roles:
        raise exceptions.PermissionDenied('You do not have permission to perform this action.')
    return member


@transaction.atomic
def create_community(
    *,
    owner,
    name: str,
    slug: str = '',
    description: str = '',
    privacy: str = Community.PRIVACY_PUBLIC,
    category: str = '',
    rules: list | None = None,
) -> Community:
    """Create a new community and assign creator as owner member."""
    cleaned_name = name.strip()
    resolved_slug = slugify(slug.strip() or cleaned_name)
    if not resolved_slug:
        raise exceptions.ValidationError({'slug': ['Could not derive a valid slug.']})

    if Community.objects.filter(name__iexact=cleaned_name).exists():
        raise exceptions.ValidationError({'name': ['A community with this name already exists.']})
    if Community.objects.filter(slug__iexact=resolved_slug).exists():
        raise exceptions.ValidationError({'slug': ['This community slug is already taken.']})

    community = Community.objects.create(
        owner=owner,
        name=cleaned_name,
        slug=resolved_slug,
        description=description.strip(),
        privacy=privacy,
        category=category.strip(),
        rules=rules or [],
        member_count=1,
    )
    CommunityMember.objects.create(
        community=community,
        user=owner,
        role=CommunityMember.ROLE_OWNER,
        status=CommunityMember.STATUS_ACTIVE,
    )
    logger.info('Created community id=%s slug=%s owner=%s', community.id, community.slug, owner.id)
    return community


@transaction.atomic
def update_community(*, community: Community, actor, data: dict) -> Community:
    """Update community details (owner or admin only)."""
    _require_role(community, actor, (CommunityMember.ROLE_OWNER, CommunityMember.ROLE_ADMIN))

    updatable = {'name', 'description', 'privacy', 'category', 'rules'}
    changed = []
    if 'name' in data:
        new_name = data['name'].strip()
        if Community.objects.filter(name__iexact=new_name).exclude(pk=community.pk).exists():
            raise exceptions.ValidationError({'name': ['A community with this name already exists.']})
        community.name = new_name
        changed.append('name')

    for field in updatable - {'name'}:
        if field in data:
            val = data[field].strip() if isinstance(data[field], str) else data[field]
            setattr(community, field, val)
            changed.append(field)

    if changed:
        community.save(update_fields=[*changed, 'updated_at'])
    return community


@transaction.atomic
def upload_community_media(*, community: Community, actor, avatar=None, cover_image=None) -> Community:
    """Upload community avatar and/or cover image (owner or admin only)."""
    _require_role(community, actor, (CommunityMember.ROLE_OWNER, CommunityMember.ROLE_ADMIN))
    storage = get_media_storage()
    changed = []

    if avatar is not None:
        try:
            validate_image_file(avatar)
        except DjangoValidationError as exc:
            raise exceptions.ValidationError({'avatar': exc.messages}) from exc
        old = community.avatar
        saved = storage.save(build_media_upload_path('communities/avatars', avatar.name), avatar)
        community.avatar = storage.url(saved)
        changed.append('avatar')
        _delete_local_media_if_managed(old)

    if cover_image is not None:
        try:
            validate_image_file(cover_image)
        except DjangoValidationError as exc:
            raise exceptions.ValidationError({'cover_image': exc.messages}) from exc
        old = community.cover_image
        saved = storage.save(build_media_upload_path('communities/covers', cover_image.name), cover_image)
        community.cover_image = storage.url(saved)
        changed.append('cover_image')
        _delete_local_media_if_managed(old)

    if changed:
        community.save(update_fields=[*changed, 'updated_at'])
    return community


@transaction.atomic
def deactivate_community(*, community: Community, actor) -> None:
    """Deactivate a community (owner only). Preserves users' personal/historical posts."""
    _require_role(community, actor, (CommunityMember.ROLE_OWNER,))
    community.is_active = False
    community.save(update_fields=['is_active', 'updated_at'])
    logger.info('Deactivated community id=%s by owner=%s', community.id, actor.id)


@transaction.atomic
def join_community(*, community: Community, user) -> dict:
    """Join a public community or submit a pending join request for a private community."""
    existing = CommunityMember.objects.filter(community=community, user=user).first()
    if existing:
        if existing.status == CommunityMember.STATUS_BANNED:
            raise exceptions.PermissionDenied('You are banned from this community.')
        return {'status': 'member', 'created': False}

    if community.privacy == Community.PRIVACY_PRIVATE:
        req, created = CommunityJoinRequest.objects.select_for_update().get_or_create(
            community=community,
            user=user,
            defaults={'status': CommunityJoinRequest.STATUS_PENDING},
        )
        if not created and req.status != CommunityJoinRequest.STATUS_PENDING:
            req.status = CommunityJoinRequest.STATUS_PENDING
            req.reviewed_by = None
            req.reviewed_at = None
            req.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'updated_at'])
        from apps.notifications.models import Notification
        from apps.notifications.services import notify_safe
        for admin_member in CommunityMember.objects.select_related('user').filter(
            community=community,
            status=CommunityMember.STATUS_ACTIVE,
            role__in=(CommunityMember.ROLE_OWNER, CommunityMember.ROLE_ADMIN),
        ):
            notify_safe(
                recipient=admin_member.user,
                actor=user,
                notification_type=Notification.TYPE_COMMUNITY_JOIN_REQUEST,
                target_type='community',
                target_id=community.id,
                text=f'requested to join {community.name}.',
                target_path=f'/communities/{community.slug}',
            )
        return {'status': 'pending', 'request_id': str(req.id), 'created': created}

    try:
        CommunityMember.objects.create(
            community=community,
            user=user,
            role=CommunityMember.ROLE_MEMBER,
            status=CommunityMember.STATUS_ACTIVE,
        )
    except IntegrityError:
        return {'status': 'member', 'created': False}

    Community.objects.filter(pk=community.pk).update(member_count=F('member_count') + 1)
    return {'status': 'member', 'created': True}


@transaction.atomic
def leave_community(*, community: Community, user) -> None:
    """Leave a community (owners cannot leave without deactivating)."""
    member = get_active_member(community, user)
    if member is None:
        raise exceptions.NotFound('You are not a member of this community.')
    if member.role == CommunityMember.ROLE_OWNER:
        raise exceptions.ValidationError(
            {'detail': ['Community owner cannot leave. Deactivate the community instead.']}
        )

    member.delete()
    Community.objects.filter(pk=community.pk, member_count__gt=0).update(
        member_count=F('member_count') - 1
    )


@transaction.atomic
def approve_join_request(*, community: Community, request_id, actor) -> CommunityJoinRequest:
    """Approve a pending join request (moderator, admin, or owner)."""
    _require_role(
        community,
        actor,
        (CommunityMember.ROLE_OWNER, CommunityMember.ROLE_ADMIN, CommunityMember.ROLE_MODERATOR),
    )
    req = CommunityJoinRequest.objects.select_for_update().filter(
        id=request_id,
        community=community,
    ).first()
    if req is None:
        raise exceptions.NotFound('Join request not found.')
    if req.status != CommunityJoinRequest.STATUS_PENDING:
        raise exceptions.ValidationError({'status': ['Join request is not pending.']})

    req.status = CommunityJoinRequest.STATUS_APPROVED
    req.reviewed_by = actor
    req.reviewed_at = timezone.now()
    req.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'updated_at'])

    _, created = CommunityMember.objects.get_or_create(
        community=community,
        user=req.user,
        defaults={'role': CommunityMember.ROLE_MEMBER, 'status': CommunityMember.STATUS_ACTIVE},
    )
    if created:
        Community.objects.filter(pk=community.pk).update(member_count=F('member_count') + 1)
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    notify_safe(
        recipient=req.user,
        actor=actor,
        notification_type=Notification.TYPE_COMMUNITY_APPROVED,
        target_type='community',
        target_id=community.id,
        text=f'approved your request to join {community.name}.',
        target_path=f'/communities/{community.slug}',
    )
    return req


@transaction.atomic
def reject_join_request(*, community: Community, request_id, actor) -> CommunityJoinRequest:
    """Reject a pending join request (moderator, admin, or owner)."""
    _require_role(
        community,
        actor,
        (CommunityMember.ROLE_OWNER, CommunityMember.ROLE_ADMIN, CommunityMember.ROLE_MODERATOR),
    )
    req = CommunityJoinRequest.objects.select_for_update().filter(
        id=request_id,
        community=community,
    ).first()
    if req is None:
        raise exceptions.NotFound('Join request not found.')
    if req.status != CommunityJoinRequest.STATUS_PENDING:
        raise exceptions.ValidationError({'status': ['Join request is not pending.']})

    req.status = CommunityJoinRequest.STATUS_REJECTED
    req.reviewed_by = actor
    req.reviewed_at = timezone.now()
    req.save(update_fields=['status', 'reviewed_by', 'reviewed_at', 'updated_at'])
    return req


@transaction.atomic
def remove_or_ban_member(
    *,
    community: Community,
    actor,
    target_user_id,
    ban: bool = False,
) -> None:
    """Remove or ban a lower-ranked member (moderator/admin/owner)."""
    actor_member = _require_role(
        community,
        actor,
        (CommunityMember.ROLE_OWNER, CommunityMember.ROLE_ADMIN, CommunityMember.ROLE_MODERATOR),
    )
    target = CommunityMember.objects.filter(community=community, user_id=target_user_id).first()
    if target is None:
        raise exceptions.NotFound('Member not found.')
    if target.role == CommunityMember.ROLE_OWNER:
        raise exceptions.PermissionDenied('Cannot remove or ban the community owner.')
    if ROLE_RANK[actor_member.role] <= ROLE_RANK[target.role]:
        raise exceptions.PermissionDenied('You cannot moderate a member of equal or higher role.')

    was_active = target.status == CommunityMember.STATUS_ACTIVE
    if ban:
        target.status = CommunityMember.STATUS_BANNED
        target.role = CommunityMember.ROLE_MEMBER
        target.save(update_fields=['status', 'role', 'updated_at'])
    else:
        target.delete()

    if was_active:
        Community.objects.filter(pk=community.pk, member_count__gt=0).update(
            member_count=F('member_count') - 1
        )


@transaction.atomic
def update_member_role(*, community: Community, actor, target_user_id, new_role: str) -> CommunityMember:
    """Assign admin/moderator/member role (owner only; cannot promote to owner)."""
    _require_role(community, actor, (CommunityMember.ROLE_OWNER,))
    if new_role == CommunityMember.ROLE_OWNER:
        raise exceptions.ValidationError({'role': ['Cannot assign owner role via role update.']})

    target = CommunityMember.objects.filter(
        community=community,
        user_id=target_user_id,
        status=CommunityMember.STATUS_ACTIVE,
    ).first()
    if target is None:
        raise exceptions.NotFound('Active member not found.')
    if target.role == CommunityMember.ROLE_OWNER:
        raise exceptions.PermissionDenied('Cannot demote the community owner.')

    target.role = new_role
    target.save(update_fields=['role', 'updated_at'])
    return target


@transaction.atomic
def create_community_post(*, community: Community, user, **post_kwargs):
    """Publish a post inside a community (active member required) reusing posts.services."""
    member = get_active_member(community, user)
    if member is None:
        raise exceptions.PermissionDenied('You must be an active member to post in this community.')

    post = create_base_post(user=user, community=community, **post_kwargs)
    Community.objects.filter(pk=community.pk).update(posts_count=F('posts_count') + 1)
    return post
