import { Eye, Flag } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { Skeleton } from '../../../components/ui/Skeleton'
import { formatRelativeTime } from '../../../utils/formatDate'
import { useMyReports } from '../hooks/useModeration'
import type { MyReport } from '../types/moderation.types'
import { getReasonLabel, REPORT_TARGET_LABELS } from '../utils/moderationLabels'
import { ReportStatusBadge } from './ReportStatusBadge'

export function MyReportsSection({ enabled = true }: { enabled?: boolean }) {
  const { reports, pagination, setPage, isLoading, error, refresh } = useMyReports(enabled)
  const [selectedReport, setSelectedReport] = useState<MyReport | null>(null)

  if (isLoading) {
    return (
      <div className="space-y-3" aria-label="Loading submitted reports">
        {[1, 2, 3].map((i) => (
          <Card key={i} padding="md" className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64" />
          </Card>
        ))}
      </div>
    )
  }

  if (error) {
    return <ErrorState title="Could not load your reports" message={error} onRetry={refresh} />
  }

  if (reports.length === 0) {
    return (
      <EmptyState
        icon={<Flag className="h-5 w-5" />}
        title="No reports submitted"
        description="Reports you submit for posts, users, reels, comments, messages, or communities will appear here."
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        {reports.map((report) => (
          <Card key={report.id} padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {REPORT_TARGET_LABELS[report.target_type] ?? report.target_type}
                </span>
                <span className="text-xs text-[var(--text-muted)]">·</span>
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {getReasonLabel(report.reason)}
                </span>
                <ReportStatusBadge status={report.status} />
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Submitted {formatRelativeTime(report.created_at)}
                {report.reported_username ? ` · Account @${report.reported_username}` : ''}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Eye className="h-3.5 w-3.5" />}
              onClick={() => setSelectedReport(report)}
            >
              Details
            </Button>
          </Card>
        ))}
      </div>

      {pagination && (
        <Pagination
          currentPage={pagination.page}
          totalPages={pagination.total_pages}
          onPageChange={setPage}
        />
      )}

      <Modal
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title="Submitted Report Details"
        size="md"
      >
        {selectedReport && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Status</span>
              <ReportStatusBadge status={selectedReport.status} size="md" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Target Type</span>
              <span className="font-medium text-[var(--text-primary)]">
                {REPORT_TARGET_LABELS[selectedReport.target_type] ?? selectedReport.target_type}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Reason</span>
              <span className="font-medium text-[var(--text-primary)]">
                {getReasonLabel(selectedReport.reason)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Submitted</span>
              <span className="text-xs text-[var(--text-primary)]">
                {new Date(selectedReport.created_at).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Last Updated</span>
              <span className="text-xs text-[var(--text-primary)]">
                {new Date(selectedReport.updated_at).toLocaleString()}
              </span>
            </div>
            {selectedReport.description && (
              <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Your Details
                </p>
                <p className="mt-1 text-xs text-[var(--text-primary)] whitespace-pre-line">
                  {selectedReport.description}
                </p>
              </div>
            )}
            {selectedReport.resolution_details && (
              <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Resolution Summary
                </p>
                <p className="mt-1 text-xs text-[var(--text-primary)] whitespace-pre-line">
                  {selectedReport.resolution_details}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
