import { CURRENT_USER, MOCK_USERS } from '../../../services/mock/mockData'
import type { Conversation } from '../types/message.types'

export const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1',
    participant: MOCK_USERS[0],
    unreadCount: 2,
    messages: [
      {
        id: 'msg-1',
        senderId: MOCK_USERS[0].id,
        content: 'Hey Alex! Loved the lighting in your latest post.',
        timestamp: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
      },
      {
        id: 'msg-2',
        senderId: CURRENT_USER.id,
        content: 'Thank you Maya! Your shader exhibition preview looks unreal.',
        timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
      },
      {
        id: 'msg-3',
        senderId: MOCK_USERS[0].id,
        content: 'Would you want to collaborate on a visual loop next week?',
        timestamp: new Date(Date.now() - 1000 * 60 * 8).toISOString(),
      },
    ],
  },
  {
    id: 'conv-2',
    participant: MOCK_USERS[1],
    unreadCount: 0,
    messages: [
      {
        id: 'msg-4',
        senderId: MOCK_USERS[1].id,
        content: 'Just sent over the stems for the Berlin intro track.',
        timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
      },
    ],
  },
  {
    id: 'conv-3',
    participant: MOCK_USERS[3],
    unreadCount: 0,
    messages: [
      {
        id: 'msg-5',
        senderId: CURRENT_USER.id,
        content: 'Which monitor arm are you using on your desk?',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
      },
      {
        id: 'msg-6',
        senderId: MOCK_USERS[3].id,
        content: 'It is the Ergotron LX matte black—super sturdy.',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
      },
    ],
  },
]
