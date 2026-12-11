import { Bell, Flag, Link2, LogOut, Palette, Shield, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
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
import { useLocalStorage } from '../../../hooks/useLocalStorage'
import type { ThemePreset } from '../../../types/common'
import { STORAGE_KEYS } from '../../../utils/constants'
import { AccountSafetyBanner } from '../../moderation/components/AccountSafetyBanner'
import { MyReportsSection } from '../../moderation/components/MyReportsSection'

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
  const { user, updateProfile, logout } = useAuth()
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

  const [prefs, setPrefs] = useLocalStorage(STORAGE_KEYS.SETTINGS, {
    privateAccount: false,
    showActivityStatus: true,
    allowTagging: true,
    pushLikes: true,
    pushComments: true,
    pushMessages: true,
    emailDigest: false,
  })

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' })

  const handleSaveAccount = (e: FormEvent) => {
    e.preventDefault()
    updateProfile({
      displayName: profileForm.displayName.trim(),
      username: profileForm.username.trim(),
      email: profileForm.email.trim(),
      bio: profileForm.bio.trim(),
    })
    showToast('Account details saved', { variant: 'success' })
  }

  const handlePasswordChange = (e: FormEvent) => {
    e.preventDefault()
    if (passwords.next.length < 8) {
      showToast('New password must be at least 8 characters', { variant: 'error' })
      return
    }
    if (passwords.next !== passwords.confirm) {
      showToast('Passwords do not match', { variant: 'error' })
      return
    }
    setPasswords({ current: '', next: '', confirm: '' })
    showToast('Password updated (demo simulation)', { variant: 'success' })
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
                onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
              />
              <Textarea
                label="Bio"
                rows={3}
                value={profileForm.bio}
                onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
              />
              <Button type="submit" variant="gradient">
                Save Account Changes
              </Button>
            </form>
          </Card>
        )}

        {activeTab === 'privacy' && (
          <Card padding="lg" className="space-y-5 max-w-2xl">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Privacy Controls</h2>
            <Toggle
              label="Private Account"
              description="Only approved followers can see your posts and stories."
              checked={prefs.privateAccount}
              onChange={(v) => setPrefs((p) => ({ ...p, privateAccount: v }))}
            />
            <Divider />
            <Toggle
              label="Show Activity Status"
              description="Let creators you follow see when you are online."
              checked={prefs.showActivityStatus}
              onChange={(v) => setPrefs((p) => ({ ...p, showActivityStatus: v }))}
            />
            <Divider />
            <Toggle
              label="Allow Mentions &amp; Tagging"
              description="Allow others to @mention you in posts and reels."
              checked={prefs.allowTagging}
              onChange={(v) => setPrefs((p) => ({ ...p, allowTagging: v }))}
            />
          </Card>
        )}

        {activeTab === 'notifications' && (
          <Card padding="lg" className="space-y-5 max-w-2xl">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Notification Preferences
            </h2>
            <Toggle
              label="Likes &amp; Reactions"
              description="Notify when someone likes your posts or reels."
              checked={prefs.pushLikes}
              onChange={(v) => setPrefs((p) => ({ ...p, pushLikes: v }))}
            />
            <Divider />
            <Toggle
              label="Comments &amp; Replies"
              description="Notify when someone comments on your content."
              checked={prefs.pushComments}
              onChange={(v) => setPrefs((p) => ({ ...p, pushComments: v }))}
            />
            <Divider />
            <Toggle
              label="Direct Messages"
              description="Notify when you receive a new message."
              checked={prefs.pushMessages}
              onChange={(v) => setPrefs((p) => ({ ...p, pushMessages: v }))}
            />
            <Divider />
            <Toggle
              label="Weekly Creator Digest"
              description="Receive a summary of your reach and top posts."
              checked={prefs.emailDigest}
              onChange={(v) => setPrefs((p) => ({ ...p, emailDigest: v }))}
            />
          </Card>
        )}

        {activeTab === 'appearance' && (
          <Card padding="lg" className="space-y-4 max-w-2xl">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Theme Preset</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {themeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTheme(opt.id)
                    showToast(`Switched to ${opt.name}`, { variant: 'success' })
                  }}
                  className={[
                    'rounded-xl border p-4 text-left transition-all cursor-pointer',
                    theme === opt.id
                      ? 'border-[var(--accent-violet)] bg-[var(--accent-violet-soft)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-elevated)] hover:border-[var(--text-muted)]',
                  ].join(' ')}
                >
                  <div
                    className="mb-3 h-8 w-8 rounded-lg border border-white/15"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{opt.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{opt.desc}</p>
                </button>
              ))}
            </div>
          </Card>
        )}

        {activeTab === 'security' && (
          <div className="space-y-5 max-w-xl">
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
                <Button type="submit" variant="primary">
                  Update Password
                </Button>
              </form>
            </Card>

            <Card padding="lg" className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Sign Out</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  End your current demo session on this device.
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
            <AccountSafetyBanner enabled={Boolean(user)} />
            <MyReportsSection enabled={Boolean(user)} />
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
        description="You can sign back in anytime with the demo account."
        confirmLabel="Logout"
      />
    </AppLayout>
  )
}
