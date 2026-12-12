from django.contrib import admin

from apps.moderation.models import ModerationAction, Report, UserModerationState


@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ('id', 'reporter', 'reported_user', 'target_type', 'reason', 'status', 'assigned_moderator', 'created_at')
    list_filter = ('status', 'target_type', 'reason')
    search_fields = ('reporter__username', 'reported_user__username', 'description')


@admin.register(ModerationAction)
class ModerationActionAdmin(admin.ModelAdmin):
    list_display = ('id', 'target_user', 'action_type', 'moderator', 'is_active', 'expires_at', 'created_at')
    list_filter = ('action_type', 'is_active')
    search_fields = ('target_user__username', 'moderator__username', 'reason')


@admin.register(UserModerationState)
class UserModerationStateAdmin(admin.ModelAdmin):
    list_display = ('user', 'status', 'restricted_until', 'can_post', 'can_comment', 'can_message', 'updated_at')
    list_filter = ('status', 'can_post', 'can_comment', 'can_message')
