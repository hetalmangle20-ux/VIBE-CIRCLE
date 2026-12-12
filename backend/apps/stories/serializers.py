from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.stories.models import (
    Story,
    StoryHighlight,
    StoryReaction,
    StoryReply,
    StoryView,
)

User = get_user_model()


class StoryAuthorSerializer(serializers.ModelSerializer):
    """Lightweight author representation matching StoriesBar & StoryViewer."""

    is_verified = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'display_name', 'avatar_url', 'is_verified']

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)


class StorySerializer(serializers.ModelSerializer):
    """Serializes an individual Story slide."""

    author = StoryAuthorSerializer(source='user', read_only=True)
    is_seen = serializers.SerializerMethodField()

    class Meta:
        model = Story
        fields = [
            'id',
            'author',
            'media_type',
            'media_file',
            'thumbnail',
            'caption',
            'visibility',
            'allow_replies',
            'views_count',
            'is_seen',
            'expires_at',
            'created_at',
        ]

    def get_is_seen(self, obj: Story) -> bool:
        return bool(getattr(obj, 'is_seen', False))


class StoryGroupSerializer(serializers.Serializer):
    """Serializes a user's active story group matching StoryGroup in story.types.ts."""

    id = serializers.CharField()
    user = StoryAuthorSerializer()
    seen = serializers.BooleanField()
    slides = StorySerializer(many=True)


class CreateStorySerializer(serializers.Serializer):
    """Validates story upload payload (expires_at is strictly backend-assigned)."""

    media_file = serializers.FileField()
    caption = serializers.CharField(max_length=300, required=False, allow_blank=True, default='')
    visibility = serializers.ChoiceField(
        choices=Story.VISIBILITY_CHOICES,
        required=False,
        default=Story.VISIBILITY_PUBLIC,
    )
    allow_replies = serializers.BooleanField(required=False, default=True)


class StoryViewerSerializer(serializers.ModelSerializer):
    """Serializes a story viewer entry for the story owner."""

    viewer = StoryAuthorSerializer(read_only=True)

    class Meta:
        model = StoryView
        fields = ['id', 'viewer', 'viewed_at']


class StoryReactionSerializer(serializers.ModelSerializer):
    """Serializes a story reaction."""

    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = StoryReaction
        fields = ['id', 'story_id', 'user_id', 'username', 'emoji', 'created_at']


class CreateStoryReactionSerializer(serializers.Serializer):
    """Validates story emoji reaction payload."""

    emoji = serializers.CharField(max_length=16)


class StoryReplySerializer(serializers.ModelSerializer):
    """Serializes a story reply."""

    sender = StoryAuthorSerializer(source='user', read_only=True)

    class Meta:
        model = StoryReply
        fields = ['id', 'story_id', 'sender', 'content', 'created_at']


class CreateStoryReplySerializer(serializers.Serializer):
    """Validates story reply payload."""

    content = serializers.CharField(max_length=1000)


class StoryHighlightSerializer(serializers.ModelSerializer):
    """Serializes a profile StoryHighlight with its ordered stories."""

    stories = serializers.SerializerMethodField()

    class Meta:
        model = StoryHighlight
        fields = ['id', 'title', 'cover_image', 'stories', 'created_at']

    def get_stories(self, obj: StoryHighlight) -> list[dict]:
        items = [item.story for item in obj.items.all() if not item.story.is_deleted]
        return StorySerializer(items, many=True).data


class CreateHighlightSerializer(serializers.Serializer):
    """Validates creating a profile story highlight."""

    title = serializers.CharField(max_length=60)
    story_ids = serializers.ListField(child=serializers.UUIDField(), min_length=1)
    cover_image = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')
