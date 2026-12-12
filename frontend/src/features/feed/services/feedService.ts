import { apiClient } from '../../../services/api/apiClient'
import type { Comment, Post, PostMediaItem, PostVisibility } from '../../../types/post'
import { FALLBACK_AVATAR } from '../../../utils/constants'
import type { CreatePostPayload } from '../types/feed.types'

interface BackendAuthor {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_verified?: boolean
  is_online?: boolean
}

interface BackendMedia {
  id: string
  media_type: 'image' | 'video'
  file: string
  thumbnail?: string
  alt_text?: string
  aspect_ratio?: string
  position?: number
}

export interface BackendPost {
  id: string
  community_id?: string | null
  author: BackendAuthor
  content: string
  location?: string
  visibility: string
  post_type: string
  allow_comments: boolean
  is_edited?: boolean
  media: BackendMedia[]
  hashtags: string[]
  mentions: string[]
  likes_count: number
  comments_count: number
  shares_count: number
  saves_count: number
  is_liked: boolean
  is_bookmarked: boolean
  created_at: string
  updated_at: string
}

export interface BackendComment {
  id: string
  post_id: string
  author: BackendAuthor
  parent_comment_id: string | null
  content: string
  likes_count: number
  is_edited: boolean
  replies?: BackendComment[]
  created_at: string
}

export interface CursorFeedResponse<T> {
  results: T[]
  next_cursor?: string | null
  next?: string | null
  has_more?: boolean
}

export function mapBackendPost(p: BackendPost): Post {
  const mappedMedia: PostMediaItem[] = (p.media ?? []).map((m) => ({
    id: m.id,
    type: m.media_type,
    url: m.file,
    alt: m.alt_text || undefined,
    aspectRatio: (m.aspect_ratio as PostMediaItem['aspectRatio']) || 'square',
  }))

  return {
    id: p.id,
    author: {
      id: p.author.id,
      username: p.author.username,
      displayName: p.author.display_name || p.author.username,
      avatar: p.author.avatar_url || FALLBACK_AVATAR,
      bio: '',
      verified: Boolean(p.author.is_verified),
      isOnline: Boolean(p.author.is_online),
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      joinedAt: p.created_at,
    },
    caption: p.content,
    media: mappedMedia,
    visibility: (p.visibility as PostVisibility) || 'public',
    hashtags: p.hashtags ?? [],
    location: p.location || undefined,
    likesCount: p.likes_count,
    commentsCount: p.comments_count,
    sharesCount: p.shares_count,
    isLiked: Boolean(p.is_liked),
    isBookmarked: Boolean(p.is_bookmarked),
    comments: [],
    createdAt: p.created_at,
  }
}

export function mapBackendComment(c: BackendComment): Comment {
  return {
    id: c.id,
    postId: c.post_id,
    author: {
      id: c.author.id,
      username: c.author.username,
      displayName: c.author.display_name || c.author.username,
      avatar: c.author.avatar_url || FALLBACK_AVATAR,
      bio: '',
      verified: Boolean(c.author.is_verified),
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      joinedAt: c.created_at,
    },
    content: c.content,
    createdAt: c.created_at,
    likesCount: c.likes_count,
  }
}

export const feedService = {
  async getFeed(params: { tab?: 'for_you' | 'following'; cursor?: string; hashtag?: string } = {}) {
    const data = await apiClient.get<CursorFeedResponse<BackendPost>>('/posts/feed/', {
      params: {
        tab: params.tab ?? 'for_you',
        cursor: params.cursor,
        hashtag: params.hashtag,
      },
    })
    return {
      posts: (data.results ?? []).map(mapBackendPost),
      nextCursor: data.next_cursor ?? null,
      hasMore: Boolean(data.has_more ?? data.next_cursor ?? data.next),
    }
  },

  async createPost(payload: CreatePostPayload & { files?: File[]; visibility?: string }): Promise<Post> {
    if (payload.files && payload.files.length > 0) {
      const form = new FormData()
      form.append('content', payload.caption)
      if (payload.location) form.append('location', payload.location)
      if (payload.visibility) form.append('visibility', payload.visibility)
      payload.files.forEach((file) => form.append('media_files', file))
      const created = await apiClient.post<BackendPost>('/posts/', form)
      return mapBackendPost(created)
    }

    const created = await apiClient.post<BackendPost>('/posts/', {
      content: payload.caption,
      location: payload.location ?? '',
      visibility: payload.visibility ?? 'public',
    })
    return mapBackendPost(created)
  },

  async updatePost(postId: string, payload: { content?: string; location?: string; visibility?: string; allow_comments?: boolean }): Promise<Post> {
    const updated = await apiClient.patch<BackendPost>(`/posts/${postId}/`, payload)
    return mapBackendPost(updated)
  },

  async deletePost(postId: string): Promise<void> {
    await apiClient.delete(`/posts/${postId}/`)
  },

  async toggleLike(postId: string, currentlyLiked: boolean): Promise<void> {
    if (currentlyLiked) {
      await apiClient.delete(`/posts/${postId}/like/`)
    } else {
      await apiClient.post(`/posts/${postId}/like/`, {})
    }
  },

  async toggleBookmark(postId: string, currentlyBookmarked: boolean): Promise<void> {
    if (currentlyBookmarked) {
      await apiClient.delete(`/posts/${postId}/save/`)
    } else {
      await apiClient.post(`/posts/${postId}/save/`, {})
    }
  },

  async sharePost(postId: string): Promise<void> {
    await apiClient.post(`/posts/${postId}/share/`, {})
  },

  async getComments(postId: string): Promise<Comment[]> {
    const data = await apiClient.get<{ results: BackendComment[] }>(`/posts/${postId}/comments/`)
    return (data.results ?? []).map(mapBackendComment)
  },

  async addComment(postId: string, content: string, parentCommentId?: string): Promise<Comment> {
    const created = await apiClient.post<BackendComment>(`/posts/${postId}/comments/`, {
      content,
      parent_comment: parentCommentId ?? null,
    })
    return mapBackendComment(created)
  },

  async deleteComment(commentId: string): Promise<void> {
    await apiClient.delete(`/posts/comments/${commentId}/`)
  },
}
