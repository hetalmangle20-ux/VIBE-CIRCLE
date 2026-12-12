import { MessageCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { socialService, type SocialUserItem } from '../../../features/profile/services/profileService'
import { FollowButton } from '../../shared/FollowButton'
import { VerifiedBadge } from '../../shared/VerifiedBadge'
import { Avatar } from '../../ui/Avatar'

export function RightSidebar() {
  const { user, isAuthenticated } = useAuth()
  const [suggestedCreators, setSuggestedCreators] = useState<SocialUserItem[]>([])

  useEffect(() => {
    if (!isAuthenticated) {
      setSuggestedCreators([])
      return
    }
    let cancelled = false
    Promise.resolve(socialService.getSuggestedUsers(1))
      .then((res) => {
        if (!cancelled) {
          setSuggestedCreators((res?.results ?? []).slice(0, 5))
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSuggestedCreators([])
        }
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  return (
    <aside className="flex min-h-full w-full max-w-[390px] flex-col justify-between px-4 py-8">
      {/* Centered main block with proper spacing */}
      <div className="my-auto space-y-6">
        {/* Current User Switcher Card */}
        {user && (
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-4">
            <Link to="/profile" className="flex items-center gap-3.5 min-w-0">
              <Avatar src={user.avatar} name={user.displayName} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-[var(--text-primary)]">
                  {user.username}
                </p>
                <p className="truncate text-sm text-[var(--text-muted)]">{user.displayName}</p>
              </div>
            </Link>
            <Link
              to="/login"
              className="text-sm font-semibold text-[var(--accent-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
            >
              Switch
            </Link>
          </div>
        )}

        {/* Suggested for you — only shown when real database users exist */}
        {suggestedCreators.length > 0 && (
          <div className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
                Suggested for you
              </h2>
              <Link
                to="/explore"
                className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-secondary)] transition-colors"
              >
                See all
              </Link>
            </div>

            <div className="space-y-4">
              {suggestedCreators.map((creator) => (
                <div key={creator.id} className="flex items-center justify-between gap-3.5">
                  <Link
                    to={`/profile/${creator.username}`}
                    className="flex items-center gap-3.5 min-w-0"
                  >
                    <Avatar
                      src={creator.avatar_url}
                      name={creator.display_name || creator.username}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)] hover:underline">
                          {creator.username}
                        </span>
                        {creator.is_verified && <VerifiedBadge />}
                      </div>
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {creator.role_title || creator.display_name || 'Suggested for you'}
                      </p>
                    </div>
                  </Link>
                  <FollowButton
                    userId={creator.id}
                    displayName={creator.display_name || creator.username}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer links */}
        <div className="pt-2 space-y-2.5 text-xs text-[var(--text-muted)] leading-relaxed">
          <p className="flex flex-wrap gap-x-1.5 gap-y-0.5">
            <Link to="/explore" className="hover:underline">About</Link> ·
            <Link to="/settings" className="hover:underline">Help</Link> ·
            <Link to="/dashboard" className="hover:underline">Creator Studio</Link> ·
            <Link to="/settings" className="hover:underline">Privacy</Link> ·
            <Link to="/settings" className="hover:underline">Terms</Link>
          </p>
          <p className="uppercase tracking-wider text-[11px]">© 2026 VIBE-CIRCLE</p>
        </div>
      </div>

      {/* Floating Messages Pill */}
      <div className="pt-6 flex justify-end">
        <Link
          to="/messages"
          className="inline-flex items-center gap-3 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-5 py-3 shadow-[var(--shadow-dropdown)] hover:border-[var(--accent-violet)]/50 transition-all"
        >
          <MessageCircle className="h-6 w-6 text-[var(--text-primary)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">Messages</span>
        </Link>
      </div>
    </aside>
  )
}
