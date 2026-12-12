import type {
  ModerationActionRecord,
  ModerationActionType,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from '../types/moderation.types'

export const REPORT_REASON_OPTIONS: { value: ReportReason; label: string; description: string }[] = [
  { value: 'spam', label: 'Spam', description: 'Unsolicited promotions, repetitive links, or bot activity' },
  { value: 'harassment', label: 'Harassment or bullying', description: 'Targeted abuse, threats, or intimidation' },
  { value: 'hate_speech', label: 'Hate speech', description: 'Attacks on protected groups or dehumanizing language' },
  { value: 'violence', label: 'Violence or dangerous acts', description: 'Graphic violence or incitement to harm' },
  { value: 'nudity_or_sexual_content', label: 'Nudity or sexual content', description: 'Explicit or non-consensual sexual material' },
  { value: 'impersonation', label: 'Impersonation', description: 'Pretending to be another person or organization' },
  { value: 'misinformation', label: 'Misinformation', description: 'Harmful false or misleading claims' },
  { value: 'intellectual_property', label: 'Intellectual property', description: 'Copyright or trademark infringement' },
  { value: 'scam_or_fraud', label: 'Scam or fraud', description: 'Phishing, financial scams, or deceptive behavior' },
  { value: 'other', label: 'Other', description: 'Something else that violates community guidelines' },
]

export const REPORT_TARGET_LABELS: Record<ReportTargetType, string> = {
  user: 'User Profile',
  post: 'Post',
  reel: 'Reel',
  story: 'Story',
  post_comment: 'Post Comment',
  reel_comment: 'Reel Comment',
  message: 'Message',
  community: 'Community',
}

export const REPORT_STATUS_META: Record<
  ReportStatus,
  { label: string; variant: 'default' | 'warning' | 'success' | 'danger' | 'violet' }
> = {
  pending: { label: 'Pending', variant: 'warning' },
  reviewing: { label: 'Reviewing', variant: 'violet' },
  action_taken: { label: 'Action Taken', variant: 'success' },
  dismissed: { label: 'Dismissed', variant: 'default' },
  escalated: { label: 'Escalated', variant: 'danger' },
}

export const MODERATION_ACTION_LABELS: Record<ModerationActionType, string> = {
  warning: 'Warning Issued',
  content_hidden: 'Content Hidden',
  content_removed: 'Content Removed',
  content_restored: 'Content Restored',
  user_restricted: 'Temporary Restriction',
  user_suspended: 'Account Suspended',
  user_banned: 'Permanent Ban',
  community_restricted: 'Community Restricted',
  account_reinstated: 'Account Reinstated',
}

export const MODERATION_ACTION_OPTIONS: {
  value: ModerationActionType
  label: string
  supportsDuration: boolean
  supportsPermissions: boolean
  supportsTargetContent: boolean
}[] = [
  { value: 'warning', label: 'Issue Warning', supportsDuration: false, supportsPermissions: false, supportsTargetContent: false },
  { value: 'content_hidden', label: 'Hide Content', supportsDuration: false, supportsPermissions: false, supportsTargetContent: true },
  { value: 'content_removed', label: 'Remove Content', supportsDuration: false, supportsPermissions: false, supportsTargetContent: true },
  { value: 'content_restored', label: 'Restore Content', supportsDuration: false, supportsPermissions: false, supportsTargetContent: true },
  { value: 'user_restricted', label: 'Temporarily Restrict User', supportsDuration: true, supportsPermissions: true, supportsTargetContent: false },
  { value: 'user_suspended', label: 'Suspend User Account', supportsDuration: true, supportsPermissions: false, supportsTargetContent: false },
  { value: 'user_banned', label: 'Permanently Ban User', supportsDuration: false, supportsPermissions: false, supportsTargetContent: false },
  { value: 'community_restricted', label: 'Restrict Community', supportsDuration: false, supportsPermissions: false, supportsTargetContent: true },
  { value: 'account_reinstated', label: 'Reinstate Account', supportsDuration: false, supportsPermissions: false, supportsTargetContent: false },
]

export function getReasonLabel(reason: ReportReason): string {
  return REPORT_REASON_OPTIONS.find((item) => item.value === reason)?.label ?? reason
}

export function isActionCurrentlyActive(action: ModerationActionRecord): boolean {
  if (!action.is_active) return false
  if (action.expires_at && new Date(action.expires_at).getTime() <= Date.now()) {
    return false
  }
  return true
}

export function formatDurationHours(hours: number): string {
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`
  const days = Math.round((hours / 24) * 10) / 10
  return `${days} day${days === 1 ? '' : 's'} (${hours}h)`
}
