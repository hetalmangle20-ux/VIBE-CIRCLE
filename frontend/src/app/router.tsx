import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { GuestOnlyRoute, ProtectedRoute } from '../features/auth/components/RouteGuards'
import { EmailVerificationPage } from '../features/auth/pages/EmailVerificationPage'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { RegisterPage } from '../features/auth/pages/RegisterPage'
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage'
import { CreatePostPage } from '../features/create/pages/CreatePostPage'
import { CommunitiesPage } from '../features/communities/pages/CommunitiesPage'
import { CommunityDetailPage } from '../features/communities/pages/CommunityDetailPage'
import { DashboardPage } from '../features/dashboard/pages/DashboardPage'
import { ExplorePage } from '../features/explore/pages/ExplorePage'
import { HomePage } from '../features/feed/pages/HomePage'
import { MessagesPage } from '../features/messages/pages/MessagesPage'
import { RoleGuard } from '../features/moderation/components/RoleGuard'
import { ModerationDashboardPage } from '../features/moderation/pages/ModerationDashboardPage'
import { MyReportsPage } from '../features/moderation/pages/MyReportsPage'
import { NotificationsPage } from '../features/notifications/pages/NotificationsPage'
import { ProfilePage } from '../features/profile/pages/ProfilePage'
import { ReelsPage } from '../features/reels/pages/ReelsPage'
import { SearchPage } from '../features/search/pages/SearchPage'
import { SettingsPage } from '../features/settings/pages/SettingsPage'
import { ROUTES } from './routeConfig'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Protected app routes — require authentication */}
        <Route element={<ProtectedRoute />}>
          <Route path={ROUTES.HOME} element={<HomePage />} />
          <Route path={ROUTES.EXPLORE} element={<ExplorePage />} />
          <Route path={ROUTES.SEARCH} element={<SearchPage />} />
          <Route path={ROUTES.REELS} element={<ReelsPage />} />
          <Route path={ROUTES.MESSAGES} element={<MessagesPage />} />
          <Route path={ROUTES.COMMUNITIES} element={<CommunitiesPage />} />
          <Route path={ROUTES.COMMUNITY_DETAIL} element={<CommunityDetailPage />} />
          <Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
          <Route path={ROUTES.CREATE} element={<CreatePostPage />} />
          <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
          <Route path={ROUTES.PROFILE_USERNAME} element={<ProfilePage />} />
          <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
          <Route path={ROUTES.SETTINGS_REPORTS} element={<MyReportsPage />} />
          <Route
            path={ROUTES.ADMIN_MODERATION}
            element={
              <RoleGuard requiredRole="moderator">
                <ModerationDashboardPage />
              </RoleGuard>
            }
          />
        </Route>

        {/* Guest-only auth routes — redirect to home if already logged in */}
        <Route element={<GuestOnlyRoute />}>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
          <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
          <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
        </Route>

        <Route path={ROUTES.VERIFY_EMAIL} element={<EmailVerificationPage />} />

        <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
      </Routes>
    </BrowserRouter>
  )
}
