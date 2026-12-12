import { RotateCcw } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Select } from '../../../components/ui/Select'
import type { SelectOption } from '../../../types/common'
import type {
  ModerationQueueFilters,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from '../types/moderation.types'
import {
  REPORT_REASON_OPTIONS,
  REPORT_STATUS_META,
  REPORT_TARGET_LABELS,
} from '../utils/moderationLabels'

export interface ModerationFiltersProps {
  filters: ModerationQueueFilters
  currentUserId?: string
  onChange: (next: ModerationQueueFilters) => void
}

const STATUS_OPTIONS: SelectOption<ReportStatus | ''>[] = [
  { value: '', label: 'All statuses' },
  ...(Object.keys(REPORT_STATUS_META) as ReportStatus[]).map((status) => ({
    value: status,
    label: REPORT_STATUS_META[status].label,
  })),
]

const REASON_OPTIONS: SelectOption<ReportReason | ''>[] = [
  { value: '', label: 'All reasons' },
  ...REPORT_REASON_OPTIONS.map((r) => ({ value: r.value, label: r.label })),
]

const TARGET_OPTIONS: SelectOption<ReportTargetType | ''>[] = [
  { value: '', label: 'All target types' },
  ...(Object.keys(REPORT_TARGET_LABELS) as ReportTargetType[]).map((t) => ({
    value: t,
    label: REPORT_TARGET_LABELS[t],
  })),
]

export function ModerationFilters({ filters, currentUserId, onChange }: ModerationFiltersProps) {
  const hasActive = Boolean(
    filters.status || filters.reason || filters.target_type || filters.assigned_moderator,
  )

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
      <Select
        label="Status"
        value={filters.status ?? ''}
        onChange={(status) => onChange({ ...filters, status })}
        options={STATUS_OPTIONS}
      />
      <Select
        label="Reason"
        value={filters.reason ?? ''}
        onChange={(reason) => onChange({ ...filters, reason })}
        options={REASON_OPTIONS}
      />
      <Select
        label="Target Type"
        value={filters.target_type ?? ''}
        onChange={(target_type) => onChange({ ...filters, target_type })}
        options={TARGET_OPTIONS}
      />
      <Select
        label="Assignment"
        value={filters.assigned_moderator ?? ''}
        onChange={(assigned_moderator) => onChange({ ...filters, assigned_moderator })}
        options={[
          { value: '', label: 'All moderators' },
          ...(currentUserId ? [{ value: currentUserId, label: 'Assigned to me' }] : []),
        ]}
      />
      <div className="flex justify-end lg:justify-start">
        <Button
          type="button"
          variant="secondary"
          size="md"
          disabled={!hasActive}
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          onClick={() => onChange({})}
        >
          Reset
        </Button>
      </div>
    </div>
  )
}
