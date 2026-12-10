import { BadgeCheck } from 'lucide-react'

export interface VerifiedBadgeProps {
  size?: 'sm' | 'md'
}

export function VerifiedBadge({ size = 'sm' }: VerifiedBadgeProps) {
  return (
    <BadgeCheck
      aria-label="Verified creator"
      className={[
        'inline-block shrink-0 text-[var(--accent-blue)] fill-[var(--accent-blue)]/15',
        size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
      ].join(' ')}
    />
  )
}
