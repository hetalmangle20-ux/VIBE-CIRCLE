import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { IconButton } from '../IconButton'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  description?: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-xl',
  xl: 'max-w-3xl',
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'md',
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? 'Dialog'}
      onClick={onClose}
    >
      <div
        className={`w-full ${SIZE_CLASSES[size]} rounded-2xl bg-[var(--bg-card)] border border-[var(--border-default)] shadow-[var(--shadow-modal)] animate-scale-in overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-default)] px-5 py-4">
            <div>
              {title && <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>}
              {description && (
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>
              )}
            </div>
            <IconButton icon={<X className="h-4 w-4" />} label="Close modal" onClick={onClose} />
          </div>
        )}
        <div className="max-h-[82dvh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}
