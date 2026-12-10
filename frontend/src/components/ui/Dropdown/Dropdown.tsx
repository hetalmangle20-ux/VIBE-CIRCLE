import { useRef, useState, type ReactNode } from 'react'
import { useClickOutside } from '../../../hooks/useClickOutside'

export interface DropdownItem {
  id: string
  label: string
  icon?: ReactNode
  danger?: boolean
  onClick: () => void
}

export interface DropdownProps {
  trigger: ReactNode
  items: DropdownItem[]
  align?: 'left' | 'right'
}

export function Dropdown({ trigger, items, align = 'right' }: DropdownProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useClickOutside(containerRef, () => setOpen(false), open)

  return (
    <div ref={containerRef} className="relative inline-flex">
      <div onClick={() => setOpen((prev) => !prev)}>{trigger}</div>
      {open && (
        <div
          role="menu"
          className={[
            'absolute top-full mt-2 z-40 min-w-48 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] p-1.5 shadow-[var(--shadow-dropdown)] animate-scale-in',
            align === 'right' ? 'right-0' : 'left-0',
          ].join(' ')}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                item.onClick()
              }}
              className={[
                'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer text-left',
                item.danger
                  ? 'text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10'
                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
              ].join(' ')}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
