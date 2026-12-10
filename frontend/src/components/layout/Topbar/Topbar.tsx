import { Bell, LogOut, Menu, MessageCircle, Plus, Settings, Sparkles, User } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { Avatar } from '../../ui/Avatar'
import { Dropdown, type DropdownItem } from '../../ui/Dropdown'
import { IconButton } from '../../ui/IconButton'
import { SearchInput } from '../../ui/SearchInput'

interface TopbarProps {
  title: string
}

export function Topbar({ title }: TopbarProps) {
  const { user, logout } = useAuth()
  const { setMobileDrawerOpen, showToast } = useUI()
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()

  const handleSearchSubmit = () => {
    const q = searchQuery.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }

  const profileMenuItems: DropdownItem[] = [
    {
      id: 'profile',
      label: 'View Profile',
      icon: <User className="h-3.5 w-3.5" />,
      onClick: () => navigate('/profile'),
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="h-3.5 w-3.5" />,
      onClick: () => navigate('/settings'),
    },
    {
      id: 'logout',
      label: 'Logout',
      icon: <LogOut className="h-3.5 w-3.5" />,
      danger: true,
      onClick: () => {
        logout()
        showToast('Signed out', { variant: 'info' })
        navigate('/login')
      },
    },
  ]

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[var(--border-default)] vc-glass px-4 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="lg:hidden">
          <IconButton
            icon={<Menu className="h-5 w-5" />}
            label="Open navigation menu"
            onClick={() => setMobileDrawerOpen(true)}
          />
        </div>
        <Link to="/" className="flex items-center gap-2 lg:hidden">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg vc-gradient-bg text-white">
            <Sparkles className="h-4 w-4" />
          </span>
        </Link>
        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] truncate">{title}</h1>
      </div>

      {/* Global Search (hidden on very small mobile, shown on sm+) */}
      <div className="hidden sm:block flex-1 max-w-md mx-4">
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          onSubmitSearch={handleSearchSubmit}
          placeholder="Search VIBE-CIRCLE..."
        />
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <IconButton
          icon={<Plus className="h-5 w-5" />}
          label="Create post"
          variant="surface"
          size="sm"
          className="sm:hidden"
          onClick={() => navigate('/create')}
        />
        <Link to="/messages" className="relative">
          <IconButton icon={<MessageCircle className="h-5 w-5" />} label="Messages" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--accent-blue)]" />
        </Link>
        <Link to="/notifications" className="relative">
          <IconButton icon={<Bell className="h-5 w-5" />} label="Notifications" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--accent-pink)]" />
        </Link>

        {user && (
          <Dropdown
            trigger={
              <button
                type="button"
                aria-label="Open profile menu"
                className="ml-1 rounded-full cursor-pointer focus:outline-none"
              >
                <Avatar src={user.avatar} name={user.displayName} size="sm" status="online" />
              </button>
            }
            items={profileMenuItems}
          />
        )}
      </div>
    </header>
  )
}
