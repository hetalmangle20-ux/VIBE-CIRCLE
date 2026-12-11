from django.contrib import admin

from apps.social.models import Follow, FollowRequest, UserBlock


@admin.register(Follow)
class FollowAdmin(admin.ModelAdmin):
    list_display = ('follower', 'following', 'created_at')
    search_fields = ('follower__username', 'following__username')


@admin.register(FollowRequest)
class FollowRequestAdmin(admin.ModelAdmin):
    list_display = ('requester', 'requested_user', 'status', 'created_at', 'updated_at')
    list_filter = ('status',)
    search_fields = ('requester__username', 'requested_user__username')


@admin.register(UserBlock)
class UserBlockAdmin(admin.ModelAdmin):
    list_display = ('blocker', 'blocked', 'created_at')
    search_fields = ('blocker__username', 'blocked__username')
