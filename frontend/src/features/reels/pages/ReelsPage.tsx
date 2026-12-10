import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Heart,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { FollowButton } from '../../../components/shared/FollowButton'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { IconButton } from '../../../components/ui/IconButton'
import { Modal } from '../../../components/ui/Modal'
import { useUI } from '../../../context/UIContext'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { MOCK_REELS } from '../data/mockReels'
import type { Reel } from '../types/reel.types'

export function ReelsPage() {
  const { showToast } = useUI()
  const [reels, setReels] = useState<Reel[]>(MOCK_REELS)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [isMuted, setIsMuted] = useState(false)
  const [commentReel, setCommentReel] = useState<Reel | null>(null)
  const [commentDraft, setCommentDraft] = useState('')

  const currentReel = reels[activeIndex]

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

  const goNext = () => setActiveIndex((prev) => (prev + 1) % reels.length)
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + reels.length) % reels.length)

  return (
    <AppLayout title="Reels">
      <PageContainer maxWidth="narrow" className="flex flex-col items-center justify-center">
        <div className="relative flex items-center gap-4 w-full justify-center">
          {/* Vertical Reel Card */}
          <div className="relative w-full max-w-[390px] aspect-[9/16] max-h-[76dvh] rounded-2xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-default)] shadow-[var(--shadow-modal)]">
            <img
              src={currentReel.posterUrl}
              alt={currentReel.title}
              className={`h-full w-full object-cover transition-transform duration-700 ${
                isPlaying ? 'scale-[1.03]' : 'scale-100'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/35" />

            {/* Top Controls */}
            <div className="absolute top-3 inset-x-3 flex items-center justify-between">
              <span className="rounded-full bg-black/50 backdrop-blur-xs px-2.5 py-1 text-[11px] font-medium text-white">
                {activeIndex + 1} / {reels.length} · {currentReel.duration}
              </span>
              <div className="flex items-center gap-1.5">
                <IconButton
                  icon={isPlaying ? <Pause className="h-4 w-4 text-white" /> : <Play className="h-4 w-4 text-white" />}
                  label={isPlaying ? 'Pause reel' : 'Play reel'}
                  onClick={() => setIsPlaying((p) => !p)}
                  className="bg-black/45 hover:bg-black/70"
                />
                <IconButton
                  icon={isMuted ? <VolumeX className="h-4 w-4 text-white" /> : <Volume2 className="h-4 w-4 text-white" />}
                  label={isMuted ? 'Unmute' : 'Mute'}
                  onClick={() => setIsMuted((m) => !m)}
                  className="bg-black/45 hover:bg-black/70"
                />
              </div>
            </div>

            {/* Right Action Rail */}
            <div className="absolute right-3 bottom-20 flex flex-col items-center gap-4">
              <button
                type="button"
                onClick={() => toggleLike(currentReel.id)}
                className="flex flex-col items-center gap-1 text-white cursor-pointer"
                aria-label="Like reel"
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-xs ${
                    currentReel.isLiked ? 'text-[var(--accent-pink)]' : 'text-white'
                  }`}
                >
                  <Heart className={`h-5 w-5 ${currentReel.isLiked ? 'fill-current' : ''}`} />
                </span>
                <span className="text-[11px] font-medium">
                  {formatCompactNumber(currentReel.likesCount)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCommentReel(currentReel)}
                className="flex flex-col items-center gap-1 text-white cursor-pointer"
                aria-label="Comment on reel"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-xs">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-medium">
                  {formatCompactNumber(currentReel.commentsCount)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleBookmark(currentReel.id)}
                className="flex flex-col items-center gap-1 text-white cursor-pointer"
                aria-label="Bookmark reel"
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-xs ${
                    currentReel.isBookmarked ? 'text-[var(--accent-secondary)]' : 'text-white'
                  }`}
                >
                  <Bookmark className={`h-5 w-5 ${currentReel.isBookmarked ? 'fill-current' : ''}`} />
                </span>
                <span className="text-[11px] font-medium">Save</span>
              </button>

              <button
                type="button"
                onClick={() => showToast('Reel link copied!', { variant: 'success' })}
                className="flex flex-col items-center gap-1 text-white cursor-pointer"
                aria-label="Share reel"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 backdrop-blur-xs">
                  <Share2 className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-medium">
                  {formatCompactNumber(currentReel.sharesCount)}
                </span>
              </button>
            </div>

            {/* Bottom Creator Info */}
            <div className="absolute bottom-4 left-4 right-16 space-y-2">
              <div className="flex items-center gap-2.5">
                <Link to={`/profile/${currentReel.author.username}`}>
                  <Avatar
                    src={currentReel.author.avatar}
                    name={currentReel.author.displayName}
                    size="sm"
                  />
                </Link>
                <Link
                  to={`/profile/${currentReel.author.username}`}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-white hover:underline"
                >
                  <span>{currentReel.author.displayName}</span>
                  {currentReel.author.verified && <VerifiedBadge />}
                </Link>
                <FollowButton
                  userId={currentReel.author.id}
                  displayName={currentReel.author.displayName}
                  size="sm"
                />
              </div>

              <p className="text-xs text-white/90 leading-relaxed line-clamp-2">
                {currentReel.caption}
              </p>

              <div className="flex items-center gap-1.5 text-[11px] text-white/75">
                <Music2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{currentReel.audioTrack}</span>
              </div>
            </div>
          </div>

          {/* Desktop Prev/Next Reel Controls */}
          <div className="hidden sm:flex flex-col gap-2">
            <IconButton
              icon={<ChevronUp className="h-5 w-5" />}
              label="Previous reel"
              variant="surface"
              size="lg"
              onClick={goPrev}
            />
            <IconButton
              icon={<ChevronDown className="h-5 w-5" />}
              label="Next reel"
              variant="surface"
              size="lg"
              onClick={goNext}
            />
          </div>
        </div>

        {/* Mobile Prev/Next Reel Controls */}
        <div className="mt-3 flex sm:hidden items-center gap-3">
          <IconButton
            icon={<ChevronUp className="h-4 w-4" />}
            label="Previous reel"
            variant="surface"
            onClick={goPrev}
          />
          <span className="text-xs text-[var(--text-secondary)]">Switch Reel</span>
          <IconButton
            icon={<ChevronDown className="h-4 w-4" />}
            label="Next reel"
            variant="surface"
            onClick={goNext}
          />
        </div>
      </PageContainer>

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
    </AppLayout>
  )
}
