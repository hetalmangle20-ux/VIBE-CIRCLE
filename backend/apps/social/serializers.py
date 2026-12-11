from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.social.models import Follow, FollowRequest, UserBlock

User = get_user_model()


class SocialUserSerializer(serializers.ModelSerializer):
    """Lightweight user summary for followers, following, suggestions, and blocks."""

    is_verified = serializers.SerializerMethodField()
    role_title = serializers.SerializerMethodField()
    followers_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'display_name',
            'avatar_url',
            'is_verified',
            'role_title',
            'followers_count',
        ]

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)

    def get_role_title(self, obj) -> str:
        profile = getattr(obj, 'profile', None)
        return profile.role_title if profile else ''

    def get_followers_count(self, obj) -> int:
        profile = getattr(obj, 'profile', None)
        return profile.followers_count if profile else 0


class FollowerListSerializer(serializers.ModelSerializer):
    """Serializes a follower entry."""

    user = SocialUserSerializer(source='follower', read_only=True)

    class Meta:
        model = Follow
        fields = ['id', 'user', 'created_at']


class FollowingListSerializer(serializers.ModelSerializer):
    """Serializes a following entry."""

    user = SocialUserSerializer(source='following', read_only=True)

    class Meta:
        model = Follow
        fields = ['id', 'user', 'created_at']


class FollowRequestSerializer(serializers.ModelSerializer):
    """Serializes an incoming or outgoing follow request."""

    requester = SocialUserSerializer(read_only=True)
    requested_user = SocialUserSerializer(read_only=True)

    class Meta:
        model = FollowRequest
        fields = ['id', 'requester', 'requested_user', 'status', 'created_at', 'updated_at']


class BlockedUserSerializer(serializers.ModelSerializer):
    """Serializes a blocked user entry."""

    user = SocialUserSerializer(source='blocked', read_only=True)

    class Meta:
        model = UserBlock
        fields = ['id', 'user', 'created_at']
