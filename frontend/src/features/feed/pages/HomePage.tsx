import { Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { PostCard } from '../../../components/shared/PostCard'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Skeleton } from '../../../components/ui/Skeleton'
import { Tabs, type TabItem } from '../../../components/ui/Tabs'
import { useAuth } from '../../../context/AuthContext'
import { StoriesBar } from '../../stories/components/StoriesBar'
import { PostComposer } from '../components/PostComposer'
import { useFeed } from '../hooks/useFeed'
import type { FeedTab } from '../types/feed.types'

const FEED_TABS: TabItem<FeedTab>[] = [
  { id: 'for-you', label: 'For You' },
  { id: 'following', label: 'Following' },
]

export function HomePage() {
  const { user, followingIds } = useAuth()
  const {
    posts,
    isLoading,
    error,
    reload,
    createPost,
    toggleLike,
    toggleBookmark,
    addComment,
    deletePost,
  } = useFeed()
  const [activeTab, setActiveTab] = useState<FeedTab>('for-you')
  const [visibleCount, setVisibleCount] = useState(4)

  const filteredPosts = useMemo(() => {
    if (activeTab === 'for-you') return posts
    return posts.filter(
      (post) => followingIds.includes(post.author.id) || post.author.id === user?.id,
    )
  }, [posts, activeTab, followingIds, user?.id])

  const visiblePosts = filteredPosts.slice(0, visibleCount)
  const hasMore = visibleCount < filteredPosts.length

  return (
    <AppLayout title="Home Feed" showRightSidebar>
      <PageContainer maxWidth="narrow" className="space-y-5">
        <StoriesBar />

        <PostComposer onPublish={createPost} />

        <Tabs
          items={FEED_TABS}
          activeId={activeTab}
          onChange={(tab) => {
            setActiveTab(tab)
            setVisibleCount(4)
          }}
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

        {!isLoading && !error && visiblePosts.length === 0 && (
          <EmptyState
            icon={<Sparkles className="h-6 w-6" />}
            title="Your Following feed is quiet"
            description="Follow more creators in Explore or switch to For You to discover trending posts."
            actionLabel="Switch to For You"
            onAction={() => setActiveTab('for-you')}
          />
        )}

        {!isLoading && !error && visiblePosts.length > 0 && (
          <div className="space-y-5">
            {visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onToggleLike={toggleLike}
                onToggleBookmark={toggleBookmark}
                onAddComment={addComment}
                onDeletePost={deletePost}
              />
            ))}

            {hasMore && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setVisibleCount((prev) => prev + 3)}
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
