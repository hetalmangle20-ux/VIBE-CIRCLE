from django.contrib.auth import get_user_model

from apps.profiles.models import UserProfile

User = get_user_model()


def get_or_create_profile(user) -> UserProfile:
    """Return the UserProfile for a user, creating it if missing."""
    profile, _ = UserProfile.objects.select_related('user').get_or_create(user=user)
    return profile


def get_active_profile_by_username(username: str) -> UserProfile | None:
    """Return the UserProfile for an active user matching username, or None."""
    cleaned = username.strip().lower()
    profile = (
        UserProfile.objects.select_related('user')
        .filter(user__username__iexact=cleaned, user__is_active=True)
        .first()
    )
    if profile is not None:
        return profile

    # Fallback if an active user was created before profiles app was installed
    user = User.objects.filter(username__iexact=cleaned, is_active=True).first()
    if user is None:
        return None
    return get_or_create_profile(user)
