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
  ShieldAlert,
  User,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import logoIcon from '../../../assets/images/vibe-circle-icon-128.png'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { messagingService } from '../../../features/messages/services/messagingService'
import { notificationService } from '../../../features/notifications/services/notificationService'
import { Avatar } from '../../ui/Avatar'

interface SidebarProps {
  onNavigate?: () => void
  collapsible?: boolean
  unreadNotifications?: number
  unreadMessages?: number
}

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/reels', label: 'Reels', icon: Film },
  { to: '/messages', label: 'Messages', icon: MessageCircle, badgeKey: 'messages' as const },
  { to: '/communities', label: 'Communities', icon: Users },
  { to: '/notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' as const },
  { to: '/create', label: 'Create', icon: PlusSquare },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar({
  onNavigate,
  collapsible = false,
  unreadNotifications: propUnreadNotifs,
  unreadMessages: propUnreadMsgs,
}: SidebarProps) {
  const { user, isAuthenticated, isModerator, logout } = useAuth()
  const { showToast } = useUI()
  const navigate = useNavigate()
  const [liveNotifs, setLiveNotifs] = useState(0)
  const [liveMsgs, setLiveMsgs] = useState(0)

  useEffect(() => {
    if (!isAuthenticated) {
      setLiveNotifs(0)
      setLiveMsgs(0)
      return
    }
    const fetchCounts = () => {
      void notificationService
        .getUnreadCount()
        .then((res) => setLiveNotifs(res.unread_count))
        .catch(() => {})
      void messagingService
        .getUnreadCount()
        .then((res) => setLiveMsgs(res.unread_count))
        .catch(() => {})
    }
    fetchCounts()
    const timer = window.setInterval(fetchCounts, 30000)
    return () => window.clearInterval(timer)
  }, [isAuthenticated])

  const unreadNotifications = propUnreadNotifs ?? liveNotifs
  const unreadMessages = propUnreadMsgs ?? liveMsgs

  const navItems = isModerator
    ? [...NAV_ITEMS, { to: '/admin/moderation', label: 'Moderation', icon: ShieldAlert }]
    : NAV_ITEMS

  const handleLogout = () => {
    logout()
    showToast('Signed out of VIBE-CIRCLE', { variant: 'info' })
    onNavigate?.()
    navigate('/login')
  }

  const labelRevealClass = collapsible
    ? 'opacity-0 w-0 overflow-hidden group-hover/sidebar:opacity-100 group-hover/sidebar:w-auto transition-opacity duration-150 whitespace-nowrap'
    : 'whitespace-nowrap'

  return (
    <aside className="flex h-full flex-col justify-between bg-[var(--bg-secondary)] px-3 py-5 overflow-hidden">
      <div className="space-y-6">
        {/* Brand */}
        <NavLink
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3 px-2"
        >
          <img
            src={logoIcon}
            alt="VIBE-CIRCLE"
            className="h-10 w-10 shrink-0 rounded-xl object-cover"
          />
          <div className={labelRevealClass}>
            <span className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
              VIBE<span className="vc-gradient-text">CIRCLE</span>
            </span>
            <p className="text-[10px] font-medium text-[var(--text-muted)] tracking-wider uppercase">
              Creator Network
            </p>
          </div>
        </NavLink>

        {/* Nav Links */}
        <nav aria-label="Main navigation" className="space-y-1.5">
          {navItems.map((item) => {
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
                title={item.label}
                className={({ isActive }) =>
                  [
                    'relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-[var(--accent-violet-soft)] text-[var(--text-primary)] border border-[var(--accent-violet)]/30'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3.5 min-w-0">
                      <span className="relative shrink-0">
                        <Icon
                          className={`h-6 w-6 ${isActive ? 'text-[var(--accent-secondary)]' : ''}`}
                        />
                        {badge > 0 && collapsible && (
                          <span className="absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-pink)] px-1 text-[9px] font-bold text-white leading-none group-hover/sidebar:hidden">
                            {badge}
                          </span>
                        )}
                      </span>
                      <span className={labelRevealClass}>{item.label}</span>
                    </span>
                    {badge > 0 && (
                      <span
                        className={[
                          'rounded-full bg-[var(--accent-pink)] px-1.5 py-0.5 text-[10px] font-semibold text-white leading-none shrink-0',
                          collapsible ? 'hidden group-hover/sidebar:inline-flex' : 'inline-flex',
                        ].join(' ')}
                      >
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>
      </div>

      {/* Bottom User & Logout */}
      <div className="mt-6 space-y-2 border-t border-[var(--border-default)] pt-4">
        {user && (
          <NavLink
            to="/profile"
            onClick={onNavigate}
            title={user.displayName}
            className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--bg-hover)] transition-colors"
          >
            <Avatar src={user.avatar} name={user.displayName} size="sm" status="online" />
            <div className={`min-w-0 flex-1 ${labelRevealClass}`}>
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
          title="Logout"
          className="flex w-full items-center gap-3.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-6 w-6 shrink-0" />
          <span className={labelRevealClass}>Logout</span>
        </button>
      </div>
    </aside>
  )
}
