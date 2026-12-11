from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.communities.models import Community, CommunityJoinRequest, CommunityMember
from apps.communities.permissions import get_active_member

User = get_user_model()


class CommunityUserSerializer(serializers.ModelSerializer):
    """Lightweight user representation for community owner, members, and requesters."""

    is_verified = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'display_name', 'avatar_url', 'is_verified']

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)


class CommunitySerializer(serializers.ModelSerializer):
    """Serializes a Community with owner info and viewer's membership role."""

    owner = CommunityUserSerializer(read_only=True)
    viewer_role = serializers.SerializerMethodField()

    class Meta:
        model = Community
        fields = [
            'id',
            'owner',
            'name',
            'slug',
            'description',
            'avatar',
            'cover_image',
            'privacy',
            'category',
            'rules',
            'member_count',
            'posts_count',
            'is_active',
            'viewer_role',
            'created_at',
            'updated_at',
        ]

    def get_viewer_role(self, obj: Community) -> str | None:
        request = self.context.get('request')
        if not request:
            return None
        member = get_active_member(obj, request.user)
        return member.role if member else None


class CreateCommunitySerializer(serializers.Serializer):
    """Validates creating a new community."""

    name = serializers.CharField(max_length=100)
    slug = serializers.SlugField(max_length=120, required=False, allow_blank=True, default='')
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True, default='')
    privacy = serializers.ChoiceField(
        choices=Community.PRIVACY_CHOICES,
        required=False,
        default=Community.PRIVACY_PUBLIC,
    )
    category = serializers.CharField(max_length=60, required=False, allow_blank=True, default='')
    rules = serializers.ListField(
        child=serializers.CharField(max_length=300),
        required=False,
        default=list,
    )


class UpdateCommunitySerializer(serializers.Serializer):
    """Validates updating community metadata."""

    name = serializers.CharField(max_length=100, required=False)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    privacy = serializers.ChoiceField(choices=Community.PRIVACY_CHOICES, required=False)
    category = serializers.CharField(max_length=60, required=False, allow_blank=True)
    rules = serializers.ListField(child=serializers.CharField(max_length=300), required=False)


class CommunityMediaUploadSerializer(serializers.Serializer):
    """Validates community avatar / cover image uploads."""

    avatar = serializers.FileField(required=False)
    cover_image = serializers.FileField(required=False)


class CommunityMemberSerializer(serializers.ModelSerializer):
    """Serializes a community member and their role."""

    user = CommunityUserSerializer(read_only=True)

    class Meta:
        model = CommunityMember
        fields = ['id', 'user', 'role', 'status', 'joined_at']


class CommunityJoinRequestSerializer(serializers.ModelSerializer):
    """Serializes a private community join request."""

    user = CommunityUserSerializer(read_only=True)

    class Meta:
        model = CommunityJoinRequest
        fields = ['id', 'user', 'status', 'reviewed_at', 'created_at']


class UpdateMemberRoleSerializer(serializers.Serializer):
    """Validates changing a member's role."""

    role = serializers.ChoiceField(
        choices=[
            (CommunityMember.ROLE_ADMIN, 'Admin'),
            (CommunityMember.ROLE_MODERATOR, 'Moderator'),
            (CommunityMember.ROLE_MEMBER, 'Member'),
        ]
    )
