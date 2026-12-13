import { Film, Heart, Music2, Volume2, VolumeX } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PostActions } from '../../../components/shared/PostActions'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Card } from '../../../components/ui/Card'
import { IconButton } from '../../../components/ui/IconButton'
import { useUI } from '../../../context/UIContext'
import { formatRelativeTime } from '../../../utils/formatDate'
import type { Reel } from '../../reels/types/reel.types'

interface HomeReelCardProps {
  reel: Reel
  onToggleLike: (reel: Reel) => void
  onToggleBookmark: (reel: Reel) => void
  onShare: (reel: Reel) => void
}

export function HomeReelCard({
  reel,
  onToggleLike,
  onToggleBookmark,
  onShare,
}: HomeReelCardProps) {
  const { showToast } = useUI()
  const [isMuted, setIsMuted] = useState(true)
  const [showHeartBurst, setShowHeartBurst] = useState(false)
  const [captionExpanded, setCaptionExpanded] = useState(false)
  const lastTapRef = useRef<number>(0)
  const burstTimerRef = useRef<number | null>(null)

  const handleTap = () => {
    const now = Date.now()
    if (now - lastTapRef.current < 260) {
      lastTapRef.current = 0
      setShowHeartBurst(true)
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current)
      burstTimerRef.current = window.setTimeout(() => setShowHeartBurst(false), 700)
      if (!reel.isLiked) {
        onToggleLike(reel)
      }
      return
    }
    lastTapRef.current = now
  }

  const captionText = reel.caption || reel.title
  const hasLongCaption = Boolean(captionText && (captionText.length > 85 || captionText.includes('\n')))

  return (
    <Card
      padding="none"
      className="space-y-3 py-3 sm:p-4 rounded-none sm:rounded-2xl border-x-0 sm:border-x animate-slide-up"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link to={`/profile/${reel.author.username}`} className="shrink-0">
            <Avatar src={reel.author.avatar} name={reel.author.displayName} size="md" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                to={`/profile/${reel.author.username}`}
                className="text-sm font-semibold text-[var(--text-primary)] hover:underline truncate"
              >
                {reel.author.username}
              </Link>
              {reel.author.verified && <VerifiedBadge />}
            </div>
            {reel.audioTrack && (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <Music2 className="h-3 w-3 text-[var(--accent-secondary)] shrink-0" />
                <span className="truncate">{reel.audioTrack}</span>
              </p>
            )}
          </div>
        </div>
        <Link
          to="/reels"
          className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
        >
          <Film className="h-3 w-3 text-[var(--accent-secondary)]" />
          <span>Reel</span>
        </Link>
      </div>

      {/* Video Media (full-width on mobile like Instagram) */}
      <div
        onClick={handleTap}
        className="relative overflow-hidden rounded-none sm:rounded-xl border-y sm:border border-[var(--border-default)] bg-black cursor-pointer select-none"
      >
        {reel.videoUrl ? (
          <video
            src={reel.videoUrl}
            poster={reel.thumbnail || undefined}
            autoPlay
            loop
            muted={isMuted}
            playsInline
            className="w-full max-h-[560px] object-cover"
          />
        ) : (
          <img
            src={reel.thumbnail}
            alt={reel.title || 'Reel'}
            className="w-full max-h-[560px] object-cover"
          />
        )}

        {showHeartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Heart className="h-20 w-20 text-[var(--accent-pink)] fill-current drop-shadow-xl animate-double-tap-heart" />
          </div>
        )}

        <div className="absolute bottom-3 right-3" onClick={(e) => e.stopPropagation()}>
          <IconButton
            icon={
              isMuted ? (
                <VolumeX className="h-4 w-4 text-white" />
              ) : (
                <Volume2 className="h-4 w-4 text-white" />
              )
            }
            label={isMuted ? 'Unmute reel' : 'Mute reel'}
            onClick={() => setIsMuted((m) => !m)}
            className="rounded-full bg-black/60 hover:bg-black/80"
          />
        </div>
      </div>

      {/* Actions, Caption, and Published Date at Bottom */}
      <div className="space-y-2 px-4 sm:px-0">
        <PostActions
          likesCount={reel.likesCount}
          commentsCount={reel.commentsCount}
          sharesCount={reel.sharesCount}
          isLiked={reel.isLiked}
          isBookmarked={reel.isBookmarked}
          onToggleLike={() => onToggleLike(reel)}
          onToggleComments={() => {
            showToast('Open Reels to view comments', { variant: 'info' })
          }}
          onShare={() => {
            navigator.clipboard?.writeText(`${window.location.origin}/reels`).catch(() => {})
            onShare(reel)
            showToast('Reel link copied!', { variant: 'success' })
          }}
          onToggleBookmark={() => onToggleBookmark(reel)}
        />

        {captionText && (
          <div className="text-sm text-[var(--text-primary)] leading-relaxed">
            <p className={captionExpanded ? 'whitespace-pre-line' : 'line-clamp-2'}>
              <Link
                to={`/profile/${reel.author.username}`}
                className="font-semibold mr-1.5 hover:underline"
              >
                {reel.author.username}
              </Link>
              <span>{captionText}</span>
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

        {reel.createdAt && (
          <p className="text-[11px] text-[var(--text-muted)]">
            {formatRelativeTime(reel.createdAt)}
          </p>
        )}
      </div>
    </Card>
  )
}
