from django.apps import AppConfig


class StoriesConfig(AppConfig):
    """Configuration for the ephemeral Stories and Highlights application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.stories'
    verbose_name = 'Stories'
