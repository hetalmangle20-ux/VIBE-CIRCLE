import type { User } from '../../../types/user'

export interface Reel {
  id: string
  author: User
  title: string
  caption: string
  audioTrack: string
  posterUrl: string
  duration: string
  likesCount: number
  commentsCount: number
  sharesCount: number
  isLiked: boolean
  isBookmarked: boolean
}
