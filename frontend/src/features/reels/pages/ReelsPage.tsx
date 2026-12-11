import {
  Bookmark,
  Copy,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Repeat2,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useRef, useState, type TouchEvent, type WheelEvent } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { AvatarGroup } from '../../../components/ui/AvatarGroup'
import { Dropdown } from '../../../components/ui/Dropdown'
import { IconButton } from '../../../components/ui/IconButton'
import { Modal } from '../../../components/ui/Modal'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { MOCK_USERS } from '../../../services/mock/mockData'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { MOCK_REELS } from '../data/mockReels'
import type { Reel } from '../types/reel.types'

export function ReelsPage() {
  const { isFollowing, toggleFollow } = useAuth()
  const { showToast } = useUI()
  const [reels, setReels] = useState<Reel[]>(MOCK_REELS)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [isMuted, setIsMuted] = useState(true)
  const [reposts, setReposts] = useState<Record<string, boolean>>({})
  const [commentReel, setCommentReel] = useState<Reel | null>(null)
  const [reportReel, setReportReel] = useState<Reel | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [translated, setTranslated] = useState(false)
  const [direction, setDirection] = useState<'next' | 'prev'>('next')
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null)
  const wheelLockRef = useRef(false)
  const touchStartYRef = useRef<number | null>(null)

  const currentReel = reels[activeIndex]
  const outgoingReel = outgoingIndex !== null ? reels[outgoingIndex] : null
  const activeChatAvatars = MOCK_USERS.slice(0, 3).map((u) => ({
    id: u.id,
    name: u.displayName,
    avatar: u.avatar,
  }))

  const triggerSlide = (nextIdx: number, dir: 'next' | 'prev') => {
    setOutgoingIndex(activeIndex)
    setDirection(dir)
    setActiveIndex(nextIdx)
    setTranslated(false)
    window.setTimeout(() => {
      setOutgoingIndex(null)
    }, 390)
  }

  const goNext = () => {
    triggerSlide((activeIndex + 1) % reels.length, 'next')
  }

  const goPrev = () => {
    triggerSlide((activeIndex - 1 + reels.length) % reels.length, 'prev')
  }

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (commentReel || wheelLockRef.current) return
    if (Math.abs(e.deltaY) < 24) return
    wheelLockRef.current = true
    if (e.deltaY > 0) {
      goNext()
    } else {
      goPrev()
    }
    window.setTimeout(() => {
      wheelLockRef.current = false
    }, 450)
  }

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null
  }

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || commentReel) return
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current
    const deltaY = touchStartYRef.current - endY
    touchStartYRef.current = null
    if (Math.abs(deltaY) < 40) return
    if (deltaY > 0) {
      goNext()
    } else {
      goPrev()
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (commentReel) return
      if (e.key === 'ArrowDown') goNext()
      if (e.key === 'ArrowUp') goPrev()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const toggleLike = (id: string) => {
    setReels((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, isLiked: !r.isLiked, likesCount: r.likesCount + (r.isLiked ? -1 : 1) }
          : r,
      ),
    )
  }

  const toggleBookmark = (id: string) => {
    setReels((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        const next = !r.isBookmarked
        showToast(next ? 'Reel saved' : 'Removed from saved reels', { variant: 'info' })
        return { ...r, isBookmarked: next }
      }),
    )
  }

  const toggleRepost = (id: string) => {
    setReposts((prev) => {
      const next = !prev[id]
      showToast(next ? 'Reposted to your profile' : 'Removed repost', { variant: 'info' })
      return { ...prev, [id]: next }
    })
  }

  const renderReelSlide = (reel: Reel, animClass: string, isOutgoing = false) => {
    const following = isFollowing(reel.author.id)
    return (
      <div
        key={`${reel.id}-${isOutgoing ? 'out' : 'in'}`}
        className={`flex items-end justify-center gap-4 lg:gap-6 w-full ${
          isOutgoing ? 'absolute inset-0 pointer-events-none px-4 py-4 pb-20 lg:pb-4 items-center' : ''
        } ${animClass}`}
      >
        {/* Outside Left Creator Info */}
        <div className="hidden md:flex flex-col justify-end w-60 lg:w-64 shrink-0 pb-3 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <Link to={`/profile/${reel.author.username}`} className="shrink-0">
              <Avatar src={reel.author.avatar} name={reel.author.displayName} size="sm" />
            </Link>
            <Link
              to={`/profile/${reel.author.username}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)] hover:underline truncate"
            >
              <span className="truncate">{reel.author.username}</span>
              {reel.author.verified && <VerifiedBadge />}
            </Link>
            <button
              type="button"
              onClick={() => {
                const next = toggleFollow(reel.author.id)
                showToast(
                  next
                    ? `Following ${reel.author.displayName}`
                    : `Unfollowed ${reel.author.displayName}`,
                  { variant: next ? 'success' : 'info' },
                )
              }}
              className="text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              {following ? 'Following' : 'Follow'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{reel.author.location ?? reel.audioTrack}</span>
          </div>

          <p className="text-xs text-[var(--text-primary)] leading-relaxed line-clamp-3">
            {translated ? `${reel.caption} (Translated)` : reel.caption}
          </p>

          <button
            type="button"
            onClick={() => setTranslated((t) => !t)}
            className="text-left text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)] cursor-pointer"
          >
            {translated ? 'See original' : 'See translation'}
          </button>
        </div>

        {/* Center 9:16 Video Card */}
        <div
          onClick={() => setIsPlaying((p) => !p)}
          className="relative w-full max-w-[390px] aspect-[9/16] max-h-[86dvh] rounded-xl overflow-hidden bg-black border border-[var(--border-default)] shadow-[var(--shadow-modal)] cursor-pointer select-none"
        >
          <img
            src={reel.posterUrl}
            alt={reel.title}
            className={`h-full w-full object-cover transition-transform duration-700 ${
              isPlaying ? 'scale-[1.03]' : 'scale-100 brightness-90'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />

          {!isPlaying && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/55 backdrop-blur-xs text-white">
                <Play className="h-7 w-7 fill-white ml-1" />
              </span>
            </div>
          )}

          {/* Mobile-only Bottom Creator Overlay */}
          <div
            className="md:hidden absolute bottom-4 left-4 right-14 space-y-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <Avatar src={reel.author.avatar} name={reel.author.displayName} size="sm" />
              <span className="text-xs font-semibold text-white">{reel.author.username}</span>
              <button
                type="button"
                onClick={() => toggleFollow(reel.author.id)}
                className="text-xs font-semibold text-[var(--accent-secondary)] cursor-pointer"
              >
                {following ? 'Following' : 'Follow'}
              </button>
            </div>
            <p className="text-xs text-white/90 line-clamp-2">{reel.caption}</p>
            <p className="flex items-center gap-1 text-[11px] text-white/70">
              <Music2 className="h-3 w-3" />
              <span className="truncate">{reel.audioTrack}</span>
            </p>
          </div>

          <div className="absolute bottom-3.5 right-3.5" onClick={(e) => e.stopPropagation()}>
            <IconButton
              icon={
                isMuted ? (
                  <VolumeX className="h-4 w-4 text-white" />
                ) : (
                  <Volume2 className="h-4 w-4 text-white" />
                )
              }
              label={isMuted ? 'Unmute' : 'Mute'}
              onClick={() => setIsMuted((m) => !m)}
              className="rounded-full bg-black/55 hover:bg-black/75"
            />
          </div>

          {isPlaying && (
            <span className="sr-only">
              <Pause className="h-4 w-4" />
            </span>
          )}
        </div>

        {/* Outside Right Action Column */}
        <div className="md:w-60 lg:w-64 shrink-0 flex justify-start">
          <div className="flex flex-col items-center gap-3.5 pb-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleLike(reel.id)}
              className="flex flex-col items-center gap-1 cursor-pointer"
              aria-label="Like reel"
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--bg-hover)] transition-colors ${
                  reel.isLiked ? 'text-[var(--accent-pink)]' : 'text-[var(--text-primary)]'
                }`}
              >
                <Heart className={`h-6 w-6 ${reel.isLiked ? 'fill-current' : ''}`} />
              </span>
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {formatCompactNumber(reel.likesCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCommentReel(reel)}
              className="flex flex-col items-center gap-1 cursor-pointer"
              aria-label="Comment on reel"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-hover)]">
                <MessageCircle className="h-6 w-6" />
              </span>
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {formatCompactNumber(reel.commentsCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleRepost(reel.id)}
              className="flex flex-col items-center gap-1 cursor-pointer"
              aria-label="Repost reel"
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--bg-hover)] ${
                  reposts[reel.id] ? 'text-[var(--color-success)]' : 'text-[var(--text-primary)]'
                }`}
              >
                <Repeat2 className="h-6 w-6" />
              </span>
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {reposts[reel.id] ? 296 : 295}
              </span>
            </button>

            <button
              type="button"
              onClick={() => showToast('Reel link copied!', { variant: 'success' })}
              className="flex flex-col items-center gap-1 cursor-pointer"
              aria-label="Share reel"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-hover)]">
                <Send className="h-6 w-6" />
              </span>
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {formatCompactNumber(reel.sharesCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleBookmark(reel.id)}
              className="flex flex-col items-center gap-1 cursor-pointer"
              aria-label="Bookmark reel"
            >
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--bg-hover)] ${
                  reel.isBookmarked ? 'text-[var(--accent-secondary)]' : 'text-[var(--text-primary)]'
                }`}
              >
                <Bookmark className={`h-6 w-6 ${reel.isBookmarked ? 'fill-current' : ''}`} />
              </span>
            </button>

            <Dropdown
              trigger={
                <IconButton
                  icon={<MoreHorizontal className="h-5 w-5" />}
                  label="More options"
                />
              }
              items={[
                {
                  id: 'copy-reel',
                  label: 'Copy reel link',
                  icon: <Copy className="h-3.5 w-3.5" />,
                  onClick: () => showToast('Reel link copied!', { variant: 'success' }),
                },
                {
                  id: 'report-reel',
                  label: 'Report reel',
                  icon: <Flag className="h-3.5 w-3.5" />,
                  danger: true,
                  onClick: () => setReportReel(reel),
                },
              ]}
            />

            <Link
              to={`/profile/${reel.author.username}`}
              className="rounded-lg overflow-hidden border border-[var(--border-default)]"
            >
              <img
                src={reel.author.avatar}
                alt={reel.author.displayName}
                className="h-7 w-7 object-cover"
              />
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <AppLayout title="Reels" hideDesktopHeader>
      <div
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative flex min-h-[calc(100dvh-8rem)] lg:h-dvh w-full items-center justify-center px-4 py-4 pb-20 lg:pb-4 overflow-hidden"
      >
        {outgoingReel &&
          renderReelSlide(
            outgoingReel,
            direction === 'next' ? 'animate-reel-out-next' : 'animate-reel-out-prev',
            true,
          )}
        {renderReelSlide(
          currentReel,
          outgoingReel
            ? direction === 'next'
              ? 'animate-reel-in-next'
              : 'animate-reel-in-prev'
            : '',
          false,
        )}

        {/* Bottom-Right Floating Messages Pill */}
        <Link
          to="/messages"
          className="hidden lg:inline-flex items-center gap-3 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-2.5 shadow-[var(--shadow-dropdown)] hover:border-[var(--accent-violet)]/50 transition-all absolute bottom-5 right-6"
        >
          <Send className="h-4 w-4 text-[var(--text-primary)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">Messages</span>
          <AvatarGroup users={activeChatAvatars} max={3} size="xs" />
        </Link>
      </div>

      <Modal
        isOpen={Boolean(commentReel)}
        onClose={() => setCommentReel(null)}
        title={`Comments · ${commentReel?.title ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!commentDraft.trim() || !commentReel) return
            setReels((prev) =>
              prev.map((r) =>
                r.id === commentReel.id ? { ...r, commentsCount: r.commentsCount + 1 } : r,
              ),
            )
            setCommentDraft('')
            setCommentReel(null)
            showToast('Comment posted to reel', { variant: 'success' })
          }}
          className="space-y-3"
        >
          <p className="text-xs text-[var(--text-secondary)]">
            Join the conversation with {commentReel?.author.displayName} and{' '}
            {commentReel?.commentsCount} others.
          </p>
          <input
            type="text"
            value={commentDraft}
            onChange={(e) => setCommentDraft(e.target.value)}
            placeholder="Write a comment..."
            className="h-10 w-full rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-violet)]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl vc-gradient-bg px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Post Comment
            </button>
          </div>
        </form>
      </Modal>

      <ReportDialog
        isOpen={Boolean(reportReel)}
        onClose={() => setReportReel(null)}
        targetType="reel"
        targetId={reportReel?.id ?? ''}
        targetLabel={reportReel ? `@${reportReel.author.username}'s reel` : undefined}
      />
    </AppLayout>
  )
}
