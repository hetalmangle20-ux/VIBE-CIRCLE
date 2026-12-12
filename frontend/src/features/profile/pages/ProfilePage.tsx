import {
  Ban,
  Bookmark,
  Film,
  Flag,
  Grid3X3,
  Link as LinkIcon,
  Lock,
  MapPin,
  Plus,
  Settings,
  UserCheck,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { FollowButton } from '../../../components/shared/FollowButton'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { IconButton } from '../../../components/ui/IconButton'
import { Input } from '../../../components/ui/Input'
import { MediaViewer } from '../../../components/ui/MediaViewer'
import { Modal } from '../../../components/ui/Modal'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Textarea } from '../../../components/ui/Textarea'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import type { Post } from '../../../types/post'
import type { User } from '../../../types/user'
import { formatCompactNumber } from '../../../utils/formatNumber'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import { reelService } from '../../reels/services/reelService'
import type { Reel } from '../../reels/types/reel.types'
import { storyService, type StoryHighlight } from '../../stories/services/storyService'
import {
  mapBackendProfile,
  profileService,
  socialService,
  type BackendProfile,
  type FollowRequestItem,
  type RelationshipStatus,
  type SocialUserItem,
} from '../services/profileService'

type ProfileTab = 'posts' | 'reels' | 'saved'

export function ProfilePage() {
  const { username } = useParams<{ username?: string }>()
  const { user: currentUser, isAuthenticated, updateProfile } = useAuth()
  const { showToast } = useUI()

  const [profileRaw, setProfileRaw] = useState<BackendProfile | null>(null)
  const [profileUser, setProfileUser] = useState<User | null>(null)
  const [relationship, setRelationship] = useState<RelationshipStatus | null>(null)
  const [userPosts, setUserPosts] = useState<Post[]>([])
  const [savedPosts, setSavedPosts] = useState<Post[]>([])
  const [userReels, setUserReels] = useState<Reel[]>([])
  const [highlights, setHighlights] = useState<StoryHighlight[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts')
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const [connectionsModal, setConnectionsModal] = useState<'followers' | 'following' | null>(null)
  const [connectionsList, setConnectionsList] = useState<SocialUserItem[]>([])
  const [requestsOpen, setRequestsOpen] = useState(false)
  const [followRequests, setFollowRequests] = useState<FollowRequestItem[]>([])

  const [editForm, setEditForm] = useState({
    displayName: '',
    bio: '',
    location: '',
    website: '',
  })
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)

  const targetUsername = username || currentUser?.username

  const loadProfileData = useCallback(async () => {
    if (!targetUsername && !isAuthenticated) {
      setIsLoading(false)
      setError('Sign in to view your profile.')
      return
    }
    setIsLoading(true)
    setError(null)
    try {
      const profileData =
        !username || username === currentUser?.username
          ? await profileService.getOwnProfile()
          : await profileService.getPublicProfile(username)

      const mapped = mapBackendProfile(profileData)
      setProfileRaw(profileData)
      setProfileUser(mapped)
      setEditForm({
        displayName: mapped.displayName,
        bio: mapped.bio,
        location: mapped.location ?? '',
        website: mapped.website ?? '',
      })

      const own = profileData.id === currentUser?.id
      if (!own && isAuthenticated) {
        void socialService
          .getRelationshipStatus(profileData.id)
          .then(setRelationship)
          .catch(() => setRelationship(null))
      } else {
        setRelationship(null)
      }

      const [postsRes, reelsRes, highlightsRes] = await Promise.allSettled([
        profileService.getUserPosts(profileData.username),
        reelService.getUserReels(profileData.username),
        storyService.getHighlights(profileData.username),
      ])

      setUserPosts(postsRes.status === 'fulfilled' ? postsRes.value : [])
      setUserReels(reelsRes.status === 'fulfilled' ? reelsRes.value : [])
      setHighlights(
        highlightsRes.status === 'fulfilled' ? highlightsRes.value.results ?? [] : [],
      )

      if (own && isAuthenticated) {
        const saved = await profileService.getSavedPosts().catch(() => [])
        setSavedPosts(saved)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile.')
    } finally {
      setIsLoading(false)
    }
  }, [username, targetUsername, currentUser, isAuthenticated])

  useEffect(() => {
    void loadProfileData()
  }, [loadProfileData])

  const openConnections = async (kind: 'followers' | 'following') => {
    if (!profileUser) return
    setConnectionsModal(kind)
    try {
      const res =
        kind === 'followers'
          ? await socialService.getFollowers(profileUser.id)
          : await socialService.getFollowing(profileUser.id)
      setConnectionsList(res.results.map((item) => item.user))
    } catch {
      setConnectionsList([])
      showToast('Unable to load connections list', { variant: 'error' })
    }
  }

  const openFollowRequests = async () => {
    setRequestsOpen(true)
    try {
      const res = await socialService.getFollowRequests('incoming')
      setFollowRequests(res.results)
    } catch {
      setFollowRequests([])
    }
  }

  const handleToggleBlock = async () => {
    if (!profileUser || !relationship) return
    try {
      if (relationship.is_blocked) {
        await socialService.unblockUser(profileUser.id)
        setRelationship({ ...relationship, is_blocked: false })
        showToast(`Unblocked @${profileUser.username}`, { variant: 'info' })
      } else {
        await socialService.blockUser(profileUser.id)
        setRelationship({ ...relationship, is_blocked: true, is_following: false })
        showToast(`Blocked @${profileUser.username}`, { variant: 'warning' })
      }
    } catch {
      showToast('Unable to update block status', { variant: 'error' })
    }
  }

  const handleSaveProfile = async () => {
    if (!profileUser || isSaving) return
    setIsSaving(true)
    try {
      let updated = await profileService.updateOwnProfile({
        display_name: editForm.displayName.trim() || profileUser.displayName,
        bio: editForm.bio.trim(),
        location: editForm.location.trim(),
        website: editForm.website.trim(),
      })
      if (avatarFile) {
        updated = await profileService.uploadAvatar(avatarFile)
      }
      if (coverFile) {
        updated = await profileService.uploadCover(coverFile)
      }
      const mapped = mapBackendProfile(updated)
      setProfileRaw(updated)
      setProfileUser(mapped)
      updateProfile({
        displayName: mapped.displayName,
        bio: mapped.bio,
        location: mapped.location,
        website: mapped.website,
        avatar: mapped.avatar,
      })
      setAvatarFile(null)
      setCoverFile(null)
      setIsEditOpen(false)
      showToast('Profile updated', { variant: 'success' })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.', {
        variant: 'error',
      })
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <AppLayout title="Profile" hideDesktopHeader>
        <PageContainer maxWidth="standard" className="space-y-6 pt-8">
          <div className="flex items-center gap-6">
            <Skeleton circle className="h-28 w-28" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
        </PageContainer>
      </AppLayout>
    )
  }

  if (error || !profileUser) {
    return (
      <AppLayout title="Profile" hideDesktopHeader>
        <PageContainer maxWidth="standard" className="pt-10">
          <ErrorState
            title="Profile unavailable"
            message={error ?? 'Profile not found.'}
            onRetry={() => void loadProfileData()}
          />
        </PageContainer>
      </AppLayout>
    )
  }

  const isOwnProfile = profileUser.id === currentUser?.id
  const isPrivateLocked = Boolean(
    profileRaw?.is_private && !isOwnProfile && !relationship?.is_following,
  )

  return (
    <AppLayout title={profileUser.username} hideDesktopHeader>
      <PageContainer maxWidth="standard" className="space-y-7 pt-6 sm:pt-10">
        {profileUser.coverImage && (
          <div className="h-40 sm:h-52 w-full overflow-hidden rounded-2xl border border-[var(--border-default)]">
            <img
              src={profileUser.coverImage}
              alt={`${profileUser.displayName} cover`}
              className="h-full w-full object-cover"
            />
          </div>
        )}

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
                {profileRaw?.is_private && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                    <Lock className="h-3 w-3" /> Private
                  </span>
                )}
                {isOwnProfile ? (
                  <Link to="/settings">
                    <IconButton icon={<Settings className="h-4 w-4" />} label="Settings" size="sm" />
                  </Link>
                ) : (
                  <>
                    <IconButton
                      icon={<Flag className="h-4 w-4" />}
                      label={`Report @${profileUser.username}`}
                      size="sm"
                      onClick={() => setIsReportOpen(true)}
                    />
                    {relationship && (
                      <IconButton
                        icon={<Ban className="h-4 w-4" />}
                        label={relationship.is_blocked ? 'Unblock user' : 'Block user'}
                        size="sm"
                        onClick={() => void handleToggleBlock()}
                      />
                    )}
                  </>
                )}
              </div>

              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {profileUser.displayName}
              </p>

              <div className="flex items-center gap-6 text-sm">
                <span>
                  <strong className="text-[var(--text-primary)]">
                    {formatCompactNumber(profileUser.postsCount)}
                  </strong>{' '}
                  <span className="text-[var(--text-secondary)]">posts</span>
                </span>
                <button
                  type="button"
                  onClick={() => void openConnections('followers')}
                  className="cursor-pointer hover:underline"
                >
                  <strong className="text-[var(--text-primary)]">
                    {formatCompactNumber(profileUser.followersCount)}
                  </strong>{' '}
                  <span className="text-[var(--text-secondary)]">followers</span>
                </button>
                <button
                  type="button"
                  onClick={() => void openConnections('following')}
                  className="cursor-pointer hover:underline"
                >
                  <strong className="text-[var(--text-primary)]">
                    {formatCompactNumber(profileUser.followingCount)}
                  </strong>{' '}
                  <span className="text-[var(--text-secondary)]">following</span>
                </button>
              </div>

              {profileUser.bio && (
                <p className="max-w-xl text-sm text-[var(--text-secondary)] leading-relaxed">
                  {profileUser.bio}
                </p>
              )}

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

              <div className="flex items-center gap-2.5 pt-1 flex-wrap">
                {isOwnProfile ? (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => setIsEditOpen(true)}>
                      Edit profile
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<UserCheck className="h-3.5 w-3.5" />}
                      onClick={() => void openFollowRequests()}
                    >
                      Follow requests
                    </Button>
                    <Link to="/dashboard">
                      <Button variant="secondary" size="sm">
                        View dashboard
                      </Button>
                    </Link>
                  </>
                ) : (
                  <>
                    <FollowButton
                      userId={profileUser.id}
                      displayName={profileUser.displayName}
                      initialFollowing={relationship?.is_following}
                      initialRequested={relationship?.outgoing_request_status === 'pending'}
                      size="md"
                    />
                    <Link to="/messages">
                      <Button variant="secondary" size="md">
                        Message
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          {highlights.length > 0 && (
            <div className="flex items-center gap-5 overflow-x-auto vc-scrollbar-hide pt-2">
              {highlights.map((hl) => (
                <div key={hl.id} className="flex flex-col items-center gap-1.5 shrink-0">
                  <div className="h-16 w-16 rounded-full p-[2px] border border-[var(--border-default)]">
                    <img
                      src={hl.cover_image || hl.stories[0]?.media_file || profileUser.avatar}
                      alt={hl.title}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]">{hl.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-[var(--border-default)] flex items-center justify-center gap-10">
          <button
            type="button"
            onClick={() => setActiveTab('posts')}
            className={`flex items-center gap-2 py-3 text-xs font-semibold uppercase tracking-wider border-t-2 -mt-px cursor-pointer transition-colors ${
              activeTab === 'posts'
                ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            Posts
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reels')}
            className={`flex items-center gap-2 py-3 text-xs font-semibold uppercase tracking-wider border-t-2 -mt-px cursor-pointer transition-colors ${
              activeTab === 'reels'
                ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            Reels
          </button>
          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`flex items-center gap-2 py-3 text-xs font-semibold uppercase tracking-wider border-t-2 -mt-px cursor-pointer transition-colors ${
                activeTab === 'saved'
                  ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              Saved
            </button>
          )}
        </div>

        {isPrivateLocked ? (
          <EmptyState
            icon={<Lock className="h-5 w-5" />}
            title="This account is private"
            description="Follow this account to see their posts and reels."
          />
        ) : (
          <>
            {activeTab === 'posts' &&
              (userPosts.length === 0 ? (
                <EmptyState
                  icon={<Plus className="h-5 w-5" />}
                  title="No posts yet"
                  description="Posts shared by this creator will appear here."
                />
              ) : (
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                  {userPosts.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() =>
                        post.media[0]?.url && setPreviewSrc(post.media[0].url)
                      }
                      className="group relative aspect-square overflow-hidden bg-[var(--bg-card)] cursor-pointer"
                    >
                      {post.media[0]?.url ? (
                        <img
                          src={post.media[0].url}
                          alt={post.caption}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center p-3 text-xs text-[var(--text-secondary)]">
                          <span className="line-clamp-3">{post.caption}</span>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              ))}

            {activeTab === 'reels' &&
              (userReels.length === 0 ? (
                <EmptyState
                  icon={<Film className="h-5 w-5" />}
                  title="No reels yet"
                  description="Short vertical videos will appear here."
                />
              ) : (
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                  {userReels.map((reel) => (
                    <Link
                      key={reel.id}
                      to="/reels"
                      className="group relative aspect-[9/14] overflow-hidden bg-[var(--bg-card)]"
                    >
                      <img
                        src={reel.thumbnail || profileUser.avatar}
                        alt={reel.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </Link>
                  ))}
                </div>
              ))}

            {activeTab === 'saved' &&
              (savedPosts.length === 0 ? (
                <EmptyState
                  icon={<Bookmark className="h-5 w-5" />}
                  title="No saved posts"
                  description="Bookmark posts from the feed to revisit them later."
                />
              ) : (
                <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                  {savedPosts.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() =>
                        post.media[0]?.url && setPreviewSrc(post.media[0].url)
                      }
                      className="relative aspect-square overflow-hidden bg-[var(--bg-card)] cursor-pointer"
                    >
                      <img
                        src={post.media[0]?.url || profileUser.avatar}
                        alt={post.caption}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              ))}
          </>
        )}
      </PageContainer>

      <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit Profile">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Avatar Image
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-[var(--text-secondary)]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">
                Cover Image
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-[var(--text-secondary)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setIsEditOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSaving} onClick={() => void handleSaveProfile()}>
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(connectionsModal)}
        onClose={() => setConnectionsModal(null)}
        title={connectionsModal === 'followers' ? 'Followers' : 'Following'}
      >
        {connectionsList.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No users to display.</p>
        ) : (
          <div className="space-y-2.5">
            {connectionsList.map((u) => (
              <div key={u.id} className="flex items-center justify-between gap-3">
                <Link
                  to={`/profile/${u.username}`}
                  onClick={() => setConnectionsModal(null)}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <Avatar src={u.avatar_url} name={u.display_name || u.username} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {u.display_name || u.username}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">@{u.username}</p>
                  </div>
                </Link>
                <FollowButton userId={u.id} displayName={u.display_name || u.username} />
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={requestsOpen}
        onClose={() => setRequestsOpen(false)}
        title="Incoming Follow Requests"
      >
        {followRequests.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No pending follow requests.</p>
        ) : (
          <div className="space-y-3">
            {followRequests.map((req) => (
              <div key={req.id} className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {req.requester.display_name || req.requester.username}
                  </p>
                  <p className="text-[var(--text-muted)]">@{req.requester.username}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await socialService.acceptFollowRequest(req.id)
                      setFollowRequests((prev) => prev.filter((r) => r.id !== req.id))
                      showToast('Follow request accepted', { variant: 'success' })
                    }}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await socialService.rejectFollowRequest(req.id)
                      setFollowRequests((prev) => prev.filter((r) => r.id !== req.id))
                      showToast('Follow request rejected', { variant: 'info' })
                    }}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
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
