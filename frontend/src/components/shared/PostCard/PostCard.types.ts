import type { Post } from '../../../types/post'

export interface PostCardProps {
  post: Post
  onToggleLike: (postId: string) => void
  onToggleBookmark: (postId: string) => void
  onAddComment: (postId: string, content: string) => void
  onDeletePost?: (postId: string) => void
}
