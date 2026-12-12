import { apiClient, type PaginatedData } from '../../../services/api/apiClient'
import type {
  CreateModerationActionPayload,
  ModerationActionRecord,
  ModerationQueueFilters,
  ModerationStats,
  ModeratorReport,
  ModeratorUser,
  MyModerationStatus,
  MyReport,
  ReportDecisionPayload,
  SubmitReportPayload,
  UpdateModeratorReportPayload,
} from '../types/moderation.types'

export interface SearchUserItem {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_staff?: boolean
  is_superuser?: boolean
}

export const moderationService = {
  submitReport: (payload: SubmitReportPayload) =>
    apiClient.post<MyReport>('/moderation/reports/', payload),

  getMyReports: (page = 1) =>
    apiClient.get<PaginatedData<MyReport>>('/moderation/reports/my/', {
      params: { page },
    }),

  getMyReportDetail: (reportId: string) =>
    apiClient.get<MyReport>(`/moderation/reports/my/${reportId}/`),

  getMyModerationStatus: () =>
    apiClient.get<MyModerationStatus>('/moderation/status/me/'),

  getModerationStats: () =>
    apiClient.get<ModerationStats>('/moderation/stats/'),

  getModerationQueue: (filters: ModerationQueueFilters = {}, page = 1) =>
    apiClient.get<PaginatedData<ModeratorReport>>('/moderation/queue/', {
      params: {
        page,
        status: filters.status || undefined,
        reason: filters.reason || undefined,
        target_type: filters.target_type || undefined,
        assigned_moderator: filters.assigned_moderator || undefined,
      },
    }),

  getModeratorReportDetail: (reportId: string) =>
    apiClient.get<ModeratorReport>(`/moderation/reports/${reportId}/`),

  updateModeratorReport: (reportId: string, payload: UpdateModeratorReportPayload) =>
    apiClient.patch<ModeratorReport>(`/moderation/reports/${reportId}/`, payload),

  assignReport: (reportId: string, assigneeId?: string | null) =>
    apiClient.post<ModeratorReport>(`/moderation/reports/${reportId}/assign/`, {
      assignee_id: assigneeId ?? null,
    }),

  resolveReport: (reportId: string, payload: ReportDecisionPayload = {}) =>
    apiClient.post<ModeratorReport>(`/moderation/reports/${reportId}/resolve/`, payload),

  dismissReport: (reportId: string, payload: ReportDecisionPayload = {}) =>
    apiClient.post<ModeratorReport>(`/moderation/reports/${reportId}/dismiss/`, payload),

  escalateReport: (reportId: string, payload: ReportDecisionPayload = {}) =>
    apiClient.post<ModeratorReport>(`/moderation/reports/${reportId}/escalate/`, payload),

  getModerationActions: (page = 1) =>
    apiClient.get<PaginatedData<ModerationActionRecord>>('/moderation/actions/', {
      params: { page },
    }),

  issueModerationAction: (payload: CreateModerationActionPayload) =>
    apiClient.post<ModerationActionRecord>('/moderation/actions/', payload),

  getUserModerationHistory: (userId: string, page = 1) =>
    apiClient.get<PaginatedData<ModerationActionRecord>>(
      `/moderation/users/${userId}/history/`,
      { params: { page } },
    ),

  getModerators: (search = '', page = 1) =>
    apiClient.get<PaginatedData<ModeratorUser>>('/moderation/moderators/', {
      params: { q: search.trim() || undefined, page },
    }),

  setModeratorRole: (userId: string, isModerator: boolean) =>
    apiClient.post<{ id: string; username: string; is_staff: boolean }>(
      `/moderation/users/${userId}/role/`,
      { is_moderator: isModerator },
    ),

  searchUsers: (query: string) =>
    apiClient.get<PaginatedData<SearchUserItem>>('/search/users/', {
      params: { q: query.trim() },
    }),
}
