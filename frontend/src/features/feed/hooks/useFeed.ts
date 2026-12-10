import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import type { Post } from '../../../types/post'
import { feedService } from '../services/feedService'
import type { CreatePostPayload } from '../types/feed.types'

export function useFeed() {
  const { user } = useAuth()
  const { showToast } = useUI()
  const [posts, setPosts] = useState<Post[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadPosts = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await feedService.getPosts()
      setPosts(data)
    } catch {
      setError('Unable to load feed posts.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    feedService
      .getPosts()
      .then((data) => {
        if (active) {
          setPosts(data)
          setIsLoading(false)
        }
      })
      .catch(() => {
        if (active) {
          setError('Unable to load feed posts.')
          setIsLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  const createPost = useCallback(
    async (payload: CreatePostPayload) => {
      if (!user) return
      const created = await feedService.createPost(user, payload)
      setPosts((prev) => [created, ...prev])
      showToast('Post published to your circle!', { variant: 'success' })
    },
    [user, showToast],
  )

  const toggleLike = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post
        const nextLiked = !post.isLiked
        feedService.toggleLike(postId, post.isLiked)
        return {
          ...post,
          isLiked: nextLiked,
          likesCount: Math.max(0, post.likesCount + (nextLiked ? 1 : -1)),
        }
      }),
    )
  }, [])

  const toggleBookmark = useCallback(
    (postId: string) => {
      setPosts((prev) =>
        prev.map((post) => {
          if (post.id !== postId) return post
          const nextBookmarked = !post.isBookmarked
          feedService.toggleBookmark(postId, post.isBookmarked)
          showToast(nextBookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks', {
            variant: 'info',
          })
          return { ...post, isBookmarked: nextBookmarked }
        }),
      )
    },
    [showToast],
  )

  const addComment = useCallback(
    (postId: string, content: string) => {
      if (!user) return
      const comment = feedService.buildComment(postId, user, content)
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: [...post.comments, comment],
                commentsCount: post.commentsCount + 1,
              }
            : post,
        ),
      )
      showToast('Comment added', { variant: 'success' })
    },
    [user, showToast],
  )

  const deletePost = useCallback(
    (postId: string) => {
      setPosts((prev) => prev.filter((p) => p.id !== postId))
      showToast('Post deleted', { variant: 'info' })
    },
    [showToast],
  )

  return {
    posts,
    isLoading,
    error,
    reload: loadPosts,
    createPost,
    toggleLike,
    toggleBookmark,
    addComment,
    deletePost,
  }
}
