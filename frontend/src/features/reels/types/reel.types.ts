import type { User } from '../../../types/user'

export interface Reel {
  id: string
  author: User
  title: string
  caption: string
  audioTrack: string
  posterUrl: string
  videoUrl?: string
  thumbnail?: string
  duration: string
  likesCount: number
  commentsCount: number
  sharesCount: number
  viewsCount?: number
  hashtags?: string[]
  isLiked: boolean
  isBookmarked: boolean
  createdAt?: string
}
