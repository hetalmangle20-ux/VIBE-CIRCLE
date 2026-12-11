import { apiClient, type PaginatedData } from '../../../services/api/apiClient'
import { FALLBACK_AVATAR } from '../../../utils/constants'
import type { StoryGroup, StorySlide } from '../types/story.types'

interface BackendStoryAuthor {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_verified?: boolean
}

export interface BackendStory {
  id: string
  author: BackendStoryAuthor
  media_type: 'image' | 'video'
  media_file: string
  thumbnail?: string
  caption?: string
  visibility: string
  allow_replies: boolean
  views_count: number
  is_seen?: boolean
  expires_at: string
  created_at: string
}

interface BackendStoryGroup {
  id: string
  user: BackendStoryAuthor
  seen?: boolean
  slides: BackendStory[]
}

export interface StoryHighlight {
  id: string
  title: string
  cover_image?: string
  stories: BackendStory[]
  created_at: string
}

export interface StoryViewerItem {
  id: string
  viewer: BackendStoryAuthor
  viewed_at: string
}

function mapStorySlide(s: BackendStory): StorySlide {
  return {
    id: s.id,
    mediaUrl: s.media_file,
    mediaType: s.media_type,
    caption: s.caption || undefined,
    createdAt: s.created_at,
  }
}

export const storyService = {
  async getStoriesFeed(): Promise<StoryGroup[]> {
    const data = await apiClient.get<{ results?: BackendStoryGroup[] } | BackendStoryGroup[]>(
      '/stories/feed/',
    )
    const groups = Array.isArray(data) ? data : (data.results ?? [])
    return groups.map((g) => ({
      id: g.id,
      user: {
        id: g.user.id,
        username: g.user.username,
        displayName: g.user.display_name || g.user.username,
        avatar: g.user.avatar_url || FALLBACK_AVATAR,
        bio: '',
        verified: Boolean(g.user.is_verified),
        followersCount: 0,
        followingCount: 0,
        postsCount: 0,
        joinedAt: new Date().toISOString(),
      },
      seen: Boolean(g.seen),
      slides: (g.slides ?? []).map(mapStorySlide),
    }))
  },

  createStory: (payload: {
    file: File
    caption?: string
    visibility?: 'public' | 'followers'
    allow_replies?: boolean
  }) => {
    const form = new FormData()
    form.append('media_file', payload.file)
    if (payload.caption) form.append('caption', payload.caption)
    if (payload.visibility) form.append('visibility', payload.visibility)
    form.append('allow_replies', String(payload.allow_replies ?? true))
    return apiClient.post<BackendStory>('/stories/', form)
  },

  deleteStory: (storyId: string) => apiClient.delete(`/stories/${storyId}/`),

  markStoryViewed: (storyId: string) =>
    apiClient.post(`/stories/${storyId}/view/`, {}),

  getStoryViewers: (storyId: string, page = 1) =>
    apiClient.get<PaginatedData<StoryViewerItem>>(`/stories/${storyId}/viewers/`, {
      params: { page },
    }),

  reactToStory: (storyId: string, emoji: string) =>
    apiClient.post(`/stories/${storyId}/reactions/`, { emoji }),

  replyToStory: (storyId: string, content: string) =>
    apiClient.post(`/stories/${storyId}/replies/`, { content }),

  getHighlights: (username?: string) =>
    apiClient.get<{ results: StoryHighlight[] }>('/stories/highlights/', {
      params: { username },
    }),

  createHighlight: (payload: { title: string; story_ids: string[] }) =>
    apiClient.post<StoryHighlight>('/stories/highlights/', payload),
}
