import logging
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework import exceptions

from apps.communities.models import Community
from apps.moderation.models import ModerationAction, Report, UserModerationState
from apps.moderation.selectors import (
    get_report_for_moderator_or_404,
    resolve_report_target,
)
from apps.posts.models import Post, PostComment
from apps.reels.models import Reel, ReelComment
from apps.stories.models import Story

User = get_user_model()
logger = logging.getLogger('vibe_circle')


@transaction.atomic
def submit_report(
    *,
    reporter,
    target_type: str,
    target_id,
    reason: str,
    description: str = '',
) -> tuple[Report, bool]:
    """Validate target and submit a deduplicated report."""
    _, reported_user = resolve_report_target(target_type=target_type, target_id=target_id)
    if target_type == Report.TARGET_USER and reported_user and reported_user.id == reporter.id:
        raise exceptions.ValidationError({'target_id': ['You cannot report yourself.']})

    existing = Report.objects.filter(
        reporter=reporter,
        target_type=target_type,
        target_id=target_id,
        status__in=(Report.STATUS_PENDING, Report.STATUS_REVIEWING),
    ).first()
    if existing:
        return existing, False

    report = Report.objects.create(
        reporter=reporter,
        reported_user=reported_user,
        target_type=target_type,
        target_id=target_id,
        reason=reason,
        description=description.strip(),
    )
    return report, True


def _assert_can_review_report(report: Report, moderator) -> None:
    if report.reporter_id == moderator.id and not moderator.is_superuser:
        raise exceptions.PermissionDenied('You cannot review a report that you submitted.')


@transaction.atomic
def assign_report(*, report_id, moderator, assignee_id=None) -> Report:
    """Assign a report to the acting moderator or another authorized moderator."""
    report = get_report_for_moderator_or_404(report_id=report_id)
    _assert_can_review_report(report, moderator)

    assignee = moderator
    if assignee_id:
        assignee = User.objects.filter(id=assignee_id, is_active=True).first()
        if assignee is None or not (assignee.is_staff or assignee.is_superuser):
            raise exceptions.ValidationError({'assignee_id': ['Assignee must be an active moderator.']})

    report.assigned_moderator = assignee
    if report.status == Report.STATUS_PENDING:
        report.status = Report.STATUS_REVIEWING
    report.save(update_fields=['assigned_moderator', 'status', 'updated_at'])
    return report


@transaction.atomic
def update_report(
    *,
    report_id,
    moderator,
    status: str | None = None,
    moderator_notes: str | None = None,
    resolution_details: str | None = None,
) -> Report:
    """Update report status, internal notes, or resolution details."""
    report = get_report_for_moderator_or_404(report_id=report_id)
    _assert_can_review_report(report, moderator)

    changed = []
    if status is not None:
        report.status = status
        changed.append('status')
        if status in (Report.STATUS_ACTION_TAKEN, Report.STATUS_DISMISSED):
            report.resolved_at = timezone.now()
            changed.append('resolved_at')
    if moderator_notes is not None:
        report.moderator_notes = moderator_notes.strip()
        changed.append('moderator_notes')
    if resolution_details is not None:
        report.resolution_details = resolution_details.strip()
        changed.append('resolution_details')

    if report.assigned_moderator is None:
        report.assigned_moderator = moderator
        changed.append('assigned_moderator')

    if changed:
        report.save(update_fields=[*set(changed), 'updated_at'])
    return report


def _apply_content_moderation(*, target_type: str, target_id, hide: bool) -> None:
    """Hide/remove or restore existing content without physically deleting evidence."""
    if target_type == Report.TARGET_POST:
        Post.objects.filter(id=target_id).update(is_deleted=hide)
    elif target_type == Report.TARGET_REEL:
        Reel.objects.filter(id=target_id).update(is_deleted=hide)
    elif target_type == Report.TARGET_STORY:
        Story.objects.filter(id=target_id).update(is_deleted=hide)
    elif target_type == Report.TARGET_POST_COMMENT:
        PostComment.objects.filter(id=target_id).update(is_deleted=hide)
    elif target_type == Report.TARGET_REEL_COMMENT:
        ReelComment.objects.filter(id=target_id).update(is_deleted=hide)
    elif target_type == Report.TARGET_COMMUNITY:
        Community.objects.filter(id=target_id).update(is_active=not hide)


@transaction.atomic
def issue_moderation_action(
    *,
    moderator,
    target_user_id,
    action_type: str,
    reason: str,
    target_type: str = '',
    target_id=None,
    related_report_id=None,
    duration_hours: int | None = None,
    can_post: bool = False,
    can_comment: bool = False,
    can_message: bool = False,
) -> ModerationAction:
    """Issue an immutable moderation action and apply user/content enforcement."""
    target_user = User.objects.filter(id=target_user_id).first()
    if target_user is None:
        raise exceptions.NotFound('Target user not found.')

    if not moderator.is_superuser and (target_user.is_staff or target_user.is_superuser):
        raise exceptions.PermissionDenied('Moderators cannot issue actions against staff or SuperAdmins.')

    if action_type == ModerationAction.ACTION_USER_BANNED and duration_hours is not None:
        raise exceptions.ValidationError({'duration_hours': ['Permanent bans cannot have an expiration date.']})

    if action_type == ModerationAction.ACTION_USER_RESTRICTED and not duration_hours:
        raise exceptions.ValidationError({'duration_hours': ['Temporary restrictions require duration_hours.']})

    report = None
    if related_report_id:
        report = Report.objects.filter(id=related_report_id).first()
        if report is None:
            raise exceptions.ValidationError({'related_report_id': ['Related report not found.']})
        _assert_can_review_report(report, moderator)

    now = timezone.now()
    expires_at = now + timedelta(hours=duration_hours) if duration_hours else None

    action = ModerationAction.objects.create(
        target_user=target_user,
        moderator=moderator,
        related_report=report,
        target_type=target_type,
        target_id=target_id,
        action_type=action_type,
        reason=reason.strip(),
        starts_at=now,
        expires_at=expires_at,
        is_active=True,
    )

    # Apply content moderation if applicable
    if action_type in (
        ModerationAction.ACTION_CONTENT_HIDDEN,
        ModerationAction.ACTION_CONTENT_REMOVED,
        ModerationAction.ACTION_COMMUNITY_RESTRICTED,
    ) and target_type and target_id:
        _apply_content_moderation(target_type=target_type, target_id=target_id, hide=True)
    elif action_type == ModerationAction.ACTION_CONTENT_RESTORED and target_type and target_id:
        _apply_content_moderation(target_type=target_type, target_id=target_id, hide=False)

    # Apply user enforcement state
    state, _ = UserModerationState.objects.get_or_create(user=target_user)
    if action_type == ModerationAction.ACTION_USER_RESTRICTED:
        state.status = UserModerationState.STATE_RESTRICTED
        state.restricted_until = expires_at
        state.can_post = can_post
        state.can_comment = can_comment
        state.can_message = can_message
        state.reason = reason.strip()[:255]
        state.save()
    elif action_type == ModerationAction.ACTION_USER_SUSPENDED:
        state.status = UserModerationState.STATE_SUSPENDED
        state.restricted_until = expires_at
        state.can_post = False
        state.can_comment = False
        state.can_message = False
        state.reason = reason.strip()[:255]
        state.save()
    elif action_type == ModerationAction.ACTION_USER_BANNED:
        state.status = UserModerationState.STATE_BANNED
        state.restricted_until = None
        state.can_post = False
        state.can_comment = False
        state.can_message = False
        state.reason = reason.strip()[:255]
        state.save()
    elif action_type == ModerationAction.ACTION_ACCOUNT_REINSTATED:
        ModerationAction.objects.filter(
            target_user=target_user,
            is_active=True,
            action_type__in=(
                ModerationAction.ACTION_USER_RESTRICTED,
                ModerationAction.ACTION_USER_SUSPENDED,
                ModerationAction.ACTION_USER_BANNED,
            ),
        ).update(is_active=False)
        state.status = UserModerationState.STATE_ACTIVE
        state.restricted_until = None
        state.can_post = True
        state.can_comment = True
        state.can_message = True
        state.reason = ''
        state.save()

    if report is not None:
        report.status = Report.STATUS_ACTION_TAKEN
        report.assigned_moderator = moderator
        report.resolution_details = reason.strip()
        report.resolved_at = now
        report.save(
            update_fields=[
                'status',
                'assigned_moderator',
                'resolution_details',
                'resolved_at',
                'updated_at',
            ]
        )

    # Notify affected user without exposing confidential moderator notes
    _notify_moderation_outcome(target_user=target_user, action=action)
    logger.info('Moderation action=%s target=%s by=%s', action_type, target_user.id, moderator.id)
    return action


def _notify_moderation_outcome(*, target_user, action: ModerationAction) -> None:
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe

    messages = {
        ModerationAction.ACTION_WARNING: 'You received a community guidelines warning.',
        ModerationAction.ACTION_CONTENT_REMOVED: 'Your content was removed for violating guidelines.',
        ModerationAction.ACTION_CONTENT_HIDDEN: 'Your content was hidden by moderation.',
        ModerationAction.ACTION_USER_RESTRICTED: 'Your account has been temporarily restricted.',
        ModerationAction.ACTION_USER_SUSPENDED: 'Your account has been suspended.',
        ModerationAction.ACTION_USER_BANNED: 'Your account has been permanently banned.',
        ModerationAction.ACTION_ACCOUNT_REINSTATED: 'Your account has been reinstated.',
    }
    text = messages.get(action.action_type)
    if not text:
        return

    notify_safe(
        recipient=target_user,
        actor=None,
        notification_type=Notification.TYPE_COMMUNITY_APPROVED,
        target_type='moderation_action',
        target_id=action.id,
        text=text,
        target_path='/settings',
    )


@transaction.atomic
def set_moderator_role(*, actor, target_user_id, is_moderator: bool) -> User:
    """Grant or revoke Moderator (is_staff) status (SuperAdmin only)."""
    if not actor.is_superuser:
        raise exceptions.PermissionDenied('Only SuperAdmins can manage moderator roles.')

    target = User.objects.filter(id=target_user_id).first()
    if target is None:
        raise exceptions.NotFound('User not found.')
    if target.is_superuser and not is_moderator:
        raise exceptions.PermissionDenied('Cannot demote a SuperAdmin.')

    target.is_staff = is_moderator
    target.save(update_fields=['is_staff', 'updated_at'])
    return target
