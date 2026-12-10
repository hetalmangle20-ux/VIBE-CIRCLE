import type { HTMLAttributes, ReactNode } from 'react'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  padding?: 'none' | 'sm' | 'md' | 'lg'
  elevated?: boolean
  interactive?: boolean
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-3',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
}

export function Card({
  children,
  padding = 'md',
  elevated = false,
  interactive = false,
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'rounded-2xl border border-[var(--border-default)] transition-colors duration-150',
        elevated ? 'bg-[var(--bg-elevated)]' : 'bg-[var(--bg-card)]',
        interactive ? 'hover:border-[var(--accent-violet)]/40 hover:bg-[var(--bg-elevated)]/80' : '',
        PADDING_CLASSES[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  )
}
