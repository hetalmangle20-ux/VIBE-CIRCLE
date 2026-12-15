import { apiClient, type PaginatedData } from '../../../services/api/apiClient'

export interface MessagingParticipant {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_verified?: boolean
  is_online?: boolean
}

export interface BackendConversationMember {
  id: string
  user: MessagingParticipant
  role: 'admin' | 'member'
  folder: 'primary' | 'general' | 'requests'
  is_muted: boolean
  is_archived: boolean
  last_read_at: string | null
}

export interface BackendMessageAttachment {
  id: string
  file_url: string
  file_type: 'image' | 'video' | 'audio' | 'document'
  original_name: string
  mime_type: string
  file_size: number
}

export interface BackendMessageReaction {
  id: string
  user_id: string
  username: string
  emoji: string
  created_at: string
}

export interface BackendMessage {
  id: string
  conversation_id: string
  sender: MessagingParticipant
  reply_to: {
    id: string
    sender_id: string
    sender_username: string
    content: string
    message_type: string
    is_deleted_for_everyone: boolean
  } | null
  content: string
  message_type: string
  is_encrypted?: boolean
  encryption_iv?: string
  is_edited: boolean
  is_deleted_for_everyone: boolean
  attachments: BackendMessageAttachment[]
  reactions: BackendMessageReaction[]
  reads: { user_id: string; username: string; read_at: string }[]
  created_at: string
  updated_at: string
}

export interface BackendConversation {
  id: string
  type: 'direct' | 'group'
  title: string
  avatar_url?: string
  last_message_at: string | null
  last_message_preview: string
  unread_count: number
  folder: 'primary' | 'general' | 'requests'
  is_archived: boolean
  is_muted: boolean
  members: BackendConversationMember[]
  created_at: string
  updated_at: string
}

export const messagingService = {
  getConversations: (params: { folder?: string; search?: string; archived?: boolean; page?: number } = {}) =>
    apiClient.get<PaginatedData<BackendConversation>>('/messaging/conversations/', {
      params: {
        folder: params.folder,
        search: params.search || undefined,
        archived: params.archived,
        page: params.page ?? 1,
      },
    }),

  createDirectConversation: (recipientId: string) =>
    apiClient.post<BackendConversation>('/messaging/conversations/', {
      type: 'direct',
      participant_ids: [recipientId],
    }),

  createGroupConversation: (title: string, participantIds: string[]) =>
    apiClient.post<BackendConversation>('/messaging/conversations/', {
      type: 'group',
      title,
      participant_ids: participantIds,
    }),

  getMessages: (conversationId: string, page = 1) =>
    apiClient.get<PaginatedData<BackendMessage>>(
      `/messaging/conversations/${conversationId}/messages/`,
      { params: { page } },
    ),

  sendMessage: (
    conversationId: string,
    payload: {
      content?: string
      files?: File[]
      replyTo?: string
      clientMsgId?: string
      is_encrypted?: boolean
      encryption_iv?: string
    },
  ) => {
    if (payload.files && payload.files.length > 0) {
      const form = new FormData()
      if (payload.content) form.append('content', payload.content)
      if (payload.replyTo) form.append('reply_to', payload.replyTo)
      if (payload.clientMsgId) form.append('client_msg_id', payload.clientMsgId)
      if (payload.is_encrypted) form.append('is_encrypted', 'true')
      if (payload.encryption_iv) form.append('encryption_iv', payload.encryption_iv)
      payload.files.forEach((f) => form.append('attachments', f))
      return apiClient.post<BackendMessage>(
        `/messaging/conversations/${conversationId}/messages/`,
        form,
      )
    }
    return apiClient.post<BackendMessage>(
      `/messaging/conversations/${conversationId}/messages/`,
      {
        content: payload.content ?? '',
        reply_to: payload.replyTo ?? null,
        client_msg_id: payload.clientMsgId,
        is_encrypted: Boolean(payload.is_encrypted),
        encryption_iv: payload.encryption_iv ?? '',
      },
    )
  },

  markConversationRead: (conversationId: string) =>
    apiClient.post(`/messaging/conversations/${conversationId}/read/`, {}),

  deleteMessageForSelf: (messageId: string) =>
    apiClient.delete(`/messaging/messages/${messageId}/?scope=me`),

  toggleReaction: (messageId: string, emoji: string) =>
    apiClient.post(`/messaging/messages/${messageId}/reactions/`, { emoji }),

  searchMessages: (query: string, page = 1) =>
    apiClient.get<PaginatedData<BackendMessage>>('/messaging/messages/search/', {
      params: { q: query, page },
    }),

  getUnreadCount: () =>
    apiClient.get<{ unread_count: number }>('/messaging/unread-count/'),
}
