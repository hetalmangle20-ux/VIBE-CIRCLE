from django.contrib import admin

from apps.reels.models import (
    Reel,
    ReelComment,
    ReelHashtag,
    ReelLike,
    ReelSave,
    ReelShare,
    ReelView,
)


@admin.register(Reel)
class ReelAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'user',
        'title',
        'visibility',
        'processing_status',
        'likes_count',
        'comments_count',
        'views_count',
        'is_deleted',
        'created_at',
    )
    list_filter = ('visibility', 'processing_status', 'is_deleted', 'allow_comments')
    search_fields = ('title', 'caption', 'user__username')


admin.site.register(ReelHashtag)
admin.site.register(ReelLike)
admin.site.register(ReelComment)
admin.site.register(ReelView)
admin.site.register(ReelSave)
admin.site.register(ReelShare)
