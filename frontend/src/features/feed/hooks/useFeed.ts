import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { AUTH_CLEARED_EVENT } from '../../../services/api/apiClient'
import type { Post } from '../../../types/post'
import { feedService } from '../services/feedService'
import type { CreatePostPayload } from '../types/feed.types'

export function useFeed(tab: 'for_you' | 'following' = 'for_you', hashtag?: string) {
  const { user } = useAuth()
  const { showToast } = useUI()
  const [posts, setPosts] = useState<Post[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadPosts = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await feedService.getFeed({ tab, hashtag })
      setPosts(res.posts)
      setNextCursor(res.nextCursor)
      setHasMore(res.hasMore)
    } catch {
      setError('Unable to load feed posts.')
    } finally {
      setIsLoading(false)
    }
  }, [tab, hashtag])

  useEffect(() => {
    void loadPosts()
  }, [loadPosts])

  useEffect(() => {
    const onCleared = () => {
      setPosts([])
      setNextCursor(null)
      setHasMore(false)
    }
    window.addEventListener(AUTH_CLEARED_EVENT, onCleared)
    return () => window.removeEventListener(AUTH_CLEARED_EVENT, onCleared)
  }, [])

  const loadMore = useCallback(async () => {
    if (!hasMore || !nextCursor || isLoadingMore) return
    setIsLoadingMore(true)
    try {
      const res = await feedService.getFeed({ tab, cursor: nextCursor, hashtag })
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id))
        return [...prev, ...res.posts.filter((p) => !seen.has(p.id))]
      })
      setNextCursor(res.nextCursor)
      setHasMore(res.hasMore)
    } catch {
      showToast('Unable to load more posts', { variant: 'error' })
    } finally {
      setIsLoadingMore(false)
    }
  }, [hasMore, nextCursor, isLoadingMore, tab, hashtag, showToast])

  const createPost = useCallback(
    async (payload: CreatePostPayload & { files?: File[]; visibility?: string }) => {
      if (!user) return
      const created = await feedService.createPost(payload)
      setPosts((prev) => [created, ...prev])
      showToast('Post published to your circle!', { variant: 'success' })
    },
    [user, showToast],
  )

  const editPost = useCallback(
    async (postId: string, caption: string) => {
      const updated = await feedService.updatePost(postId, { content: caption })
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, caption: updated.caption } : p)))
      showToast('Post updated', { variant: 'success' })
    },
    [showToast],
  )

  const toggleLike = useCallback(
    async (postId: string) => {
      const target = posts.find((p) => p.id === postId)
      if (!target) return
      const wasLiked = target.isLiked
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, isLiked: !wasLiked, likesCount: Math.max(0, p.likesCount + (wasLiked ? -1 : 1)) }
            : p,
        ),
      )
      try {
        await feedService.toggleLike(postId, wasLiked)
      } catch {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, isLiked: wasLiked, likesCount: target.likesCount }
              : p,
          ),
        )
        showToast('Could not update like', { variant: 'error' })
      }
    },
    [posts, showToast],
  )

  const toggleBookmark = useCallback(
    async (postId: string) => {
      const target = posts.find((p) => p.id === postId)
      if (!target) return
      const wasBookmarked = target.isBookmarked
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, isBookmarked: !wasBookmarked } : p)),
      )
      try {
        await feedService.toggleBookmark(postId, wasBookmarked)
        showToast(!wasBookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks', { variant: 'info' })
      } catch {
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, isBookmarked: wasBookmarked } : p)),
        )
        showToast('Could not update bookmark', { variant: 'error' })
      }
    },
    [posts, showToast],
  )

  const loadComments = useCallback(async (postId: string) => {
    try {
      const comments = await feedService.getComments(postId)
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comments } : p)))
    } catch {
      // Keep existing comments on error
    }
  }, [])

  const addComment = useCallback(
    async (postId: string, content: string) => {
      if (!user) return
      const comment = await feedService.addComment(postId, content)
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, commentsCount: p.commentsCount + 1, comments: [...p.comments, comment] }
            : p,
        ),
      )
      showToast('Comment added', { variant: 'success' })
    },
    [user, showToast],
  )

  const deletePost = useCallback(
    async (postId: string) => {
      await feedService.deletePost(postId)
      setPosts((prev) => prev.filter((p) => p.id !== postId))
      showToast('Post removed', { variant: 'info' })
    },
    [showToast],
  )

  const sharePost = useCallback(async (postId: string) => {
    try {
      await feedService.sharePost(postId)
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, sharesCount: p.sharesCount + 1 } : p)),
      )
    } catch {
      // Clipboard copy still succeeded
    }
  }, [])

  return {
    posts,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    reload: loadPosts,
    loadMore,
    createPost,
    editPost,
    toggleLike,
    toggleBookmark,
    loadComments,
    addComment,
    deletePost,
    sharePost,
  }
}
