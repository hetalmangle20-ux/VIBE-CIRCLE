import { MOCK_USERS } from '../../../services/mock/mockData'
import type { NotificationItemData } from '../types/notification.types'

export const MOCK_NOTIFICATIONS: NotificationItemData[] = [
  {
    id: 'n-1',
    type: 'like',
    actor: MOCK_USERS[0],
    text: 'liked your post about urban architecture.',
    createdAt: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    isRead: false,
    targetPath: '/profile',
  },
  {
    id: 'n-2',
    type: 'comment',
    actor: MOCK_USERS[3],
    text: 'commented on your desk setup:',
    preview: '"Clean cable management! Which monitor arm is that?"',
    createdAt: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
    isRead: false,
    targetPath: '/',
  },
  {
    id: 'n-3',
    type: 'follow',
    actor: MOCK_USERS[4],
    text: 'started following you.',
    createdAt: new Date(Date.now() - 1000 * 60 * 110).toISOString(),
    isRead: false,
    targetPath: `/profile/${MOCK_USERS[4].username}`,
  },
  {
    id: 'n-4',
    type: 'mention',
    actor: MOCK_USERS[1],
    text: 'mentioned you in a reel:',
    preview: '"Visual inspiration from @alex.rivera"',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    isRead: true,
    targetPath: '/reels',
  },
  {
    id: 'n-5',
    type: 'message',
    actor: MOCK_USERS[0],
    text: 'sent you a direct message.',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 9).toISOString(),
    isRead: true,
    targetPath: '/messages',
  },
]
