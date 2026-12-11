import { Activity, Shield, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { StatCard } from '../../../components/shared/StatCard'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Pagination } from '../../../components/ui/Pagination'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import type { PaginationMeta } from '../../../services/api/apiClient'
import { getErrorMessage, useModerationQueue } from '../hooks/useModeration'
import { moderationService } from '../services/moderationService'
import type { ModerationActionRecord, ModeratorReport } from '../types/moderation.types'
import { ModerationFilters } from '../components/ModerationFilters'
import { ModerationHistoryTimeline } from '../components/ModerationHistoryTimeline'
import { ModerationQueueTable } from '../components/ModerationQueueTable'
import { ModeratorManagementPanel } from '../components/ModeratorManagementPanel'
import { ReportDetailsPanel } from '../components/ReportDetailsPanel'

type AdminTab = 'queue' | 'actions' | 'roles'

export function ModerationDashboardPage() {
  const { user, isSuperAdmin } = useAuth()
  const { showToast } = useUI()
  const [activeTab, setActiveTab] = useState<AdminTab>('queue')
  const [selectedReport, setSelectedReport] = useState<ModeratorReport | null>(null)

  const {
    stats,
    reports,
    pagination,
    filters,
    setPage,
    applyFilters,
    isLoading,
    isMutating,
    error,
    refresh,
    assignToSelf,
    updateReport,
    transitionReport,
    issueAction,
  } = useModerationQueue(true)

  const [auditActions, setAuditActions] = useState<ModerationActionRecord[]>([])
  const [auditPagination, setAuditPagination] = useState<PaginationMeta | null>(null)
  const [auditPage, setAuditPage] = useState(1)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState<string | null>(null)

  const loadAuditHistory = useCallback(async (targetPage = auditPage) => {
    setAuditLoading(true)
    setAuditError(null)
    try {
      const res = await moderationService.getModerationActions(targetPage)
      setAuditActions(res.results)
      setAuditPagination(res.pagination)
    } catch (err) {
      setAuditError(getErrorMessage(err, 'Unable to load moderation audit log.'))
    } finally {
      setAuditLoading(false)
    }
  }, [auditPage])

  useEffect(() => {
    if (activeTab === 'actions') {
      void loadAuditHistory(auditPage)
    }
  }, [activeTab, auditPage, loadAuditHistory])

  // Keep selectedReport in sync after mutations
  useEffect(() => {
    if (!selectedReport) return
    const fresh = reports.find((r) => r.id === selectedReport.id)
    if (fresh) {
      setSelectedReport(fresh)
    }
  }, [reports, selectedReport])

  const tabs: TabItem<AdminTab>[] = [
    { id: 'queue', label: 'Moderation Queue', icon: <Shield className="h-4 w-4" /> },
    { id: 'actions', label: 'Audit History', icon: <Activity className="h-4 w-4" /> },
    ...(isSuperAdmin
      ? [{ id: 'roles' as const, label: 'Moderator Roles', icon: <Users className="h-4 w-4" /> }]
      : []),
  ]

  return (
    <AppLayout title="Moderation Administration">
      <PageContainer maxWidth="wide" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              Moderation &amp; Safety Dashboard
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Review user reports, enforce platform safety policies, and inspect audit records.
            </p>
          </div>
        </div>

        {/* Backend-aggregated stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard label="Total Reports" value={String(stats.total_reports)} />
            <StatCard label="Pending" value={String(stats.pending)} />
            <StatCard label="Reviewing" value={String(stats.reviewing)} />
            <StatCard label="Action Taken" value={String(stats.action_taken)} />
            <StatCard label="Dismissed" value={String(stats.dismissed)} />
            <StatCard label="Escalated" value={String(stats.escalated)} />
          </div>
        )}

        <Tabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

        {activeTab === 'queue' && (
          <div className="space-y-4">
            <ModerationFilters
              filters={filters}
              currentUserId={user?.id}
              onChange={applyFilters}
            />
            <ModerationQueueTable
              reports={reports}
              pagination={pagination}
              isLoading={isLoading}
              error={error}
              isMutating={isMutating}
              onPageChange={setPage}
              onRetry={refresh}
              onInspect={(report) => setSelectedReport(report)}
              onAssignToMe={async (reportId) => {
                try {
                  await assignToSelf(reportId)
                  showToast('Report claimed', { variant: 'success' })
                } catch (err) {
                  showToast(getErrorMessage(err, 'Failed to claim report.'), { variant: 'error' })
                }
              }}
            />
          </div>
        )}

        {activeTab === 'actions' && (
          <div className="space-y-4">
            {auditLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : auditError ? (
              <ErrorState
                title="Could not load audit history"
                message={auditError}
                onRetry={() => loadAuditHistory(auditPage)}
              />
            ) : (
              <>
                <ModerationHistoryTimeline actions={auditActions} />
                {auditPagination && (
                  <Pagination
                    currentPage={auditPagination.page}
                    totalPages={auditPagination.total_pages}
                    onPageChange={setAuditPage}
                  />
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'roles' && isSuperAdmin && (
          <ModeratorManagementPanel enabled={isSuperAdmin} />
        )}
      </PageContainer>

      <ReportDetailsPanel
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        isMutating={isMutating}
        onClose={() => setSelectedReport(null)}
        onAssignToSelf={(id) => assignToSelf(id)}
        onUpdateReport={updateReport}
        onTransitionReport={transitionReport}
        onIssueAction={issueAction}
      />
    </AppLayout>
  )
}
