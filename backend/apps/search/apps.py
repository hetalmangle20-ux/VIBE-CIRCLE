from django.apps import AppConfig


class SearchConfig(AppConfig):
    """Configuration for the Search and Discovery application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.search'
    verbose_name = 'Search'
