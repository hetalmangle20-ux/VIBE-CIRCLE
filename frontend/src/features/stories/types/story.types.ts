import type { User } from '../../../types/user'

export interface StorySlide {
  id: string
  mediaUrl: string
  caption?: string
  createdAt: string
}

export interface StoryGroup {
  id: string
  user: User
  seen: boolean
  slides: StorySlide[]
}
