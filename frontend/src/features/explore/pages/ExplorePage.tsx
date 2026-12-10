import { Heart, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { UserCard } from '../../../components/shared/UserCard'
import { MediaViewer } from '../../../components/ui/MediaViewer'
import { SearchInput } from '../../../components/ui/SearchInput'
import { MOCK_USERS } from '../../../services/mock/mockData'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { MOCK_EXPLORE_ITEMS } from '../data/mockExplore'
import type { ExploreCategory, ExploreItem } from '../types/explore.types'

const CATEGORIES: { id: ExploreCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'design', label: '3D & Design' },
  { id: 'music', label: 'Music' },
  { id: 'photography', label: 'Photography' },
  { id: 'tech', label: 'Tech' },
  { id: 'culinary', label: 'Culinary' },
]

export function ExplorePage() {
  const [category, setCategory] = useState<ExploreCategory>('all')
  const [query, setQuery] = useState('')
  const [previewItem, setPreviewItem] = useState<ExploreItem | null>(null)

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    return MOCK_EXPLORE_ITEMS.filter((item) => {
      const matchCat = category === 'all' || item.category === category
      const matchQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q)
      return matchCat && matchQuery
    })
  }, [category, query])

  return (
    <AppLayout title="Explore" hideDesktopHeader>
      <PageContainer maxWidth="wide" className="space-y-5">
        {/* Centered Pill Search Bar matching reference */}
        <div className="mx-auto max-w-md pt-1">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center justify-center gap-2 overflow-x-auto vc-scrollbar-hide pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={[
                'rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer border',
                category === cat.id
                  ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-transparent'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* 4-Column Tight-Gap Media Grid matching reference */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
          {filteredItems.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreviewItem(item)}
              className="group relative aspect-[3/4] overflow-hidden bg-[var(--bg-card)] cursor-pointer text-left"
            >
              <img
                src={item.imageUrl}
                alt={item.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
              />
              {/* Top-right video/reel badge like reference */}
              {idx % 2 === 0 && (
                <span className="absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-md bg-black/50 text-white backdrop-blur-xs">
                  <Play className="h-3.5 w-3.5 fill-white" />
                </span>
              )}
              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3">
                <div />
                <div className="flex items-center justify-between text-white">
                  <span className="text-xs font-semibold truncate">@{item.authorUsername}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold">
                    <Heart className="h-3.5 w-3.5 fill-white" />
                    {formatCompactNumber(item.likesCount)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Suggested Creators */}
        <section className="pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Creators to Follow</h3>
            <Link to="/search" className="text-xs text-[var(--accent-secondary)] hover:underline">
              Search all →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {MOCK_USERS.map((creator) => (
              <UserCard key={creator.id} user={creator} showBio />
            ))}
          </div>
        </section>
      </PageContainer>

      <MediaViewer
        isOpen={Boolean(previewItem)}
        src={previewItem?.imageUrl ?? ''}
        alt={previewItem?.title}
        caption={previewItem ? `${previewItem.title} by @${previewItem.authorUsername}` : undefined}
        onClose={() => setPreviewItem(null)}
      />
    </AppLayout>
  )
}
