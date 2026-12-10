import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { IconButton } from '../IconButton'

export interface DrawerProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  side?: 'left' | 'right'
  children: ReactNode
}

export function Drawer({ isOpen, onClose, title, side = 'left', children }: DrawerProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handleKey)
      document.body.style.overflow = ''
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/70 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={[
          'relative flex h-full w-72 max-w-[85vw] flex-col bg-[var(--bg-secondary)] border-[var(--border-default)] shadow-[var(--shadow-modal)]',
          side === 'left' ? 'mr-auto border-r' : 'ml-auto border-l',
        ].join(' ')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3.5">
          <span className="text-sm font-semibold text-[var(--text-primary)]">{title ?? 'Menu'}</span>
          <IconButton icon={<X className="h-4 w-4" />} label="Close drawer" onClick={onClose} />
        </div>
        <div className="flex-1 overflow-y-auto p-3">{children}</div>
      </div>
    </div>
  )
}
