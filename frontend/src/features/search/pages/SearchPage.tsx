import { Clock, Hash, Search as SearchIcon, TrendingUp, Users, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Hashtag } from '../../../components/shared/Hashtag'
import { PostCard } from '../../../components/shared/PostCard'
import { UserCard } from '../../../components/shared/UserCard'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { useAuth } from '../../../context/AuthContext'
import { useDebounce } from '../../../hooks/useDebounce'
import type { Post } from '../../../types/post'
import type { User } from '../../../types/user'
import { formatCompactNumber } from '../../../utils/formatNumber'
import type { Community } from '../../communities/services/communityService'
import { feedService } from '../../feed/services/feedService'
import {
  searchService,
  type RecentSearchItem,
  type SearchHashtagItem,
} from '../services/searchService'

type SearchTab = 'all' | 'users' | 'posts' | 'communities' | 'hashtags'

const SEARCH_TABS: TabItem<SearchTab>[] = [
  { id: 'all', label: 'All' },
  { id: 'users', label: 'Creators' },
  { id: 'posts', label: 'Posts' },
  { id: 'communities', label: 'Communities' },
  { id: 'hashtags', label: 'Hashtags' },
]

export function SearchPage() {
  const { isAuthenticated } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const paramQuery = searchParams.get('q') ?? ''
  const [query, setQuery] = useState(paramQuery)
  const [activeTab, setActiveTab] = useState<SearchTab>('all')
  const debouncedQuery = useDebounce(query, 250)

  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([])
  const [trendingHashtags, setTrendingHashtags] = useState<SearchHashtagItem[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [hashtags, setHashtags] = useState<SearchHashtagItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setQuery(paramQuery)
  }, [paramQuery])

  useEffect(() => {
    void searchService
      .getDiscovery()
      .then((d) => setTrendingHashtags(d.trendingHashtags))
      .catch(() => {})

    if (isAuthenticated) {
      void searchService
        .getRecentSearches()
        .then((res) => setRecentSearches(res.results ?? []))
        .catch(() => {})
    }
  }, [isAuthenticated])

  const runSearch = useCallback(async () => {
    const clean = debouncedQuery.trim()
    if (!clean) {
      setUsers([])
      setPosts([])
      setCommunities([])
      setHashtags([])
      setError(null)
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const res = await searchService.globalSearch(clean, 10)
      setUsers(res.users)
      setPosts(res.posts)
      setCommunities(res.communities)
      setHashtags(res.hashtags)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete search.')
    } finally {
      setIsLoading(false)
    }
  }, [debouncedQuery])

  useEffect(() => {
    void runSearch()
  }, [runSearch])

  const handleQueryChange = (next: string) => {
    setQuery(next)
    if (next.trim()) {
      setSearchParams({ q: next }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  const saveRecentSearch = async (term: string) => {
    const clean = term.trim()
    if (!clean || !isAuthenticated) return
    try {
      const saved = await searchService.saveRecentSearch(clean)
      setRecentSearches((prev) => [saved, ...prev.filter((i) => i.query !== clean)])
    } catch {
      // Ignore non-critical recent save failure
    }
  }

  const hasResults =
    users.length > 0 || posts.length > 0 || communities.length > 0 || hashtags.length > 0

  return (
    <AppLayout title="Search" hideDesktopHeader>
      <PageContainer maxWidth="wide" className="space-y-5">
        <div className="mx-auto max-w-md pt-1">
          <SearchInput
            value={query}
            onChange={handleQueryChange}
            onSubmitSearch={() => void saveRecentSearch(query)}
            placeholder="Search creators, posts, communities, hashtags..."
          />
        </div>

        {!debouncedQuery.trim() && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card padding="lg" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Clock className="h-4 w-4 text-[var(--accent-secondary)]" />
                  Recent Searches
                </h2>
                {recentSearches.length > 0 && isAuthenticated && (
                  <button
                    type="button"
                    onClick={() =>
                      void searchService.clearRecentSearches().then(() => setRecentSearches([]))
                    }
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
              {recentSearches.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No recent searches.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 py-1 text-xs text-[var(--text-secondary)]"
                    >
                      <button
                        type="button"
                        onClick={() => handleQueryChange(item.query)}
                        className="hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {item.query}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${item.query}`}
                        onClick={() =>
                          void searchService
                            .deleteRecentSearch(item.id)
                            .then(() =>
                              setRecentSearches((prev) => prev.filter((r) => r.id !== item.id)),
                            )
                        }
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </Card>

            <Card padding="lg" className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <TrendingUp className="h-4 w-4 text-[var(--accent-pink)]" />
                Trending Hashtags
              </h2>
              {trendingHashtags.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No trending hashtags yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {trendingHashtags.map((item) => {
                    const tagName = item.tag || item.name || ''
                    if (!tagName) return null
                    return (
                      <button
                        key={tagName}
                        type="button"
                        onClick={() => handleQueryChange(`#${tagName}`)}
                        className="cursor-pointer"
                      >
                        <Hashtag tag={tagName} />
                      </button>
                    )
                  })}
                </div>
              )}
            </Card>
          </div>
        )}

        {debouncedQuery.trim() && (
          <>
            <Tabs items={SEARCH_TABS} activeId={activeTab} onChange={setActiveTab} />

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : error ? (
              <ErrorState message={error} onRetry={() => void runSearch()} />
            ) : !hasResults ? (
              <EmptyState
                icon={<SearchIcon className="h-5 w-5" />}
                title={`No results for "${debouncedQuery}"`}
                description="Try searching a creator username, community, or hashtag."
              />
            ) : (
              <div className="space-y-6">
                {(activeTab === 'all' || activeTab === 'users') && users.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Creators ({users.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {users.map((u) => (
                        <UserCard key={u.id} user={u} showBio />
                      ))}
                    </div>
                  </section>
                )}

                {(activeTab === 'all' || activeTab === 'communities') && communities.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Communities ({communities.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {communities.map((c) => (
                        <Link key={c.id} to={`/communities/${c.slug}`}>
                          <Card padding="md" className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-[var(--text-primary)]">
                                {c.name}
                              </p>
                              <p className="text-xs text-[var(--text-muted)]">
                                {c.member_count} members
                              </p>
                            </div>
                            <Users className="h-4 w-4 text-[var(--accent-secondary)]" />
                          </Card>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {(activeTab === 'all' || activeTab === 'hashtags') && hashtags.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Hashtags ({hashtags.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {hashtags.map((h) => {
                        const tagName = h.tag || h.name || ''
                        if (!tagName) return null
                        return (
                          <button
                            key={tagName}
                            type="button"
                            onClick={() => handleQueryChange(`#${tagName}`)}
                            className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] px-4 py-3 text-left hover:border-[var(--accent-violet)] transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                              <Hash className="h-4 w-4 text-[var(--accent-secondary)]" />
                              {tagName}
                            </span>
                            <span className="text-xs text-[var(--text-muted)]">
                              {formatCompactNumber(h.total_count ?? h.posts_count)} posts
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </section>
                )}

                {(activeTab === 'all' || activeTab === 'posts') && posts.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Posts ({posts.length})
                    </h3>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {posts.map((post) => (
                        <PostCard
                          key={post.id}
                          post={post}
                          onToggleLike={(id) => void feedService.toggleLike(id, post.isLiked)}
                          onToggleBookmark={(id) =>
                            void feedService.toggleBookmark(id, post.isBookmarked)
                          }
                          onAddComment={(id, content) =>
                            void feedService.addComment(id, content)
                          }
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </PageContainer>
    </AppLayout>
  )
}
