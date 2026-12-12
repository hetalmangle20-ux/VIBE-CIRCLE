import { Badge } from '../../../components/ui/Badge'
import type { ReportStatus } from '../types/moderation.types'
import { REPORT_STATUS_META } from '../utils/moderationLabels'

export interface ReportStatusBadgeProps {
  status: ReportStatus
  size?: 'sm' | 'md'
}

export function ReportStatusBadge({ status, size = 'sm' }: ReportStatusBadgeProps) {
  const meta = REPORT_STATUS_META[status] ?? { label: status, variant: 'default' as const }
  return (
    <Badge variant={meta.variant} size={size}>
      {meta.label}
    </Badge>
  )
}
