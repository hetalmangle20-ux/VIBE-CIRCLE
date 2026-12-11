import { Flag } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { ReportDialog } from '../../../features/moderation/components/ReportDialog'
import type { Comment } from '../../../types/post'
import { formatRelativeTime } from '../../../utils/formatDate'
import { Avatar } from '../../ui/Avatar'
import { IconButton } from '../../ui/IconButton'
import { VerifiedBadge } from '../VerifiedBadge'

export interface CommentItemProps {
  comment: Comment
}

export function CommentItem({ comment }: CommentItemProps) {
  const { user } = useAuth()
  const [reportOpen, setReportOpen] = useState(false)
  const isOwnComment = user?.id === comment.author.id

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
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[11px] text-[var(--text-muted)]">
              {formatRelativeTime(comment.createdAt)}
            </span>
            {!isOwnComment && (
              <IconButton
                icon={<Flag className="h-3 w-3" />}
                label="Report comment"
                size="sm"
                onClick={() => setReportOpen(true)}
              />
            )}
          </div>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed break-words">
          {comment.content}
        </p>
      </div>

      <ReportDialog
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="post_comment"
        targetId={comment.id}
        targetLabel={`@${comment.author.username}'s comment`}
      />
    </div>
  )
}
