import { Bookmark, Heart, MessageCircle, Share2 } from 'lucide-react'
import { formatCompactNumber } from '../../../utils/formatNumber'

export interface PostActionsProps {
  likesCount: number
  commentsCount: number
  sharesCount: number
  isLiked: boolean
  isBookmarked: boolean
  onToggleLike: () => void
  onToggleComments: () => void
  onShare: () => void
  onToggleBookmark: () => void
}

export function PostActions({
  likesCount,
  commentsCount,
  sharesCount,
  isLiked,
  isBookmarked,
  onToggleLike,
  onToggleComments,
  onShare,
  onToggleBookmark,
}: PostActionsProps) {
  return (
    <div className="flex items-center justify-between pt-1">
      <div className="flex items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={onToggleLike}
          aria-label={isLiked ? 'Unlike post' : 'Like post'}
          className={[
            'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
            isLiked
              ? 'text-[var(--accent-pink)] bg-[#EC4899]/10'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
          ].join(' ')}
        >
          <Heart className={`h-4 w-4 ${isLiked ? 'fill-current animate-heart-pop' : ''}`} />
          <span>{formatCompactNumber(likesCount)}</span>
        </button>

        <button
          type="button"
          onClick={onToggleComments}
          aria-label="Toggle comments"
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <MessageCircle className="h-4 w-4" />
          <span>{formatCompactNumber(commentsCount)}</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          aria-label="Share post"
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <Share2 className="h-4 w-4" />
          <span>{formatCompactNumber(sharesCount)}</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleBookmark}
        aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark post'}
        className={[
          'inline-flex items-center justify-center rounded-xl p-2 transition-colors cursor-pointer',
          isBookmarked
            ? 'text-[var(--accent-secondary)] bg-[var(--accent-violet-soft)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
        ].join(' ')}
      >
        <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
      </button>
    </div>
  )
}
