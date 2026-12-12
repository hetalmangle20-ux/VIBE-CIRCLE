import { Flag, Lock, Shield, Users } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { PostCard } from '../../../components/shared/PostCard'
import { Avatar } from '../../../components/ui/Avatar'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { IconButton } from '../../../components/ui/IconButton'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { Textarea } from '../../../components/ui/Textarea'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import type { Post } from '../../../types/post'
import { feedService } from '../../feed/services/feedService'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import {
  communityService,
  type Community,
  type CommunityJoinRequest,
  type CommunityMember,
} from '../services/communityService'

type CommunityTab = 'posts' | 'members' | 'requests'

export function CommunityDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const { isAuthenticated } = useAuth()
  const { showToast } = useUI()

  const [community, setCommunity] = useState<Community | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [requests, setRequests] = useState<CommunityJoinRequest[]>([])
  const [activeTab, setActiveTab] = useState<CommunityTab>('posts')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newPostContent, setNewPostContent] = useState('')
  const [reportOpen, setReportOpen] = useState(false)

  const canModerate = Boolean(
    community && ['owner', 'admin', 'moderator'].includes(community.viewer_role ?? ''),
  )
  const isMember = Boolean(
    community && ['owner', 'admin', 'moderator', 'member'].includes(community.viewer_role ?? ''),
  )

  const loadDetail = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const c = await communityService.getCommunity(slug)
      setCommunity(c)
      const [postsRes, membersRes] = await Promise.allSettled([
        communityService.getPosts(slug),
        communityService.getMembers(slug),
      ])
      setPosts(postsRes.status === 'fulfilled' ? postsRes.value.posts : [])
      setMembers(membersRes.status === 'fulfilled' ? membersRes.value.results : [])
      if (['owner', 'admin', 'moderator'].includes(c.viewer_role ?? '')) {
        const reqRes = await communityService.getJoinRequests(slug).catch(() => ({ results: [] }))
        setRequests(reqRes.results)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load community.')
    } finally {
      setIsLoading(false)
    }
  }, [slug])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  const handleJoinOrLeave = async () => {
    if (!community) return
    try {
      if (isMember) {
        await communityService.leaveCommunity(community.slug)
        showToast(`Left ${community.name}`, { variant: 'info' })
      } else {
        const res = await communityService.joinCommunity(community.slug)
        showToast(
          res.status === 'pending' ? 'Join request sent' : `Joined ${community.name}!`,
          { variant: 'success' },
        )
      }
      void loadDetail()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', { variant: 'error' })
    }
  }

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault()
    if (!community || !newPostContent.trim()) return
    try {
      const created = await communityService.createPost(community.slug, newPostContent.trim())
      setPosts((prev) => [created, ...prev])
      setNewPostContent('')
      showToast('Posted to community', { variant: 'success' })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to post.', { variant: 'error' })
    }
  }

  if (isLoading) {
    return (
      <AppLayout title="Community">
        <PageContainer maxWidth="standard" className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-48 w-full" />
        </PageContainer>
      </AppLayout>
    )
  }

  if (error || !community) {
    return (
      <AppLayout title="Community">
        <PageContainer maxWidth="standard">
          <ErrorState
            message={error ?? 'Community not found.'}
            onRetry={() => void loadDetail()}
          />
        </PageContainer>
      </AppLayout>
    )
  }

  const tabs: TabItem<CommunityTab>[] = [
    { id: 'posts', label: 'Posts' },
    { id: 'members', label: `Members (${community.member_count})`, icon: <Users className="h-3.5 w-3.5" /> },
    ...(canModerate
      ? [{ id: 'requests' as const, label: `Requests (${requests.length})`, icon: <Shield className="h-3.5 w-3.5" /> }]
      : []),
  ]

  return (
    <AppLayout title={community.name}>
      <PageContainer maxWidth="standard" className="space-y-6">
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-[var(--text-primary)]">{community.name}</h1>
                <Badge variant={community.privacy === 'private' ? 'warning' : 'default'}>
                  {community.privacy === 'private' && <Lock className="h-3 w-3" />}
                  {community.privacy}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{community.description}</p>
            </div>
            <div className="flex items-center gap-2">
              {isAuthenticated && community.viewer_role !== 'owner' && (
                <Button
                  size="sm"
                  variant={isMember ? 'secondary' : 'primary'}
                  disabled={community.viewer_role === 'pending' || community.viewer_role === 'banned'}
                  onClick={() => void handleJoinOrLeave()}
                >
                  {community.viewer_role === 'banned'
                    ? 'Banned'
                    : community.viewer_role === 'pending'
                      ? 'Requested'
                      : isMember
                        ? 'Leave'
                        : 'Join'}
                </Button>
              )}
              {isAuthenticated && (
                <IconButton
                  icon={<Flag className="h-4 w-4" />}
                  label="Report community"
                  size="sm"
                  onClick={() => setReportOpen(true)}
                />
              )}
            </div>
          </div>
        </Card>

        <Tabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

        {activeTab === 'posts' && (
          <div className="space-y-4">
            {isMember && (
              <Card padding="md">
                <form onSubmit={handleCreatePost} className="space-y-3">
                  <Textarea
                    placeholder={`Share something with ${community.name}...`}
                    rows={2}
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" size="sm">
                      Post
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {posts.length === 0 ? (
              <EmptyState
                title="No community posts yet"
                description="Posts published inside this community will appear here."
              />
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onToggleLike={(id) => {
                    void feedService.toggleLike(id, post.isLiked)
                  }}
                  onToggleBookmark={(id) => {
                    void feedService.toggleBookmark(id, post.isBookmarked)
                  }}
                  onAddComment={(id, content) => {
                    void feedService.addComment(id, content)
                  }}
                />
              ))
            )}
          </div>
        )}

        {activeTab === 'members' && (
          <div className="space-y-2.5">
            {members.map((m) => (
              <Card key={m.id} padding="md" className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar src={m.user.avatar_url} name={m.user.display_name || m.user.username} size="sm" />
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {m.user.display_name || m.user.username}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      @{m.user.username} · {m.role}
                    </p>
                  </div>
                </div>
                {canModerate && m.role !== 'owner' && (
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await communityService.removeMember(community.slug, m.user.id)
                        setMembers((prev) => prev.filter((item) => item.id !== m.id))
                        showToast('Member removed', { variant: 'info' })
                      }}
                    >
                      Remove
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await communityService.banMember(community.slug, m.user.id)
                        setMembers((prev) => prev.filter((item) => item.id !== m.id))
                        showToast('Member banned', { variant: 'warning' })
                      }}
                    >
                      Ban
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'requests' && canModerate && (
          <div className="space-y-2.5">
            {requests.length === 0 ? (
              <EmptyState
                title="No pending requests"
                description="All private join requests have been reviewed."
              />
            ) : (
              requests.map((req) => (
                <Card key={req.id} padding="md" className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {req.user.display_name || req.user.username}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">@{req.user.username}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      onClick={async () => {
                        await communityService.approveRequest(community.slug, req.id)
                        setRequests((prev) => prev.filter((r) => r.id !== req.id))
                        showToast('Request approved', { variant: 'success' })
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        await communityService.rejectRequest(community.slug, req.id)
                        setRequests((prev) => prev.filter((r) => r.id !== req.id))
                        showToast('Request rejected', { variant: 'info' })
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}
      </PageContainer>

      <ReportDialog
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="community"
        targetId={community.id}
        targetLabel={community.name}
      />
    </AppLayout>
  )
}
