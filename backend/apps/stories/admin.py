from django.contrib import admin

from apps.stories.models import (
    Story,
    StoryHighlight,
    StoryHighlightItem,
    StoryReaction,
    StoryReply,
    StoryView,
)


@admin.register(Story)
class StoryAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'user',
        'media_type',
        'visibility',
        'views_count',
        'expires_at',
        'is_deleted',
        'created_at',
    )
    list_filter = ('media_type', 'visibility', 'is_deleted')
    search_fields = ('caption', 'user__username')


admin.site.register(StoryView)
admin.site.register(StoryReaction)
admin.site.register(StoryReply)
admin.site.register(StoryHighlight)
admin.site.register(StoryHighlightItem)
