from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.search.models import RecentSearch

User = get_user_model()


class SearchUserSerializer(serializers.ModelSerializer):
    """Public/relationship-aware user representation for search & discovery."""

    is_verified = serializers.SerializerMethodField()
    is_private = serializers.SerializerMethodField()
    role_title = serializers.SerializerMethodField()
    followers_count = serializers.SerializerMethodField()
    bio = serializers.SerializerMethodField()
    is_following = serializers.SerializerMethodField()
    has_pending_request = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'display_name',
            'avatar_url',
            'bio',
            'is_verified',
            'is_private',
            'role_title',
            'followers_count',
            'is_following',
            'has_pending_request',
        ]

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)

    def get_is_private(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_private)

    def get_role_title(self, obj) -> str:
        profile = getattr(obj, 'profile', None)
        return profile.role_title if profile else ''

    def get_followers_count(self, obj) -> int:
        profile = getattr(obj, 'profile', None)
        return profile.followers_count if profile else 0

    def get_is_following(self, obj) -> bool:
        return bool(getattr(obj, 'is_following', False))

    def get_has_pending_request(self, obj) -> bool:
        return bool(getattr(obj, 'has_pending_request', False))

    def get_bio(self, obj) -> str:
        request = self.context.get('request')
        is_owner = bool(request and request.user.is_authenticated and request.user.id == obj.id)
        if self.get_is_private(obj) and not is_owner and not self.get_is_following(obj):
            return ''
        return obj.bio


class SearchHashtagSerializer(serializers.Serializer):
    """Serializes unified hashtag search & trending results."""

    name = serializers.CharField()
    posts_count = serializers.IntegerField()
    reels_count = serializers.IntegerField()
    total_count = serializers.IntegerField()
    search_path = serializers.CharField()


class RecentSearchSerializer(serializers.ModelSerializer):
    """Serializes a user's recent search term."""

    class Meta:
        model = RecentSearch
        fields = ['id', 'query', 'updated_at']


class SaveRecentSearchSerializer(serializers.Serializer):
    """Validates saving a recent search term."""

    query = serializers.CharField(max_length=120)
