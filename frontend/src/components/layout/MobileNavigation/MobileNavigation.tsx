import { Film, Home, Search, Send } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { Avatar } from '../../ui/Avatar'

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/reels', label: 'Reels', icon: Film },
  { to: '/messages', label: 'Messages', icon: Send },
  { to: '/search', label: 'Search', icon: Search },
]

export function MobileNavigation() {
  const { user } = useAuth()

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-3 inset-x-4 z-40 lg:hidden h-14 rounded-full border border-[var(--border-default)] vc-glass shadow-[var(--shadow-dropdown)] px-3 flex items-center justify-around"
    >
      {MOBILE_TABS.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            aria-label={item.label}
            className={({ isActive }) =>
              [
                'flex items-center justify-center h-10 w-12 rounded-full transition-colors',
                isActive
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
              ].join(' ')
            }
          >
            <Icon className="h-5 w-5" />
          </NavLink>
        )
      })}

      <NavLink
        to="/profile"
        aria-label="Profile"
        className={({ isActive }) =>
          [
            'flex items-center justify-center h-10 w-12 rounded-full transition-colors',
            isActive ? 'bg-[var(--bg-elevated)]' : '',
          ].join(' ')
        }
      >
        <Avatar src={user?.avatar} name={user?.displayName ?? 'Profile'} size="xs" />
      </NavLink>
    </nav>
  )
}
