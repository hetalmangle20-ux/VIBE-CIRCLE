import { Clock, ShieldAlert } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import type { ModerationActionRecord } from '../types/moderation.types'
import { isActionCurrentlyActive, MODERATION_ACTION_LABELS } from '../utils/moderationLabels'

export interface ModerationHistoryTimelineProps {
  actions: ModerationActionRecord[]
  emptyTitle?: string
  emptyDescription?: string
}

export function ModerationHistoryTimeline({
  actions,
  emptyTitle = 'No moderation history',
  emptyDescription = 'No moderation actions have been recorded yet.',
}: ModerationHistoryTimelineProps) {
  if (actions.length === 0) {
    return (
      <EmptyState
        icon={<Clock className="h-5 w-5" />}
        title={emptyTitle}
        description={emptyDescription}
      />
    )
  }

  return (
    <div className="space-y-2.5">
      {actions.map((action) => {
        const active = isActionCurrentlyActive(action)
        const isExpired = Boolean(
          action.expires_at && new Date(action.expires_at).getTime() <= Date.now(),
        )

        return (
          <Card key={action.id} padding="md" className="space-y-2">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <ShieldAlert className="h-4 w-4 text-[var(--accent-secondary)] shrink-0" />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {MODERATION_ACTION_LABELS[action.action_type] ?? action.action_type}
                </span>
                <span className="text-xs text-[var(--text-secondary)]">
                  on @{action.target_username}
                </span>
              </div>
              <Badge variant={active ? 'warning' : isExpired ? 'default' : 'violet'}>
                {active ? 'Active' : isExpired ? 'Expired' : 'Historical'}
              </Badge>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{action.reason}</p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
              <span>
                Moderator: {action.moderator_username ? `@${action.moderator_username}` : 'System'}
              </span>
              <span>Issued: {new Date(action.created_at).toLocaleString()}</span>
              {action.expires_at && (
                <span>Expires: {new Date(action.expires_at).toLocaleString()}</span>
              )}
              {action.related_report_id && (
                <span className="font-mono">Report: {action.related_report_id.slice(0, 8)}</span>
              )}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
