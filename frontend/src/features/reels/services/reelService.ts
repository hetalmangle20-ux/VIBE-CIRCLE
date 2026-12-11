import { apiClient } from '../../../services/api/apiClient'
import { FALLBACK_AVATAR } from '../../../utils/constants'
import type { CursorFeedResponse } from '../../feed/services/feedService'
import type { Reel } from '../types/reel.types'

interface BackendReelCreator {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_verified?: boolean
  location?: string
}

export interface BackendReel {
  id: string
  author: BackendReelCreator
  title: string
  caption: string
  audio_track: string
  video_file: string
  thumbnail?: string
  duration?: number
  aspect_ratio?: string
  visibility: string
  processing_status: string
  allow_comments: boolean
  hashtags: string[]
  likes_count: number
  comments_count: number
  views_count: number
  shares_count: number
  saves_count: number
  is_liked: boolean
  is_bookmarked: boolean
  created_at: string
}

export interface BackendReelComment {
  id: string
  reel_id: string
  author: BackendReelCreator
  parent_comment_id: string | null
  content: string
  likes_count: number
  replies?: BackendReelComment[]
  created_at: string
}

export function mapBackendReel(r: BackendReel): Reel {
  return {
    id: r.id,
    author: {
      id: r.author.id,
      username: r.author.username,
      displayName: r.author.display_name || r.author.username,
      avatar: r.author.avatar_url || FALLBACK_AVATAR,
      bio: '',
      verified: Boolean(r.author.is_verified),
      location: r.author.location || undefined,
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
      joinedAt: r.created_at,
    },
    title: r.title || r.caption.slice(0, 60) || 'Reel',
    caption: r.caption,
    audioTrack: r.audio_track || 'Original Audio',
    posterUrl: r.thumbnail || '',
    duration: r.duration ? `${r.duration}s` : '0:15',
    videoUrl: r.video_file,
    thumbnail: r.thumbnail || '',
    likesCount: r.likes_count,
    commentsCount: r.comments_count,
    sharesCount: r.shares_count,
    viewsCount: r.views_count,
    isLiked: Boolean(r.is_liked),
    isBookmarked: Boolean(r.is_bookmarked),
    hashtags: r.hashtags ?? [],
  }
}

export const reelService = {
  async getFeed(params: { cursor?: string; hashtag?: string; username?: string } = {}) {
    const data = await apiClient.get<CursorFeedResponse<BackendReel>>('/reels/feed/', {
      params: {
        cursor: params.cursor,
        hashtag: params.hashtag,
        username: params.username,
      },
    })
    return {
      reels: (data.results ?? []).map(mapBackendReel),
      nextCursor: data.next_cursor ?? null,
      hasMore: Boolean(data.has_more ?? data.next_cursor ?? data.next),
    }
  },

  async getUserReels(username: string): Promise<Reel[]> {
    const data = await apiClient.get<{ results: BackendReel[] }>(
      `/reels/user/${encodeURIComponent(username)}/`,
    )
    return (data.results ?? []).map(mapBackendReel)
  },

  async uploadReel(payload: {
    videoFile: File
    thumbnail?: File
    title?: string
    caption?: string
    audioTrack?: string
    visibility?: 'public' | 'private' | 'followers'
    allowComments?: boolean
  }): Promise<Reel> {
    const form = new FormData()
    form.append('video_file', payload.videoFile)
    if (payload.thumbnail) form.append('thumbnail', payload.thumbnail)
    if (payload.title) form.append('title', payload.title)
    if (payload.caption) form.append('caption', payload.caption)
    if (payload.audioTrack) form.append('audio_track', payload.audioTrack)
    if (payload.visibility) form.append('visibility', payload.visibility)
    form.append('allow_comments', String(payload.allowComments ?? true))
    const created = await apiClient.post<BackendReel>('/reels/', form)
    return mapBackendReel(created)
  },

  async updateReel(reelId: string, payload: { title?: string; caption?: string; visibility?: string }) {
    const updated = await apiClient.patch<BackendReel>(`/reels/${reelId}/`, payload)
    return mapBackendReel(updated)
  },

  deleteReel: (reelId: string) => apiClient.delete(`/reels/${reelId}/`),

  toggleLike: (reelId: string, currentlyLiked: boolean) =>
    currentlyLiked ? apiClient.delete(`/reels/${reelId}/like/`) : apiClient.post(`/reels/${reelId}/like/`, {}),

  toggleSave: (reelId: string, currentlySaved: boolean) =>
    currentlySaved ? apiClient.delete(`/reels/${reelId}/save/`) : apiClient.post(`/reels/${reelId}/save/`, {}),

  shareReel: (reelId: string) => apiClient.post(`/reels/${reelId}/share/`, {}),

  recordView: (reelId: string, watchDuration?: number) =>
    apiClient.post(`/reels/${reelId}/view/`, watchDuration ? { watch_duration: watchDuration } : {}),

  getComments: (reelId: string) =>
    apiClient.get<{ results: BackendReelComment[] }>(`/reels/${reelId}/comments/`),

  addComment: (reelId: string, content: string, parentCommentId?: string) =>
    apiClient.post<BackendReelComment>(`/reels/${reelId}/comments/`, {
      content,
      parent_comment: parentCommentId ?? null,
    }),

  deleteComment: (commentId: string) => apiClient.delete(`/reels/comments/${commentId}/`),
}
