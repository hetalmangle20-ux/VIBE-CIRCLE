from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.notifications.models import Notification, NotificationPreference

User = get_user_model()


class NotificationActorSerializer(serializers.ModelSerializer):
    """Lightweight actor summary matching NotificationsPage rows."""

    is_verified = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'display_name', 'avatar_url', 'is_verified']

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)


class NotificationSerializer(serializers.ModelSerializer):
    """Serializes a user notification."""

    actor = NotificationActorSerializer(read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id',
            'notification_type',
            'category',
            'actor',
            'target_type',
            'target_id',
            'text',
            'preview',
            'target_path',
            'is_read',
            'read_at',
            'created_at',
        ]


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    """Serializes and validates user notification preferences."""

    class Meta:
        model = NotificationPreference
        fields = [
            'likes',
            'comments',
            'mentions',
            'follows',
            'messages',
            'communities',
            'email_digest',
            'updated_at',
        ]
        read_only_fields = ['updated_at']
