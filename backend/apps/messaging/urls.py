from django.urls import path

from apps.messaging.views import (
    ConversationDetailView,
    ConversationListCreateView,
    ConversationMemberRemoveView,
    ConversationMembersView,
    ConversationMessagesView,
    ConversationReadView,
    MessageDetailView,
    MessageReactionView,
    MessageReadView,
    MessageSearchView,
    OwnEncryptionKeyView,
    UnreadCountView,
    UserPublicKeyView,
)

urlpatterns = [
    path('conversations/', ConversationListCreateView.as_view(), name='messaging-conversations'),
    path('conversations/<uuid:conversation_id>/', ConversationDetailView.as_view(), name='messaging-conversation-detail'),
    path('conversations/<uuid:conversation_id>/members/', ConversationMembersView.as_view(), name='messaging-conversation-members'),
    path('conversations/<uuid:conversation_id>/members/<uuid:user_id>/', ConversationMemberRemoveView.as_view(), name='messaging-conversation-member-remove'),
    path('conversations/<uuid:conversation_id>/messages/', ConversationMessagesView.as_view(), name='messaging-conversation-messages'),
    path('conversations/<uuid:conversation_id>/read/', ConversationReadView.as_view(), name='messaging-conversation-read'),
    path('messages/search/', MessageSearchView.as_view(), name='messaging-message-search'),
    path('messages/<uuid:message_id>/', MessageDetailView.as_view(), name='messaging-message-detail'),
    path('messages/<uuid:message_id>/reactions/', MessageReactionView.as_view(), name='messaging-message-reactions'),
    path('messages/<uuid:message_id>/read/', MessageReadView.as_view(), name='messaging-message-read'),
    path('unread-count/', UnreadCountView.as_view(), name='messaging-unread-count'),
    path('keys/me/', OwnEncryptionKeyView.as_view(), name='messaging-keys-me'),
    path('keys/<uuid:user_id>/', UserPublicKeyView.as_view(), name='messaging-keys-user'),
]
