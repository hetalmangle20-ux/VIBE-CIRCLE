import { ShieldAlert, ShieldCheck } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Card } from '../../../components/ui/Card'
import { useMyModerationStatus } from '../hooks/useModeration'

export function AccountSafetyBanner({ enabled = true }: { enabled?: boolean }) {
  const { status, isLoading, error } = useMyModerationStatus(enabled)

  if (isLoading || error || !status) return null

  if (status.status === 'active') {
    return (
      <Card padding="md" className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#22C55E]/15 text-[#4ADE80]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">Account in good standing</p>
            <p className="text-xs text-[var(--text-secondary)]">
              All posting, commenting, and messaging features are active.
            </p>
          </div>
        </div>
        <Badge variant="success">Active</Badge>
      </Card>
    )
  }

  return (
    <Card padding="md" className="border-[var(--color-warning)]/40 bg-[#F59E0B]/5 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="h-5 w-5 text-[#FBBF24]" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Account restriction active
          </p>
        </div>
        <Badge variant="warning">{status.status.toUpperCase()}</Badge>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        {status.restricted_until
          ? `Active until ${new Date(status.restricted_until).toLocaleString()}.`
          : 'This restriction is currently active.'}
      </p>
      <div className="flex flex-wrap gap-2 pt-1 text-xs">
        <Badge variant={status.can_post ? 'success' : 'danger'}>
          Posting: {status.can_post ? 'Allowed' : 'Restricted'}
        </Badge>
        <Badge variant={status.can_comment ? 'success' : 'danger'}>
          Commenting: {status.can_comment ? 'Allowed' : 'Restricted'}
        </Badge>
        <Badge variant={status.can_message ? 'success' : 'danger'}>
          Messaging: {status.can_message ? 'Allowed' : 'Restricted'}
        </Badge>
      </div>
    </Card>
  )
}
