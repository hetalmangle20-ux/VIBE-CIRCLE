import { Compass, Film, Home, PlusSquare, Search, User } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/create', label: 'Create', icon: PlusSquare },
  { to: '/reels', label: 'Reels', icon: Film },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/profile', label: 'Profile', icon: User },
]

export function MobileNavigation() {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-0 inset-x-0 z-30 lg:hidden h-16 border-t border-[var(--border-default)] vc-glass px-2 flex items-center justify-around"
    >
      {MOBILE_TABS.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              [
                'flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[10px] font-medium transition-colors',
                isActive ? 'text-[var(--accent-secondary)]' : 'text-[var(--text-muted)]',
              ].join(' ')
            }
          >
            <Icon className="h-5 w-5" />
            <span>{item.label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}
