from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.moderation.enforcement import assert_user_not_suspended_or_banned


class EnforcedJWTAuthentication(JWTAuthentication):
    """JWT authentication that immediately blocks suspended or banned accounts."""

    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None:
            return None
        user, token = result
        assert_user_not_suspended_or_banned(user)
        return user, token
