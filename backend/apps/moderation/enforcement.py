from django.db import transaction
from django.utils import timezone
from rest_framework import exceptions

from apps.moderation.models import ModerationAction, UserModerationState


def sync_and_get_moderation_state(user) -> UserModerationState | None:
    """Return user's UserModerationState, automatically lifting expired temporary restrictions."""
    if not user or not getattr(user, 'is_authenticated', False):
        return None

    state = UserModerationState.objects.filter(user=user).first()
    if state is None:
        return None

    now = timezone.now()
    if (
        state.status in (UserModerationState.STATE_RESTRICTED, UserModerationState.STATE_SUSPENDED)
        and state.restricted_until is not None
        and state.restricted_until <= now
    ):
        with transaction.atomic():
            state.status = UserModerationState.STATE_ACTIVE
            state.restricted_until = None
            state.can_post = True
            state.can_comment = True
            state.can_message = True
            state.reason = ''
            state.save(
                update_fields=[
                    'status',
                    'restricted_until',
                    'can_post',
                    'can_comment',
                    'can_message',
                    'reason',
                    'updated_at',
                ]
            )
            ModerationAction.objects.filter(
                target_user=user,
                is_active=True,
                expires_at__isnull=False,
                expires_at__lte=now,
            ).update(is_active=False)

    return state


def assert_user_not_suspended_or_banned(user) -> None:
    """Reject suspended or permanently banned users (including already-issued JWT tokens)."""
    state = sync_and_get_moderation_state(user)
    if state is None:
        return
    if state.status == UserModerationState.STATE_BANNED:
        raise exceptions.AuthenticationFailed('This account has been permanently banned.')
    if state.status == UserModerationState.STATE_SUSPENDED:
        raise exceptions.AuthenticationFailed('This account is currently suspended.')


def assert_user_can_post(user) -> None:
    """Ensure the user is not restricted from creating posts, reels, or stories."""
    state = sync_and_get_moderation_state(user)
    if state and not state.can_post:
        raise exceptions.PermissionDenied('Your account is currently restricted from publishing content.')


def assert_user_can_comment(user) -> None:
    """Ensure the user is not restricted from commenting."""
    state = sync_and_get_moderation_state(user)
    if state and not state.can_comment:
        raise exceptions.PermissionDenied('Your account is currently restricted from commenting.')


def assert_user_can_message(user) -> None:
    """Ensure the user is not restricted from sending messages."""
    state = sync_and_get_moderation_state(user)
    if state and not state.can_message:
        raise exceptions.PermissionDenied('Your account is currently restricted from sending messages.')
