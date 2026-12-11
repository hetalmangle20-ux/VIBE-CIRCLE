import { CheckCircle2, ShieldAlert, TriangleAlert, UserCheck, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { ConfirmationDialog } from '../../../components/ui/ConfirmationDialog'
import { Drawer } from '../../../components/ui/Drawer'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Textarea } from '../../../components/ui/Textarea'
import { useUI } from '../../../context/UIContext'
import { getErrorMessage } from '../hooks/useModeration'
import { moderationService } from '../services/moderationService'
import type {
  CreateModerationActionPayload,
  ModerationActionRecord,
  ModeratorReport,
  ReportDecisionPayload,
  UpdateModeratorReportPayload,
} from '../types/moderation.types'
import { getReasonLabel, REPORT_TARGET_LABELS } from '../utils/moderationLabels'
import { ModerationActionDialog } from './ModerationActionDialog'
import { ModerationHistoryTimeline } from './ModerationHistoryTimeline'
import { ReportStatusBadge } from './ReportStatusBadge'

export interface ReportDetailsPanelProps {
  report: ModeratorReport | null
  isOpen: boolean
  isMutating?: boolean
  onClose: () => void
  onAssignToSelf: (reportId: string) => Promise<ModeratorReport>
  onUpdateReport: (reportId: string, payload: UpdateModeratorReportPayload) => Promise<ModeratorReport>
  onTransitionReport: (
    reportId: string,
    decision: 'resolve' | 'dismiss' | 'escalate',
    payload: ReportDecisionPayload,
  ) => Promise<ModeratorReport>
  onIssueAction: (payload: CreateModerationActionPayload) => Promise<ModerationActionRecord>
}

export function ReportDetailsPanel({
  report,
  isOpen,
  isMutating = false,
  onClose,
  onAssignToSelf,
  onUpdateReport,
  onTransitionReport,
  onIssueAction,
}: ReportDetailsPanelProps) {
  const { showToast } = useUI()

  const [notes, setNotes] = useState('')
  const [resolutionDetails, setResolutionDetails] = useState('')
  const [history, setHistory] = useState<ModerationActionRecord[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [confirmDecision, setConfirmDecision] = useState<'resolve' | 'dismiss' | 'escalate' | null>(
    null,
  )
  const [actionDialogOpen, setActionDialogOpen] = useState(false)

  useEffect(() => {
    if (report) {
      setNotes(report.moderator_notes ?? '')
      setResolutionDetails(report.resolution_details ?? '')
      if (report.reported_user_id) {
        setHistoryLoading(true)
        void moderationService
          .getUserModerationHistory(report.reported_user_id, 1)
          .then((res) => setHistory(res.results))
          .catch(() => setHistory([]))
          .finally(() => setHistoryLoading(false))
      } else {
        setHistory([])
      }
    }
  }, [report])

  if (!report) return null

  const handleSaveNotes = async () => {
    try {
      await onUpdateReport(report.id, {
        moderator_notes: notes,
        resolution_details: resolutionDetails,
      })
      showToast('Moderator notes saved', { variant: 'success' })
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to save notes.'), { variant: 'error' })
    }
  }

  const handleMarkReviewing = async () => {
    try {
      await onUpdateReport(report.id, { status: 'reviewing', moderator_notes: notes })
      showToast('Report marked as reviewing', { variant: 'info' })
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update status.'), { variant: 'error' })
    }
  }

  const handleAssign = async () => {
    try {
      await onAssignToSelf(report.id)
      showToast('Report assigned to you', { variant: 'success' })
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to assign report.'), { variant: 'error' })
    }
  }

  const handleDecisionConfirm = async () => {
    if (!confirmDecision) return
    try {
      await onTransitionReport(report.id, confirmDecision, {
        moderator_notes: notes,
        resolution_details: resolutionDetails,
      })
      showToast(
        confirmDecision === 'resolve'
          ? 'Report resolved'
          : confirmDecision === 'dismiss'
            ? 'Report dismissed'
            : 'Report escalated',
        { variant: 'success' },
      )
      setConfirmDecision(null)
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update report.'), { variant: 'error' })
    }
  }

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={`Report ${report.id.slice(0, 8)}`}
        side="right"
      >
        <div className="space-y-5 text-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <ReportStatusBadge status={report.status} size="md" />
            <Button
              variant="secondary"
              size="sm"
              disabled={isMutating}
              leftIcon={<UserCheck className="h-3.5 w-3.5" />}
              onClick={handleAssign}
            >
              {report.assigned_moderator_username ? 'Reassign to me' : 'Assign to me'}
            </Button>
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Target Type</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {REPORT_TARGET_LABELS[report.target_type] ?? report.target_type}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Target ID</span>
              <span className="font-mono text-[var(--text-primary)]">{report.target_id}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Reason</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {getReasonLabel(report.reason)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Reporter</span>
              <span className="text-[var(--text-primary)]">@{report.reporter_username}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Reported User</span>
              <span className="text-[var(--text-primary)]">
                {report.reported_username ? `@${report.reported_username}` : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Assigned Moderator</span>
              <span className="text-[var(--text-primary)]">
                {report.assigned_moderator_username
                  ? `@${report.assigned_moderator_username}`
                  : 'Unassigned'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Submitted</span>
              <span className="text-[var(--text-primary)]">
                {new Date(report.created_at).toLocaleString()}
              </span>
            </div>
          </div>

          {report.description && (
            <div className="rounded-xl bg-[var(--bg-elevated)] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Reporter Description
              </p>
              <p className="mt-1 text-xs text-[var(--text-primary)] whitespace-pre-line">
                {report.description}
              </p>
            </div>
          )}

          <div className="space-y-3">
            <Textarea
              label="Internal Moderator Notes (private)"
              placeholder="Document investigation findings..."
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <Textarea
              label="Resolution Summary (visible to reporter)"
              placeholder="Summary of outcome..."
              rows={2}
              value={resolutionDetails}
              onChange={(e) => setResolutionDetails(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={isMutating}
                onClick={handleSaveNotes}
              >
                Save Notes
              </Button>
              {report.status === 'pending' && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isMutating}
                  onClick={handleMarkReviewing}
                >
                  Mark Reviewing
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-default)]">
            <Button
              variant="primary"
              size="sm"
              disabled={isMutating}
              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
              onClick={() => setConfirmDecision('resolve')}
            >
              Resolve
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={isMutating}
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
              onClick={() => setConfirmDecision('dismiss')}
            >
              Dismiss
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={isMutating}
              leftIcon={<TriangleAlert className="h-3.5 w-3.5" />}
              onClick={() => setConfirmDecision('escalate')}
            >
              Escalate
            </Button>
            {report.reported_user_id && (
              <Button
                variant="danger"
                size="sm"
                disabled={isMutating}
                leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                onClick={() => setActionDialogOpen(true)}
              >
                Issue Action
              </Button>
            )}
          </div>

          {report.reported_user_id && (
            <div className="space-y-2.5 pt-3 border-t border-[var(--border-default)]">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Reported User Moderation History
              </h4>
              {historyLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : (
                <ModerationHistoryTimeline
                  actions={history}
                  emptyTitle="Clean history"
                  emptyDescription="No prior moderation actions for this user."
                />
              )}
            </div>
          )}
        </div>
      </Drawer>

      <ConfirmationDialog
        isOpen={Boolean(confirmDecision)}
        onClose={() => setConfirmDecision(null)}
        onConfirm={handleDecisionConfirm}
        variant={confirmDecision === 'escalate' ? 'danger' : 'primary'}
        title={
          confirmDecision === 'resolve'
            ? 'Resolve this report?'
            : confirmDecision === 'dismiss'
              ? 'Dismiss this report?'
              : 'Escalate this report?'
        }
        description={
          confirmDecision === 'resolve'
            ? 'This marks the report as action_taken and notifies the reporter.'
            : confirmDecision === 'dismiss'
              ? 'This marks the report as dismissed with no policy violation.'
              : 'This escalates the report to senior moderators / SuperAdmins.'
        }
        confirmLabel={
          confirmDecision === 'resolve'
            ? 'Resolve'
            : confirmDecision === 'dismiss'
              ? 'Dismiss'
              : 'Escalate'
        }
      />

      {report.reported_user_id && (
        <ModerationActionDialog
          isOpen={actionDialogOpen}
          onClose={() => setActionDialogOpen(false)}
          targetUserId={report.reported_user_id}
          targetUsername={report.reported_username}
          defaultTargetType={report.target_type}
          defaultTargetId={report.target_id}
          relatedReportId={report.id}
          onSubmitAction={async (payload) => {
            const action = await onIssueAction(payload)
            setHistory((prev) => [action, ...prev])
            return action
          }}
        />
      )}
    </>
  )
}
