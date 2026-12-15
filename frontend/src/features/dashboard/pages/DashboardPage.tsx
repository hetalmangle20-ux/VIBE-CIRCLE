import { ChevronRight, CreditCard, Eye, Heart, Plus, Sparkles, TrendingUp, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { StatCard } from '../../../components/shared/StatCard'
import { Badge } from '../../../components/ui/Badge'
import { Card } from '../../../components/ui/Card'
import { Select } from '../../../components/ui/Select'
import { Skeleton } from '../../../components/ui/Skeleton'
import { apiClient } from '../../../services/api/apiClient'
import { formatCompactNumber } from '../../../utils/formatNumber'

type DateRangeOption = '7d' | '30d' | '90d'
type DashboardTab = 'insights' | 'tools'

interface AnalyticsSeriesPoint {
  label: string
  views: number
  engagement: number
}

interface TopContentRow {
  id: string
  title: string
  type: 'Post' | 'Reel'
  views: number | null
  likes: number
  comments: number
  shares: number
  engagement: number
}

interface CreatorAnalyticsResponse {
  range: DateRangeOption
  followers_count: number
  posts_count: number
  reels_count: number
  total_likes: number
  total_comments: number
  total_shares: number
  total_saves: number
  total_reel_views: number
  engagement_rate: number | null
  profile_views: number | null
  post_reach: number | null
  series: AnalyticsSeriesPoint[]
  top_content: TopContentRow[]
}

export function DashboardPage() {
  const [range, setRange] = useState<DateRangeOption>('7d')
  const [tab, setTab] = useState<DashboardTab>('insights')
  const [analytics, setAnalytics] = useState<CreatorAnalyticsResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    Promise.resolve(apiClient.get<CreatorAnalyticsResponse>('/profiles/me/analytics/', { params: { range } }))
      .then((res) => {
        if (!cancelled) setAnalytics(res)
      })
      .catch(() => {
        if (!cancelled) setAnalytics(null)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [range])

  const series = analytics?.series ?? []
  const topContent = analytics?.top_content ?? []

  return (
    <AppLayout title="Professional dashboard" hideDesktopHeader>
      <PageContainer maxWidth="wide" className="space-y-6 pt-6">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-[var(--text-primary)]">
              Professional dashboard
            </h2>
            <div className="w-44">
              <Select
                value={range}
                onChange={setRange}
                options={[
                  { label: 'Last 7 days', value: '7d' },
                  { label: 'Last 30 days', value: '30d' },
                  { label: 'Last 90 days', value: '90d' },
                ]}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                { id: 'insights', label: 'Insights' },
                { id: 'tools', label: 'Creator tools' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setTab(pill.id)}
                className={[
                  'rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer transition-colors border',
                  tab === pill.id
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-default)]'
                    : 'bg-transparent text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-6 items-start">
          <div className="space-y-6 min-w-0">
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  label="Total Followers"
                  value={formatCompactNumber(analytics?.followers_count ?? 0)}
                  icon={<Users className="h-4 w-4" />}
                />
                <StatCard
                  label="Reels Views"
                  value={formatCompactNumber(analytics?.total_reel_views ?? 0)}
                  icon={<Eye className="h-4 w-4" />}
                />
                <StatCard
                  label="Engagement Rate"
                  value={
                    analytics?.engagement_rate !== null && analytics?.engagement_rate !== undefined
                      ? `${analytics.engagement_rate.toFixed(1)}%`
                      : 'N/A'
                  }
                  icon={<TrendingUp className="h-4 w-4" />}
                />
              </div>
            )}

            {tab === 'insights' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card padding="md" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Reels Views ({range})
                    </h3>
                    <Badge variant="violet">Tracked</Badge>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={series}>
                        <defs>
                          <linearGradient id="reachGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#242938" />
                        <XAxis dataKey="label" stroke="#71717A" fontSize={12} />
                        <YAxis stroke="#71717A" fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#171C2A',
                            borderColor: '#242938',
                            borderRadius: '12px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="views"
                          stroke="#A78BFA"
                          strokeWidth={2.5}
                          fill="url(#reachGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card padding="md" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Content Engagement ({range})
                    </h3>
                    <Badge variant="pink">Likes + Comments + Shares</Badge>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={series}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#242938" />
                        <XAxis dataKey="label" stroke="#71717A" fontSize={12} />
                        <YAxis stroke="#71717A" fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#171C2A',
                            borderColor: '#242938',
                            borderRadius: '12px',
                            color: '#F8FAFC',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="engagement" fill="#EC4899" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            ) : (
              <Card padding="md" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  label="Total Likes"
                  value={formatCompactNumber(analytics?.total_likes ?? 0)}
                  icon={<Heart className="h-4 w-4" />}
                />
                <StatCard
                  label="Total Comments"
                  value={formatCompactNumber(analytics?.total_comments ?? 0)}
                  icon={<Sparkles className="h-4 w-4" />}
                />
                <StatCard
                  label="Profile Visits"
                  value="Not tracked"
                  icon={<Users className="h-4 w-4" />}
                />
              </Card>
            )}

            <Card padding="md" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Top Performing Content
                </h3>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Post reach &amp; profile visits require dedicated view-tracking models
                </span>
              </div>
              {topContent.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4">
                  No posts or reels published in this date range yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border-default)] text-xs text-[var(--text-muted)]">
                        <th className="pb-3 font-medium">Content</th>
                        <th className="pb-3 font-medium">Format</th>
                        <th className="pb-3 font-medium">Views</th>
                        <th className="pb-3 font-medium">Likes</th>
                        <th className="pb-3 font-medium">Engagement</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {topContent.map((row) => (
                        <tr key={row.id} className="hover:bg-[var(--bg-hover)]">
                          <td className="py-3 font-medium text-[var(--text-primary)] truncate max-w-[240px]">
                            {row.title}
                          </td>
                          <td className="py-3">
                            <Badge variant={row.type === 'Reel' ? 'pink' : 'violet'}>
                              {row.type}
                            </Badge>
                          </td>
                          <td className="py-3 text-[var(--text-secondary)]">
                            {row.views !== null ? formatCompactNumber(row.views) : 'N/A'}
                          </td>
                          <td className="py-3 text-[var(--text-secondary)]">
                            {formatCompactNumber(row.likes)}
                          </td>
                          <td className="py-3 font-semibold text-[var(--color-success)]">
                            {formatCompactNumber(row.engagement)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-5">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Grow your reach
              </h3>
              <Link to="/reels">
                <Card interactive padding="sm" className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-violet-soft)] text-[var(--accent-secondary)]">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        View your reels performance
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {formatCompactNumber(analytics?.reels_count ?? 0)} reels published
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                </Card>
              </Link>

              <Link to="/create" className="block">
                <Card interactive padding="sm" className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[var(--text-primary)]">
                      <Plus className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Create new post
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </Card>
              </Link>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Other tools</h3>
              <Link to="/settings" className="block">
                <Card interactive padding="sm" className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CreditCard className="h-4 w-4 text-[var(--text-secondary)]" />
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Account &amp; security settings
                    </span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </Card>
              </Link>
            </div>
          </div>
        </div>
      </PageContainer>
    </AppLayout>
  )
}
