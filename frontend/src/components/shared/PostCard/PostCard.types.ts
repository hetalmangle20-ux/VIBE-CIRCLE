import type { Post } from '../../../types/post'

export interface PostCardProps {
  post: Post
  onToggleLike: (postId: string) => void
  onToggleBookmark: (postId: string) => void
  onAddComment: (postId: string, content: string) => void
  onLoadComments?: (postId: string) => void
  onEditPost?: (postId: string, caption: string) => Promise<void> | void
  onDeletePost?: (postId: string) => void
  onSharePost?: (postId: string) => void
}
