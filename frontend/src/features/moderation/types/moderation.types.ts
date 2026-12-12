export type ReportTargetType =
  | 'user'
  | 'post'
  | 'reel'
  | 'story'
  | 'post_comment'
  | 'reel_comment'
  | 'message'
  | 'community'

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'hate_speech'
  | 'violence'
  | 'nudity_or_sexual_content'
  | 'impersonation'
  | 'misinformation'
  | 'intellectual_property'
  | 'scam_or_fraud'
  | 'other'

export type ReportStatus =
  | 'pending'
  | 'reviewing'
  | 'action_taken'
  | 'dismissed'
  | 'escalated'

export type ModerationActionType =
  | 'warning'
  | 'content_hidden'
  | 'content_removed'
  | 'content_restored'
  | 'user_restricted'
  | 'user_suspended'
  | 'user_banned'
  | 'community_restricted'
  | 'account_reinstated'

export interface SubmitReportPayload {
  target_type: ReportTargetType
  target_id: string
  reason: ReportReason
  description?: string
}

export interface MyReport {
  id: string
  target_type: ReportTargetType
  target_id: string
  reported_username: string | null
  reason: ReportReason
  description: string
  status: ReportStatus
  resolution_details: string
  resolved_at: string | null
  created_at: string
  updated_at: string
}

export interface ModeratorReport extends MyReport {
  reporter_id: string
  reporter_username: string
  reported_user_id: string | null
  assigned_moderator_id: string | null
  assigned_moderator_username: string | null
  moderator_notes: string
}

export interface UpdateModeratorReportPayload {
  status?: ReportStatus
  moderator_notes?: string
  resolution_details?: string
}

export interface ReportDecisionPayload {
  resolution_details?: string
  moderator_notes?: string
}

export interface CreateModerationActionPayload {
  target_user_id: string
  action_type: ModerationActionType
  reason: string
  target_type?: string
  target_id?: string | null
  related_report_id?: string | null
  duration_hours?: number | null
  can_post?: boolean
  can_comment?: boolean
  can_message?: boolean
}

export interface ModerationActionRecord {
  id: string
  target_user_id: string
  target_username: string
  moderator_id: string | null
  moderator_username: string | null
  related_report_id: string | null
  target_type: string
  target_id: string | null
  action_type: ModerationActionType
  reason: string
  starts_at: string | null
  expires_at: string | null
  is_active: boolean
  created_at: string
}

export interface ModerationStats {
  total_reports: number
  pending: number
  reviewing: number
  action_taken: number
  dismissed: number
  escalated: number
  active_restrictions: number
  recent_actions: ModerationActionRecord[]
}

export interface MyModerationStatus {
  status: 'active' | 'restricted' | 'suspended' | 'banned'
  restricted_until: string | null
  can_post: boolean
  can_comment: boolean
  can_message: boolean
}

export interface ModeratorUser {
  id: string
  username: string
  display_name: string
  email: string
  avatar_url?: string
  is_staff: boolean
  is_superuser: boolean
}

export interface ModerationQueueFilters {
  status?: ReportStatus | ''
  reason?: ReportReason | ''
  target_type?: ReportTargetType | ''
  assigned_moderator?: string
}
