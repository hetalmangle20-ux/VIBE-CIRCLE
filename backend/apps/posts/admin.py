from django.contrib import admin

from apps.posts.models import (
    Post,
    PostComment,
    PostHashtag,
    PostLike,
    PostMedia,
    PostMention,
    PostSave,
    PostShare,
)


@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'user',
        'post_type',
        'visibility',
        'likes_count',
        'comments_count',
        'shares_count',
        'is_deleted',
        'created_at',
    )
    list_filter = ('post_type', 'visibility', 'is_deleted', 'allow_comments')
    search_fields = ('content', 'location', 'user__username')


admin.site.register(PostMedia)
admin.site.register(PostHashtag)
admin.site.register(PostLike)
admin.site.register(PostComment)
admin.site.register(PostSave)
admin.site.register(PostShare)
admin.site.register(PostMention)
