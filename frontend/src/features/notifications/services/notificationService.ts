import { apiClient, type PaginatedData } from '../../../services/api/apiClient'

export interface NotificationActor {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_verified?: boolean
}

export interface BackendNotification {
  id: string
  notification_type: string
  category: string
  actor: NotificationActor | null
  target_type: string
  target_id: string | null
  text: string
  preview: string
  target_path: string
  is_read: boolean
  read_at: string | null
  created_at: string
}

export interface NotificationPreferences {
  likes: boolean
  comments: boolean
  mentions: boolean
  follows: boolean
  messages: boolean
  communities: boolean
  email_digest: boolean
  updated_at: string
}

export const notificationService = {
  listNotifications: (params: { filter?: 'all' | 'unread' | 'likes' | 'comments' | 'follows'; page?: number } = {}) =>
    apiClient.get<PaginatedData<BackendNotification>>('/notifications/', {
      params: {
        filter: params.filter && params.filter !== 'all' ? params.filter : undefined,
        page: params.page ?? 1,
      },
    }),

  getUnreadCount: () =>
    apiClient.get<{ unread_count: number }>('/notifications/unread-count/'),

  markRead: (id: string) =>
    apiClient.post(`/notifications/${id}/read/`, {}),

  markAllRead: () =>
    apiClient.post('/notifications/read-all/', {}),

  deleteNotification: (id: string) =>
    apiClient.delete(`/notifications/${id}/`),

  getPreferences: () =>
    apiClient.get<NotificationPreferences>('/notifications/preferences/'),

  updatePreferences: (payload: Partial<Omit<NotificationPreferences, 'updated_at'>>) =>
    apiClient.patch<NotificationPreferences>('/notifications/preferences/', payload),
}
