import { Flag, Send, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type TouchEvent } from 'react'
import { Avatar } from '../../../components/ui/Avatar'
import { IconButton } from '../../../components/ui/IconButton'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { formatRelativeTime } from '../../../utils/formatDate'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import { storyService } from '../services/storyService'
import type { StoryGroup } from '../types/story.types'

interface StoryViewerProps {
  stories: StoryGroup[]
  initialGroupIndex: number
  onClose: () => void
  onMarkSeen: (storyId: string) => void
  onDeleted?: () => void
}

const STORY_REACTIONS = ['🔥', '💜', '🙌', '😍']

export function StoryViewer({
  stories,
  initialGroupIndex,
  onClose,
  onMarkSeen,
  onDeleted,
}: StoryViewerProps) {
  const { user, isAuthenticated } = useAuth()
  const { showToast } = useUI()
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex)
  const [slideIndex, setSlideIndex] = useState(0)
  const [direction, setDirection] = useState<'next' | 'prev'>('next')
  const [outgoingSlide, setOutgoingSlide] = useState<{ key: string; url: string } | null>(null)
  const [replyText, setReplyText] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const touchStartXRef = useRef<number | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const activeBarRef = useRef<HTMLDivElement | null>(null)
  const goNextRef = useRef<() => void>(() => {})
  const viewedSlideIdsRef = useRef<Set<string>>(new Set())
  const onMarkSeenRef = useRef(onMarkSeen)
  onMarkSeenRef.current = onMarkSeen

  const currentGroup = stories[groupIndex]
  const currentSlide = currentGroup?.slides[slideIndex]
  const currentGroupId = currentGroup?.id
  const currentSlideId = currentSlide?.id
  const isOwnStory = Boolean(user && currentGroup && user.id === currentGroup.user.id)

  useEffect(() => {
    if (currentGroupId) {
      onMarkSeenRef.current(currentGroupId)
    }
    if (currentSlideId && isAuthenticated && !viewedSlideIdsRef.current.has(currentSlideId)) {
      viewedSlideIdsRef.current.add(currentSlideId)
      void storyService.markStoryViewed(currentSlideId).catch(() => {})
    }
  }, [currentGroupId, currentSlideId, isAuthenticated])

  const transitionTo = (nextGroupIdx: number, nextSlideIdx: number, dir: 'next' | 'prev') => {
    if (currentGroup && currentSlide) {
      setOutgoingSlide({ key: `${currentGroup.id}-${currentSlide.id}`, url: currentSlide.mediaUrl })
      window.setTimeout(() => setOutgoingSlide(null), 290)
    }
    setDirection(dir)
    setGroupIndex(nextGroupIdx)
    setSlideIndex(nextSlideIdx)
  }

  const goNext = () => {
    if (!currentGroup) return
    if (slideIndex < currentGroup.slides.length - 1) {
      transitionTo(groupIndex, slideIndex + 1, 'next')
    } else if (groupIndex < stories.length - 1) {
      transitionTo(groupIndex + 1, 0, 'next')
    } else {
      onClose()
    }
  }

  const goPrev = () => {
    if (slideIndex > 0) {
      transitionTo(groupIndex, slideIndex - 1, 'prev')
    } else if (groupIndex > 0) {
      const prevGroup = stories[groupIndex - 1]
      transitionTo(groupIndex - 1, Math.max(0, prevGroup.slides.length - 1), 'prev')
    }
  }

  const goPrevGroup = () => {
    if (groupIndex > 0) {
      transitionTo(groupIndex - 1, 0, 'prev')
    }
  }

  const goNextGroup = () => {
    if (groupIndex < stories.length - 1) {
      transitionTo(groupIndex + 1, 0, 'next')
    } else {
      onClose()
    }
  }

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null
  }

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current
    const deltaX = endX - touchStartXRef.current
    touchStartXRef.current = null
    if (Math.abs(deltaX) < 45) return
    if (deltaX < 0) {
      goPrevGroup()
    } else {
      goNextGroup()
    }
  }

  goNextRef.current = goNext

  useEffect(() => {
    if (activeBarRef.current) {
      activeBarRef.current.style.width = '0%'
    }
    if (!currentSlide || reportOpen) return

    let rafId = 0
    if (currentSlide.mediaType === 'video') {
      const tickVideo = () => {
        const video = videoRef.current
        if (video && video.duration > 0 && activeBarRef.current) {
          const pct = Math.min(100, (video.currentTime / video.duration) * 100)
          activeBarRef.current.style.width = `${pct}%`
        }
        rafId = window.requestAnimationFrame(tickVideo)
      }
      rafId = window.requestAnimationFrame(tickVideo)
    } else {
      const durationMs = 5000
      const startedAt = performance.now()
      const tickImage = (now: number) => {
        const pct = Math.min(100, ((now - startedAt) / durationMs) * 100)
        if (activeBarRef.current) {
          activeBarRef.current.style.width = `${pct}%`
        }
        if (pct >= 100) {
          goNextRef.current()
          return
        }
        rafId = window.requestAnimationFrame(tickImage)
      }
      rafId = window.requestAnimationFrame(tickImage)
    }

    return () => window.cancelAnimationFrame(rafId)
  }, [currentGroupId, currentSlideId, currentSlide, reportOpen])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (reportOpen) return
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') goNext()
      if (e.key === 'ArrowLeft') goPrev()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  if (!currentGroup || !currentSlide) return null

  const handleReply = async (e: FormEvent) => {
    e.preventDefault()
    if (!replyText.trim()) return
    try {
      await storyService.replyToStory(currentSlide.id, replyText.trim())
      setReplyText('')
      showToast('Reply sent', { variant: 'success' })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send reply.', { variant: 'error' })
    }
  }

  const handleDelete = async () => {
    try {
      await storyService.deleteStory(currentSlide.id)
      showToast('Story deleted', { variant: 'info' })
      onDeleted?.()
      onClose()
    } catch {
      showToast('Unable to delete story', { variant: 'error' })
    }
  }

  const enterAnimationClass =
    direction === 'next' ? 'animate-story-in-next' : 'animate-story-in-prev'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${currentGroup.user.displayName}'s story`}
    >
      <div
        className="relative h-[88dvh] max-h-[760px] w-full max-w-md overflow-hidden rounded-2xl bg-[var(--bg-card)] border border-[var(--border-default)] shadow-[var(--shadow-modal)]"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {outgoingSlide && (
          <img
            key={`out-${outgoingSlide.key}`}
            src={outgoingSlide.url}
            alt="Previous story slide"
            className="absolute inset-0 h-full w-full object-cover pointer-events-none"
          />
        )}

        {currentSlide.mediaType === 'video' ? (
          <video
            ref={videoRef}
            key={`in-${currentGroup.id}-${currentSlide.id}`}
            src={currentSlide.mediaUrl}
            autoPlay
            playsInline
            muted
            onEnded={goNext}
            className={`absolute inset-0 h-full w-full object-cover ${enterAnimationClass}`}
          />
        ) : (
          <img
            key={`in-${currentGroup.id}-${currentSlide.id}`}
            src={currentSlide.mediaUrl}
            alt={currentSlide.caption ?? 'Story'}
            className={`absolute inset-0 h-full w-full object-cover ${enterAnimationClass}`}
          />
        )}

        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/80 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 to-transparent pointer-events-none" />

        <div className="absolute top-3 inset-x-3 flex gap-1.5 z-10">
          {currentGroup.slides.map((slide, idx) => (
            <div key={slide.id} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
              <div
                ref={idx === slideIndex ? activeBarRef : undefined}
                style={{ width: idx < slideIndex ? '100%' : '0%' }}
                className="h-full rounded-full bg-white will-change-[width]"
              />
            </div>
          ))}
        </div>

        <div className="absolute top-6 inset-x-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5">
            <Avatar src={currentGroup.user.avatar} name={currentGroup.user.displayName} size="sm" />
            <div>
              <p className="text-xs font-semibold text-white">{currentGroup.user.displayName}</p>
              <p className="text-[11px] text-white/70">
                {formatRelativeTime(currentSlide.createdAt)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isOwnStory ? (
              <IconButton
                icon={<Trash2 className="h-4 w-4 text-white" />}
                label="Delete story"
                onClick={() => void handleDelete()}
                className="bg-black/40 hover:bg-black/60"
              />
            ) : (
              <IconButton
                icon={<Flag className="h-4 w-4 text-white" />}
                label="Report story"
                onClick={() => setReportOpen(true)}
                className="bg-black/40 hover:bg-black/60"
              />
            )}
            <IconButton
              icon={<X className="h-4 w-4 text-white" />}
              label="Close story viewer"
              onClick={onClose}
              className="bg-black/40 hover:bg-black/60"
            />
          </div>
        </div>

        <button
          type="button"
          aria-label="Previous story"
          onClick={goPrev}
          className="absolute inset-y-20 left-0 w-1/3 cursor-pointer"
        />
        <button
          type="button"
          aria-label="Next story"
          onClick={goNext}
          className="absolute inset-y-20 right-0 w-2/3 cursor-pointer"
        />

        <div className="absolute bottom-4 inset-x-4 z-10 space-y-2.5">
          {currentSlide.caption && (
            <p className="text-sm text-white leading-relaxed drop-shadow">
              {currentSlide.caption}
            </p>
          )}
          {!isOwnStory && isAuthenticated && (
            <div className="flex items-center gap-2">
              <form onSubmit={handleReply} className="flex-1 flex items-center gap-1.5">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply to story..."
                  className="h-9 flex-1 rounded-full bg-black/50 border border-white/25 px-3 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white"
                />
                <IconButton
                  type="submit"
                  icon={<Send className="h-3.5 w-3.5 text-white" />}
                  label="Send reply"
                  className="bg-white/20 hover:bg-white/30"
                />
              </form>
              <div className="flex items-center gap-1">
                {STORY_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() =>
                      void storyService
                        .reactToStory(currentSlide.id, emoji)
                        .then(() => showToast(`Reacted ${emoji}`, { variant: 'success' }))
                        .catch(() => {})
                    }
                    className="h-8 w-8 rounded-full bg-black/45 hover:bg-black/70 text-sm cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ReportDialog
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="story"
        targetId={currentSlide.id}
        targetLabel={`@${currentGroup.user.username}'s story`}
      />
    </div>
  )
}
