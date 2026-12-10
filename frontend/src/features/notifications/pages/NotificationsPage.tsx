import { AtSign, Bell, CheckCheck, Heart, MessageCircle, UserPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { useUI } from '../../../context/UIContext'
import { useLocalStorage } from '../../../hooks/useLocalStorage'
import { STORAGE_KEYS } from '../../../utils/constants'
import { formatRelativeTime } from '../../../utils/formatDate'
import { MOCK_NOTIFICATIONS } from '../data/mockNotifications'
import type { NotificationType } from '../types/notification.types'

type FilterTab = 'all' | 'unread' | 'likes' | 'comments' | 'follows'

const TYPE_ICON_MAP: Record<NotificationType, { icon: typeof Heart; color: string }> = {
  like: { icon: Heart, color: 'bg-[#EC4899]/15 text-[#EC4899]' },
  comment: { icon: MessageCircle, color: 'bg-[#38BDF8]/15 text-[#38BDF8]' },
  follow: { icon: UserPlus, color: 'bg-[#7C3AED]/20 text-[#A78BFA]' },
  mention: { icon: AtSign, color: 'bg-[#F59E0B]/15 text-[#F59E0B]' },
  message: { icon: MessageCircle, color: 'bg-[#22C55E]/15 text-[#22C55E]' },
}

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

  const tabs: TabItem<FilterTab>[] = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: 'Unread', badge: unreadCount },
    { id: 'likes', label: 'Likes' },
    { id: 'comments', label: 'Comments' },
    { id: 'follows', label: 'Follows' },
  ]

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

  const markAsRead = (id: string) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const markAllAsRead = () => {
    setReadIds(MOCK_NOTIFICATIONS.map((n) => n.id))
    showToast('All notifications marked as read', { variant: 'success' })
  }

  return (
    <AppLayout title="Notifications" showRightSidebar>
      <PageContainer maxWidth="narrow" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-[var(--text-secondary)]">
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'You are all caught up'}
          </p>
          {unreadCount > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={markAllAsRead}
              leftIcon={<CheckCheck className="h-4 w-4" />}
            >
              Mark all read
            </Button>
          )}
        </div>

        <Tabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No notifications here"
            description="When creators like, comment, or follow your work, updates will appear here."
          />
        ) : (
          <Card padding="none" className="divide-y divide-[var(--border-subtle)] overflow-hidden">
            {filtered.map((item) => {
              const meta = TYPE_ICON_MAP[item.type]
              const Icon = meta.icon
              return (
                <div
                  key={item.id}
                  onClick={() => markAsRead(item.id)}
                  className={[
                    'flex items-start justify-between gap-3 p-4 transition-colors cursor-pointer',
                    item.isRead
                      ? 'hover:bg-[var(--bg-hover)]'
                      : 'bg-[var(--accent-violet-soft)]/50 hover:bg-[var(--accent-violet-soft)]',
                  ].join(' ')}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar
                        src={item.actor.avatar}
                        name={item.actor.displayName}
                        size="md"
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-[var(--bg-card)] ${meta.color}`}
                      >
                        <Icon className="h-3 w-3" />
                      </span>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <p className="text-sm text-[var(--text-primary)] leading-snug">
                        <Link
                          to={`/profile/${item.actor.username}`}
                          className="font-semibold hover:underline inline-flex items-center gap-1 mr-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span>{item.actor.displayName}</span>
                          {item.actor.verified && <VerifiedBadge />}
                        </Link>
                        <span className="text-[var(--text-secondary)]">{item.text}</span>
                      </p>
                      {item.preview && (
                        <p className="text-xs text-[var(--text-muted)] italic">{item.preview}</p>
                      )}
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                        <Link
                          to={item.targetPath}
                          onClick={(e) => {
                            e.stopPropagation()
                            markAsRead(item.id)
                          }}
                          className="text-[11px] font-medium text-[var(--accent-secondary)] hover:underline"
                        >
                          View →
                        </Link>
                      </div>
                    </div>
                  </div>

                  {!item.isRead && (
                    <span
                      aria-label="Unread"
                      className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--accent-pink)]"
                    />
                  )}
                </div>
              )
            })}
          </Card>
        )}
      </PageContainer>
    </AppLayout>
  )
}
