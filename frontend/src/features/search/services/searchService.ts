import { apiClient, type PaginatedData } from '../../../services/api/apiClient'
import type { Post } from '../../../types/post'
import type { User } from '../../../types/user'
import { mapBackendPost, type BackendPost } from '../../feed/services/feedService'
import { mapBackendReel, type BackendReel } from '../../reels/services/reelService'
import type { Community } from '../../communities/services/communityService'
import type { Reel } from '../../reels/types/reel.types'

export interface BackendSearchUser {
  id: string
  username: string
  display_name: string
  avatar_url?: string
  bio?: string
  is_verified?: boolean
  is_private?: boolean
  role_title?: string
  followers_count: number
  is_following?: boolean
  has_pending_request?: boolean
}

export interface SearchHashtagItem {
  tag: string
  name?: string
  posts_count: number
  reels_count?: number
  total_count?: number
}

function normalizeHashtag(h: SearchHashtagItem): SearchHashtagItem {
  const tag = h.tag || h.name || ''
  return { ...h, tag }
}

export interface RecentSearchItem {
  id: string
  query: string
  updated_at: string
}

export interface GlobalSearchResults {
  query: string
  results: {
    users: BackendSearchUser[]
    posts: BackendPost[]
    reels: BackendReel[]
    communities: Community[]
    hashtags: SearchHashtagItem[]
  }
}

export interface DiscoveryData {
  suggested_users: BackendSearchUser[]
  popular_posts: BackendPost[]
  popular_reels: BackendReel[]
  trending_hashtags: SearchHashtagItem[]
  recommended_communities: Community[]
}

export interface SearchSuggestionsData {
  users: BackendSearchUser[]
  hashtags: SearchHashtagItem[]
  communities: Community[]
}

export function mapSearchUser(u: BackendSearchUser): User {
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name || u.username,
    avatar: u.avatar_url || '',
    bio: u.bio ?? '',
    verified: Boolean(u.is_verified),
    followersCount: u.followers_count ?? 0,
    followingCount: 0,
    postsCount: 0,
    joinedAt: new Date().toISOString(),
    role: u.role_title || undefined,
  }
}

export const searchService = {
  async globalSearch(query: string, limit = 5): Promise<{
    users: User[]
    posts: Post[]
    reels: Reel[]
    communities: Community[]
    hashtags: SearchHashtagItem[]
  }> {
    const clean = query.trim()
    if (!clean) {
      return { users: [], posts: [], reels: [], communities: [], hashtags: [] }
    }
    const data = await apiClient.get<GlobalSearchResults>('/search/', {
      params: { q: clean, limit },
    })
    return {
      users: (data.results?.users ?? []).map(mapSearchUser),
      posts: (data.results?.posts ?? []).map(mapBackendPost),
      reels: (data.results?.reels ?? []).map(mapBackendReel),
      communities: data.results?.communities ?? [],
      hashtags: (data.results?.hashtags ?? []).map(normalizeHashtag),
    }
  },

  async searchUsers(query: string, page = 1) {
    const data = await apiClient.get<PaginatedData<BackendSearchUser>>('/search/users/', {
      params: { q: query.trim(), page },
    })
    return {
      users: (data.results ?? []).map(mapSearchUser),
      pagination: data.pagination,
    }
  },

  async searchPosts(query: string, page = 1) {
    const data = await apiClient.get<PaginatedData<BackendPost>>('/search/posts/', {
      params: { q: query.trim(), page },
    })
    return {
      posts: (data.results ?? []).map(mapBackendPost),
      pagination: data.pagination,
    }
  },

  async searchReels(query: string, page = 1) {
    const data = await apiClient.get<PaginatedData<BackendReel>>('/search/reels/', {
      params: { q: query.trim(), page },
    })
    return {
      reels: (data.results ?? []).map(mapBackendReel),
      pagination: data.pagination,
    }
  },

  searchCommunities: (query: string, page = 1) =>
    apiClient.get<PaginatedData<Community>>('/search/communities/', {
      params: { q: query.trim(), page },
    }),

  searchHashtags: (query: string, page = 1) =>
    apiClient.get<PaginatedData<SearchHashtagItem>>('/search/hashtags/', {
      params: { q: query.trim(), page },
    }),

  getSuggestions: (query: string) =>
    apiClient.get<SearchSuggestionsData>('/search/suggestions/', {
      params: { q: query.trim() },
    }),

  async getDiscovery() {
    const data = await apiClient.get<DiscoveryData>('/search/discovery/')
    return {
      suggestedUsers: (data.suggested_users ?? []).map(mapSearchUser),
      popularPosts: (data.popular_posts ?? []).map(mapBackendPost),
      popularReels: (data.popular_reels ?? []).map(mapBackendReel),
      trendingHashtags: (data.trending_hashtags ?? []).map(normalizeHashtag),
      recommendedCommunities: data.recommended_communities ?? [],
    }
  },

  getRecentSearches: () =>
    apiClient.get<{ results: RecentSearchItem[] }>('/search/recent/'),

  saveRecentSearch: (query: string) =>
    apiClient.post<RecentSearchItem>('/search/recent/', { query }),

  deleteRecentSearch: (id: string) =>
    apiClient.delete(`/search/recent/${id}/`),

  clearRecentSearches: () =>
    apiClient.delete('/search/recent/'),
}
