import type { ReactNode } from 'react'

export interface TabItem<T extends string = string> {
  id: T
  label: string
  icon?: ReactNode
  badge?: number
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[]
  activeId: T
  onChange: (id: T) => void
  variant?: 'underline' | 'pills'
  className?: string
}

export function Tabs<T extends string = string>({
  items,
  activeId,
  onChange,
  variant = 'underline',
  className = '',
}: TabsProps<T>) {
  if (variant === 'pills') {
    return (
      <div
        role="tablist"
        className={`inline-flex items-center gap-1 rounded-xl bg-[var(--bg-elevated)] p-1 border border-[var(--border-default)] ${className}`}
      >
        {items.map((item) => {
          const isActive = item.id === activeId
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.id)}
              className={[
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                isActive
                  ? 'bg-[var(--accent-violet)] text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px]">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      role="tablist"
      className={`flex items-center border-b border-[var(--border-default)] gap-2 overflow-x-auto vc-scrollbar-hide ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === activeId
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={[
              'relative inline-flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer',
              isActive
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            ].join(' ')}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span className="rounded-full bg-[var(--accent-violet-soft)] text-[var(--accent-secondary)] px-1.5 py-0.5 text-[11px]">
                {item.badge}
              </span>
            )}
            {isActive && (
              <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full vc-gradient-bg" />
            )}
          </button>
        )
      })}
    </div>
  )
}
