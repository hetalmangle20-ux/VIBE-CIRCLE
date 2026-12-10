import type { ReactNode } from 'react'
import { Badge } from '../../ui/Badge'
import { Card } from '../../ui/Card'

export interface StatCardProps {
  label: string
  value: string
  change?: string
  trend?: 'up' | 'down' | 'neutral'
  icon?: ReactNode
}

export function StatCard({ label, value, change, trend = 'up', icon }: StatCardProps) {
  const badgeVariant = trend === 'up' ? 'success' : trend === 'down' ? 'danger' : 'default'

  return (
    <Card padding="md" className="flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
        {icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-violet-soft)] text-[var(--accent-secondary)]">
            {icon}
          </div>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{value}</span>
        {change && <Badge variant={badgeVariant}>{change}</Badge>}
      </div>
    </Card>
  )
}
