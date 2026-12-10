import { Bell, CheckCheck, ChevronRight, UserPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { FollowButton } from '../../../components/shared/FollowButton'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/EmptyState'
import { useUI } from '../../../context/UIContext'
import { useLocalStorage } from '../../../hooks/useLocalStorage'
import { MOCK_USERS } from '../../../services/mock/mockData'
import { STORAGE_KEYS } from '../../../utils/constants'
import { formatRelativeTime } from '../../../utils/formatDate'
import { MOCK_NOTIFICATIONS } from '../data/mockNotifications'
import type { NotificationItemData } from '../types/notification.types'

type FilterTab = 'all' | 'unread' | 'likes' | 'comments' | 'follows'

const FILTER_PILLS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'likes', label: 'Likes' },
  { id: 'comments', label: 'Comments' },
  { id: 'follows', label: 'Follows' },
]

const THUMBNAILS = [
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=160&q=80',
  'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=160&q=80',
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=160&q=80',
]

export function NotificationsPage() {
  const { showToast } = useUI()
  const [readIds, setReadIds] = useLocalStorage<string[]>(
    STORAGE_KEYS.READ_NOTIFICATION_IDS,
    ['n-4', 'n-5'],
  )
  const [activeTab, setActiveTab] = useState<FilterTab>('all')

  const items = useMemo(
    () =>
      MOCK_NOTIFICATIONS.map((item) => ({
        ...item,
        isRead: readIds.includes(item.id),
      })),
    [readIds],
  )

  const unreadCount = items.filter((i) => !i.isRead).length

  const filtered = useMemo(() => {
    switch (activeTab) {
      case 'unread':
        return items.filter((i) => !i.isRead)
      case 'likes':
        return items.filter((i) => i.type === 'like')
      case 'comments':
        return items.filter((i) => i.type === 'comment' || i.type === 'mention')
      case 'follows':
        return items.filter((i) => i.type === 'follow')
      default:
        return items
    }
  }, [items, activeTab])

  const todayItems = filtered.slice(0, 2)
  const earlierItems = filtered.slice(2)

  const markAsRead = (id: string) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const markAllAsRead = () => {
    setReadIds(MOCK_NOTIFICATIONS.map((n) => n.id))
    showToast('All notifications marked as read', { variant: 'success' })
  }

  const renderRow = (item: NotificationItemData, idx: number) => (
    <div
      key={item.id}
      onClick={() => markAsRead(item.id)}
      className={[
        'flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors cursor-pointer',
        item.isRead ? 'hover:bg-[var(--bg-hover)]' : 'bg-[var(--accent-violet-soft)]/45',
      ].join(' ')}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Avatar src={item.actor.avatar} name={item.actor.displayName} size="md" />
        <div className="min-w-0">
          <p className="text-sm text-[var(--text-primary)] leading-snug">
            <Link
              to={`/profile/${item.actor.username}`}
              onClick={(e) => e.stopPropagation()}
              className="font-semibold hover:underline inline-flex items-center gap-1 mr-1"
            >
              <span>{item.actor.username}</span>
              {item.actor.verified && <VerifiedBadge />}
            </Link>
            <span className="text-[var(--text-secondary)]">{item.text}</span>{' '}
            <span className="text-xs text-[var(--text-muted)]">
              {formatRelativeTime(item.createdAt)}
            </span>
          </p>
          {item.preview && (
            <p className="mt-0.5 text-xs text-[var(--text-muted)] truncate">{item.preview}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {!item.isRead && <span className="h-2 w-2 rounded-full bg-[var(--accent-violet)]" />}
        {item.type === 'follow' ? (
          <FollowButton userId={item.actor.id} displayName={item.actor.displayName} size="sm" />
        ) : (
          <Link to={item.targetPath} onClick={(e) => e.stopPropagation()}>
            <img
              src={THUMBNAILS[idx % THUMBNAILS.length]}
              alt="Post preview"
              className="h-11 w-11 rounded-lg object-cover border border-[var(--border-default)]"
            />
          </Link>
        )}
      </div>
    </div>
  )

  return (
    <AppLayout title="Notifications" showRightSidebar hideDesktopHeader>
      <PageContainer maxWidth="narrow" className="space-y-5 pt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">Notifications</h2>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllAsRead}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              Mark all read
            </Button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto vc-scrollbar-hide pb-1">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveTab(pill.id)}
              className={[
                'rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border',
                activeTab === pill.id
                  ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-transparent'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {pill.label}
              {pill.id === 'unread' && unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          ))}
        </div>

        {/* Follow Request Row matching reference */}
        <Link
          to={`/profile/${MOCK_USERS[2].username}`}
          className="flex items-center justify-between rounded-xl px-3 py-2.5 hover:bg-[var(--bg-hover)] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <Avatar src={MOCK_USERS[2].avatar} name={MOCK_USERS[2].displayName} size="md" />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-violet)] text-white">
                <UserPlus className="h-2.5 w-2.5" />
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Follow requests</p>
              <p className="text-xs text-[var(--text-muted)]">@{MOCK_USERS[2].username} + 2 others</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-blue)]" />
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </div>
        </Link>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No notifications here"
            description="When creators like, comment, or follow your work, updates will appear here."
          />
        ) : (
          <div className="space-y-6">
            {todayItems.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="px-3 text-sm font-bold text-[var(--text-primary)]">Today</h3>
                {todayItems.map((item, idx) => renderRow(item, idx))}
              </section>
            )}

            {earlierItems.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="px-3 text-sm font-bold text-[var(--text-primary)]">This week</h3>
                {earlierItems.map((item, idx) => renderRow(item, idx + 2))}
              </section>
            )}
          </div>
        )}
      </PageContainer>
    </AppLayout>
  )
}
