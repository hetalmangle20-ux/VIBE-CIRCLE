export interface SkeletonProps {
  className?: string
  circle?: boolean
}

export function Skeleton({ className = 'h-4 w-full', circle = false }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer ${circle ? 'rounded-full' : 'rounded-xl'} ${className}`}
    />
  )
}
