from rest_framework.permissions import BasePermission

from apps.messaging.models import ConversationMember


class IsConversationMember(BasePermission):
    """Allow access only to active members of the target conversation."""

    message = 'You are not a member of this conversation.'

    def has_object_permission(self, request, view, obj) -> bool:
        conversation = getattr(obj, 'conversation', obj)
        return ConversationMember.objects.filter(
            conversation=conversation,
            user=request.user,
        ).exists()


class IsConversationAdmin(BasePermission):
    """Allow group management actions only to conversation admins."""

    message = 'Only conversation admins can perform this action.'

    def has_object_permission(self, request, view, obj) -> bool:
        conversation = getattr(obj, 'conversation', obj)
        return ConversationMember.objects.filter(
            conversation=conversation,
            user=request.user,
            role=ConversationMember.ROLE_ADMIN,
        ).exists()


class IsMessageSender(BasePermission):
    """Allow message editing/for-everyone deletion only to the message sender."""

    message = 'You can only modify your own messages.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.sender_id == request.user.id)
