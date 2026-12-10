import { useState } from 'react'
import { FALLBACK_AVATAR } from '../../../utils/constants'
import type { AvatarProps, AvatarSize } from './Avatar.types'

const SIZE_MAP: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-lg',
  '2xl': 'h-24 w-24 text-2xl',
}

const STATUS_DOT_MAP: Record<AvatarSize, string> = {
  xs: 'h-1.5 w-1.5',
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-3 w-3',
  xl: 'h-3.5 w-3.5',
  '2xl': 'h-4 w-4',
}

export function Avatar({
  src,
  name,
  size = 'md',
  status,
  storyRing = false,
  storySeen = false,
  onClick,
  className = '',
}: AvatarProps) {
  const [imgError, setImgError] = useState(false)
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const imageSrc = !imgError && src ? src : FALLBACK_AVATAR

  const avatarContent = (
    <div
      className={[
        'relative rounded-full overflow-hidden bg-[var(--bg-elevated)] flex items-center justify-center font-semibold text-[var(--text-primary)] shrink-0',
        SIZE_MAP[size],
        storyRing ? '' : 'border border-[var(--border-default)]',
      ].join(' ')}
    >
      {imageSrc ? (
        <img
          src={imageSrc}
          alt={name}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  )

  const wrapped = storyRing ? (
    <div
      className={[
        'p-[3px] rounded-full inline-flex',
        storySeen ? 'bg-[var(--border-default)]' : 'vc-story-ring',
      ].join(' ')}
    >
      <div className="p-[2.5px] rounded-full bg-[var(--bg-primary)] inline-flex">
        {avatarContent}
      </div>
    </div>
  ) : (
    avatarContent
  )

  const statusIndicator = status && (
    <span
      aria-label={status === 'online' ? 'Online' : 'Offline'}
      className={[
        'absolute bottom-0 right-0 rounded-full ring-2 ring-[var(--bg-card)]',
        STATUS_DOT_MAP[size],
        status === 'online' ? 'bg-[var(--color-success)]' : 'bg-[var(--text-muted)]',
      ].join(' ')}
    />
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`relative inline-flex shrink-0 cursor-pointer rounded-full transition-transform hover:scale-[1.03] ${className}`}
        aria-label={`View ${name}`}
      >
        {wrapped}
        {statusIndicator}
      </button>
    )
  }

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {wrapped}
      {statusIndicator}
    </div>
  )
}
