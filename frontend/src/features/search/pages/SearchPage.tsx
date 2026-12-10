import { Clock, Hash, Search as SearchIcon, TrendingUp, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Hashtag } from '../../../components/shared/Hashtag'
import { PostCard } from '../../../components/shared/PostCard'
import { UserCard } from '../../../components/shared/UserCard'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { useDebounce } from '../../../hooks/useDebounce'
import { useLocalStorage } from '../../../hooks/useLocalStorage'
import { TRENDING_HASHTAGS } from '../../../services/mock/mockData'
import { STORAGE_KEYS } from '../../../utils/constants'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { useFeed } from '../../feed/hooks/useFeed'
import { searchService } from '../services/searchService'

type SearchTab = 'all' | 'users' | 'posts' | 'hashtags'

const SEARCH_TABS: TabItem<SearchTab>[] = [
  { id: 'all', label: 'All' },
  { id: 'users', label: 'Creators' },
  { id: 'posts', label: 'Posts' },
  { id: 'hashtags', label: 'Hashtags' },
]

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramQuery = searchParams.get('q') ?? ''
  const [query, setQuery] = useState(paramQuery)
  const [activeTab, setActiveTab] = useState<SearchTab>('all')
  const [recentSearches, setRecentSearches] = useLocalStorage<string[]>(
    STORAGE_KEYS.RECENT_SEARCHES,
    ['#motiondesign', 'Maya Lin', 'desksetup'],
  )
  const debouncedQuery = useDebounce(query, 200)
  const { toggleLike, toggleBookmark, addComment } = useFeed()

  useEffect(() => {
    setQuery(paramQuery)
  }, [paramQuery])

  const handleQueryChange = (next: string) => {
    setQuery(next)
    if (next.trim()) {
      setSearchParams({ q: next }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  const saveRecentSearch = (term: string) => {
    const clean = term.trim()
    if (!clean) return
    setRecentSearches((prev) => [clean, ...prev.filter((t) => t !== clean)].slice(0, 6))
  }

  const users = useMemo(() => searchService.searchUsers(debouncedQuery), [debouncedQuery])
  const posts = useMemo(() => searchService.searchPosts(debouncedQuery), [debouncedQuery])
  const hashtags = useMemo(() => searchService.searchHashtags(debouncedQuery), [debouncedQuery])

  const hasResults = users.length > 0 || posts.length > 0 || hashtags.length > 0

  return (
    <AppLayout title="Search" hideDesktopHeader>
      <PageContainer maxWidth="wide" className="space-y-5">
        <div className="mx-auto max-w-md pt-1">
          <SearchInput
            value={query}
            onChange={handleQueryChange}
            onSubmitSearch={() => saveRecentSearch(query)}
            placeholder="Search"
          />
        </div>

        {/* Recent & Trending Searches when input is empty */}
        {!debouncedQuery.trim() && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card padding="md" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" /> Recent Searches
                </h2>
                {recentSearches.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRecentSearches([])}
                    className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              {recentSearches.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No recent searches yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {recentSearches.map((term) => (
                    <span
                      key={term}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 py-1 text-xs text-[var(--text-secondary)]"
                    >
                      <button
                        type="button"
                        onClick={() => handleQueryChange(term)}
                        className="hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {term}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${term}`}
                        onClick={() =>
                          setRecentSearches((prev) => prev.filter((item) => item !== term))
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

            <Card padding="md" className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--accent-pink)]" /> Trending Now
              </h2>
              <div className="flex flex-wrap gap-2">
                {TRENDING_HASHTAGS.slice(0, 5).map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => handleQueryChange(`#${item.tag}`)}
                    className="rounded-full bg-[var(--accent-violet-soft)] border border-[var(--accent-violet)]/30 px-3 py-1 text-xs font-medium text-[var(--accent-secondary)] hover:bg-[var(--accent-violet)]/25 cursor-pointer transition-colors"
                  >
                    #{item.tag}
                  </button>
                ))}
              </div>
            </Card>
          </div>
        )}

        <Tabs items={SEARCH_TABS} activeId={activeTab} onChange={setActiveTab} />

        {!hasResults ? (
          <EmptyState
            icon={<SearchIcon className="h-6 w-6" />}
            title="No matches found"
            description={`We couldn't find anything matching "${debouncedQuery}". Try another keyword or hashtag.`}
            actionLabel="Clear search"
            onAction={() => handleQueryChange('')}
          />
        ) : (
          <div className="space-y-6">
            {(activeTab === 'all' || activeTab === 'users') && users.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Creators ({users.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {users.map((u) => (
                    <UserCard key={u.id} user={u} showBio />
                  ))}
                </div>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'hashtags') && hashtags.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Hashtags ({hashtags.length})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {hashtags.map((h) => (
                    <Card key={h.tag} padding="sm" interactive className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-violet-soft)] text-[var(--accent-secondary)]">
                        <Hash className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <Hashtag tag={h.tag} />
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {formatCompactNumber(h.postsCount)} posts
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {(activeTab === 'all' || activeTab === 'posts') && posts.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Posts ({posts.length})
                </h3>
                <div className="space-y-4">
                  {posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      onToggleLike={toggleLike}
                      onToggleBookmark={toggleBookmark}
                      onAddComment={addComment}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </PageContainer>
    </AppLayout>
  )
}
