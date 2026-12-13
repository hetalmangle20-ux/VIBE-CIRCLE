import { Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { PostCard } from '../../../components/shared/PostCard'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { reelService } from '../../reels/services/reelService'
import type { Reel } from '../../reels/types/reel.types'
import { StoriesBar } from '../../stories/components/StoriesBar'
import { HomeReelCard } from '../components/HomeReelCard'
import { useFeed } from '../hooks/useFeed'
import type { FeedTab } from '../types/feed.types'

const FEED_TABS: TabItem<FeedTab>[] = [
  { id: 'for-you', label: 'For You' },
  { id: 'following', label: 'Following' },
]

export function HomePage() {
  const [activeTab, setActiveTab] = useState<FeedTab>('for-you')
  const apiTab = activeTab === 'following' ? 'following' : 'for_you'
  const {
    posts,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    reload,
    loadMore,
    toggleLike,
    toggleBookmark,
    loadComments,
    addComment,
    editPost,
    deletePost,
    sharePost,
  } = useFeed(apiTab)

  const [reels, setReels] = useState<Reel[]>([])

  useEffect(() => {
    let cancelled = false
    Promise.resolve(reelService.getFeed())
      .then((res) => {
        if (!cancelled && res?.reels) {
          setReels(res.reels)
        }
      })
      .catch(() => {
        if (!cancelled) setReels([])
      })
    return () => {
      cancelled = true
    }
  }, [apiTab])

  const handleToggleReelLike = (reel: Reel) => {
    const wasLiked = reel.isLiked
    setReels((prev) =>
      prev.map((r) =>
        r.id === reel.id
          ? {
              ...r,
              isLiked: !wasLiked,
              likesCount: Math.max(0, r.likesCount + (wasLiked ? -1 : 1)),
            }
          : r,
      ),
    )
    void Promise.resolve(reelService.toggleLike(reel.id, wasLiked)).catch(() => {})
  }

  const handleToggleReelBookmark = (reel: Reel) => {
    const wasSaved = reel.isBookmarked
    setReels((prev) =>
      prev.map((r) => (r.id === reel.id ? { ...r, isBookmarked: !wasSaved } : r)),
    )
    void Promise.resolve(reelService.toggleSave(reel.id, wasSaved)).catch(() => {})
  }

  const mixedFeed = useMemo(() => {
    const items: Array<{ kind: 'post'; id: string; index: number } | { kind: 'reel'; id: string; index: number }> = []
    let rIdx = 0
    posts.forEach((post, pIdx) => {
      items.push({ kind: 'post', id: `post-${post.id}`, index: pIdx })
      if ((pIdx + 1) % 2 === 0 && rIdx < reels.length) {
        items.push({ kind: 'reel', id: `reel-${reels[rIdx].id}`, index: rIdx })
        rIdx += 1
      }
    })
    while (rIdx < reels.length) {
      items.push({ kind: 'reel', id: `reel-${reels[rIdx].id}`, index: rIdx })
      rIdx += 1
    }
    return items
  }, [posts, reels])

  return (
    <AppLayout title="VIBE-CIRCLE" showRightSidebar hideDesktopHeader>
      <PageContainer maxWidth="narrow" className="px-0 sm:px-6 space-y-4">
        <div className="px-4 sm:px-0 space-y-4">
          <StoriesBar />

          <Tabs
            items={FEED_TABS}
            activeId={activeTab}
            onChange={(tab) => setActiveTab(tab)}
          />
        </div>

        {isLoading && (
          <div className="space-y-4">
            {[1, 2].map((idx) => (
              <Card key={idx} padding="md" className="space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton circle className="h-10 w-10" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-56 w-full" />
              </Card>
            ))}
          </div>
        )}

        {!isLoading && error && <ErrorState message={error} onRetry={reload} />}

        {!isLoading && !error && mixedFeed.length === 0 && (
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title="No posts in this feed yet"
            description={
              activeTab === 'following'
                ? 'Follow creators to see their latest posts here.'
                : 'Be the first to share a post with the community.'
            }
          />
        )}

        {!isLoading && !error && mixedFeed.length > 0 && (
          <div className="space-y-4">
            {mixedFeed.map((item) =>
              item.kind === 'post' ? (
                <PostCard
                  key={item.id}
                  post={posts[item.index]}
                  onToggleLike={toggleLike}
                  onToggleBookmark={toggleBookmark}
                  onAddComment={addComment}
                  onLoadComments={loadComments}
                  onEditPost={editPost}
                  onDeletePost={deletePost}
                  onSharePost={sharePost}
                />
              ) : (
                <HomeReelCard
                  key={item.id}
                  reel={reels[item.index]}
                  onToggleLike={handleToggleReelLike}
                  onToggleBookmark={handleToggleReelBookmark}
                  onShare={(r) => void Promise.resolve(reelService.shareReel(r.id)).catch(() => {})}
                />
              ),
            )}

            {hasMore && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  isLoading={isLoadingMore}
                  onClick={() => void loadMore()}
                >
                  Load more posts
                </Button>
              </div>
            )}
          </div>
        )}
      </PageContainer>
    </AppLayout>
  )
}
