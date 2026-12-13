import { Heart, Play } from 'lucide-react'
import { useRef, useState } from 'react'
import type { PostMediaItem } from '../../../types/post'
import { FALLBACK_MEDIA } from '../../../utils/constants'
import { MediaViewer } from '../../ui/MediaViewer'

export interface PostMediaProps {
  media: PostMediaItem[]
  caption?: string
  onDoubleLike?: () => void
}

export function PostMedia({ media, caption, onDoubleLike }: PostMediaProps) {
  const [viewerSrc, setViewerSrc] = useState<string | null>(null)
  const [erroredIds, setErroredIds] = useState<Record<string, boolean>>({})
  const [showHeartBurst, setShowHeartBurst] = useState(false)
  const lastTapRef = useRef<number>(0)
  const tapTimerRef = useRef<number | null>(null)
  const burstTimerRef = useRef<number | null>(null)

  if (!media || media.length === 0) return null

  const primary = media[0]
  const src = erroredIds[primary.id] ? FALLBACK_MEDIA : primary.url

  const handleTap = () => {
    const now = Date.now()
    if (now - lastTapRef.current < 260) {
      lastTapRef.current = 0
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current)
        tapTimerRef.current = null
      }
      setShowHeartBurst(true)
      if (burstTimerRef.current) {
        window.clearTimeout(burstTimerRef.current)
      }
      burstTimerRef.current = window.setTimeout(() => setShowHeartBurst(false), 700)
      onDoubleLike?.()
      return
    }
    lastTapRef.current = now
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null
      setViewerSrc(src)
    }, 260)
  }

  return (
    <>
      <div className="relative overflow-hidden rounded-none sm:rounded-xl border-y sm:border border-[var(--border-default)] bg-[var(--bg-elevated)] select-none">
        <button
          type="button"
          onClick={handleTap}
          className="block w-full cursor-pointer focus:outline-none group"
          aria-label="Open media preview"
        >
          <img
            src={src}
            alt={primary.alt ?? 'Post media'}
            onError={() => setErroredIds((prev) => ({ ...prev, [primary.id]: true }))}
            className="w-full max-h-[460px] object-cover transition-transform duration-300 group-hover:scale-[1.01]"
            loading="lazy"
          />
          {primary.type === 'video' && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/30">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15 backdrop-blur-md text-white border border-white/25">
                <Play className="h-6 w-6 fill-white ml-0.5" />
              </span>
            </span>
          )}
          {showHeartBurst && (
            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Heart className="h-20 w-20 text-[var(--accent-pink)] fill-current drop-shadow-xl animate-double-tap-heart" />
            </span>
          )}
        </button>
      </div>

      <MediaViewer
        isOpen={Boolean(viewerSrc)}
        src={viewerSrc ?? ''}
        alt={primary.alt}
        caption={caption}
        onClose={() => setViewerSrc(null)}
      />
    </>
  )
}
