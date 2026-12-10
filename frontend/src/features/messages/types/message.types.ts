import type { User } from '../../../types/user'

export interface ChatMessage {
  id: string
  senderId: string
  content: string
  timestamp: string
}

export interface Conversation {
  id: string
  participant: User
  unreadCount: number
  messages: ChatMessage[]
}
