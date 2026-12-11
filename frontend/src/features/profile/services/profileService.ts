import { apiClient, type PaginatedData } from '../../../services/api/apiClient'
import type { Post } from '../../../types/post'
import type { User } from '../../../types/user'
import { FALLBACK_AVATAR } from '../../../utils/constants'
import { mapBackendPost, type BackendPost } from '../../feed/services/feedService'

export interface BackendProfile {
  id: string
  email?: string
  username: string
  display_name: string
  bio?: string
  avatar_url?: string
  cover_image_url?: string
  website?: string
  location?: string
  role_title?: string
  is_verified?: boolean
  is_email_verified?: boolean
  is_private?: boolean
  is_online?: boolean
  show_activity_status?: boolean
  followers_count: number
  following_count: number
  posts_count: number
  joined_at?: string
  completeness?: number
}

export interface RelationshipStatus {
  is_following: boolean
  is_followed_by: boolean
  outgoing_request_status: string | null
  incoming_request_status: string | null
  is_blocked: boolean
  is_blocked_by: boolean
}

export interface SocialUserItem {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  is_verified?: boolean
  role_title?: string
  followers_count: number
}

export interface FollowRequestItem {
  id: string
  requester: SocialUserItem
  requested_user: SocialUserItem
  status: string
  created_at: string
}

export function mapBackendProfile(p: BackendProfile): User {
  return {
    id: p.id,
    username: p.username,
    displayName: p.display_name || p.username,
    avatar: p.avatar_url || FALLBACK_AVATAR,
    coverImage: p.cover_image_url || undefined,
    bio: p.bio ?? '',
    website: p.website || undefined,
    location: p.location || undefined,
    verified: Boolean(p.is_verified),
    isOnline: Boolean(p.is_online),
    followersCount: p.followers_count ?? 0,
    followingCount: p.following_count ?? 0,
    postsCount: p.posts_count ?? 0,
    joinedAt: p.joined_at ?? new Date().toISOString(),
    role: p.role_title || undefined,
  }
}

export const profileService = {
  getOwnProfile: () => apiClient.get<BackendProfile>('/profiles/me/'),

  updateOwnProfile: (payload: {
    display_name?: string
    username?: string
    bio?: string
    website?: string
    location?: string
    role_title?: string
    is_private?: boolean
    show_activity_status?: boolean
  }) => apiClient.patch<BackendProfile>('/profiles/me/', payload),

  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append('avatar', file)
    return apiClient.post<BackendProfile>('/profiles/me/avatar/', form)
  },

  removeAvatar: () => apiClient.delete<BackendProfile>('/profiles/me/avatar/'),

  uploadCover: (file: File) => {
    const form = new FormData()
    form.append('cover', file)
    return apiClient.post<BackendProfile>('/profiles/me/cover/', form)
  },

  removeCover: () => apiClient.delete<BackendProfile>('/profiles/me/cover/'),

  getPublicProfile: (username: string) =>
    apiClient.get<BackendProfile>(`/profiles/${encodeURIComponent(username)}/`),

  async getUserPosts(username: string): Promise<Post[]> {
    const data = await apiClient.get<{ results: BackendPost[] }>(
      `/posts/user/${encodeURIComponent(username)}/`,
    )
    return (data.results ?? []).map(mapBackendPost)
  },

  async getSavedPosts(): Promise<Post[]> {
    const data = await apiClient.get<{ results: BackendPost[] }>('/posts/saved/')
    return (data.results ?? []).map(mapBackendPost)
  },
}

export const socialService = {
  followUser: (userId: string) =>
    apiClient.post<{ status: 'following' | 'requested' }>(`/social/users/${userId}/follow/`, {}),

  unfollowUser: (userId: string) =>
    apiClient.delete<{ status: string }>(`/social/users/${userId}/follow/`),

  getRelationshipStatus: (userId: string) =>
    apiClient.get<RelationshipStatus>(`/social/users/${userId}/status/`),

  getFollowers: (userId: string, page = 1) =>
    apiClient.get<PaginatedData<{ id: string; user: SocialUserItem; created_at: string }>>(
      `/social/users/${userId}/followers/`,
      { params: { page } },
    ),

  getFollowing: (userId: string, page = 1) =>
    apiClient.get<PaginatedData<{ id: string; user: SocialUserItem; created_at: string }>>(
      `/social/users/${userId}/following/`,
      { params: { page } },
    ),

  getFollowRequests: (direction: 'incoming' | 'outgoing' = 'incoming', page = 1) =>
    apiClient.get<PaginatedData<FollowRequestItem>>('/social/follow-requests/', {
      params: { direction, page },
    }),

  acceptFollowRequest: (requestId: string) =>
    apiClient.post(`/social/follow-requests/${requestId}/accept/`, {}),

  rejectFollowRequest: (requestId: string) =>
    apiClient.post(`/social/follow-requests/${requestId}/reject/`, {}),

  blockUser: (userId: string) =>
    apiClient.post(`/social/users/${userId}/block/`, {}),

  unblockUser: (userId: string) =>
    apiClient.delete(`/social/users/${userId}/block/`),

  getBlockedUsers: (page = 1) =>
    apiClient.get<PaginatedData<{ id: string; user: SocialUserItem; created_at: string }>>(
      '/social/blocked/',
      { params: { page } },
    ),

  getSuggestedUsers: (page = 1) =>
    apiClient.get<PaginatedData<SocialUserItem>>('/social/suggestions/', {
      params: { page },
    }),
}
