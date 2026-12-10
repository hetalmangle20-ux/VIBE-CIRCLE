import { Bookmark, Edit3, Film, Grid3X3, Link as LinkIcon, MapPin, Settings } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { FollowButton } from '../../../components/shared/FollowButton'
import { ProfileStats } from '../../../components/shared/ProfileStats'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { Input } from '../../../components/ui/Input'
import { MediaViewer } from '../../../components/ui/MediaViewer'
import { Modal } from '../../../components/ui/Modal'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { Textarea } from '../../../components/ui/Textarea'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { ALL_USERS } from '../../../services/mock/mockData'
import { useFeed } from '../../feed/hooks/useFeed'
import { MOCK_REELS } from '../../reels/data/mockReels'

type ProfileTab = 'posts' | 'reels' | 'saved'

export function ProfilePage() {
  const { username } = useParams<{ username?: string }>()
  const { user: currentUser, updateProfile } = useAuth()
  const { showToast } = useUI()
  const { posts } = useFeed()

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts')
  const [isEditOpen, setIsEditOpen] = useState(false)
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

  const tabs: TabItem<ProfileTab>[] = [
    { id: 'posts', label: 'Posts', icon: <Grid3X3 className="h-4 w-4" /> },
    { id: 'reels', label: 'Reels', icon: <Film className="h-4 w-4" /> },
    ...(isOwnProfile
      ? [{ id: 'saved' as const, label: 'Saved', icon: <Bookmark className="h-4 w-4" /> }]
      : []),
  ]

  const handleSaveProfile = () => {
    updateProfile({
      displayName: editForm.displayName.trim() || profileUser.displayName,
      bio: editForm.bio.trim(),
      location: editForm.location.trim(),
      website: editForm.website.trim(),
    })
    setIsEditOpen(false)
    showToast('Profile updated', { variant: 'success' })
  }

  return (
    <AppLayout title={profileUser.displayName}>
      <PageContainer maxWidth="standard" className="space-y-6">
        {/* Profile Header Card */}
        <Card padding="none" className="overflow-hidden">
          <div className="relative h-40 sm:h-56 bg-[var(--bg-elevated)]">
            {profileUser.coverImage && (
              <img
                src={profileUser.coverImage}
                alt="Profile cover"
                className="h-full w-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)] via-transparent to-black/25" />
          </div>

          <div className="px-5 pb-6">
            <div className="relative -mt-12 sm:-mt-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <Avatar
                  src={profileUser.avatar}
                  name={profileUser.displayName}
                  size="2xl"
                  className="ring-4 ring-[var(--bg-card)] rounded-full"
                />
                <div className="pb-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-xl font-bold text-[var(--text-primary)]">
                      {profileUser.displayName}
                    </h2>
                    {profileUser.verified && <VerifiedBadge size="md" />}
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">@{profileUser.username}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isOwnProfile ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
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
                      Edit Profile
                    </Button>
                    <Link to="/settings">
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Settings className="h-3.5 w-3.5" />}
                      >
                        Settings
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
                    <Link to="/messages">
                      <Button variant="secondary" size="sm">
                        Message
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>

            <p className="mt-4 max-w-2xl text-sm text-[var(--text-primary)] leading-relaxed">
              {profileUser.bio}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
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

            <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
              <ProfileStats
                postsCount={profileUser.postsCount}
                followersCount={profileUser.followersCount}
                followingCount={profileUser.followingCount}
              />
            </div>
          </div>
        </Card>

        <Tabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

        {/* Tab Content */}
        {activeTab === 'posts' && (
          userPosts.length === 0 ? (
            <EmptyState
              icon={<Grid3X3 className="h-6 w-6" />}
              title="No posts yet"
              description="Published posts and photography will appear in this grid."
              actionLabel={isOwnProfile ? 'Create first post' : undefined}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {userPosts.map((post) => {
                const img = post.media[0]?.url
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => img && setPreviewSrc(img)}
                    className="group relative aspect-square overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] cursor-pointer text-left"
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {userReels.map((reel) => (
                <Link
                  key={reel.id}
                  to="/reels"
                  className="group relative aspect-[9/16] overflow-hidden rounded-xl border border-[var(--border-default)]"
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
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {savedPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => post.media[0]?.url && setPreviewSrc(post.media[0].url)}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--bg-card)] cursor-pointer"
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
            <Button variant="gradient" size="sm" onClick={handleSaveProfile}>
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
    </AppLayout>
  )
}
