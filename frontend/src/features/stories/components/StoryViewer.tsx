import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useState } from 'react'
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

  const currentGroup = stories[groupIndex]
  const currentSlide = currentGroup?.slides[slideIndex]

  useEffect(() => {
    if (currentGroup) {
      onMarkSeen(currentGroup.id)
    }
  }, [currentGroup, onMarkSeen])

  const goNext = () => {
    if (!currentGroup) return
    if (slideIndex < currentGroup.slides.length - 1) {
      setSlideIndex((prev) => prev + 1)
    } else if (groupIndex < stories.length - 1) {
      setGroupIndex((prev) => prev + 1)
      setSlideIndex(0)
    } else {
      onClose()
    }
  }

  const goPrev = () => {
    if (slideIndex > 0) {
      setSlideIndex((prev) => prev - 1)
    } else if (groupIndex > 0) {
      const prevGroup = stories[groupIndex - 1]
      setGroupIndex((prev) => prev - 1)
      setSlideIndex(Math.max(0, prevGroup.slides.length - 1))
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
        className="relative w-full max-w-md h-[82dvh] max-h-[720px] rounded-2xl overflow-hidden bg-[var(--bg-card)] border border-[var(--border-default)] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Progress bars */}
        <div className="absolute top-3 inset-x-3 z-20 flex gap-1.5">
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
        <div className="absolute top-7 inset-x-3 z-20 flex items-center justify-between">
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

        {/* Image */}
        <img
          src={currentSlide.mediaUrl}
          alt={currentSlide.caption ?? 'Story'}
          className="h-full w-full object-cover"
        />

        {/* Caption */}
        {currentSlide.caption && (
          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-5 pt-12">
            <p className="text-sm text-white leading-relaxed">{currentSlide.caption}</p>
          </div>
        )}

        {/* Prev / Next touch zones */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous story"
          className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/65 cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next story"
          className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/65 cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}
