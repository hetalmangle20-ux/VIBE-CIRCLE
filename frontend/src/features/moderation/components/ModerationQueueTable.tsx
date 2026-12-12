import { Eye, Shield, UserCheck } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Pagination } from '../../../components/ui/Pagination'
import { Skeleton } from '../../../components/ui/Skeleton'
import type { PaginationMeta } from '../../../services/api/apiClient'
import { formatRelativeTime } from '../../../utils/formatDate'
import type { ModeratorReport } from '../types/moderation.types'
import { getReasonLabel, REPORT_TARGET_LABELS } from '../utils/moderationLabels'
import { ReportStatusBadge } from './ReportStatusBadge'

export interface ModerationQueueTableProps {
  reports: ModeratorReport[]
  pagination: PaginationMeta | null
  isLoading: boolean
  error: string | null
  isMutating?: boolean
  onPageChange: (page: number) => void
  onRetry: () => void
  onInspect: (report: ModeratorReport) => void
  onAssignToMe: (reportId: string) => void
}

export function ModerationQueueTable({
  reports,
  pagination,
  isLoading,
  error,
  isMutating = false,
  onPageChange,
  onRetry,
  onInspect,
  onAssignToMe,
}: ModerationQueueTableProps) {
  if (isLoading) {
    return (
      <Card padding="md" className="space-y-3" aria-label="Loading moderation queue">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </Card>
    )
  }

  if (error) {
    return <ErrorState title="Unable to load moderation queue" message={error} onRetry={onRetry} />
  }

  if (reports.length === 0) {
    return (
      <EmptyState
        icon={<Shield className="h-5 w-5" />}
        title="No matching reports"
        description="No reports match the current filters. Adjust filters or check back later."
      />
    )
  }

  return (
    <div className="space-y-4">
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-4 py-3">Report</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">Reported User</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)] text-xs">
              {reports.map((report) => (
                <tr
                  key={report.id}
                  className="hover:bg-[var(--bg-hover)]/60 transition-colors"
                >
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    {report.id.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                    {REPORT_TARGET_LABELS[report.target_type] ?? report.target_type}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {getReasonLabel(report.reason)}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-primary)]">
                    @{report.reporter_username}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {report.reported_username ? `@${report.reported_username}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {report.assigned_moderator_username
                      ? `@${report.assigned_moderator_username}`
                      : 'Unassigned'}
                  </td>
                  <td className="px-4 py-3">
                    <ReportStatusBadge status={report.status} />
                  </td>
                  <td className="px-4 py-3 text-[var(--text-muted)] whitespace-nowrap">
                    {formatRelativeTime(report.created_at)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {!report.assigned_moderator_id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isMutating}
                          leftIcon={<UserCheck className="h-3.5 w-3.5" />}
                          onClick={() => onAssignToMe(report.id)}
                        >
                          Claim
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => onInspect(report)}
                      >
                        Inspect
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {pagination && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.total_pages}
          onPageChange={onPageChange}
        />
      )}
    </div>
  )
}
