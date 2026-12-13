import { Copy, Flag, MapPin, MoreHorizontal, Pencil, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { formatRelativeTime } from '../../../utils/formatDate'
import { Avatar } from '../../ui/Avatar'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Dropdown, type DropdownItem } from '../../ui/Dropdown'
import { IconButton } from '../../ui/IconButton'
import { Modal } from '../../ui/Modal'
import { Textarea } from '../../ui/Textarea'
import { CommentSection } from '../CommentSection'
import { Hashtag } from '../Hashtag'
import { PostActions } from '../PostActions'
import { PostMedia } from '../PostMedia'
import { VerifiedBadge } from '../VerifiedBadge'
import { ReportDialog } from '../../../features/moderation/components/ReportDialog'
import type { PostCardProps } from './PostCard.types'

export function PostCard({
  post,
  onToggleLike,
  onToggleBookmark,
  onAddComment,
  onLoadComments,
  onEditPost,
  onDeletePost,
  onSharePost,
}: PostCardProps) {
  const { user, toggleFollow, isFollowing } = useAuth()
  const { showToast } = useUI()
  const [showComments, setShowComments] = useState(false)
  const [captionExpanded, setCaptionExpanded] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editCaption, setEditCaption] = useState(post.caption)
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  const isOwnPost = user?.id === post.author.id

  const menuItems: DropdownItem[] = [
    {
      id: 'copy',
      label: 'Copy post link',
      icon: <Copy className="h-3.5 w-3.5" />,
      onClick: () => {
        navigator.clipboard?.writeText(`${window.location.origin}/?post=${post.id}`).catch(() => {})
        showToast('Post link copied', { variant: 'success' })
      },
    },
    ...(!isOwnPost
      ? [
          {
            id: 'follow',
            label: isFollowing(post.author.id)
              ? `Unfollow @${post.author.username}`
              : `Follow @${post.author.username}`,
            icon: <UserPlus className="h-3.5 w-3.5" />,
            onClick: () => {
              const nowFollowing = toggleFollow(post.author.id)
              showToast(
                nowFollowing
                  ? `Following ${post.author.displayName}`
                  : `Unfollowed ${post.author.displayName}`,
                { variant: 'info' },
              )
            },
          },
          {
            id: 'report',
            label: 'Report post',
            icon: <Flag className="h-3.5 w-3.5" />,
            danger: true,
            onClick: () => setReportOpen(true),
          },
        ]
      : []),
    ...(isOwnPost && onEditPost
      ? [
          {
            id: 'edit',
            label: 'Edit post',
            icon: <Pencil className="h-3.5 w-3.5" />,
            onClick: () => {
              setEditCaption(post.caption)
              setEditOpen(true)
            },
          },
        ]
      : []),
    ...(isOwnPost && onDeletePost
      ? [
          {
            id: 'delete',
            label: 'Delete post',
            icon: <Trash2 className="h-3.5 w-3.5" />,
            danger: true,
            onClick: () => onDeletePost(post.id),
          },
        ]
      : []),
  ]

  const handleShare = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/?post=${post.id}`).catch(() => {})
    onSharePost?.(post.id)
    showToast('Link copied to clipboard', {
      description: `Shared ${post.author.displayName}'s post`,
      variant: 'success',
    })
  }

  const handleToggleComments = () => {
    const next = !showComments
    setShowComments(next)
    if (next && post.comments.length === 0) {
      onLoadComments?.(post.id)
    }
  }

  const hasLongCaption = post.caption.length > 90 || post.caption.includes('\n')

  return (
    <Card
      padding="none"
      className="space-y-3 py-3 sm:p-4 rounded-none sm:rounded-2xl border-x-0 sm:border-x animate-slide-up"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link to={`/profile/${post.author.username}`} className="shrink-0">
            <Avatar
              src={post.author.avatar}
              name={post.author.displayName}
              size="md"
              status={post.author.isOnline ? 'online' : undefined}
            />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                to={`/profile/${post.author.username}`}
                className="text-sm font-semibold text-[var(--text-primary)] hover:underline truncate"
              >
                {post.author.username}
              </Link>
              {post.author.verified && <VerifiedBadge />}
            </div>
            {post.location && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <MapPin className="h-3 w-3 text-[var(--accent-secondary)]" />
                <span>{post.location}</span>
              </p>
            )}
          </div>
        </div>

        <Dropdown
          trigger={
            <IconButton
              icon={<MoreHorizontal className="h-4 w-4" />}
              label="Post options"
              size="sm"
            />
          }
          items={menuItems}
        />
      </div>

      {/* Media (shown directly under header like Instagram) */}
      <PostMedia
        media={post.media}
        caption={post.caption}
        onDoubleLike={() => {
          if (!post.isLiked) {
            onToggleLike(post.id)
          }
        }}
      />

      {/* Actions, Caption, and Date */}
      <div className="space-y-2 px-4 sm:px-0">
        <PostActions
          likesCount={post.likesCount}
          commentsCount={post.commentsCount}
          sharesCount={post.sharesCount}
          isLiked={post.isLiked}
          isBookmarked={post.isBookmarked}
          onToggleLike={() => onToggleLike(post.id)}
          onToggleComments={handleToggleComments}
          onShare={handleShare}
          onToggleBookmark={() => onToggleBookmark(post.id)}
        />

        {/* Caption & Hashtags at bottom */}
        {(post.caption || post.hashtags.length > 0) && (
          <div
            className="space-y-1.5 select-none"
            onDoubleClick={() => {
              if (!post.isLiked) {
                onToggleLike(post.id)
              }
            }}
          >
            {post.caption && (
              <div className="text-sm text-[var(--text-primary)] leading-relaxed">
                <p className={captionExpanded ? 'whitespace-pre-line' : 'line-clamp-2'}>
                  <Link
                    to={`/profile/${post.author.username}`}
                    className="font-semibold mr-1.5 hover:underline"
                  >
                    {post.author.username}
                  </Link>
                  <span>{post.caption}</span>
                </p>
                {hasLongCaption && !captionExpanded && (
                  <button
                    type="button"
                    onClick={() => setCaptionExpanded(true)}
                    className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    ... more
                  </button>
                )}
              </div>
            )}
            {post.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {post.hashtags.map((tag) => (
                  <Hashtag key={tag} tag={tag} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Comment preview when collapsed */}
        {!showComments && post.commentsCount > 0 && (
          <button
            type="button"
            onClick={handleToggleComments}
            className="block text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            View {post.commentsCount === 1 ? '1 comment' : `all ${post.commentsCount} comments`}
          </button>
        )}

        {/* Published date at the very bottom */}
        <p className="text-[11px] text-[var(--text-muted)]">
          {formatRelativeTime(post.createdAt)}
        </p>

        {showComments && (
          <CommentSection
            comments={post.comments}
            onAddComment={(content) => onAddComment(post.id, content)}
          />
        )}
      </div>

      <Modal isOpen={editOpen} onClose={() => setEditOpen(false)} title="Edit Post" size="md">
        <div className="space-y-4">
          <Textarea
            label="Caption"
            rows={4}
            value={editCaption}
            onChange={(e) => setEditCaption(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              isLoading={isSavingEdit}
              onClick={async () => {
                if (!onEditPost || !editCaption.trim()) return
                setIsSavingEdit(true)
                try {
                  await onEditPost(post.id, editCaption.trim())
                  setEditOpen(false)
                } finally {
                  setIsSavingEdit(false)
                }
              }}
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <ReportDialog
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="post"
        targetId={post.id}
        targetLabel={`@${post.author.username}'s post`}
      />
    </Card>
  )
}
