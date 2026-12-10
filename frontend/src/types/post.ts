import type { ID } from './common'
import type { User } from './user'

export type PostVisibility = 'public' | 'followers' | 'private'

export interface PostMediaItem {
  id: ID
  type: 'image' | 'video'
  url: string
  alt?: string
  aspectRatio?: 'square' | 'portrait' | 'landscape'
  duration?: string
}

export interface Comment {
  id: ID
  postId: ID
  author: User
  content: string
  createdAt: string
  likesCount: number
  isLiked?: boolean
}

export interface Post {
  id: ID
  author: User
  caption: string
  hashtags: string[]
  location?: string
  media: PostMediaItem[]
  visibility: PostVisibility
  createdAt: string
  likesCount: number
  commentsCount: number
  sharesCount: number
  isLiked: boolean
  isBookmarked: boolean
  comments: Comment[]
}
