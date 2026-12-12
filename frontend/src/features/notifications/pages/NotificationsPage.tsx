import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { IconButton } from '../../../components/ui/IconButton'
import { Pagination } from '../../../components/ui/Pagination'
import { Skeleton } from '../../../components/ui/Skeleton'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import type { PaginationMeta } from '../../../services/api/apiClient'
import { formatRelativeTime } from '../../../utils/formatDate'
import {
  notificationService,
  type BackendNotification,
} from '../services/notificationService'

type FilterTab = 'all' | 'unread' | 'likes' | 'comments' | 'follows'

const FILTER_PILLS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'likes', label: 'Likes' },
  { id: 'comments', label: 'Comments' },
  { id: 'follows', label: 'Follows' },
]

export function NotificationsPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useUI()

  const [items, setItems] = useState<BackendNotification[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const res = await notificationService.listNotifications({
        filter: activeTab,
        page,
      })
      setItems(res.results)
      setPagination(res.pagination)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.')
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated, activeTab, page])

  useEffect(() => {
    void loadNotifications()
  }, [loadNotifications])

  const unreadCount = items.filter((i) => !i.is_read).length

  const markAsRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    await notificationService.markRead(id).catch(() => {})
  }

  const markAllAsRead = async () => {
    await notificationService.markAllRead()
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    showToast('All notifications marked as read', { variant: 'success' })
  }

  const handleDelete = async (id: string) => {
    await notificationService.deleteNotification(id)
    setItems((prev) => prev.filter((n) => n.id !== id))
    showToast('Notification removed', { variant: 'info' })
  }

  if (!isAuthenticated) {
    return (
      <AppLayout title="Notifications" hideDesktopHeader>
        <PageContainer maxWidth="narrow" className="pt-8">
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="Sign in to view notifications"
            description="Activity from your circle appears here once you sign in."
          />
        </PageContainer>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Notifications" hideDesktopHeader>
      <PageContainer maxWidth="narrow" className="space-y-4">
        <div className="flex items-center justify-between pt-2">
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Notifications</h1>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<CheckCheck className="h-4 w-4" />}
              onClick={() => void markAllAsRead()}
            >
              Mark all read
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto vc-scrollbar-hide pb-1">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                setActiveTab(pill.id)
                setPage(1)
              }}
              className={[
                'rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer border',
                activeTab === pill.id
                  ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-transparent'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadNotifications()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="No notifications here"
            description="When people like, comment, follow, or message you, you'll see it here."
          />
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-[var(--border-default)]/40 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-card)] overflow-hidden">
              {items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => !item.is_read && void markAsRead(item.id)}
                  className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                    !item.is_read ? 'bg-[var(--accent-violet-soft)]/30' : 'hover:bg-[var(--bg-hover)]/50'
                  }`}
                >
                  <Link
                    to={item.target_path || '/notifications'}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <Avatar
                      src={item.actor?.avatar_url}
                      name={item.actor?.display_name ?? 'Vibe Circle'}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[var(--text-primary)] leading-snug">
                        {item.actor && (
                          <span className="inline-flex items-center gap-1 font-semibold mr-1">
                            {item.actor.username}
                            {item.actor.is_verified && <VerifiedBadge />}
                          </span>
                        )}
                        <span className="text-[var(--text-secondary)]">{item.text}</span>{' '}
                        <span className="text-[var(--text-muted)]">
                          {formatRelativeTime(item.created_at)}
                        </span>
                      </p>
                      {item.preview && (
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)] truncate">
                          {item.preview}
                        </p>
                      )}
                    </div>
                  </Link>
                  <div className="flex items-center gap-1 shrink-0">
                    {!item.is_read && (
                      <span
                        className="h-2 w-2 rounded-full bg-[var(--accent-violet)]"
                        aria-label="Unread"
                      />
                    )}
                    <IconButton
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      label="Delete notification"
                      size="sm"
                      onClick={() => void handleDelete(item.id)}
                    />
                  </div>
                </div>
              ))}
            </div>

            {pagination && (
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.total_pages}
                onPageChange={setPage}
              />
            )}
          </div>
        )}
      </PageContainer>
    </AppLayout>
  )
}
