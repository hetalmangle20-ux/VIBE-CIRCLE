import { Eye, Heart, MessageSquare, TrendingUp, Users } from 'lucide-react'
import { useState } from 'react'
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

export function DashboardPage() {
  const [range, setRange] = useState<DateRangeOption>('7d')
  const data = ANALYTICS_BY_RANGE[range]

  return (
    <AppLayout title="Creator Dashboard">
      <PageContainer maxWidth="wide" className="space-y-6">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Performance Overview</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Track audience growth, reach, and content engagement.
            </p>
          </div>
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

        {/* KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
          <StatCard
            label="Total Likes"
            value={data.likes}
            change="+12.3%"
            icon={<Heart className="h-4 w-4" />}
          />
          <StatCard
            label="Total Comments"
            value={data.comments}
            change="+9.1%"
            icon={<MessageSquare className="h-4 w-4" />}
          />
          <StatCard
            label="Profile Visits"
            value={data.profileVisits}
            change="+15.6%"
            icon={<Users className="h-4 w-4" />}
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card padding="md" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Audience Reach</h3>
              <Badge variant="violet">Organic</Badge>
            </div>
            <div className="h-64 w-full">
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
            <div className="h-64 w-full">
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

        {/* Top Performing Content */}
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
      </PageContainer>
    </AppLayout>
  )
}
