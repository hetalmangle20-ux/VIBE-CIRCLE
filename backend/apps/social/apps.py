from django.apps import AppConfig


class SocialConfig(AppConfig):
    """Configuration for the Social Connections application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.social'
    verbose_name = 'Social Connections'
