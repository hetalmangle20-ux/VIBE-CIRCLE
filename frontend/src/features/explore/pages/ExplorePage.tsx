import { Compass, Heart, Play } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { UserCard } from '../../../components/shared/UserCard'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { MediaViewer } from '../../../components/ui/MediaViewer'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Skeleton } from '../../../components/ui/Skeleton'
import type { Post } from '../../../types/post'
import type { User } from '../../../types/user'
import { formatCompactNumber } from '../../../utils/formatNumber'
import type { Reel } from '../../reels/types/reel.types'
import { searchService } from '../../search/services/searchService'

type ExploreFilter = 'all' | 'posts' | 'reels'

export function ExplorePage() {
  const [filter, setFilter] = useState<ExploreFilter>('all')
  const [query, setQuery] = useState('')
  const [suggestedUsers, setSuggestedUsers] = useState<User[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [reels, setReels] = useState<Reel[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)

  const loadDiscovery = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await searchService.getDiscovery()
      setSuggestedUsers(data.suggestedUsers)
      setPosts(data.popularPosts)
      setReels(data.popularReels)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load discovery feed.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDiscovery()
  }, [loadDiscovery])

  const gridItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    const postItems =
      filter === 'reels'
        ? []
        : posts
            .filter((p) => p.media[0]?.url)
            .map((p) => ({
              id: `post-${p.id}`,
              kind: 'post' as const,
              title: p.caption,
              image: p.media[0].url,
              likes: p.likesCount,
              authorName: p.author.displayName,
            }))
    const reelItems =
      filter === 'posts'
        ? []
        : reels.map((r) => ({
            id: `reel-${r.id}`,
            kind: 'reel' as const,
            title: r.title || r.caption,
            image: r.thumbnail || r.author.avatar,
            likes: r.likesCount,
            authorName: r.author.displayName,
          }))

    const combined = [...postItems, ...reelItems]
    if (!q) return combined
    return combined.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.authorName.toLowerCase().includes(q),
    )
  }, [filter, posts, reels, query])

  return (
    <AppLayout title="Explore" hideDesktopHeader>
      <PageContainer maxWidth="wide" className="space-y-5">
        <div className="mx-auto max-w-md pt-1">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter discovery feed..."
          />
        </div>

        <div className="flex items-center justify-center gap-2 overflow-x-auto vc-scrollbar-hide pb-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'posts', label: 'Popular Posts' },
              { id: 'reels', label: 'Popular Reels' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              className={[
                'rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer border',
                filter === pill.id
                  ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-transparent'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadDiscovery()} />
        ) : gridItems.length === 0 ? (
          <EmptyState
            icon={<Compass className="h-5 w-5" />}
            title="Nothing in discovery yet"
            description="Popular posts and reels will appear here as creators publish content."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
            {gridItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreviewSrc(item.image)}
                className="group relative aspect-[3/4] overflow-hidden bg-[var(--bg-card)] cursor-pointer text-left"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {item.kind === 'reel' && (
                  <span className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white">
                    <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
                  </span>
                )}
                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                  <p className="text-xs font-semibold text-white line-clamp-2">{item.title}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-white/80">
                    <span>{item.authorName}</span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3 fill-white" />
                      {formatCompactNumber(item.likes)}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {suggestedUsers.length > 0 && (
          <div className="pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Suggested Creators
              </h2>
              <Link
                to="/search"
                className="text-xs font-medium text-[var(--accent-secondary)] hover:underline"
              >
                See all
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {suggestedUsers.slice(0, 3).map((u) => (
                <UserCard key={u.id} user={u} showBio />
              ))}
            </div>
          </div>
        )}
      </PageContainer>

      <MediaViewer
        isOpen={Boolean(previewSrc)}
        src={previewSrc ?? ''}
        onClose={() => setPreviewSrc(null)}
      />
    </AppLayout>
  )
}
