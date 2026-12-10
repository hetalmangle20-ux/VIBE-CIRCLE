import { ChevronRight, CreditCard, Eye, Heart, Plus, Sparkles, TrendingUp, Users } from 'lucide-react'
import { useState } from 'react'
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
import { ANALYTICS_BY_RANGE, TOP_CONTENT, type DateRangeOption } from '../data/mockAnalytics'

type DashboardTab = 'insights' | 'tools'

export function DashboardPage() {
  const [range, setRange] = useState<DateRangeOption>('7d')
  const [tab, setTab] = useState<DashboardTab>('insights')
  const data = ANALYTICS_BY_RANGE[range]

  return (
    <AppLayout title="Professional dashboard" hideDesktopHeader>
      <PageContainer maxWidth="wide" className="space-y-6 pt-6">
        {/* Title + Pill Tabs matching reference */}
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

        {/* Main 2-column layout matching reference */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-6 items-start">
          {/* Left Main Column */}
          <div className="space-y-6 min-w-0">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Total Followers"
                value={data.followers}
                change={data.followersChange}
                icon={<Users className="h-4 w-4" />}
              />
              <StatCard
                label="Total Reach"
                value={data.reach}
                change={data.reachChange}
                icon={<Eye className="h-4 w-4" />}
              />
              <StatCard
                label="Engagement Rate"
                value={data.engagementRate}
                change={data.engagementChange}
                icon={<TrendingUp className="h-4 w-4" />}
              />
            </div>

            {tab === 'insights' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card padding="md" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Audience Reach
                    </h3>
                    <Badge variant="violet">Organic</Badge>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.series}>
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
                          dataKey="reach"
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
                      Daily Engagement
                    </h3>
                    <Badge variant="pink">Interactions</Badge>
                  </div>
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.series}>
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
              <Card padding="md" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <StatCard label="Total Likes" value={data.likes} change="+12.3%" icon={<Heart className="h-4 w-4" />} />
                <StatCard label="Profile Visits" value={data.profileVisits} change="+15.6%" icon={<Users className="h-4 w-4" />} />
              </Card>
            )}

            <Card padding="md" className="space-y-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Top Performing Content
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] text-xs text-[var(--text-muted)]">
                      <th className="pb-3 font-medium">Content</th>
                      <th className="pb-3 font-medium">Format</th>
                      <th className="pb-3 font-medium">Reach</th>
                      <th className="pb-3 font-medium">Likes</th>
                      <th className="pb-3 font-medium">Engagement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {TOP_CONTENT.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--bg-hover)]">
                        <td className="py-3 font-medium text-[var(--text-primary)]">{row.title}</td>
                        <td className="py-3">
                          <Badge variant={row.type === 'Reel' ? 'pink' : 'violet'}>{row.type}</Badge>
                        </td>
                        <td className="py-3 text-[var(--text-secondary)]">{row.reach}</td>
                        <td className="py-3 text-[var(--text-secondary)]">{row.likes}</td>
                        <td className="py-3 font-semibold text-[var(--color-success)]">
                          {row.engagement}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Right Action Column matching reference */}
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
                        This reel is getting likes
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        Share to reach more creators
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
                      Payouts &amp; monetization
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
