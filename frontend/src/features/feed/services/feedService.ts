import { INITIAL_POSTS } from '../../../services/mock/mockData'
import { storage } from '../../../services/storage/localStorage'
import type { Comment, Post } from '../../../types/post'
import type { User } from '../../../types/user'
import { STORAGE_KEYS } from '../../../utils/constants'
import type { CreatePostPayload } from '../types/feed.types'

function loadPersistedPosts(): Post[] {
  const customPosts = storage.get<Post[]>(STORAGE_KEYS.USER_POSTS, [])
  const likedIds = new Set(storage.get<string[]>(STORAGE_KEYS.LIKED_POST_IDS, []))
  const bookmarkedIds = new Set(storage.get<string[]>(STORAGE_KEYS.BOOKMARKED_POST_IDS, []))

  const merged = [...customPosts, ...INITIAL_POSTS]
  return merged.map((post) => ({
    ...post,
    isLiked: likedIds.has(post.id) ? true : post.isLiked,
    isBookmarked: bookmarkedIds.has(post.id) ? true : post.isBookmarked,
  }))
}

export const feedService = {
  async getPosts(): Promise<Post[]> {
    await new Promise((resolve) => setTimeout(resolve, 220))
    return loadPersistedPosts()
  },

  async createPost(author: User, payload: CreatePostPayload): Promise<Post> {
    const newPost: Post = {
      id: `p-${Date.now()}`,
      author,
      caption: payload.caption,
      hashtags: payload.hashtags,
      location: payload.location,
      media: payload.mediaUrl
        ? [
            {
              id: `m-${Date.now()}`,
              type: payload.mediaType ?? 'image',
              url: payload.mediaUrl,
              alt: payload.caption.slice(0, 80),
              aspectRatio: 'landscape',
            },
          ]
        : [],
      visibility: payload.visibility,
      createdAt: new Date().toISOString(),
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      isLiked: false,
      isBookmarked: false,
      comments: [],
    }

    const customPosts = storage.get<Post[]>(STORAGE_KEYS.USER_POSTS, [])
    storage.set(STORAGE_KEYS.USER_POSTS, [newPost, ...customPosts])
    return newPost
  },

  toggleLike(postId: string, currentlyLiked: boolean): void {
    const liked = new Set(storage.get<string[]>(STORAGE_KEYS.LIKED_POST_IDS, []))
    if (currentlyLiked) {
      liked.delete(postId)
    } else {
      liked.add(postId)
    }
    storage.set(STORAGE_KEYS.LIKED_POST_IDS, Array.from(liked))
  },

  toggleBookmark(postId: string, currentlyBookmarked: boolean): void {
    const bookmarked = new Set(storage.get<string[]>(STORAGE_KEYS.BOOKMARKED_POST_IDS, []))
    if (currentlyBookmarked) {
      bookmarked.delete(postId)
    } else {
      bookmarked.add(postId)
    }
    storage.set(STORAGE_KEYS.BOOKMARKED_POST_IDS, Array.from(bookmarked))
  },

  buildComment(postId: string, author: User, content: string): Comment {
    return {
      id: `c-${Date.now()}`,
      postId,
      author,
      content,
      createdAt: new Date().toISOString(),
      likesCount: 0,
    }
  },
}
