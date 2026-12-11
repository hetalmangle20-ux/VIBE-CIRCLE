import logging

from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import F
from rest_framework import exceptions

from apps.profiles.models import UserProfile
from apps.social.models import Follow, FollowRequest, UserBlock
from apps.social.selectors import is_blocked_between

User = get_user_model()
logger = logging.getLogger('vibe_circle')


def _increment_follow_counters(follower_id, following_id) -> None:
    UserProfile.objects.filter(user_id=follower_id).update(following_count=F('following_count') + 1)
    UserProfile.objects.filter(user_id=following_id).update(followers_count=F('followers_count') + 1)


def _decrement_follow_counters(follower_id, following_id) -> None:
    UserProfile.objects.filter(user_id=follower_id, following_count__gt=0).update(
        following_count=F('following_count') - 1
    )
    UserProfile.objects.filter(user_id=following_id, followers_count__gt=0).update(
        followers_count=F('followers_count') - 1
    )


@transaction.atomic
def follow_user(*, follower, target_user_id) -> dict:
    """Follow a public user immediately, or create/reopen a pending FollowRequest for private users."""
    if str(follower.id) == str(target_user_id):
        raise exceptions.ValidationError({'user_id': ['You cannot follow yourself.']})

    target = User.objects.select_related('profile').filter(id=target_user_id, is_active=True).first()
    if target is None:
        raise exceptions.NotFound('Target user not found.')

    if is_blocked_between(follower, target):
        raise exceptions.PermissionDenied('Cannot follow this user due to block settings.')

    if Follow.objects.filter(follower=follower, following=target).exists():
        return {'status': 'following', 'created': False}

    if getattr(target.profile, 'is_private', False):
        req, created = FollowRequest.objects.select_for_update().get_or_create(
            requester=follower,
            requested_user=target,
            defaults={'status': FollowRequest.STATUS_PENDING},
        )
        if not created and req.status != FollowRequest.STATUS_PENDING:
            req.status = FollowRequest.STATUS_PENDING
            req.save(update_fields=['status', 'updated_at'])
        from apps.notifications.models import Notification
        from apps.notifications.services import notify_safe
        notify_safe(
            recipient=target,
            actor=follower,
            notification_type=Notification.TYPE_FOLLOW_REQUEST,
            target_type='user',
            target_id=follower.id,
            text='requested to follow you.',
            target_path=f'/profile/{follower.username}',
        )
        return {'status': 'requested', 'request_id': str(req.id), 'created': created}

    try:
        Follow.objects.create(follower=follower, following=target)
    except IntegrityError:
        return {'status': 'following', 'created': False}

    _increment_follow_counters(follower.id, target.id)
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    notify_safe(
        recipient=target,
        actor=follower,
        notification_type=Notification.TYPE_FOLLOW,
        target_type='user',
        target_id=follower.id,
        text='started following you.',
        target_path=f'/profile/{follower.username}',
    )
    logger.info('Follow created: %s -> %s', follower.id, target.id)
    return {'status': 'following', 'created': True}


@transaction.atomic
def unfollow_user(*, follower, target_user_id) -> dict:
    """Unfollow target user or cancel any pending follow request."""
    deleted, _ = Follow.objects.filter(follower=follower, following_id=target_user_id).delete()
    if deleted:
        _decrement_follow_counters(follower.id, target_user_id)
        return {'unfollowed': True, 'cancelled_request': False}

    cancelled = FollowRequest.objects.filter(
        requester=follower,
        requested_user_id=target_user_id,
        status=FollowRequest.STATUS_PENDING,
    ).update(status=FollowRequest.STATUS_CANCELLED)
    return {'unfollowed': False, 'cancelled_request': bool(cancelled)}


@transaction.atomic
def accept_follow_request(*, request_id, actor) -> FollowRequest:
    """Accept a pending incoming follow request (target user only) and create Follow."""
    req = FollowRequest.objects.select_for_update().filter(id=request_id).first()
    if req is None:
        raise exceptions.NotFound('Follow request not found.')
    if req.requested_user_id != actor.id:
        raise exceptions.PermissionDenied('Only the requested user can accept this request.')
    if req.status != FollowRequest.STATUS_PENDING:
        raise exceptions.ValidationError({'status': ['Follow request is no longer pending.']})

    req.status = FollowRequest.STATUS_ACCEPTED
    req.save(update_fields=['status', 'updated_at'])

    _, created = Follow.objects.get_or_create(
        follower_id=req.requester_id,
        following_id=req.requested_user_id,
    )
    if created:
        _increment_follow_counters(req.requester_id, req.requested_user_id)
        from apps.notifications.models import Notification
        from apps.notifications.services import notify_safe
        notify_safe(
            recipient=req.requester,
            actor=req.requested_user,
            notification_type=Notification.TYPE_FOLLOW_REQUEST_ACCEPTED,
            target_type='user',
            target_id=req.requested_user_id,
            text='accepted your follow request.',
            target_path=f'/profile/{req.requested_user.username}',
        )
    return req


@transaction.atomic
def reject_follow_request(*, request_id, actor) -> FollowRequest:
    """Reject a pending incoming follow request (target user only)."""
    req = FollowRequest.objects.select_for_update().filter(id=request_id).first()
    if req is None:
        raise exceptions.NotFound('Follow request not found.')
    if req.requested_user_id != actor.id:
        raise exceptions.PermissionDenied('Only the requested user can reject this request.')
    if req.status != FollowRequest.STATUS_PENDING:
        raise exceptions.ValidationError({'status': ['Follow request is no longer pending.']})

    req.status = FollowRequest.STATUS_REJECTED
    req.save(update_fields=['status', 'updated_at'])
    return req


@transaction.atomic
def cancel_follow_request(*, request_id, actor) -> FollowRequest:
    """Cancel a pending outgoing follow request (requester only)."""
    req = FollowRequest.objects.select_for_update().filter(id=request_id).first()
    if req is None:
        raise exceptions.NotFound('Follow request not found.')
    if req.requester_id != actor.id:
        raise exceptions.PermissionDenied('Only the requester can cancel this request.')
    if req.status != FollowRequest.STATUS_PENDING:
        raise exceptions.ValidationError({'status': ['Follow request is no longer pending.']})

    req.status = FollowRequest.STATUS_CANCELLED
    req.save(update_fields=['status', 'updated_at'])
    return req


@transaction.atomic
def block_user(*, blocker, target_user_id) -> bool:
    """Block target user and sever any follow/request relationships in both directions."""
    if str(blocker.id) == str(target_user_id):
        raise exceptions.ValidationError({'user_id': ['You cannot block yourself.']})

    target = User.objects.filter(id=target_user_id, is_active=True).first()
    if target is None:
        raise exceptions.NotFound('Target user not found.')

    try:
        _, created = UserBlock.objects.get_or_create(blocker=blocker, blocked=target)
    except IntegrityError:
        created = False

    # Remove follows in both directions and keep counters accurate
    del1, _ = Follow.objects.filter(follower=blocker, following=target).delete()
    if del1:
        _decrement_follow_counters(blocker.id, target.id)
    del2, _ = Follow.objects.filter(follower=target, following=blocker).delete()
    if del2:
        _decrement_follow_counters(target.id, blocker.id)

    FollowRequest.objects.filter(
        requester=blocker,
        requested_user=target,
        status=FollowRequest.STATUS_PENDING,
    ).update(status=FollowRequest.STATUS_CANCELLED)
    FollowRequest.objects.filter(
        requester=target,
        requested_user=blocker,
        status=FollowRequest.STATUS_PENDING,
    ).update(status=FollowRequest.STATUS_REJECTED)

    logger.info('User block: %s blocked %s', blocker.id, target.id)
    return created


@transaction.atomic
def unblock_user(*, blocker, target_user_id) -> bool:
    """Unblock a previously blocked user."""
    deleted, _ = UserBlock.objects.filter(blocker=blocker, blocked_id=target_user_id).delete()
    return bool(deleted)


@transaction.atomic
def reconcile_all_profile_follow_counts() -> int:
    """Verify and repair followers_count and following_count on all UserProfiles."""
    updated = 0
    for profile in UserProfile.objects.all():
        actual_followers = Follow.objects.filter(following_id=profile.user_id).count()
        actual_following = Follow.objects.filter(follower_id=profile.user_id).count()
        if profile.followers_count != actual_followers or profile.following_count != actual_following:
            profile.followers_count = actual_followers
            profile.following_count = actual_following
            profile.save(update_fields=['followers_count', 'following_count', 'updated_at'])
            updated += 1
    return updated
