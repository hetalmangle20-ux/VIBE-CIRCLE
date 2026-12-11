from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.core.storage import validate_image_file, validate_video_file
from apps.reels.models import Reel, ReelComment

User = get_user_model()


class ReelCreatorSerializer(serializers.ModelSerializer):
    """Lightweight creator info matching ReelsPage left/mobile overlay."""

    is_verified = serializers.SerializerMethodField()
    location = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'display_name', 'avatar_url', 'is_verified', 'location']

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)

    def get_location(self, obj) -> str:
        profile = getattr(obj, 'profile', None)
        return profile.location if profile else ''


class ReelSerializer(serializers.ModelSerializer):
    """Serializes a Reel with creator info, hashtags, and viewer interaction flags."""

    author = ReelCreatorSerializer(source='user', read_only=True)
    hashtags = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()
    is_bookmarked = serializers.SerializerMethodField()

    class Meta:
        model = Reel
        fields = [
            'id',
            'author',
            'title',
            'caption',
            'audio_track',
            'video_file',
            'thumbnail',
            'duration',
            'aspect_ratio',
            'visibility',
            'processing_status',
            'allow_comments',
            'hashtags',
            'likes_count',
            'comments_count',
            'views_count',
            'shares_count',
            'saves_count',
            'is_liked',
            'is_bookmarked',
            'published_at',
            'created_at',
            'updated_at',
        ]

    def get_hashtags(self, obj: Reel) -> list[str]:
        return [tag.name for tag in obj.hashtags.all()]

    def get_is_liked(self, obj: Reel) -> bool:
        return bool(getattr(obj, 'is_liked', False))

    def get_is_bookmarked(self, obj: Reel) -> bool:
        return bool(getattr(obj, 'is_bookmarked', False))


class CreateReelSerializer(serializers.Serializer):
    """Validates reel upload payload."""

    video_file = serializers.FileField()
    thumbnail = serializers.FileField(required=False, allow_null=True)
    title = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    caption = serializers.CharField(max_length=2200, required=False, allow_blank=True, default='')
    audio_track = serializers.CharField(max_length=150, required=False, allow_blank=True, default='')
    duration = serializers.IntegerField(min_value=0, max_value=300, required=False, default=0)
    aspect_ratio = serializers.CharField(max_length=16, required=False, default='9:16')
    visibility = serializers.ChoiceField(
        choices=Reel.VISIBILITY_CHOICES,
        required=False,
        default=Reel.VISIBILITY_PUBLIC,
    )
    allow_comments = serializers.BooleanField(required=False, default=True)

    def validate_video_file(self, value):
        validate_video_file(value)
        return value

    def validate_thumbnail(self, value):
        if value is not None:
            validate_image_file(value)
        return value


class UpdateReelSerializer(serializers.Serializer):
    """Validates updating reel caption and metadata."""

    title = serializers.CharField(max_length=150, required=False, allow_blank=True)
    caption = serializers.CharField(max_length=2200, required=False, allow_blank=True)
    audio_track = serializers.CharField(max_length=150, required=False, allow_blank=True)
    visibility = serializers.ChoiceField(choices=Reel.VISIBILITY_CHOICES, required=False)
    allow_comments = serializers.BooleanField(required=False)


class ReelReplySerializer(serializers.ModelSerializer):
    """Serializes a nested reply on a reel comment."""

    author = ReelCreatorSerializer(source='user', read_only=True)

    class Meta:
        model = ReelComment
        fields = ['id', 'author', 'content', 'likes_count', 'created_at', 'updated_at']


class ReelCommentSerializer(serializers.ModelSerializer):
    """Serializes a top-level reel comment with non-deleted replies."""

    author = ReelCreatorSerializer(source='user', read_only=True)
    replies = serializers.SerializerMethodField()

    class Meta:
        model = ReelComment
        fields = [
            'id',
            'reel_id',
            'author',
            'parent_comment_id',
            'content',
            'likes_count',
            'replies',
            'created_at',
            'updated_at',
        ]

    def get_replies(self, obj: ReelComment):
        active_replies = [r for r in obj.replies.all() if not r.is_deleted]
        return ReelReplySerializer(active_replies, many=True).data


class CreateReelCommentSerializer(serializers.Serializer):
    """Validates adding a comment or reply on a reel."""

    content = serializers.CharField(max_length=1000)
    parent_comment = serializers.UUIDField(required=False, allow_null=True)


class RecordReelViewSerializer(serializers.Serializer):
    """Validates optional watch_duration on reel view tracking."""

    watch_duration = serializers.IntegerField(min_value=0, max_value=3600, required=False, default=0)
