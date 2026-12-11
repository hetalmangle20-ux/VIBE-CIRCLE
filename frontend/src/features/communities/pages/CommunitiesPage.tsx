import { Lock, Plus, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Select } from '../../../components/ui/Select'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Textarea } from '../../../components/ui/Textarea'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import type { PaginationMeta } from '../../../services/api/apiClient'
import { communityService, type Community } from '../services/communityService'

export function CommunitiesPage() {
  const { isAuthenticated } = useAuth()
  const { showToast } = useUI()

  const [communities, setCommunities] = useState<Community[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [privacyFilter, setPrivacyFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('general')
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public')
  const [isCreating, setIsCreating] = useState(false)

  const loadCommunities = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await communityService.listCommunities({
        search,
        privacy: privacyFilter || undefined,
        page,
      })
      setCommunities(res.results)
      setPagination(res.pagination)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load communities.')
    } finally {
      setIsLoading(false)
    }
  }, [search, privacyFilter, page])

  useEffect(() => {
    void loadCommunities()
  }, [loadCommunities])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || isCreating) return
    setIsCreating(true)
    try {
      await communityService.createCommunity({
        name: name.trim(),
        description: description.trim(),
        category: category.trim() || 'general',
        privacy,
      })
      setCreateOpen(false)
      setName('')
      setDescription('')
      showToast('Community created!', { variant: 'success' })
      void loadCommunities()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create community.', {
        variant: 'error',
      })
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <AppLayout title="Communities">
      <PageContainer maxWidth="wide" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Communities</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Discover creator circles, join discussions, and share community posts.
            </p>
          </div>
          {isAuthenticated && (
            <Button
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Create Community
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val)
              setPage(1)
            }}
            placeholder="Search communities..."
          />
          <Select
            value={privacyFilter}
            onChange={(val) => {
              setPrivacyFilter(val)
              setPage(1)
            }}
            options={[
              { value: '', label: 'All privacy levels' },
              { value: 'public', label: 'Public' },
              { value: 'private', label: 'Private' },
            ]}
          />
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} padding="md" className="space-y-2">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-12 w-full" />
              </Card>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadCommunities()} />
        ) : communities.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No communities found"
            description="Try a different search or create the first community."
          />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {communities.map((c) => (
                <Link key={c.id} to={`/communities/${c.slug}`}>
                  <Card padding="md" className="h-full space-y-3 hover:border-[var(--accent-violet)] transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          {c.name}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)] capitalize">
                          {c.category}
                        </p>
                      </div>
                      <Badge variant={c.privacy === 'private' ? 'warning' : 'default'}>
                        {c.privacy === 'private' && <Lock className="h-3 w-3" />}
                        {c.privacy}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {c.description || 'No description provided.'}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1">
                      <span>{c.member_count} members</span>
                      <span>{c.posts_count} posts</span>
                    </div>
                  </Card>
                </Link>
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

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Community">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Community Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Textarea
            label="Description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Input
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <Select
            label="Privacy"
            value={privacy}
            onChange={(val) => setPrivacy(val as 'public' | 'private')}
            options={[
              { value: 'public', label: 'Public — anyone can join and view' },
              { value: 'private', label: 'Private — approval required to join' },
            ]}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isCreating}>
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  )
}
