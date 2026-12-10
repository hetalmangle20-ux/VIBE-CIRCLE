import type { User } from '../../../types/user'

export type NotificationType = 'like' | 'comment' | 'follow' | 'mention' | 'message'

export interface NotificationItemData {
  id: string
  type: NotificationType
  actor: User
  text: string
  preview?: string
  createdAt: string
  isRead: boolean
  targetPath: string
}
