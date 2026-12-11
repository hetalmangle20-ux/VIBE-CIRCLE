import { Bookmark, Film, Flag, Grid3X3, Link as LinkIcon, MapPin, Plus, Settings } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { FollowButton } from '../../../components/shared/FollowButton'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/EmptyState'
import { IconButton } from '../../../components/ui/IconButton'
import { Input } from '../../../components/ui/Input'
import { MediaViewer } from '../../../components/ui/MediaViewer'
import { Modal } from '../../../components/ui/Modal'
import { Textarea } from '../../../components/ui/Textarea'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { ALL_USERS } from '../../../services/mock/mockData'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { useFeed } from '../../feed/hooks/useFeed'
import { MOCK_REELS } from '../../reels/data/mockReels'

type ProfileTab = 'posts' | 'reels' | 'saved'

const HIGHLIGHTS = [
  {
    id: 'hl-1',
    label: 'Shaders',
    image:
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'hl-2',
    label: 'Tokyo',
    image:
      'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'hl-3',
    label: 'Setups',
    image:
      'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=200&q=80',
  },
]

export function ProfilePage() {
  const { username } = useParams<{ username?: string }>()
  const { user: currentUser, updateProfile } = useAuth()
  const { showToast } = useUI()
  const { posts } = useFeed()

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts')
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)

  const profileUser = useMemo(() => {
    if (!username || username === currentUser?.username) {
      return currentUser ?? ALL_USERS[0]
    }
    return ALL_USERS.find((u) => u.username === username) ?? ALL_USERS[0]
  }, [username, currentUser])

  const isOwnProfile = profileUser.id === currentUser?.id

  const [editForm, setEditForm] = useState({
    displayName: profileUser.displayName,
    bio: profileUser.bio,
    location: profileUser.location ?? '',
    website: profileUser.website ?? '',
  })

  const userPosts = useMemo(
    () => posts.filter((p) => p.author.id === profileUser.id || (isOwnProfile && p.author.id === 'u-me')),
    [posts, profileUser.id, isOwnProfile],
  )

  const savedPosts = useMemo(() => posts.filter((p) => p.isBookmarked), [posts])
  const userReels = useMemo(
    () => MOCK_REELS.filter((r) => r.author.id === profileUser.id),
    [profileUser.id],
  )

  return (
    <AppLayout title={profileUser.username} hideDesktopHeader>
      <PageContainer maxWidth="standard" className="space-y-7 pt-6 sm:pt-10">
        {/* Clean Header matching reference */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-10">
            <Avatar
              src={profileUser.avatar}
              name={profileUser.displayName}
              size="2xl"
              className="h-24 w-24 sm:h-32 sm:w-32 shrink-0"
            />

            <div className="flex-1 space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-xl font-bold text-[var(--text-primary)]">
                  {profileUser.username}
                </h2>
                {profileUser.verified && <VerifiedBadge size="md" />}
                {isOwnProfile ? (
                  <Link to="/settings">
                    <IconButton icon={<Settings className="h-4 w-4" />} label="Settings" size="sm" />
                  </Link>
                ) : (
                  <IconButton
                    icon={<Flag className="h-4 w-4" />}
                    label={`Report @${profileUser.username}`}
                    size="sm"
                    onClick={() => setIsReportOpen(true)}
                  />
                )}
              </div>

              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {profileUser.displayName}
              </p>

              {/* Inline Stats */}
              <div className="flex items-center gap-6 text-sm">
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {formatCompactNumber(profileUser.postsCount)}
                  </strong>{' '}
                  <span className="text-[var(--text-secondary)]">posts</span>
                </span>
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {formatCompactNumber(profileUser.followersCount)}
                  </strong>{' '}
                  <span className="text-[var(--text-secondary)]">followers</span>
                </span>
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {formatCompactNumber(profileUser.followingCount)}
                  </strong>{' '}
                  <span className="text-[var(--text-secondary)]">following</span>
                </span>
              </div>

              <p className="max-w-xl text-sm text-[var(--text-secondary)] leading-relaxed">
                {profileUser.bio}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                {profileUser.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                    {profileUser.location}
                  </span>
                )}
                {profileUser.website && (
                  <a
                    href={profileUser.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent-secondary)] hover:underline"
                  >
                    <LinkIcon className="h-3.5 w-3.5" />
                    {profileUser.website.replace(/^https?:\/\//, '')}
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Side-by-side Full-Width Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            {isOwnProfile ? (
              <>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    setEditForm({
                      displayName: profileUser.displayName,
                      bio: profileUser.bio,
                      location: profileUser.location ?? '',
                      website: profileUser.website ?? '',
                    })
                    setIsEditOpen(true)
                  }}
                >
                  Edit profile
                </Button>
                <Link to="/dashboard" className="w-full">
                  <Button variant="secondary" fullWidth>
                    Creator insights
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <FollowButton
                  userId={profileUser.id}
                  displayName={profileUser.displayName}
                  size="md"
                />
                <Link to="/messages" className="w-full">
                  <Button variant="secondary" fullWidth>
                    Message
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Story Highlights */}
          <div className="flex items-center gap-5 overflow-x-auto vc-scrollbar-hide py-1">
            {HIGHLIGHTS.map((hl) => (
              <button
                key={hl.id}
                type="button"
                onClick={() => setPreviewSrc(hl.image)}
                className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
              >
                <span className="p-0.5 rounded-full border border-[var(--border-default)] group-hover:border-[var(--accent-violet)] transition-colors">
                  <img
                    src={hl.image}
                    alt={hl.label}
                    className="h-16 w-16 rounded-full object-cover"
                  />
                </span>
                <span className="text-xs text-[var(--text-secondary)]">{hl.label}</span>
              </button>
            ))}
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => showToast('Highlight creator simulated in demo', { variant: 'info' })}
                className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                  <Plus className="h-6 w-6" />
                </span>
                <span className="text-xs text-[var(--text-secondary)]">New</span>
              </button>
            )}
          </div>
        </div>

        {/* Icon-Centered Tabs */}
        <div className="border-t border-[var(--border-default)] flex items-center justify-center gap-10">
          {(
            [
              { id: 'posts', icon: Grid3X3, label: 'Posts' },
              { id: 'reels', icon: Film, label: 'Reels' },
              ...(isOwnProfile ? [{ id: 'saved' as const, icon: Bookmark, label: 'Saved' }] : []),
            ] as const
          ).map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-label={tab.label}
                className={[
                  'relative flex items-center gap-2 py-3.5 px-3 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors',
                  active
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
                ].join(' ')}
              >
                {active && (
                  <span className="absolute top-0 inset-x-0 h-0.5 bg-[var(--text-primary)]" />
                )}
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* 4-Column Tight Grid */}
        {activeTab === 'posts' && (
          userPosts.length === 0 ? (
            <EmptyState
              icon={<Grid3X3 className="h-6 w-6" />}
              title="No posts yet"
              description="Published posts and photography will appear in this grid."
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {userPosts.map((post) => {
                const img = post.media[0]?.url
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => img && setPreviewSrc(img)}
                    className="group relative aspect-[3/4] overflow-hidden bg-[var(--bg-card)] cursor-pointer text-left"
                  >
                    {img ? (
                      <img
                        src={img}
                        alt={post.caption}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center p-4 text-xs text-[var(--text-secondary)]">
                        {post.caption}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )
        )}

        {activeTab === 'reels' && (
          userReels.length === 0 ? (
            <EmptyState
              icon={<Film className="h-6 w-6" />}
              title="No reels published"
              description="Short-form vertical videos from this creator will show up here."
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {userReels.map((reel) => (
                <Link
                  key={reel.id}
                  to="/reels"
                  className="group relative aspect-[9/16] overflow-hidden bg-[var(--bg-card)]"
                >
                  <img
                    src={reel.posterUrl}
                    alt={reel.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <p className="absolute bottom-2.5 inset-x-2.5 text-xs font-semibold text-white truncate">
                    {reel.title}
                  </p>
                </Link>
              ))}
            </div>
          )
        )}

        {activeTab === 'saved' && isOwnProfile && (
          savedPosts.length === 0 ? (
            <EmptyState
              icon={<Bookmark className="h-6 w-6" />}
              title="No saved posts"
              description="Bookmark posts from your feed or Explore to revisit them anytime."
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {savedPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => post.media[0]?.url && setPreviewSrc(post.media[0].url)}
                  className="group relative aspect-[3/4] overflow-hidden bg-[var(--bg-card)] cursor-pointer"
                >
                  <img
                    src={post.media[0]?.url}
                    alt={post.caption}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          )
        )}
      </PageContainer>

      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Profile"
        description="Changes are saved locally in your browser."
      >
        <div className="space-y-4">
          <Input
            label="Display Name"
            value={editForm.displayName}
            onChange={(e) => setEditForm((f) => ({ ...f, displayName: e.target.value }))}
          />
          <Textarea
            label="Bio"
            rows={3}
            value={editForm.bio}
            onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))}
          />
          <Input
            label="Location"
            value={editForm.location}
            onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
          />
          <Input
            label="Website"
            value={editForm.website}
            onChange={(e) => setEditForm((f) => ({ ...f, website: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsEditOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="gradient"
              size="sm"
              onClick={() => {
                updateProfile({
                  displayName: editForm.displayName.trim() || profileUser.displayName,
                  bio: editForm.bio.trim(),
                  location: editForm.location.trim(),
                  website: editForm.website.trim(),
                })
                setIsEditOpen(false)
                showToast('Profile updated', { variant: 'success' })
              }}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      <MediaViewer
        isOpen={Boolean(previewSrc)}
        src={previewSrc ?? ''}
        onClose={() => setPreviewSrc(null)}
      />

      <ReportDialog
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        targetType="user"
        targetId={profileUser.id}
        targetLabel={`@${profileUser.username}`}
      />
    </AppLayout>
  )
}
