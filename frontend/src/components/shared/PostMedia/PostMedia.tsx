import { Play } from 'lucide-react'
import { useState } from 'react'
import type { PostMediaItem } from '../../../types/post'
import { FALLBACK_MEDIA } from '../../../utils/constants'
import { MediaViewer } from '../../ui/MediaViewer'

export interface PostMediaProps {
  media: PostMediaItem[]
  caption?: string
}

export function PostMedia({ media, caption }: PostMediaProps) {
  const [viewerSrc, setViewerSrc] = useState<string | null>(null)
  const [erroredIds, setErroredIds] = useState<Record<string, boolean>>({})

  if (!media || media.length === 0) return null

  const primary = media[0]
  const src = erroredIds[primary.id] ? FALLBACK_MEDIA : primary.url

  return (
    <>
      <div className="relative overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]">
        <button
          type="button"
          onClick={() => setViewerSrc(src)}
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
