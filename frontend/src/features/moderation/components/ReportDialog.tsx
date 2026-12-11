import { Flag } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
import { Textarea } from '../../../components/ui/Textarea'
import { useUI } from '../../../context/UIContext'
import { getErrorMessage, useSubmitReport } from '../hooks/useModeration'
import type { ReportReason, ReportTargetType } from '../types/moderation.types'
import { REPORT_REASON_OPTIONS, REPORT_TARGET_LABELS } from '../utils/moderationLabels'

export interface ReportDialogProps {
  isOpen: boolean
  onClose: () => void
  targetType: ReportTargetType
  targetId: string
  targetLabel?: string
  onSubmitted?: () => void
}

export function ReportDialog({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetLabel,
  onSubmitted,
}: ReportDialogProps) {
  const { showToast } = useUI()
  const { submit, isSubmitting } = useSubmitReport()

  const [reason, setReason] = useState<ReportReason>('spam')
  const [description, setDescription] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setReason('spam')
      setDescription('')
      setFormError(null)
    }
  }, [isOpen, targetId, targetType])

  const targetDisplay = REPORT_TARGET_LABELS[targetType] ?? targetType

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    if (!targetId.trim()) {
      setFormError('Invalid report target.')
      return
    }
    if (description.trim().length > 2000) {
      setFormError('Additional details must be 2000 characters or fewer.')
      return
    }

    setFormError(null)
    try {
      await submit({
        target_type: targetType,
        target_id: targetId,
        reason,
        description: description.trim(),
      })
      showToast('Report submitted', {
        description: `Thank you. Our safety team will review this ${targetDisplay.toLowerCase()}.`,
        variant: 'success',
      })
      onSubmitted?.()
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Unable to submit report. Please try again.')
      setFormError(msg)
      showToast(msg, { variant: 'error' })
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title={`Report ${targetDisplay}`}
      description={
        targetLabel
          ? `Reporting ${targetLabel}. Your report is confidential.`
          : 'Select a reason below. Our moderation team reviews all reports.'
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--color-danger)]"
          >
            {formError}
          </div>
        )}

        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Reason for report
          </legend>
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {REPORT_REASON_OPTIONS.map((option) => {
              const selected = reason === option.value
              return (
                <label
                  key={option.value}
                  className={[
                    'flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors',
                    selected
                      ? 'border-[var(--accent-violet)] bg-[var(--accent-violet-soft)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={option.value}
                    checked={selected}
                    onChange={() => setReason(option.value)}
                    className="mt-0.5 accent-[var(--accent-violet)]"
                    disabled={isSubmitting}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {option.label}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {option.description}
                    </div>
                  </div>
                </label>
              )
            })}
          </div>
        </fieldset>

        <Textarea
          label="Additional details (optional)"
          placeholder="Share any context that helps our moderators review this report..."
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={isSubmitting}
        />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="sm"
            isLoading={isSubmitting}
            leftIcon={<Flag className="h-3.5 w-3.5" />}
          >
            Submit Report
          </Button>
        </div>
      </form>
    </Modal>
  )
}
