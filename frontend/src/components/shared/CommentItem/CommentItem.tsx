import { Link } from 'react-router-dom'
import type { Comment } from '../../../types/post'
import { formatRelativeTime } from '../../../utils/formatDate'
import { Avatar } from '../../ui/Avatar'
import { VerifiedBadge } from '../VerifiedBadge'

export interface CommentItemProps {
  comment: Comment
}

export function CommentItem({ comment }: CommentItemProps) {
  return (
    <div className="flex items-start gap-2.5">
      <Link to={`/profile/${comment.author.username}`} className="shrink-0 mt-0.5">
        <Avatar src={comment.author.avatar} name={comment.author.displayName} size="sm" />
      </Link>
      <div className="flex-1 min-w-0 rounded-xl bg-[var(--bg-elevated)] px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={`/profile/${comment.author.username}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)] hover:underline truncate"
          >
            <span>{comment.author.displayName}</span>
            {comment.author.verified && <VerifiedBadge />}
          </Link>
          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
            {formatRelativeTime(comment.createdAt)}
          </span>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed break-words">
          {comment.content}
        </p>
      </div>
    </div>
  )
}
