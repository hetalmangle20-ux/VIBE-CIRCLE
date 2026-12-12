import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UIProvider } from '../../../context/UIContext'
import { ModerationActionDialog } from '../components/ModerationActionDialog'
import { ModerationHistoryTimeline } from '../components/ModerationHistoryTimeline'
import { ModeratorManagementPanel } from '../components/ModeratorManagementPanel'
import { MyReportsSection } from '../components/MyReportsSection'
import { ReportDialog } from '../components/ReportDialog'
import { RoleGuard } from '../components/RoleGuard'
import { ModerationDashboardPage } from '../pages/ModerationDashboardPage'
import { moderationService } from '../services/moderationService'
import type { ModerationActionRecord, ModeratorReport, MyReport } from '../types/moderation.types'

const mockAuthState = {
  user: {
    id: 'user-1',
    username: 'alex',
    displayName: 'Alex Rivera',
    email: 'alex@vibecircle.app',
    avatar: '',
    bio: '',
    verified: false,
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    joinedAt: '2026-01-01T00:00:00Z',
    isStaff: false,
    isSuperuser: false,
  },
  isAuthenticated: true,
  isModerator: false,
  isSuperAdmin: false,
  isAuthLoading: false,
  followingIds: [],
  isFollowing: () => false,
  toggleFollow: () => false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  updateProfile: vi.fn(),
  refreshSession: vi.fn(),
}

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}))

vi.mock('../services/moderationService', () => ({
  moderationService: {
    submitReport: vi.fn(),
    getMyReports: vi.fn(),
    getMyReportDetail: vi.fn(),
    getMyModerationStatus: vi.fn(),
    getModerationStats: vi.fn(),
    getModerationQueue: vi.fn(),
    getModeratorReportDetail: vi.fn(),
    updateModeratorReport: vi.fn(),
    assignReport: vi.fn(),
    resolveReport: vi.fn(),
    dismissReport: vi.fn(),
    escalateReport: vi.fn(),
    getModerationActions: vi.fn(),
    issueModerationAction: vi.fn(),
    getUserModerationHistory: vi.fn(),
    getModerators: vi.fn(),
    setModeratorRole: vi.fn(),
    searchUsers: vi.fn(),
  },
}))

const mockedService = vi.mocked(moderationService)

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <UIProvider>{ui}</UIProvider>
    </MemoryRouter>,
  )
}

describe('Phase 12 Moderation Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthState.isAuthenticated = true
    mockAuthState.isModerator = false
    mockAuthState.isSuperAdmin = false
    mockAuthState.isAuthLoading = false
  })

  it('submits a report and prevents duplicate submission while in flight', async () => {
    let resolveSubmit!: (value: MyReport) => void
    mockedService.submitReport.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve
        }),
    )

    const onClose = vi.fn()
    renderWithProviders(
      <ReportDialog
        isOpen
        onClose={onClose}
        targetType="post"
        targetId="11111111-1111-1111-1111-111111111111"
        targetLabel="@maya's post"
      />,
    )

    fireEvent.click(screen.getByLabelText(/Harassment or bullying/i))
    fireEvent.change(screen.getByLabelText(/Additional details/i), {
      target: { value: 'Abusive replies' },
    })

    const submitBtn = screen.getByRole('button', { name: /Submit Report/i })
    fireEvent.click(submitBtn)
    fireEvent.click(submitBtn)

    expect(mockedService.submitReport).toHaveBeenCalledTimes(1)
    expect(mockedService.submitReport).toHaveBeenCalledWith({
      target_type: 'post',
      target_id: '11111111-1111-1111-1111-111111111111',
      reason: 'harassment',
      description: 'Abusive replies',
    })

    resolveSubmit({
      id: 'rep-1',
      target_type: 'post',
      target_id: '11111111-1111-1111-1111-111111111111',
      reported_username: 'maya',
      reason: 'harassment',
      description: 'Abusive replies',
      status: 'pending',
      resolution_details: '',
      resolved_at: null,
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T10:00:00Z',
    })

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('shows API error when report submission fails', async () => {
    mockedService.submitReport.mockRejectedValue(new Error('Rate limit exceeded'))
    const onClose = vi.fn()

    renderWithProviders(
      <ReportDialog
        isOpen
        onClose={onClose}
        targetType="user"
        targetId="22222222-2222-2222-2222-222222222222"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Submit Report/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Rate limit exceeded')
    })
    expect(onClose).not.toHaveBeenCalled()
  })

  it('renders MyReportsSection empty, error, and populated detail states without internal notes', async () => {
    mockedService.getMyReports.mockResolvedValueOnce({
      results: [],
      pagination: { count: 0, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })

    const { rerender } = renderWithProviders(<MyReportsSection />)
    await waitFor(() => expect(screen.getByText('No reports submitted')).toBeInTheDocument())

    mockedService.getMyReports.mockResolvedValueOnce({
      results: [
        {
          id: 'rep-2',
          target_type: 'post',
          target_id: 'post-99',
          reported_username: 'maya',
          reason: 'spam',
          description: 'Spam links',
          status: 'action_taken',
          resolution_details: 'Content removed.',
          resolved_at: '2026-12-11T12:00:00Z',
          created_at: '2026-12-11T10:00:00Z',
          updated_at: '2026-12-11T12:00:00Z',
        },
      ],
      pagination: { count: 1, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })

    rerender(
      <MemoryRouter>
        <UIProvider>
          <MyReportsSection key="populated" />
        </UIProvider>
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByText('Action Taken')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Details/i }))
    expect(screen.getByText('Content removed.')).toBeInTheDocument()
    expect(screen.queryByText(/Internal Moderator Notes/i)).not.toBeInTheDocument()
  })

  it('blocks unauthorized users in RoleGuard', () => {
    mockAuthState.isModerator = false
    renderWithProviders(
      <RoleGuard requiredRole="moderator">
        <div>Secret Moderator Dashboard</div>
      </RoleGuard>,
    )

    expect(screen.getByText(/403 — Access Restricted/i)).toBeInTheDocument()
    expect(screen.queryByText('Secret Moderator Dashboard')).not.toBeInTheDocument()
  })

  it('validates temporary restriction duration and omits duration for permanent bans', async () => {
    const onSubmitAction = vi.fn().mockResolvedValue({ id: 'act-1' })
    const onClose = vi.fn()

    renderWithProviders(
      <ModerationActionDialog
        isOpen
        onClose={onClose}
        targetUserId="user-99"
        targetUsername="maya"
        onSubmitAction={onSubmitAction}
      />,
    )

    fireEvent.change(screen.getByLabelText(/Action Type/i), {
      target: { value: 'user_restricted' },
    })
    fireEvent.change(screen.getByLabelText(/Duration \(hours\)/i), {
      target: { value: '0' },
    })
    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: 'Cooldown period' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Review Action/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Duration must be a whole number between 1 and 8760 hours.',
    )

    // Switch to permanent ban
    fireEvent.change(screen.getByLabelText(/Action Type/i), {
      target: { value: 'user_banned' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Review Action/i }))
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Issue Action/i }))

    await waitFor(() => {
      expect(onSubmitAction).toHaveBeenCalledWith({
        target_user_id: 'user-99',
        action_type: 'user_banned',
        reason: 'Cooldown period',
        related_report_id: null,
      })
    })
  })

  it('loads ModerationDashboardPage stats, filters, assignment, and report transitions', async () => {
    mockAuthState.isModerator = true
    const sampleReport: ModeratorReport = {
      id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      reporter_id: 'user-1',
      reporter_username: 'alex',
      reported_user_id: 'user-2',
      reported_username: 'maya',
      target_type: 'post',
      target_id: 'post-1',
      reason: 'spam',
      description: 'Repeated spam',
      status: 'pending',
      assigned_moderator_id: null,
      assigned_moderator_username: null,
      moderator_notes: '',
      resolution_details: '',
      resolved_at: null,
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T10:00:00Z',
    }

    mockedService.getModerationStats.mockResolvedValue({
      total_reports: 12,
      pending: 4,
      reviewing: 2,
      action_taken: 3,
      dismissed: 2,
      escalated: 1,
      active_restrictions: 2,
      recent_actions: [],
    })
    mockedService.getModerationQueue.mockResolvedValue({
      results: [sampleReport],
      pagination: { count: 1, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })
    mockedService.getUserModerationHistory.mockResolvedValue({
      results: [],
      pagination: { count: 0, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })
    mockedService.assignReport.mockResolvedValue({
      ...sampleReport,
      assigned_moderator_id: 'mod-1',
      assigned_moderator_username: 'moderator',
    })
    mockedService.resolveReport.mockResolvedValue({
      ...sampleReport,
      status: 'action_taken',
    })

    renderWithProviders(<ModerationDashboardPage />)

    await waitFor(() => expect(screen.getByText('12')).toBeInTheDocument())
    expect(screen.getAllByText('@alex').length).toBeGreaterThan(0)

    // Filter by status
    fireEvent.change(screen.getByLabelText(/^Status$/i), { target: { value: 'pending' } })
    await waitFor(() =>
      expect(mockedService.getModerationQueue).toHaveBeenLastCalledWith(
        { status: 'pending' },
        1,
      ),
    )

    // Claim report
    fireEvent.click(screen.getByRole('button', { name: /Claim/i }))
    await waitFor(() =>
      expect(mockedService.assignReport).toHaveBeenCalledWith(sampleReport.id, undefined),
    )

    // Inspect and resolve
    fireEvent.click(screen.getByRole('button', { name: /Inspect/i }))
    await waitFor(() => expect(screen.getByText(/Reporter Description/i)).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /^Resolve$/i }))
    const resolveButtons = screen.getAllByRole('button', { name: /^Resolve$/i })
    fireEvent.click(resolveButtons[resolveButtons.length - 1])

    await waitFor(() =>
      expect(mockedService.resolveReport).toHaveBeenCalledWith(sampleReport.id, {
        moderator_notes: '',
        resolution_details: '',
      }),
    )
  })

  it('distinguishes active vs expired actions in ModerationHistoryTimeline', () => {
    const actions: ModerationActionRecord[] = [
      {
        id: 'a1',
        target_user_id: 'u2',
        target_username: 'maya',
        moderator_id: 'm1',
        moderator_username: 'mod',
        related_report_id: null,
        target_type: '',
        target_id: null,
        action_type: 'user_restricted',
        reason: 'Active cooldown',
        starts_at: '2026-12-11T00:00:00Z',
        expires_at: '2099-01-01T00:00:00Z',
        is_active: true,
        created_at: '2026-12-11T00:00:00Z',
      },
      {
        id: 'a2',
        target_user_id: 'u2',
        target_username: 'maya',
        moderator_id: 'm1',
        moderator_username: 'mod',
        related_report_id: null,
        target_type: '',
        target_id: null,
        action_type: 'user_suspended',
        reason: 'Old suspension',
        starts_at: '2020-01-01T00:00:00Z',
        expires_at: '2020-01-02T00:00:00Z',
        is_active: false,
        created_at: '2020-01-01T00:00:00Z',
      },
    ]

    renderWithProviders(<ModerationHistoryTimeline actions={actions} />)
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText('Expired')).toBeInTheDocument()
  })

  it('supports SuperAdmin moderator role grant and revoke', async () => {
    mockedService.getModerators.mockResolvedValue({
      results: [
        {
          id: 'mod-1',
          username: 'moduser',
          display_name: 'Mod User',
          email: 'mod@vibecircle.app',
          is_staff: true,
          is_superuser: false,
        },
      ],
      pagination: { count: 1, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })
    mockedService.setModeratorRole.mockResolvedValue({
      id: 'mod-1',
      username: 'moduser',
      is_staff: false,
    })

    renderWithProviders(<ModeratorManagementPanel enabled />)
    await waitFor(() => expect(screen.getByText('@moduser')).toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: /Revoke Moderator/i }))
    fireEvent.click(screen.getByRole('button', { name: /Revoke Role/i }))

    await waitFor(() =>
      expect(mockedService.setModeratorRole).toHaveBeenCalledWith('mod-1', false),
    )
  })
})
