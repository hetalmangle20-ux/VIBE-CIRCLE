from django.contrib.auth import get_user_model
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.communities.models import Community
from apps.messaging.models import Message
from apps.moderation.models import ModerationAction, Report
from apps.posts.models import Post, PostComment
from apps.reels.models import Reel, ReelComment
from apps.stories.models import Story

User = get_user_model()


def resolve_report_target(*, target_type: str, target_id):
    """Safely resolve a report target object and its owning/reported user."""
    if target_type == Report.TARGET_USER:
        obj = User.objects.filter(id=target_id, is_active=True).first()
        reported_user = obj
    elif target_type == Report.TARGET_POST:
        obj = Post.objects.select_related('user').filter(id=target_id, is_deleted=False).first()
        reported_user = obj.user if obj else None
    elif target_type == Report.TARGET_REEL:
        obj = Reel.objects.select_related('user').filter(id=target_id, is_deleted=False).first()
        reported_user = obj.user if obj else None
    elif target_type == Report.TARGET_STORY:
        obj = Story.objects.select_related('user').filter(id=target_id, is_deleted=False).first()
        reported_user = obj.user if obj else None
    elif target_type == Report.TARGET_POST_COMMENT:
        obj = PostComment.objects.select_related('user').filter(id=target_id, is_deleted=False).first()
        reported_user = obj.user if obj else None
    elif target_type == Report.TARGET_REEL_COMMENT:
        obj = ReelComment.objects.select_related('user').filter(id=target_id, is_deleted=False).first()
        reported_user = obj.user if obj else None
    elif target_type == Report.TARGET_MESSAGE:
        obj = Message.objects.select_related('sender').filter(
            id=target_id,
            is_deleted_for_everyone=False,
        ).first()
        reported_user = obj.sender if obj else None
    elif target_type == Report.TARGET_COMMUNITY:
        obj = Community.objects.select_related('owner').filter(id=target_id, is_active=True).first()
        reported_user = obj.owner if obj else None
    else:
        raise ValidationError({'target_type': ['Unsupported report target type.']})

    if obj is None:
        raise ValidationError({'target_id': ['Target object not found or no longer available.']})

    return obj, reported_user


def get_my_reports_queryset(*, user):
    """Return reports submitted by the authenticated user."""
    return (
        Report.objects.filter(reporter=user)
        .select_related('reported_user')
        .order_by('-created_at')
    )


def get_my_report_or_404(*, report_id, user) -> Report:
    """Return a user's own submitted report or raise 404/403."""
    report = Report.objects.select_related('reported_user').filter(id=report_id).first()
    if report is None:
        raise NotFound('Report not found.')
    if report.reporter_id != user.id:
        raise PermissionDenied('You can only view your own submitted reports.')
    return report


def get_moderation_queue_queryset():
    """Return all reports for the moderator queue."""
    return (
        Report.objects.select_related('reporter', 'reported_user', 'assigned_moderator')
        .order_by('-created_at')
    )


def get_report_for_moderator_or_404(*, report_id) -> Report:
    """Return a report for moderator inspection."""
    report = (
        Report.objects.select_related('reporter', 'reported_user', 'assigned_moderator')
        .filter(id=report_id)
        .first()
    )
    if report is None:
        raise NotFound('Report not found.')
    return report


def get_moderation_actions_queryset(*, target_user_id=None):
    """Return immutable moderation action audit records."""
    qs = ModerationAction.objects.select_related('target_user', 'moderator', 'related_report')
    if target_user_id:
        qs = qs.filter(target_user_id=target_user_id)
    return qs.order_by('-created_at')


def get_moderation_stats() -> dict:
    """Return aggregated report counts and active restriction counts for moderators."""
    from django.db.models import Count, Q
    from apps.moderation.models import UserModerationState

    counts = Report.objects.aggregate(
        total_reports=Count('id'),
        pending=Count('id', filter=Q(status=Report.STATUS_PENDING)),
        reviewing=Count('id', filter=Q(status=Report.STATUS_REVIEWING)),
        action_taken=Count('id', filter=Q(status=Report.STATUS_ACTION_TAKEN)),
        dismissed=Count('id', filter=Q(status=Report.STATUS_DISMISSED)),
        escalated=Count('id', filter=Q(status=Report.STATUS_ESCALATED)),
    )
    active_restrictions = UserModerationState.objects.filter(
        status__in=[
            UserModerationState.STATE_RESTRICTED,
            UserModerationState.STATE_SUSPENDED,
            UserModerationState.STATE_BANNED,
        ]
    ).count()
    return {
        **counts,
        'active_restrictions': active_restrictions,
    }


def get_moderators_queryset(*, search: str = ''):
    """Return all users with moderator or superadmin privileges."""
    from django.contrib.auth import get_user_model
    from django.db.models import Q

    User = get_user_model()
    qs = User.objects.filter(Q(is_staff=True) | Q(is_superuser=True)).order_by('-is_superuser', 'username')
    cleaned = (search or '').strip()
    if cleaned:
        qs = qs.filter(
            Q(username__icontains=cleaned)
            | Q(display_name__icontains=cleaned)
            | Q(email__icontains=cleaned)
        )
    return qs
