import { Link } from 'react-router-dom'
import type { User } from '../../../types/user'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { Avatar } from '../../ui/Avatar'
import { Card } from '../../ui/Card'
import { FollowButton } from '../FollowButton'
import { VerifiedBadge } from '../VerifiedBadge'

export interface UserCardProps {
  user: User
  compact?: boolean
  showBio?: boolean
}

export function UserCard({ user, compact = false, showBio = false }: UserCardProps) {
  if (compact) {
    return (
      <div className="flex items-center justify-between gap-3 py-2">
        <Link to={`/profile/${user.username}`} className="flex items-center gap-3 min-w-0">
          <Avatar
            src={user.avatar}
            name={user.displayName}
            size="md"
            status={user.isOnline ? 'online' : undefined}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="truncate text-sm font-semibold text-[var(--text-primary)] hover:underline">
                {user.displayName}
              </span>
              {user.verified && <VerifiedBadge />}
            </div>
            <p className="truncate text-xs text-[var(--text-secondary)]">@{user.username}</p>
          </div>
        </Link>
        <FollowButton userId={user.id} displayName={user.displayName} />
      </div>
    )
  }

  return (
    <Card interactive padding="md" className="flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/profile/${user.username}`} className="flex items-center gap-3 min-w-0">
          <Avatar
            src={user.avatar}
            name={user.displayName}
            size="lg"
            status={user.isOnline ? 'online' : undefined}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="truncate text-sm font-semibold text-[var(--text-primary)] hover:underline">
                {user.displayName}
              </span>
              {user.verified && <VerifiedBadge />}
            </div>
            <p className="truncate text-xs text-[var(--text-secondary)]">@{user.username}</p>
            {user.role && <p className="mt-0.5 text-[11px] text-[var(--accent-secondary)]">{user.role}</p>}
          </div>
        </Link>
        <FollowButton userId={user.id} displayName={user.displayName} />
      </div>
      {showBio && user.bio && (
        <p className="line-clamp-2 text-xs text-[var(--text-secondary)] leading-relaxed">{user.bio}</p>
      )}
      <div className="flex items-center gap-4 border-t border-[var(--border-default)] pt-3 text-xs text-[var(--text-secondary)]">
        <span>
          <strong className="text-[var(--text-primary)]">{formatCompactNumber(user.followersCount)}</strong>{' '}
          followers
        </span>
        <span>
          <strong className="text-[var(--text-primary)]">{formatCompactNumber(user.postsCount)}</strong> posts
        </span>
      </div>
    </Card>
  )
}
