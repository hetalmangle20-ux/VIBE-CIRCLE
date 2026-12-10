import { Flame, Heart, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Hashtag } from '../../../components/shared/Hashtag'
import { UserCard } from '../../../components/shared/UserCard'
import { Badge } from '../../../components/ui/Badge'
import { Card } from '../../../components/ui/Card'
import { MediaViewer } from '../../../components/ui/MediaViewer'
import { SearchInput } from '../../../components/ui/SearchInput'
import { MOCK_USERS, TRENDING_HASHTAGS } from '../../../services/mock/mockData'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { MOCK_EXPLORE_ITEMS } from '../data/mockExplore'
import type { ExploreCategory, ExploreItem } from '../types/explore.types'

const CATEGORIES: { id: ExploreCategory; label: string }[] = [
  { id: 'all', label: 'All Vibes' },
  { id: 'design', label: '3D & Design' },
  { id: 'music', label: 'Music' },
  { id: 'photography', label: 'Photography' },
  { id: 'tech', label: 'Tech & Setups' },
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
    <AppLayout title="Explore">
      <PageContainer maxWidth="wide" className="space-y-6">
        {/* Featured Banner */}
        <Card
          padding="lg"
          className="relative overflow-hidden border-[var(--accent-violet)]/35 bg-gradient-to-r from-[#7C3AED]/20 via-[var(--bg-card)] to-[#EC4899]/15"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <Badge variant="violet">
                <Sparkles className="h-3 w-3" /> Curated Weekly Spotlight
              </Badge>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                Discover creators shaping the visual &amp; audio scene
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Browse trending collections, interactive shaders, desk setups, and emerging voices
                across VIBE-CIRCLE.
              </p>
            </div>
            <div className="w-full md:w-72">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Filter explore..."
              />
            </div>
          </div>
        </Card>

        {/* Categories */}
        <div className="flex items-center gap-2 overflow-x-auto vc-scrollbar-hide pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={[
                'rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-all cursor-pointer border',
                category === cat.id
                  ? 'vc-gradient-bg text-white border-transparent shadow-sm'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Media Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Flame className="h-4 w-4 text-[var(--accent-pink)]" />
              Trending Creations
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              {filteredItems.length} results
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => (
              <Card
                key={item.id}
                padding="none"
                interactive
                className="overflow-hidden group"
              >
                <button
                  type="button"
                  onClick={() => setPreviewItem(item)}
                  className="relative block w-full aspect-[4/3] overflow-hidden cursor-pointer"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-90" />
                  <div className="absolute bottom-3 inset-x-3 flex items-end justify-between gap-2 text-left">
                    <div>
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="text-xs text-white/75">@{item.authorUsername}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                      <Heart className="h-3 w-3 fill-[var(--accent-pink)] text-[var(--accent-pink)]" />
                      {formatCompactNumber(item.likesCount)}
                    </span>
                  </div>
                </button>
              </Card>
            ))}
          </div>
        </section>

        {/* Popular Hashtags */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Popular Hashtags</h3>
          <div className="flex flex-wrap gap-2">
            {TRENDING_HASHTAGS.map((h) => (
              <Card key={h.tag} padding="sm" className="inline-flex items-center gap-2">
                <Hashtag tag={h.tag} />
                <span className="text-[11px] text-[var(--text-muted)]">
                  {formatCompactNumber(h.postsCount)}
                </span>
              </Card>
            ))}
          </div>
        </section>

        {/* Creator Recommendations */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Creators to Follow</h3>
            <Link to="/search" className="text-xs text-[var(--accent-secondary)] hover:underline">
              Find more →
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
