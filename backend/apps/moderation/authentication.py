from drf_spectacular.extensions import OpenApiAuthenticationExtension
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


class EnforcedJWTAuthenticationScheme(OpenApiAuthenticationExtension):
    """OpenAPI schema extension for EnforcedJWTAuthentication."""

    target_class = 'apps.moderation.authentication.EnforcedJWTAuthentication'
    name = 'jwtAuth'

    def get_security_definition(self, auto_schema):
        return {
            'type': 'http',
            'scheme': 'bearer',
            'bearerFormat': 'JWT',
        }
