from django.contrib import admin

from apps.messaging.models import (
    Conversation,
    ConversationMember,
    Message,
    MessageAttachment,
    MessageDeletion,
    MessageReaction,
    MessageRead,
)


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ('id', 'type', 'title', 'created_by', 'last_message_at', 'created_at')
    list_filter = ('type',)
    search_fields = ('title', 'direct_key')


@admin.register(ConversationMember)
class ConversationMemberAdmin(admin.ModelAdmin):
    list_display = ('conversation', 'user', 'role', 'folder', 'is_muted', 'is_archived', 'last_read_at')
    list_filter = ('role', 'folder', 'is_archived', 'is_muted')
    search_fields = ('user__username', 'user__email')


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ('id', 'conversation', 'sender', 'message_type', 'is_edited', 'is_deleted_for_everyone', 'created_at')
    list_filter = ('message_type', 'is_edited', 'is_deleted_for_everyone')
    search_fields = ('content', 'sender__username')


admin.site.register(MessageAttachment)
admin.site.register(MessageRead)
admin.site.register(MessageReaction)
admin.site.register(MessageDeletion)
