import { X } from 'lucide-react'
import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { Avatar } from '../../../components/ui/Avatar'
import { IconButton } from '../../../components/ui/IconButton'
import { formatRelativeTime } from '../../../utils/formatDate'
import type { StoryGroup } from '../types/story.types'

interface StoryViewerProps {
  stories: StoryGroup[]
  initialGroupIndex: number
  onClose: () => void
  onMarkSeen: (storyId: string) => void
}

export function StoryViewer({
  stories,
  initialGroupIndex,
  onClose,
  onMarkSeen,
}: StoryViewerProps) {
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex)
  const [slideIndex, setSlideIndex] = useState(0)
  const [direction, setDirection] = useState<'next' | 'prev'>('next')
  const [outgoingSlide, setOutgoingSlide] = useState<{ key: string; url: string } | null>(null)
  const touchStartXRef = useRef<number | null>(null)

  const currentGroup = stories[groupIndex]
  const currentSlide = currentGroup?.slides[slideIndex]

  useEffect(() => {
    if (currentGroup) {
      onMarkSeen(currentGroup.id)
    }
  }, [currentGroup, onMarkSeen])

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

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') goNext()
      if (e.key === 'ArrowLeft') goPrev()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  if (!currentGroup || !currentSlide) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 backdrop-blur-md p-3 sm:p-6 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Story by ${currentGroup.user.displayName}`}
      onClick={onClose}
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full max-w-md h-[82dvh] max-h-[720px] rounded-2xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-default)] shadow-2xl flex flex-col select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Progress bars */}
        <div className="absolute top-3 inset-x-3 z-30 flex gap-1.5 pointer-events-none">
          {currentGroup.slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  idx <= slideIndex ? 'w-full bg-white' : 'w-0'
                }`}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-7 inset-x-3 z-30 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Avatar
              src={currentGroup.user.avatar}
              name={currentGroup.user.displayName}
              size="sm"
            />
            <div>
              <p className="text-xs font-semibold text-white drop-shadow">
                {currentGroup.user.displayName}
              </p>
              <p className="text-[11px] text-white/75 drop-shadow">
                {formatRelativeTime(currentSlide.createdAt)}
              </p>
            </div>
          </div>
          <IconButton
            icon={<X className="h-4 w-4 text-white" />}
            label="Close story"
            onClick={onClose}
            className="bg-black/40 hover:bg-black/60"
          />
        </div>

        {/* Animated Outgoing & Incoming Slide Images */}
        {outgoingSlide && (
          <img
            key={`${outgoingSlide.key}-out`}
            src={outgoingSlide.url}
            alt="Previous story"
            className={`absolute inset-0 h-full w-full object-cover pointer-events-none ${
              direction === 'next' ? 'animate-story-out-next' : 'animate-story-out-prev'
            }`}
          />
        )}
        <img
          key={`${currentGroup.id}-${currentSlide.id}`}
          src={currentSlide.mediaUrl}
          alt={currentSlide.caption ?? 'Story'}
          className={`h-full w-full object-cover ${
            outgoingSlide
              ? direction === 'next'
                ? 'animate-story-in-next'
                : 'animate-story-in-prev'
              : ''
          }`}
        />

        {/* Full-height Left / Right click zones for one-by-one slide navigation */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous story slide"
          className="absolute inset-y-0 left-0 w-1/2 z-10 cursor-pointer focus:outline-none"
        />
        <button
          type="button"
          onClick={goNext}
          aria-label="Next story slide"
          className="absolute inset-y-0 right-0 w-1/2 z-10 cursor-pointer focus:outline-none"
        />

        {/* Caption */}
        {currentSlide.caption && (
          <div className="absolute bottom-0 inset-x-0 z-20 pointer-events-none bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 pt-12">
            <p className="text-sm text-white leading-relaxed">{currentSlide.caption}</p>
          </div>
        )}
      </div>
    </div>
  )
}
