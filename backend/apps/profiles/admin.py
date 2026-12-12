from django.contrib import admin

from apps.profiles.models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'location',
        'is_verified',
        'is_private',
        'followers_count',
        'following_count',
        'posts_count',
        'updated_at',
    )
    list_filter = ('is_verified', 'is_private', 'is_online')
    search_fields = ('user__username', 'user__email', 'user__display_name', 'location')
    readonly_fields = ('followers_count', 'following_count', 'posts_count')
