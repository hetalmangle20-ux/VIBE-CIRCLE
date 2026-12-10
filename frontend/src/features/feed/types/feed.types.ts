import type { Post, PostVisibility } from '../../../types/post'

export type FeedTab = 'for-you' | 'following'

export interface CreatePostPayload {
  caption: string
  hashtags: string[]
  location?: string
  mediaUrl?: string
  mediaType?: 'image' | 'video'
  visibility: PostVisibility
}

export interface FeedState {
  posts: Post[]
  isLoading: boolean
  error: string | null
}
