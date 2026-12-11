import { MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { MOCK_USERS } from '../../../services/mock/mockData'
import { FollowButton } from '../../shared/FollowButton'
import { VerifiedBadge } from '../../shared/VerifiedBadge'
import { Avatar } from '../../ui/Avatar'
import { AvatarGroup } from '../../ui/AvatarGroup'

export function RightSidebar() {
  const { user } = useAuth()
  const suggestedCreators = MOCK_USERS.slice(0, 5)
  const activeChatAvatars = MOCK_USERS.slice(0, 3).map((u) => ({
    id: u.id,
    name: u.displayName,
    avatar: u.avatar,
  }))

  return (
    <aside className="flex min-h-full w-full max-w-[330px] flex-col justify-between px-4 py-10">
      {/* Centered main block with proper spacing */}
      <div className="my-auto space-y-7">
        {/* Current User Switcher Row */}
        {user && (
          <div className="flex items-center justify-between gap-4">
            <Link to="/profile" className="flex items-center gap-3.5 min-w-0">
              <Avatar src={user.avatar} name={user.displayName} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {user.username}
                </p>
                <p className="truncate text-xs text-[var(--text-muted)]">{user.displayName}</p>
              </div>
            </Link>
            <Link
              to="/login"
              className="text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
            >
              Switch
            </Link>
          </div>
        )}

        {/* Suggested for you */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[var(--text-secondary)]">Suggested for you</h2>
            <Link
              to="/explore"
              className="text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-secondary)] transition-colors"
            >
              See all
            </Link>
          </div>

          <div className="space-y-4">
            {suggestedCreators.map((creator) => (
              <div key={creator.id} className="flex items-center justify-between gap-3.5">
                <Link
                  to={`/profile/${creator.username}`}
                  className="flex items-center gap-3 min-w-0"
                >
                  <Avatar
                    src={creator.avatar}
                    name={creator.displayName}
                    size="sm"
                    status={creator.isOnline ? 'online' : undefined}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)] hover:underline">
                        {creator.username}
                      </span>
                      {creator.verified && <VerifiedBadge />}
                    </div>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {creator.role ?? 'Suggested for you'}
                    </p>
                  </div>
                </Link>
                <FollowButton userId={creator.id} displayName={creator.displayName} size="sm" />
              </div>
            ))}
          </div>
        </div>

        {/* Footer links */}
        <div className="pt-2 space-y-2.5 text-[11px] text-[var(--text-muted)] leading-relaxed">
          <p className="flex flex-wrap gap-x-1.5 gap-y-0.5">
            <Link to="/explore" className="hover:underline">About</Link> ·
            <Link to="/settings" className="hover:underline">Help</Link> ·
            <Link to="/dashboard" className="hover:underline">Creator Studio</Link> ·
            <Link to="/settings" className="hover:underline">Privacy</Link> ·
            <Link to="/settings" className="hover:underline">Terms</Link>
          </p>
          <p className="uppercase tracking-wider text-[10px]">© 2026 VIBE-CIRCLE</p>
        </div>
      </div>

      {/* Floating Messages Pill */}
      <div className="pt-6 flex justify-end">
        <Link
          to="/messages"
          className="inline-flex items-center gap-3 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 py-2.5 shadow-[var(--shadow-dropdown)] hover:border-[var(--accent-violet)]/50 transition-all"
        >
          <div className="relative">
            <MessageCircle className="h-5 w-5 text-[var(--text-primary)]" />
            <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-pink)] px-1 text-[10px] font-bold text-white">
              2
            </span>
          </div>
          <span className="text-sm font-semibold text-[var(--text-primary)]">Messages</span>
          <AvatarGroup users={activeChatAvatars} max={3} size="xs" />
        </Link>
      </div>
    </aside>
  )
}
