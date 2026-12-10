import {
  BarChart3,
  Bell,
  Compass,
  Film,
  Home,
  LogOut,
  MessageCircle,
  PlusSquare,
  Search,
  Settings,
  Sparkles,
  User,
} from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { Avatar } from '../../ui/Avatar'
import { Button } from '../../ui/Button'

interface SidebarProps {
  onNavigate?: () => void
  unreadNotifications?: number
  unreadMessages?: number
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/reels', label: 'Reels', icon: Film },
  { to: '/messages', label: 'Messages', icon: MessageCircle, badgeKey: 'messages' as const },
  { to: '/notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' as const },
  { to: '/create', label: 'Create', icon: PlusSquare },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar({
  onNavigate,
  unreadNotifications = 3,
  unreadMessages = 2,
}: SidebarProps) {
  const { user, logout } = useAuth()
  const { showToast } = useUI()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    showToast('Signed out of VIBE-CIRCLE', { variant: 'info' })
    onNavigate?.()
    navigate('/login')
  }

  return (
    <aside className="flex h-full flex-col justify-between bg-[var(--bg-secondary)] px-3 py-5">
      <div className="space-y-6">
        {/* Brand */}
        <NavLink
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-3 group"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl vc-gradient-bg text-white shadow-[var(--shadow-glow)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
              VIBE<span className="vc-gradient-text">CIRCLE</span>
            </span>
            <p className="text-[10px] font-medium text-[var(--text-muted)] tracking-wider uppercase">
              Creator Network
            </p>
          </div>
        </NavLink>

        {/* Nav Links */}
        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const badge =
              item.badgeKey === 'notifications'
                ? unreadNotifications
                : item.badgeKey === 'messages'
                  ? unreadMessages
                  : 0

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  [
                    'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-[var(--accent-violet-soft)] text-[var(--text-primary)] border border-[var(--accent-violet)]/30 shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-5 w-5 ${isActive ? 'text-[var(--accent-secondary)]' : ''}`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {badge > 0 && (
                      <span className="rounded-full bg-[var(--accent-pink)] px-1.5 py-0.5 text-[10px] font-semibold text-white leading-none">
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="px-1">
          <Button
            variant="gradient"
            fullWidth
            onClick={() => {
              onNavigate?.()
              navigate('/create')
            }}
            leftIcon={<PlusSquare className="h-4 w-4" />}
          >
            New Post
          </Button>
        </div>
      </div>

      {/* Bottom User & Logout */}
      <div className="mt-6 space-y-2 border-t border-[var(--border-default)] pt-4">
        {user && (
          <NavLink
            to="/profile"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Avatar src={user.avatar} name={user.displayName} size="sm" status="online" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                {user.displayName}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">@{user.username}</p>
            </div>
          </NavLink>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )
}
