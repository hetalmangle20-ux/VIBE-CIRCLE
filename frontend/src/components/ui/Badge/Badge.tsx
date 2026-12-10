import type { ReactNode } from 'react'

export type BadgeVariant = 'default' | 'violet' | 'pink' | 'blue' | 'success' | 'warning' | 'danger'

export interface BadgeProps {
  children: ReactNode
  variant?: BadgeVariant
  size?: 'sm' | 'md'
  className?: string
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]',
  violet: 'bg-[var(--accent-violet-soft)] text-[var(--accent-secondary)] border-[var(--accent-violet)]/30',
  pink: 'bg-[#EC4899]/15 text-[#F472B6] border-[#EC4899]/30',
  blue: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30',
  success: 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/30',
  warning: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30',
  danger: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/30',
}

export function Badge({ children, variant = 'default', size = 'sm', className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-full border font-medium leading-none',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        VARIANT_CLASSES[variant],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  )
}
