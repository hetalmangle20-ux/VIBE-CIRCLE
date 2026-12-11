import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { PostCard } from '../../../components/shared/PostCard'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { StoriesBar } from '../../stories/components/StoriesBar'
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

  return (
    <AppLayout title="Home Feed" showRightSidebar hideDesktopHeader>
      <PageContainer maxWidth="narrow" className="space-y-4">
        <StoriesBar />

        <Tabs
          items={FEED_TABS}
          activeId={activeTab}
          onChange={(tab) => setActiveTab(tab)}
        />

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

        {!isLoading && !error && posts.length === 0 && (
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

        {!isLoading && !error && posts.length > 0 && (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onToggleLike={toggleLike}
                onToggleBookmark={toggleBookmark}
                onAddComment={addComment}
                onLoadComments={loadComments}
                onEditPost={editPost}
                onDeletePost={deletePost}
                onSharePost={sharePost}
              />
            ))}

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
