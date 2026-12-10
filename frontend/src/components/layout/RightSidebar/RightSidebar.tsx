import { Flame, Sparkles, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MOCK_USERS, TRENDING_HASHTAGS } from '../../../services/mock/mockData'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { UserCard } from '../../shared/UserCard'
import { Badge } from '../../ui/Badge'
import { Card } from '../../ui/Card'

export function RightSidebar() {
  const suggestedCreators = MOCK_USERS.slice(0, 4)

  return (
    <aside className="hidden xl:flex w-[320px] shrink-0 flex-col gap-5 py-5 pr-5">
      {/* Suggested Creators */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--accent-secondary)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Suggested Creators</h2>
          </div>
          <Link
            to="/explore"
            className="text-xs font-medium text-[var(--accent-secondary)] hover:underline"
          >
            See all
          </Link>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {suggestedCreators.map((creator) => (
            <UserCard key={creator.id} user={creator} compact />
          ))}
        </div>
      </Card>

      {/* Trending Hashtags */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[var(--accent-pink)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Trending Vibes</h2>
          </div>
          <Badge variant="pink">Live</Badge>
        </div>
        <div className="space-y-2.5">
          {TRENDING_HASHTAGS.map((item) => (
            <Link
              key={item.tag}
              to={`/search?q=%23${item.tag}`}
              className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-[var(--bg-hover)] transition-colors"
            >
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">#{item.tag}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {formatCompactNumber(item.postsCount)} posts
                </p>
              </div>
              <Badge variant="violet">{item.growth}</Badge>
            </Link>
          ))}
        </div>
      </Card>

      {/* Community Highlight */}
      <Card
        padding="md"
        className="bg-gradient-to-br from-[#7C3AED]/15 via-[var(--bg-card)] to-[#EC4899]/10 border-[var(--accent-violet)]/30"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-secondary)]">
          <Flame className="h-4 w-4 text-[var(--accent-pink)]" />
          <span>Creator Spotlight</span>
        </div>
        <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
          Weekly Visual Challenge is open! Tag your shots with{' '}
          <span className="text-[var(--text-primary)] font-medium">#vibecircle</span> to be
          featured in Explore.
        </p>
        <Link
          to="/create"
          className="mt-3 inline-flex text-xs font-semibold text-[var(--accent-secondary)] hover:underline"
        >
          Submit entry →
        </Link>
      </Card>
    </aside>
  )
}
