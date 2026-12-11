from django.apps import AppConfig


class ModerationConfig(AppConfig):
    """Configuration for the Moderation and Security application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.moderation'
    verbose_name = 'Moderation'
