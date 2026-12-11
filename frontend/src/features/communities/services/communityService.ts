import { apiClient, type PaginatedData } from '../../../services/api/apiClient'
import { mapBackendPost, type BackendPost, type CursorFeedResponse } from '../../feed/services/feedService'

export interface CommunityUser {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_verified?: boolean
}

export interface Community {
  id: string
  owner: CommunityUser
  name: string
  slug: string
  description: string
  avatar?: string
  cover_image?: string
  privacy: 'public' | 'private'
  category: string
  rules: string[]
  member_count: number
  posts_count: number
  is_active: boolean
  viewer_role: 'owner' | 'admin' | 'moderator' | 'member' | 'pending' | 'banned' | null
  created_at: string
  updated_at: string
}

export interface CommunityMember {
  id: string
  user: CommunityUser
  role: 'owner' | 'admin' | 'moderator' | 'member'
  status: string
  joined_at: string
}

export interface CommunityJoinRequest {
  id: string
  user: CommunityUser
  status: 'pending' | 'approved' | 'rejected'
  reviewed_at: string | null
  created_at: string
}

export const communityService = {
  listCommunities: (params: { search?: string; category?: string; privacy?: string; page?: number } = {}) =>
    apiClient.get<PaginatedData<Community>>('/communities/', {
      params: {
        search: params.search || undefined,
        category: params.category || undefined,
        privacy: params.privacy || undefined,
        page: params.page ?? 1,
      },
    }),

  createCommunity: (payload: {
    name: string
    description?: string
    privacy: 'public' | 'private'
    category?: string
    rules?: string[]
  }) => apiClient.post<Community>('/communities/', payload),

  getCommunity: (slug: string) => apiClient.get<Community>(`/communities/${slug}/`),

  updateCommunity: (
    slug: string,
    payload: { name?: string; description?: string; privacy?: 'public' | 'private'; category?: string; rules?: string[] },
  ) => apiClient.patch<Community>(`/communities/${slug}/`, payload),

  uploadCommunityMedia: (slug: string, payload: { avatar?: File; cover_image?: File }) => {
    const form = new FormData()
    if (payload.avatar) form.append('avatar', payload.avatar)
    if (payload.cover_image) form.append('cover_image', payload.cover_image)
    return apiClient.post<Community>(`/communities/${slug}/media/`, form)
  },

  joinCommunity: (slug: string) =>
    apiClient.post<{ status: string }>(`/communities/${slug}/join/`, {}),

  leaveCommunity: (slug: string) =>
    apiClient.post<{ status: string }>(`/communities/${slug}/leave/`, {}),

  getMembers: (slug: string, page = 1) =>
    apiClient.get<PaginatedData<CommunityMember>>(`/communities/${slug}/members/`, {
      params: { page },
    }),

  removeMember: (slug: string, userId: string) =>
    apiClient.post(`/communities/${slug}/members/${userId}/remove/`, {}),

  banMember: (slug: string, userId: string) =>
    apiClient.post(`/communities/${slug}/members/${userId}/ban/`, {}),

  setMemberRole: (slug: string, userId: string, role: 'admin' | 'moderator' | 'member') =>
    apiClient.post(`/communities/${slug}/members/${userId}/role/`, { role }),

  getJoinRequests: (slug: string, page = 1) =>
    apiClient.get<PaginatedData<CommunityJoinRequest>>(`/communities/${slug}/requests/`, {
      params: { page },
    }),

  approveRequest: (slug: string, requestId: string) =>
    apiClient.post(`/communities/${slug}/requests/${requestId}/approve/`, {}),

  rejectRequest: (slug: string, requestId: string) =>
    apiClient.post(`/communities/${slug}/requests/${requestId}/reject/`, {}),

  async getPosts(slug: string, cursor?: string) {
    const data = await apiClient.get<CursorFeedResponse<BackendPost>>(
      `/communities/${slug}/posts/`,
      { params: { cursor } },
    )
    return {
      posts: (data.results ?? []).map(mapBackendPost),
      nextCursor: data.next_cursor ?? null,
      hasMore: Boolean(data.has_more ?? data.next_cursor ?? data.next),
    }
  },

  async createPost(slug: string, content: string) {
    const created = await apiClient.post<BackendPost>(`/communities/${slug}/posts/`, { content })
    return mapBackendPost(created)
  },
}
