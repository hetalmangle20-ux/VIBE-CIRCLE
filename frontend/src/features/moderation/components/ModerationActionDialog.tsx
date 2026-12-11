import { ShieldAlert } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { Toggle } from '../../../components/ui/Toggle'
import { useUI } from '../../../context/UIContext'
import { getErrorMessage } from '../hooks/useModeration'
import type {
  CreateModerationActionPayload,
  ModerationActionType,
} from '../types/moderation.types'
import {
  formatDurationHours,
  MODERATION_ACTION_LABELS,
  MODERATION_ACTION_OPTIONS,
} from '../utils/moderationLabels'

export interface ModerationActionDialogProps {
  isOpen: boolean
  onClose: () => void
  targetUserId: string
  targetUsername?: string | null
  defaultTargetType?: string
  defaultTargetId?: string | null
  relatedReportId?: string | null
  onSubmitAction: (payload: CreateModerationActionPayload) => Promise<unknown>
}

export function ModerationActionDialog({
  isOpen,
  onClose,
  targetUserId,
  targetUsername,
  defaultTargetType = '',
  defaultTargetId = null,
  relatedReportId = null,
  onSubmitAction,
}: ModerationActionDialogProps) {
  const { showToast } = useUI()

  const [actionType, setActionType] = useState<ModerationActionType>('warning')
  const [reason, setReason] = useState('')
  const [durationHours, setDurationHours] = useState<string>('24')
  const [canPost, setCanPost] = useState(false)
  const [canComment, setCanComment] = useState(false)
  const [canMessage, setCanMessage] = useState(false)
  const [step, setStep] = useState<'form' | 'confirm'>('form')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setActionType('warning')
      setReason('')
      setDurationHours('24')
      setCanPost(false)
      setCanComment(false)
      setCanMessage(false)
      setStep('form')
      setFormError(null)
    }
  }, [isOpen, targetUserId, relatedReportId])

  const selectedMeta = useMemo(
    () => MODERATION_ACTION_OPTIONS.find((opt) => opt.value === actionType),
    [actionType],
  )

  const parsedDuration = Number(durationHours)
  const expiresPreview = useMemo(() => {
    if (!selectedMeta?.supportsDuration || !Number.isFinite(parsedDuration) || parsedDuration < 1) {
      return null
    }
    return new Date(Date.now() + parsedDuration * 3600 * 1000)
  }, [selectedMeta, parsedDuration])

  const validateAndProceed = (e: FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      setFormError('A reason is required for all moderation actions.')
      return
    }
    if (selectedMeta?.supportsDuration) {
      if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 8760) {
        setFormError('Duration must be a whole number between 1 and 8760 hours.')
        return
      }
    }
    setFormError(null)
    setStep('confirm')
  }

  const handleConfirm = async () => {
    if (isSubmitting) return
    setIsSubmitting(true)
    setFormError(null)
    try {
      const payload: CreateModerationActionPayload = {
        target_user_id: targetUserId,
        action_type: actionType,
        reason: reason.trim(),
        related_report_id: relatedReportId,
      }
      if (selectedMeta?.supportsTargetContent && defaultTargetType && defaultTargetId) {
        payload.target_type = defaultTargetType
        payload.target_id = defaultTargetId
      }
      if (selectedMeta?.supportsDuration) {
        payload.duration_hours = parsedDuration
      }
      if (selectedMeta?.supportsPermissions) {
        payload.can_post = canPost
        payload.can_comment = canComment
        payload.can_message = canMessage
      }

      await onSubmitAction(payload)
      showToast(`${MODERATION_ACTION_LABELS[actionType]} issued`, { variant: 'success' })
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to issue moderation action.')
      setFormError(msg)
      setStep('form')
      showToast(msg, { variant: 'error' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title={step === 'confirm' ? 'Confirm Moderation Action' : 'Issue Moderation Action'}
      description={
        targetUsername ? `Target account: @${targetUsername}` : `Target user ID: ${targetUserId}`
      }
      size="md"
    >
      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-xs text-[var(--color-danger)]"
        >
          {formError}
        </div>
      )}

      {step === 'form' ? (
        <form onSubmit={validateAndProceed} noValidate className="space-y-4">
          <Select
            label="Action Type"
            value={actionType}
            onChange={(val) => setActionType(val as ModerationActionType)}
            options={MODERATION_ACTION_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          />

          {actionType === 'user_banned' && (
            <p className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-xs text-[var(--color-danger)]">
              Permanent bans do not expire and immediately revoke all active JWT sessions.
            </p>
          )}

          {selectedMeta?.supportsDuration && (
            <div className="space-y-2">
              <Input
                label="Duration (hours)"
                type="number"
                min={1}
                max={8760}
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {[24, 72, 168, 720].map((hrs) => (
                  <Button
                    key={hrs}
                    type="button"
                    size="sm"
                    variant={durationHours === String(hrs) ? 'primary' : 'secondary'}
                    onClick={() => setDurationHours(String(hrs))}
                  >
                    {formatDurationHours(hrs)}
                  </Button>
                ))}
              </div>
              {expiresPreview && (
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Expires: {expiresPreview.toLocaleString()} ({formatDurationHours(parsedDuration)})
                </p>
              )}
            </div>
          )}

          {selectedMeta?.supportsPermissions && (
            <div className="space-y-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Allowed capabilities during restriction
              </p>
              <Toggle label="Allow posting" checked={canPost} onChange={setCanPost} />
              <Toggle label="Allow commenting" checked={canComment} onChange={setCanComment} />
              <Toggle label="Allow messaging" checked={canMessage} onChange={setCanMessage} />
            </div>
          )}

          <Textarea
            label="Reason (required)"
            placeholder="Describe the policy violation or reason for this action..."
            rows={3}
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
            >
              Review Action
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Action</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {MODERATION_ACTION_LABELS[actionType]}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Target User</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {targetUsername ? `@${targetUsername}` : targetUserId}
              </span>
            </div>
            {selectedMeta?.supportsDuration && expiresPreview && (
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Duration</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {formatDurationHours(parsedDuration)} (until {expiresPreview.toLocaleString()})
                </span>
              </div>
            )}
            <div className="pt-1 border-t border-[var(--border-default)]">
              <span className="text-[var(--text-secondary)]">Reason:</span>
              <p className="mt-1 text-[var(--text-primary)] whitespace-pre-line">{reason}</p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setStep('form')}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isSubmitting}
              onClick={handleConfirm}
            >
              Confirm &amp; Issue Action
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
