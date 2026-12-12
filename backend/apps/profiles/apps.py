from django.apps import AppConfig


class ProfilesConfig(AppConfig):
    """Configuration for the user profiles application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.profiles'
    verbose_name = 'Profiles'

    def ready(self) -> None:
        import apps.profiles.signals  # noqa: F401
