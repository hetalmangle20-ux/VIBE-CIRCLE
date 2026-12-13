import {
  Bookmark,
  Copy,
  Film,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent, type TouchEvent, type WheelEvent } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { Dropdown } from '../../../components/ui/Dropdown'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { IconButton } from '../../../components/ui/IconButton'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Spinner } from '../../../components/ui/Spinner'
import { Textarea } from '../../../components/ui/Textarea'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import { reelService, type BackendReelComment } from '../services/reelService'
import type { Reel } from '../types/reel.types'

export function ReelsPage() {
  const { user, isAuthenticated, isFollowing, toggleFollow } = useAuth()
  const { showToast } = useUI()
  const [reels, setReels] = useState<Reel[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeIndex, setActiveIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(true)
  const [isMuted, setIsMuted] = useState(true)
  const [commentReel, setCommentReel] = useState<Reel | null>(null)
  const [comments, setComments] = useState<BackendReelComment[]>([])
  const [reportReel, setReportReel] = useState<Reel | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [direction, setDirection] = useState<'next' | 'prev'>('next')
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null)
  const [hasSlid, setHasSlid] = useState(false)
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null)
  const [isCaptionExpanded, setIsCaptionExpanded] = useState(false)

  const [uploadOpen, setUploadOpen] = useState(false)
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadCaption, setUploadCaption] = useState('')
  const [isUploading, setIsUploading] = useState(false)

  const wheelLockRef = useRef(false)
  const touchStartYRef = useRef<number | null>(null)
  const lastTapRef = useRef<number>(0)
  const singleTapTimerRef = useRef<number | null>(null)
  const heartBurstTimerRef = useRef<number | null>(null)

  const loadReels = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await reelService.getFeed()
      setReels(res.reels)
      setNextCursor(res.nextCursor)
      setHasMore(res.hasMore)
      setActiveIndex(0)
    } catch {
      setError('Unable to load reels feed.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadReels()
  }, [loadReels])

  const currentReel = reels[activeIndex]
  const currentReelId = currentReel?.id
  const outgoingReel = outgoingIndex !== null ? reels[outgoingIndex] : null

  useEffect(() => {
    setIsCaptionExpanded(false)
    if (currentReelId) {
      void reelService.recordView(currentReelId).catch(() => {})
    }
  }, [currentReelId])

  const triggerSlide = useCallback(
    (nextIdx: number, dir: 'next' | 'prev') => {
      if (reels.length === 0) return
      setHasSlid(true)
      setOutgoingIndex(activeIndex)
      setDirection(dir)
      setActiveIndex(nextIdx)
      window.setTimeout(() => setOutgoingIndex(null), 390)

      if (hasMore && nextCursor && nextIdx >= reels.length - 2) {
        void reelService.getFeed({ cursor: nextCursor }).then((res) => {
          setReels((prev) => {
            const seen = new Set(prev.map((r) => r.id))
            return [...prev, ...res.reels.filter((r) => !seen.has(r.id))]
          })
          setNextCursor(res.nextCursor)
          setHasMore(res.hasMore)
        })
      }
    },
    [activeIndex, reels.length, hasMore, nextCursor],
  )

  const goNext = useCallback(() => {
    if (reels.length <= 1) return
    triggerSlide((activeIndex + 1) % reels.length, 'next')
  }, [activeIndex, reels.length, triggerSlide])

  const goPrev = useCallback(() => {
    if (reels.length <= 1) return
    triggerSlide((activeIndex - 1 + reels.length) % reels.length, 'prev')
  }, [activeIndex, reels.length, triggerSlide])

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (commentReel || wheelLockRef.current) return
    if (Math.abs(e.deltaY) < 24) return
    wheelLockRef.current = true
    if (e.deltaY > 0) goNext()
    else goPrev()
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
    if (deltaY > 0) goNext()
    else goPrev()
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (commentReel || uploadOpen || reportReel) return
      if (e.key === 'ArrowDown') goNext()
      if (e.key === 'ArrowUp') goPrev()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commentReel, uploadOpen, reportReel, goNext, goPrev])

  const handleToggleLike = async (reel: Reel) => {
    const wasLiked = reel.isLiked
    setReels((prev) =>
      prev.map((r) =>
        r.id === reel.id
          ? { ...r, isLiked: !wasLiked, likesCount: Math.max(0, r.likesCount + (wasLiked ? -1 : 1)) }
          : r,
      ),
    )
    try {
      await reelService.toggleLike(reel.id, wasLiked)
    } catch {
      showToast('Sign in to like reels', { variant: 'error' })
    }
  }

  const handleDoubleTapLike = (reel: Reel) => {
    setHeartBurstId(reel.id)
    if (heartBurstTimerRef.current) {
      window.clearTimeout(heartBurstTimerRef.current)
    }
    heartBurstTimerRef.current = window.setTimeout(() => {
      setHeartBurstId(null)
    }, 700)

    if (!reel.isLiked) {
      void handleToggleLike(reel)
    }
  }

  const handleVideoTap = (reel: Reel) => {
    const now = Date.now()
    if (now - lastTapRef.current < 260) {
      lastTapRef.current = 0
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current)
        singleTapTimerRef.current = null
      }
      handleDoubleTapLike(reel)
      return
    }
    lastTapRef.current = now
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null
      setIsPlaying((p) => !p)
    }, 260)
  }

  const handleToggleBookmark = async (reel: Reel) => {
    const wasSaved = reel.isBookmarked
    setReels((prev) =>
      prev.map((r) => (r.id === reel.id ? { ...r, isBookmarked: !wasSaved } : r)),
    )
    try {
      await reelService.toggleSave(reel.id, wasSaved)
      showToast(!wasSaved ? 'Saved to bookmarks' : 'Removed from bookmarks', { variant: 'info' })
    } catch {
      showToast('Sign in to save reels', { variant: 'error' })
    }
  }

  const openComments = async (reel: Reel) => {
    setCommentReel(reel)
    try {
      const res = await reelService.getComments(reel.id)
      setComments(res.results ?? [])
    } catch {
      setComments([])
    }
  }

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault()
    if (!commentReel || !commentDraft.trim()) return
    try {
      const created = await reelService.addComment(commentReel.id, commentDraft.trim())
      setComments((prev) => [created, ...prev])
      setReels((prev) =>
        prev.map((r) =>
          r.id === commentReel.id ? { ...r, commentsCount: r.commentsCount + 1 } : r,
        ),
      )
      setCommentDraft('')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post comment.', {
        variant: 'error',
      })
    }
  }

  const handleUploadReel = async (e: FormEvent) => {
    e.preventDefault()
    if (!videoFile || isUploading) return
    setIsUploading(true)
    try {
      const created = await reelService.uploadReel({
        videoFile,
        title: uploadTitle.trim() || undefined,
        caption: uploadCaption.trim() || undefined,
      })
      setReels((prev) => [created, ...prev])
      setActiveIndex(0)
      setUploadOpen(false)
      setVideoFile(null)
      setUploadTitle('')
      setUploadCaption('')
      showToast('Reel uploaded!', { variant: 'success' })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to upload reel.', {
        variant: 'error',
      })
    } finally {
      setIsUploading(false)
    }
  }

  const renderReelPlayer = (reel: Reel) => {
    const following = isFollowing(reel.author.id)
    const isOwn = user?.id === reel.author.id

    return (
      <div className="relative flex items-end justify-center md:gap-4 h-full w-full md:w-auto md:max-h-[820px]">
        {/* Left: Reel details & caption (desktop, bottom-aligned) */}
        <div className="hidden lg:flex flex-col justify-end h-full w-64 py-2 shrink-0 text-left">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <Link to={`/profile/${reel.author.username}`}>
                <Avatar src={reel.author.avatar} name={reel.author.displayName} size="md" />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Link
                    to={`/profile/${reel.author.username}`}
                    className="text-sm font-semibold text-[var(--text-primary)] hover:underline truncate"
                  >
                    {reel.author.username}
                  </Link>
                  {reel.author.verified && <VerifiedBadge />}
                </div>
                {reel.author.location && (
                  <p className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                    <MapPin className="h-3 w-3" />
                    <span>{reel.author.location}</span>
                  </p>
                )}
              </div>
            </div>
            {reel.title && (
              <h2 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                {reel.title}
              </h2>
            )}
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{reel.caption}</p>
            {reel.audioTrack && (
              <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Music2 className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                <span className="truncate">{reel.audioTrack}</span>
              </p>
            )}
          </div>
        </div>

        {/* Center: Reel video player (full-screen on mobile, phone card on desktop) */}
        <div
          onClick={() => handleVideoTap(reel)}
          className="relative h-full w-full md:w-[390px] lg:w-[410px] md:rounded-2xl overflow-hidden bg-black md:border md:border-[var(--border-default)] md:shadow-[var(--shadow-modal)] cursor-pointer select-none"
        >
          {reel.videoUrl ? (
            <video
              src={reel.videoUrl}
              poster={reel.thumbnail || undefined}
              autoPlay={isPlaying}
              loop
              muted={isMuted}
              playsInline
              className="h-full w-full object-cover"
            />
          ) : (
            <img
              src={reel.thumbnail}
              alt={reel.title}
              className="h-full w-full object-cover"
            />
          )}

          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/55 to-transparent pointer-events-none md:hidden" />
          <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />

          {/* Mobile top-left + Create button */}
          <Link
            to="/create"
            aria-label="Create reel"
            onClick={(e) => e.stopPropagation()}
            className="md:hidden absolute top-4 left-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 backdrop-blur-xs text-white hover:bg-black/60"
          >
            <Plus className="h-5 w-5" />
          </Link>

          {heartBurstId === reel.id && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Heart className="h-24 w-24 text-[var(--accent-pink)] fill-current drop-shadow-xl animate-double-tap-heart" />
            </div>
          )}

          {!isPlaying && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/25">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/55 backdrop-blur-xs text-white">
                <Play className="h-7 w-7 fill-white ml-1" />
              </span>
            </div>
          )}

          {/* Mobile bottom-left creator & 1-line expandable caption */}
          <div
            className="md:hidden absolute bottom-22 left-4 right-16 z-20 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <Link to={`/profile/${reel.author.username}`} className="flex items-center gap-2 min-w-0">
                <Avatar src={reel.author.avatar} name={reel.author.displayName} size="sm" />
                <span className="text-sm font-semibold text-white truncate drop-shadow">
                  {reel.author.username}
                </span>
              </Link>
              {!isOwn && (
                <button
                  type="button"
                  onClick={() => toggleFollow(reel.author.id)}
                  className="rounded-lg border border-white/60 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-xs cursor-pointer"
                >
                  {following ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            {(reel.caption || reel.title) && (
              <button
                type="button"
                onClick={() => setIsCaptionExpanded((prev) => !prev)}
                className={`block w-full text-left cursor-pointer ${
                  isCaptionExpanded ? 'rounded-xl bg-black/60 p-2.5 backdrop-blur-xs' : ''
                }`}
              >
                {isCaptionExpanded && reel.title && (
                  <p className="text-xs font-semibold text-white mb-1">{reel.title}</p>
                )}
                <p
                  className={`text-xs text-white/95 leading-relaxed drop-shadow ${
                    isCaptionExpanded ? '' : 'line-clamp-1'
                  }`}
                >
                  {reel.caption || reel.title}
                </p>
                {isCaptionExpanded && reel.audioTrack && (
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] text-white/80">
                    <Music2 className="h-3 w-3 shrink-0" />
                    <span className="truncate">{reel.audioTrack}</span>
                  </p>
                )}
              </button>
            )}
          </div>

          <div
            className="absolute top-4 right-4 md:top-auto md:bottom-3.5 md:right-3.5 z-20"
            onClick={(e) => e.stopPropagation()}
          >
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

        {/* Right-side stats & actions (overlaid on mobile, beside player on desktop) */}
        <div className="absolute right-3 bottom-22 z-20 flex flex-col items-center gap-3.5 shrink-0 text-white md:static md:z-auto md:pb-2 md:gap-4 md:text-[var(--text-primary)]">
          <button
            type="button"
            onClick={() => void handleToggleLike(reel)}
            className="flex flex-col items-center gap-1 cursor-pointer"
            aria-label="Like reel"
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors md:hover:bg-[var(--bg-hover)] ${
                reel.isLiked ? 'text-[var(--accent-pink)]' : 'text-white md:text-[var(--text-primary)]'
              }`}
            >
              <Heart className={`h-6 w-6 drop-shadow md:drop-shadow-none ${reel.isLiked ? 'fill-current' : ''}`} />
            </span>
            <span className="text-[11px] font-semibold text-white drop-shadow md:font-medium md:text-[var(--text-secondary)] md:drop-shadow-none">
              {formatCompactNumber(reel.likesCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void openComments(reel)}
            className="flex flex-col items-center gap-1 cursor-pointer"
            aria-label="Comment on reel"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full text-white md:text-[var(--text-primary)] md:hover:bg-[var(--bg-hover)]">
              <MessageCircle className="h-6 w-6 drop-shadow md:drop-shadow-none" />
            </span>
            <span className="text-[11px] font-semibold text-white drop-shadow md:font-medium md:text-[var(--text-secondary)] md:drop-shadow-none">
              {formatCompactNumber(reel.commentsCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              void reelService.shareReel(reel.id).catch(() => {})
              showToast('Reel link copied!', { variant: 'success' })
            }}
            className="flex flex-col items-center gap-1 cursor-pointer"
            aria-label="Share reel"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full text-white md:text-[var(--text-primary)] md:hover:bg-[var(--bg-hover)]">
              <Send className="h-6 w-6 drop-shadow md:drop-shadow-none" />
            </span>
            <span className="text-[11px] font-semibold text-white drop-shadow md:font-medium md:text-[var(--text-secondary)] md:drop-shadow-none">
              {formatCompactNumber(reel.sharesCount)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleToggleBookmark(reel)}
            className="flex flex-col items-center gap-1 cursor-pointer"
            aria-label="Bookmark reel"
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full md:hover:bg-[var(--bg-hover)] ${
                reel.isBookmarked ? 'text-[var(--accent-secondary)]' : 'text-white md:text-[var(--text-primary)]'
              }`}
            >
              <Bookmark className={`h-6 w-6 drop-shadow md:drop-shadow-none ${reel.isBookmarked ? 'fill-current' : ''}`} />
            </span>
          </button>

          <Dropdown
            trigger={<IconButton icon={<MoreHorizontal className="h-5 w-5" />} label="More options" />}
            items={[
              {
                id: 'copy-reel',
                label: 'Copy reel link',
                icon: <Copy className="h-3.5 w-3.5" />,
                onClick: () => showToast('Reel link copied!', { variant: 'success' }),
              },
              ...(isOwn
                ? [
                    {
                      id: 'delete-reel',
                      label: 'Delete reel',
                      icon: <Trash2 className="h-3.5 w-3.5" />,
                      danger: true,
                      onClick: () => {
                        void reelService.deleteReel(reel.id).then(() => {
                          setReels((prev) => prev.filter((r) => r.id !== reel.id))
                          setActiveIndex(0)
                          showToast('Reel deleted', { variant: 'info' })
                        })
                      },
                    },
                  ]
                : [
                    {
                      id: 'report-reel',
                      label: 'Report reel',
                      icon: <Flag className="h-3.5 w-3.5" />,
                      danger: true,
                      onClick: () => setReportReel(reel),
                    },
                  ]),
            ]}
          />
        </div>
      </div>
    )
  }

  return (
    <AppLayout title="Reels" hideDesktopHeader hideMobileHeader>
      <div
        className="relative h-[100dvh] lg:h-[calc(100dvh-2rem)] flex items-center justify-center overflow-hidden p-0 md:px-2 md:py-2"
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {isLoading ? (
          <Spinner size="lg" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadReels()} />
        ) : !currentReel ? (
          <EmptyState
            icon={<Film className="h-6 w-6" />}
            title="No reels available"
            description="Upload a short vertical video to get started."
            actionLabel={isAuthenticated ? 'Upload Reel' : undefined}
            onAction={isAuthenticated ? () => setUploadOpen(true) : undefined}
          />
        ) : (
          <div className="relative h-full w-full flex items-center justify-center">
            {outgoingReel && (
              <div
                key={`out-${outgoingReel.id}`}
                className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
                  direction === 'next' ? 'animate-reel-out-next' : 'animate-reel-out-prev'
                }`}
              >
                {renderReelPlayer(outgoingReel)}
              </div>
            )}
            <div
              key={`in-${currentReel.id}`}
              className={`h-full flex items-center justify-center ${
                hasSlid
                  ? direction === 'next'
                    ? 'animate-reel-in-next'
                    : 'animate-reel-in-prev'
                  : ''
              }`}
            >
              {renderReelPlayer(currentReel)}
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(commentReel)}
        onClose={() => setCommentReel(null)}
        title={commentReel ? `Comments (${commentReel.commentsCount})` : 'Comments'}
      >
        <div className="space-y-4">
          <div className="max-h-64 overflow-y-auto space-y-2.5">
            {comments.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No comments yet.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="rounded-xl bg-[var(--bg-elevated)] p-2.5 text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">
                    @{c.author.username}
                  </span>{' '}
                  <span className="text-[var(--text-secondary)]">{c.content}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleAddComment} className="flex gap-2">
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder="Write a comment..."
              className="h-9 flex-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-xs text-[var(--text-primary)]"
            />
            <Button type="submit" size="sm">
              Post
            </Button>
          </form>
        </div>
      </Modal>

      <Modal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Reel">
        <form onSubmit={handleUploadReel} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Video File (MP4/MOV/WebM)
            </label>
            <input
              type="file"
              accept="video/*"
              onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[var(--text-secondary)]"
            />
          </div>
          <Input
            label="Title"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
          />
          <Textarea
            label="Caption"
            rows={3}
            value={uploadCaption}
            onChange={(e) => setUploadCaption(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setUploadOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!videoFile} isLoading={isUploading}>
              Publish Reel
            </Button>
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
