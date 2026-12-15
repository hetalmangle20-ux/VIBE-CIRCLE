import { Bell, Flag, Link2, LogOut, Palette, Shield, User } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { ConfirmationDialog } from '../../../components/ui/ConfirmationDialog'
import { Divider } from '../../../components/ui/Divider'
import { Input } from '../../../components/ui/Input'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { Textarea } from '../../../components/ui/Textarea'
import { Toggle } from '../../../components/ui/Toggle'
import { useAuth } from '../../../context/AuthContext'
import { useTheme } from '../../../context/ThemeContext'
import { useUI } from '../../../context/UIContext'
import { apiClient } from '../../../services/api/apiClient'
import { rewrapE2EEKeyWithNewPassword } from '../../messages/utils/e2ee'
import type { ThemePreset } from '../../../types/common'
import { AccountSafetyBanner } from '../../moderation/components/AccountSafetyBanner'
import { MyReportsSection } from '../../moderation/components/MyReportsSection'
import {
  notificationService,
  type NotificationPreferences,
} from '../../notifications/services/notificationService'
import {
  profileService,
  socialService,
  type SocialUserItem,
} from '../../profile/services/profileService'

type SettingsTab = 'account' | 'privacy' | 'safety' | 'notifications' | 'appearance' | 'security'

const SETTINGS_TABS: TabItem<SettingsTab>[] = [
  { id: 'account', label: 'Account', icon: <User className="h-4 w-4" /> },
  { id: 'privacy', label: 'Privacy', icon: <Shield className="h-4 w-4" /> },
  { id: 'safety', label: 'Safety & Reports', icon: <Flag className="h-4 w-4" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
  { id: 'appearance', label: 'Appearance', icon: <Palette className="h-4 w-4" /> },
  { id: 'security', label: 'Security', icon: <Link2 className="h-4 w-4" /> },
]

export function SettingsPage() {
  const { user, isAuthenticated, updateProfile, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const { showToast } = useUI()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState<SettingsTab>('account')
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)

  const [profileForm, setProfileForm] = useState({
    displayName: user?.displayName ?? '',
    username: user?.username ?? '',
    email: user?.email ?? '',
    bio: user?.bio ?? '',
  })
  const [privacyPrefs, setPrivacyPrefs] = useState({
    is_private: false,
    show_activity_status: true,
  })
  const [blockedUsers, setBlockedUsers] = useState<SocialUserItem[]>([])
  const [notifPrefs, setNotifPrefs] = useState<Omit<NotificationPreferences, 'updated_at'>>({
    likes: true,
    comments: true,
    mentions: true,
    follows: true,
    messages: true,
    communities: true,
    email_digest: false,
  })
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' })

  useEffect(() => {
    if (!isAuthenticated) return
    void profileService
      .getOwnProfile()
      .then((p) => {
        setProfileForm({
          displayName: p.display_name || p.username,
          username: p.username,
          email: p.email ?? user?.email ?? '',
          bio: p.bio ?? '',
        })
        setPrivacyPrefs({
          is_private: Boolean(p.is_private),
          show_activity_status: Boolean(p.show_activity_status),
        })
      })
      .catch(() => {})

    void notificationService
      .getPreferences()
      .then((prefs) => {
        setNotifPrefs({
          likes: prefs.likes,
          comments: prefs.comments,
          mentions: prefs.mentions,
          follows: prefs.follows,
          messages: prefs.messages,
          communities: prefs.communities,
          email_digest: prefs.email_digest,
        })
      })
      .catch(() => {})

    void socialService
      .getBlockedUsers()
      .then((res) => setBlockedUsers(res.results.map((b) => b.user)))
      .catch(() => {})
  }, [isAuthenticated, user?.email])

  const handleSaveAccount = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const updated = await profileService.updateOwnProfile({
        display_name: profileForm.displayName.trim(),
        username: profileForm.username.trim(),
        bio: profileForm.bio.trim(),
      })
      updateProfile({
        displayName: updated.display_name,
        username: updated.username,
        bio: updated.bio,
      })
      showToast('Account details saved', { variant: 'success' })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save account details.', {
        variant: 'error',
      })
    }
  }

  const handlePrivacyToggle = async (key: 'is_private' | 'show_activity_status', val: boolean) => {
    setPrivacyPrefs((prev) => ({ ...prev, [key]: val }))
    try {
      await profileService.updateOwnProfile({ [key]: val })
      showToast('Privacy setting updated', { variant: 'success' })
    } catch {
      setPrivacyPrefs((prev) => ({ ...prev, [key]: !val }))
      showToast('Unable to update privacy setting', { variant: 'error' })
    }
  }

  const handleNotifToggle = async (
    key: keyof Omit<NotificationPreferences, 'updated_at'>,
    val: boolean,
  ) => {
    setNotifPrefs((prev) => ({ ...prev, [key]: val }))
    try {
      await notificationService.updatePreferences({ [key]: val })
    } catch {
      setNotifPrefs((prev) => ({ ...prev, [key]: !val }))
      showToast('Unable to update notification preference', { variant: 'error' })
    }
  }

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault()
    if (passwords.next.length < 8) {
      showToast('New password must be at least 8 characters', { variant: 'error' })
      return
    }
    if (passwords.next !== passwords.confirm) {
      showToast('Passwords do not match', { variant: 'error' })
      return
    }
    try {
      await apiClient.post('/auth/change-password/', {
        current_password: passwords.current,
        new_password: passwords.next,
        confirm_password: passwords.confirm,
      })
      if (user?.id) {
        try {
          await rewrapE2EEKeyWithNewPassword(user.id, passwords.current, passwords.next)
        } catch {
          setPasswords({ current: '', next: '', confirm: '' })
          showToast(
            'Password updated, but E2EE key rewrapping failed. Old password may be needed on new devices.',
            { variant: 'error' },
          )
          return
        }
      }
      setPasswords({ current: '', next: '', confirm: '' })
      showToast('Password and encryption backup updated', { variant: 'success' })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to change password.', {
        variant: 'error',
      })
    }
  }

  const themeOptions: { id: ThemePreset; name: string; desc: string; swatch: string }[] = [
    { id: 'obsidian', name: 'Obsidian Dark', desc: 'Default deep slate-violet surface', swatch: '#090B12' },
    { id: 'midnight', name: 'Midnight OLED', desc: 'Ultra-deep contrast black-blue', swatch: '#06080E' },
    { id: 'plum', name: 'Velvet Plum', desc: 'Rich violet-tinted dark canvas', swatch: '#110D1F' },
  ]

  return (
    <AppLayout title="Settings">
      <PageContainer maxWidth="standard" className="space-y-6">
        <Tabs items={SETTINGS_TABS} activeId={activeTab} onChange={setActiveTab} />

        {activeTab === 'account' && (
          <Card padding="lg">
            <form onSubmit={handleSaveAccount} className="space-y-4 max-w-xl">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Profile &amp; Account Information
              </h2>
              <Input
                label="Display Name"
                value={profileForm.displayName}
                onChange={(e) => setProfileForm((p) => ({ ...p, displayName: e.target.value }))}
              />
              <Input
                label="Username"
                value={profileForm.username}
                onChange={(e) => setProfileForm((p) => ({ ...p, username: e.target.value }))}
              />
              <Input
                label="Email Address"
                type="email"
                value={profileForm.email}
                disabled
              />
              <Textarea
                label="Bio"
                rows={3}
                value={profileForm.bio}
                onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
              />
              <Button type="submit">Save Changes</Button>
            </form>
          </Card>
        )}

        {activeTab === 'privacy' && (
          <div className="space-y-4 max-w-xl">
            <Card padding="lg" className="space-y-5">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Privacy Controls</h2>
              <Toggle
                label="Private Account"
                description="Only approved followers can see your posts and reels."
                checked={privacyPrefs.is_private}
                onChange={(val) => void handlePrivacyToggle('is_private', val)}
              />
              <Divider />
              <Toggle
                label="Show Activity Status"
                description="Allow people you follow to see when you are online."
                checked={privacyPrefs.show_activity_status}
                onChange={(val) => void handlePrivacyToggle('show_activity_status', val)}
              />
            </Card>

            <Card padding="lg" className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Blocked Users</h3>
              {blockedUsers.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">You have not blocked any users.</p>
              ) : (
                <div className="space-y-2">
                  {blockedUsers.map((u) => (
                    <div key={u.id} className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-primary)]">@{u.username}</span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await socialService.unblockUser(u.id)
                          setBlockedUsers((prev) => prev.filter((b) => b.id !== u.id))
                          showToast(`Unblocked @${u.username}`, { variant: 'info' })
                        }}
                      >
                        Unblock
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {activeTab === 'safety' && (
          <div className="space-y-5 max-w-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Safety &amp; Submitted Reports
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  View your account standing and track reports you have submitted.
                </p>
              </div>
              <Link to="/settings/reports">
                <Button variant="secondary" size="sm">
                  Full Reports View
                </Button>
              </Link>
            </div>
            <AccountSafetyBanner enabled={isAuthenticated} />
            <MyReportsSection enabled={isAuthenticated} />
          </div>
        )}

        {activeTab === 'notifications' && (
          <Card padding="lg" className="space-y-5 max-w-xl">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Notification Preferences
            </h2>
            <Toggle
              label="Likes"
              checked={notifPrefs.likes}
              onChange={(val) => void handleNotifToggle('likes', val)}
            />
            <Divider />
            <Toggle
              label="Comments"
              checked={notifPrefs.comments}
              onChange={(val) => void handleNotifToggle('comments', val)}
            />
            <Divider />
            <Toggle
              label="Mentions"
              checked={notifPrefs.mentions}
              onChange={(val) => void handleNotifToggle('mentions', val)}
            />
            <Divider />
            <Toggle
              label="Follows"
              checked={notifPrefs.follows}
              onChange={(val) => void handleNotifToggle('follows', val)}
            />
            <Divider />
            <Toggle
              label="Messages"
              checked={notifPrefs.messages}
              onChange={(val) => void handleNotifToggle('messages', val)}
            />
            <Divider />
            <Toggle
              label="Communities"
              checked={notifPrefs.communities}
              onChange={(val) => void handleNotifToggle('communities', val)}
            />
            <Divider />
            <Toggle
              label="Email Digest"
              checked={notifPrefs.email_digest}
              onChange={(val) => void handleNotifToggle('email_digest', val)}
            />
          </Card>
        )}

        {activeTab === 'appearance' && (
          <Card padding="lg" className="space-y-4 max-w-xl">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Theme Preset</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {themeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    theme === opt.id
                      ? 'border-[var(--accent-violet)] bg-[var(--accent-violet-soft)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div
                    className="h-8 w-full rounded-lg border border-white/10 mb-2.5"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{opt.name}</p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </Card>
        )}

        {activeTab === 'security' && (
          <div className="space-y-4 max-w-xl">
            <Card padding="lg">
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Change Password
                </h2>
                <Input
                  label="Current Password"
                  type="password"
                  value={passwords.current}
                  onChange={(e) => setPasswords((p) => ({ ...p, current: e.target.value }))}
                />
                <Input
                  label="New Password"
                  type="password"
                  value={passwords.next}
                  onChange={(e) => setPasswords((p) => ({ ...p, next: e.target.value }))}
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  value={passwords.confirm}
                  onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))}
                />
                <Button type="submit">Update Password</Button>
              </form>
            </Card>

            <Card padding="lg" className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Sign Out</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  End your current session and revoke your refresh token.
                </p>
              </div>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<LogOut className="h-4 w-4" />}
                onClick={() => setLogoutDialogOpen(true)}
              >
                Logout
              </Button>
            </Card>
          </div>
        )}
      </PageContainer>

      <ConfirmationDialog
        isOpen={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={() => {
          logout()
          showToast('Logged out successfully', { variant: 'info' })
          navigate('/login')
        }}
        title="Log out of VIBE-CIRCLE?"
        description="You can sign back in anytime."
        confirmLabel="Logout"
      />
    </AppLayout>
  )
}
