import { useCallback, useEffect, useState } from 'react'
import { AUTH_CLEARED_EVENT, ApiError, type PaginationMeta } from '../../../services/api/apiClient'
import { moderationService } from '../services/moderationService'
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

export function getErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export function useSubmitReport() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = useCallback(async (payload: SubmitReportPayload): Promise<MyReport> => {
    setIsSubmitting(true)
    setError(null)
    try {
      return await moderationService.submitReport(payload)
    } catch (err) {
      const msg = getErrorMessage(err, 'Unable to submit report.')
      setError(msg)
      throw err
    } finally {
      setIsSubmitting(false)
    }
  }, [])

  return { submit, isSubmitting, error, clearError: () => setError(null) }
}

export function useMyReports(enabled = true) {
  const [reports, setReports] = useState<MyReport[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchReports = useCallback(
    async (targetPage = page) => {
      if (!enabled) return
      setIsLoading(true)
      setError(null)
      try {
        const res = await moderationService.getMyReports(targetPage)
        setReports(res.results)
        setPagination(res.pagination)
      } catch (err) {
        setError(getErrorMessage(err, 'Unable to load your submitted reports.'))
      } finally {
        setIsLoading(false)
      }
    },
    [enabled, page],
  )

  useEffect(() => {
    void fetchReports(page)
  }, [fetchReports, page])

  useEffect(() => {
    const onCleared = () => {
      setReports([])
      setPagination(null)
    }
    window.addEventListener(AUTH_CLEARED_EVENT, onCleared)
    return () => window.removeEventListener(AUTH_CLEARED_EVENT, onCleared)
  }, [])

  return {
    reports,
    pagination,
    page,
    setPage,
    isLoading,
    error,
    refresh: () => fetchReports(page),
  }
}

export function useMyModerationStatus(enabled = true) {
  const [status, setStatus] = useState<MyModerationStatus | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchStatus = useCallback(async () => {
    if (!enabled) return
    setIsLoading(true)
    setError(null)
    try {
      const res = await moderationService.getMyModerationStatus()
      setStatus(res)
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load account safety status.'))
    } finally {
      setIsLoading(false)
    }
  }, [enabled])

  useEffect(() => {
    void fetchStatus()
  }, [fetchStatus])

  useEffect(() => {
    const onCleared = () => setStatus(null)
    window.addEventListener(AUTH_CLEARED_EVENT, onCleared)
    return () => window.removeEventListener(AUTH_CLEARED_EVENT, onCleared)
  }, [])

  return { status, isLoading, error, refresh: fetchStatus }
}

export function useModerationQueue(enabled = true) {
  const [stats, setStats] = useState<ModerationStats | null>(null)
  const [reports, setReports] = useState<ModeratorReport[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [filters, setFilters] = useState<ModerationQueueFilters>({})
  const [page, setPage] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isMutating, setIsMutating] = useState(false)

  const loadData = useCallback(
    async (targetPage = page, activeFilters = filters) => {
      if (!enabled) return
      setIsLoading(true)
      setError(null)
      try {
        const [statsRes, queueRes] = await Promise.all([
          moderationService.getModerationStats(),
          moderationService.getModerationQueue(activeFilters, targetPage),
        ])
        setStats(statsRes)
        setReports(queueRes.results)
        setPagination(queueRes.pagination)
      } catch (err) {
        setError(getErrorMessage(err, 'Unable to load moderation queue.'))
      } finally {
        setIsLoading(false)
      }
    },
    [enabled, page, filters],
  )

  useEffect(() => {
    void loadData(page, filters)
  }, [loadData, page, filters])

  useEffect(() => {
    const onCleared = () => {
      setStats(null)
      setReports([])
      setPagination(null)
    }
    window.addEventListener(AUTH_CLEARED_EVENT, onCleared)
    return () => window.removeEventListener(AUTH_CLEARED_EVENT, onCleared)
  }, [])

  const applyFilters = useCallback((nextFilters: ModerationQueueFilters) => {
    setFilters(nextFilters)
    setPage(1)
  }, [])

  const assignToSelf = useCallback(
    async (reportId: string, assigneeId?: string | null) => {
      setIsMutating(true)
      try {
        const updated = await moderationService.assignReport(reportId, assigneeId)
        await loadData(page, filters)
        return updated
      } finally {
        setIsMutating(false)
      }
    },
    [loadData, page, filters],
  )

  const updateReport = useCallback(
    async (reportId: string, payload: UpdateModeratorReportPayload) => {
      setIsMutating(true)
      try {
        const updated = await moderationService.updateModeratorReport(reportId, payload)
        await loadData(page, filters)
        return updated
      } finally {
        setIsMutating(false)
      }
    },
    [loadData, page, filters],
  )

  const transitionReport = useCallback(
    async (
      reportId: string,
      decision: 'resolve' | 'dismiss' | 'escalate',
      payload: ReportDecisionPayload = {},
    ) => {
      setIsMutating(true)
      try {
        const fn =
          decision === 'resolve'
            ? moderationService.resolveReport
            : decision === 'dismiss'
              ? moderationService.dismissReport
              : moderationService.escalateReport
        const updated = await fn(reportId, payload)
        await loadData(page, filters)
        return updated
      } finally {
        setIsMutating(false)
      }
    },
    [loadData, page, filters],
  )

  const issueAction = useCallback(
    async (payload: CreateModerationActionPayload): Promise<ModerationActionRecord> => {
      setIsMutating(true)
      try {
        const action = await moderationService.issueModerationAction(payload)
        await loadData(page, filters)
        return action
      } finally {
        setIsMutating(false)
      }
    },
    [loadData, page, filters],
  )

  return {
    stats,
    reports,
    pagination,
    filters,
    page,
    setPage,
    applyFilters,
    isLoading,
    isMutating,
    error,
    refresh: () => loadData(page, filters),
    assignToSelf,
    updateReport,
    transitionReport,
    issueAction,
  }
}

export function useModeratorsManagement(enabled = true) {
  const [moderators, setModerators] = useState<ModeratorUser[]>([])
  const [pagination, setPagination] = useState<PaginationMeta | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadModerators = useCallback(
    async (targetPage = page, query = search) => {
      if (!enabled) return
      setIsLoading(true)
      setError(null)
      try {
        const res = await moderationService.getModerators(query, targetPage)
        setModerators(res.results)
        setPagination(res.pagination)
      } catch (err) {
        setError(getErrorMessage(err, 'Unable to load moderators.'))
      } finally {
        setIsLoading(false)
      }
    },
    [enabled, page, search],
  )

  useEffect(() => {
    void loadModerators(page, search)
  }, [loadModerators, page, search])

  const updateRole = useCallback(
    async (userId: string, isModerator: boolean) => {
      const res = await moderationService.setModeratorRole(userId, isModerator)
      await loadModerators(page, search)
      return res
    },
    [loadModerators, page, search],
  )

  return {
    moderators,
    pagination,
    page,
    setPage,
    search,
    setSearch,
    isLoading,
    error,
    refresh: () => loadModerators(page, search),
    updateRole,
  }
}
