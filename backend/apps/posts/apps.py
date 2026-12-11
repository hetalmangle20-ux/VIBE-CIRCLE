from django.apps import AppConfig


class PostsConfig(AppConfig):
    """Configuration for the Posts social feed application."""

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.posts'
    verbose_name = 'Posts'
