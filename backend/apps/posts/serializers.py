from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.posts.models import Post, PostComment, PostMedia

User = get_user_model()


class PostAuthorSerializer(serializers.ModelSerializer):
    """Lightweight author representation matching PostCard header."""

    is_verified = serializers.SerializerMethodField()
    is_online = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'display_name', 'avatar_url', 'is_verified', 'is_online']

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)

    def get_is_online(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.show_activity_status and profile.is_online)


class PostMediaSerializer(serializers.ModelSerializer):
    """Serializes ordered post media items."""

    class Meta:
        model = PostMedia
        fields = [
            'id',
            'media_type',
            'file',
            'thumbnail',
            'alt_text',
            'aspect_ratio',
            'position',
            'width',
            'height',
            'file_size',
        ]


class PostSerializer(serializers.ModelSerializer):
    """Serializes a Post with author, ordered media, hashtags, mentions, and viewer flags."""

    author = PostAuthorSerializer(source='user', read_only=True)
    media = PostMediaSerializer(many=True, read_only=True)
    hashtags = serializers.SerializerMethodField()
    mentions = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    is_bookmarked = serializers.SerializerMethodField()

    class Meta:
        model = Post
        fields = [
            'id',
            'community_id',
            'author',
            'content',
            'location',
            'visibility',
            'post_type',
            'allow_comments',
            'is_edited',
            'media',
            'hashtags',
            'mentions',
            'likes_count',
            'comments_count',
            'shares_count',
            'saves_count',
            'is_liked',
            'is_bookmarked',
            'published_at',
            'created_at',
            'updated_at',
        ]

    def get_hashtags(self, obj: Post) -> list[str]:
        return [tag.name for tag in obj.hashtags.all()]

    def get_mentions(self, obj: Post) -> list[str]:
        return [m.mentioned_user.username for m in obj.mentions.all()]

    def get_is_liked(self, obj: Post) -> bool:
        return bool(getattr(obj, 'is_liked', False))

    def get_is_bookmarked(self, obj: Post) -> bool:
        return bool(getattr(obj, 'is_bookmarked', False))


class CreatePostSerializer(serializers.Serializer):
    """Validates creating a text, image, video, or multi-media post."""

    content = serializers.CharField(max_length=5000, required=False, allow_blank=True, default='')
    hashtags_input = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')
    location = serializers.CharField(max_length=120, required=False, allow_blank=True, default='')
    visibility = serializers.ChoiceField(
        choices=Post.VISIBILITY_CHOICES,
        required=False,
        default=Post.VISIBILITY_PUBLIC,
    )
    allow_comments = serializers.BooleanField(required=False, default=True)
    media = serializers.ListField(
        child=serializers.FileField(),
        required=False,
        max_length=10,
    )


class UpdatePostSerializer(serializers.Serializer):
    """Validates updating own post content, metadata, or media order."""

    content = serializers.CharField(max_length=5000, required=False, allow_blank=True)
    hashtags_input = serializers.CharField(max_length=500, required=False, allow_blank=True)
    location = serializers.CharField(max_length=120, required=False, allow_blank=True)
    visibility = serializers.ChoiceField(choices=Post.VISIBILITY_CHOICES, required=False)
    allow_comments = serializers.BooleanField(required=False)
    media_order = serializers.ListField(child=serializers.UUIDField(), required=False)


class PostReplySerializer(serializers.ModelSerializer):
    """Serializes a nested reply on a post comment."""

    author = PostAuthorSerializer(source='user', read_only=True)

    class Meta:
        model = PostComment
        fields = ['id', 'author', 'content', 'likes_count', 'is_edited', 'created_at', 'updated_at']


class PostCommentSerializer(serializers.ModelSerializer):
    """Serializes a top-level post comment with non-deleted replies."""

    author = PostAuthorSerializer(source='user', read_only=True)
    replies = serializers.SerializerMethodField()

    class Meta:
        model = PostComment
        fields = [
            'id',
            'post_id',
            'author',
            'parent_comment_id',
            'content',
            'likes_count',
            'is_edited',
            'replies',
            'created_at',
            'updated_at',
        ]

    def get_replies(self, obj: PostComment) -> list[dict]:
        active = [r for r in obj.replies.all() if not r.is_deleted]
        return PostReplySerializer(active, many=True).data


class CreatePostCommentSerializer(serializers.Serializer):
    """Validates adding a comment or reply on a post."""

    content = serializers.CharField(max_length=1500)
    parent_comment = serializers.UUIDField(required=False, allow_null=True)


class EditPostCommentSerializer(serializers.Serializer):
    """Validates editing an existing comment."""

    content = serializers.CharField(max_length=1500)
