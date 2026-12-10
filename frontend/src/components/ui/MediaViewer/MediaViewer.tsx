import { X } from 'lucide-react'
import { useEffect } from 'react'
import { IconButton } from '../IconButton'

export interface MediaViewerProps {
  isOpen: boolean
  src: string
  alt?: string
  caption?: string
  onClose: () => void
}

export function MediaViewer({ isOpen, src, alt = 'Media preview', caption, onClose }: MediaViewerProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Media viewer"
      onClick={onClose}
    >
      <div className="absolute top-4 right-4">
        <IconButton
          icon={<X className="h-5 w-5" />}
          label="Close media viewer"
          variant="surface"
          onClick={onClose}
        />
      </div>
      <div className="max-w-4xl max-h-[84dvh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
        <img
          src={src}
          alt={alt}
          className="max-h-[78dvh] w-auto rounded-2xl object-contain shadow-2xl"
        />
        {caption && (
          <p className="mt-3 max-w-2xl text-center text-sm text-[var(--text-secondary)]">
            {caption}
          </p>
        )}
      </div>
    </div>
  )
}
