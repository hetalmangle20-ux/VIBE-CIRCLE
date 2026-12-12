from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.accounts.models import username_validator
from apps.core.storage import validate_image_file
from apps.profiles.models import UserProfile
from apps.profiles.services import compute_profile_completeness

User = get_user_model()


class OwnProfileSerializer(serializers.ModelSerializer):
    """Full profile serializer for the authenticated profile owner."""

    id = serializers.UUIDField(source='user.id', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    display_name = serializers.CharField(source='user.display_name', read_only=True)
    bio = serializers.CharField(source='user.bio', read_only=True)
    avatar_url = serializers.CharField(source='user.avatar_url', read_only=True)
    is_email_verified = serializers.BooleanField(source='user.is_email_verified', read_only=True)
    joined_at = serializers.DateTimeField(source='user.created_at', read_only=True)
    completeness = serializers.SerializerMethodField()

    class Meta:
        model = UserProfile
        fields = [
            'id',
            'email',
            'username',
            'display_name',
            'bio',
            'avatar_url',
            'cover_image_url',
            'website',
            'location',
            'role_title',
            'is_verified',
            'is_email_verified',
            'is_private',
            'is_online',
            'show_activity_status',
            'followers_count',
            'following_count',
            'posts_count',
            'joined_at',
            'created_at',
            'updated_at',
            'completeness',
        ]

    def get_completeness(self, obj: UserProfile) -> dict:
        return compute_profile_completeness(obj.user, obj)


class PublicProfileSerializer(serializers.ModelSerializer):
    """Public profile serializer for viewing another active user's public profile."""

    id = serializers.UUIDField(source='user.id', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    display_name = serializers.CharField(source='user.display_name', read_only=True)
    bio = serializers.CharField(source='user.bio', read_only=True)
    avatar_url = serializers.CharField(source='user.avatar_url', read_only=True)
    joined_at = serializers.DateTimeField(source='user.created_at', read_only=True)
    is_online = serializers.SerializerMethodField()

    class Meta:
        model = UserProfile
        fields = [
            'id',
            'username',
            'display_name',
            'bio',
            'avatar_url',
            'cover_image_url',
            'website',
            'location',
            'role_title',
            'is_verified',
            'is_private',
            'is_online',
            'followers_count',
            'following_count',
            'posts_count',
            'joined_at',
        ]

    def get_is_online(self, obj: UserProfile) -> bool:
        return bool(obj.show_activity_status and obj.is_online)


class LimitedPrivateProfileSerializer(serializers.ModelSerializer):
    """Restricted profile preview when viewing another user's private profile."""

    id = serializers.UUIDField(source='user.id', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    display_name = serializers.CharField(source='user.display_name', read_only=True)
    avatar_url = serializers.CharField(source='user.avatar_url', read_only=True)

    class Meta:
        model = UserProfile
        fields = [
            'id',
            'username',
            'display_name',
            'avatar_url',
            'is_verified',
            'is_private',
            'followers_count',
            'following_count',
            'posts_count',
        ]


class UpdateProfileSerializer(serializers.Serializer):
    """Validates profile edits from ProfilePage Edit Modal and SettingsPage Account tab."""

    display_name = serializers.CharField(max_length=80, required=False)
    username = serializers.CharField(max_length=30, validators=[username_validator], required=False)
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)
    website = serializers.URLField(max_length=300, required=False, allow_blank=True)
    location = serializers.CharField(max_length=100, required=False, allow_blank=True)
    role_title = serializers.CharField(max_length=60, required=False, allow_blank=True)
    is_private = serializers.BooleanField(required=False)
    show_activity_status = serializers.BooleanField(required=False)

    def validate_display_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Display name cannot be blank.')
        return cleaned

    def validate_username(self, value: str) -> str:
        cleaned = value.strip().lower()
        user = self.context['request'].user
        if User.objects.filter(username__iexact=cleaned).exclude(pk=user.pk).exists():
            raise serializers.ValidationError('This username is already taken.')
        return cleaned

    def validate_bio(self, value: str) -> str:
        return value.strip()

    def validate_location(self, value: str) -> str:
        return value.strip()

    def validate_role_title(self, value: str) -> str:
        return value.strip()


class AvatarUploadSerializer(serializers.Serializer):
    """Validates avatar file upload."""

    avatar = serializers.FileField()

    def validate_avatar(self, value):
        validate_image_file(value)
        return value


class CoverUploadSerializer(serializers.Serializer):
    """Validates cover image file upload."""

    cover = serializers.FileField()

    def validate_cover(self, value):
        validate_image_file(value)
        return value
