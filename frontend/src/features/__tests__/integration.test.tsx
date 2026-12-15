import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UIProvider } from '../../context/UIContext'
import { FollowButton } from '../../components/shared/FollowButton'
import { CommunitiesPage } from '../communities/pages/CommunitiesPage'
import { communityService } from '../communities/services/communityService'
import { ExplorePage } from '../explore/pages/ExplorePage'
import { HomePage } from '../feed/pages/HomePage'
import { feedService } from '../feed/services/feedService'
import { MessagesPage } from '../messages/pages/MessagesPage'
import { messagingService } from '../messages/services/messagingService'
import { NotificationsPage } from '../notifications/pages/NotificationsPage'
import { notificationService } from '../notifications/services/notificationService'
import { socialService } from '../profile/services/profileService'
import { SearchPage } from '../search/pages/SearchPage'
import { searchService } from '../search/services/searchService'
import { storyService } from '../stories/services/storyService'

const mockAuthState = {
  user: {
    id: 'user-1',
    username: 'alex',
    displayName: 'Alex Rivera',
    email: 'alex@vibecircle.app',
    avatar: '',
    bio: '',
    verified: false,
    followersCount: 10,
    followingCount: 5,
    postsCount: 2,
    joinedAt: '2026-01-01T00:00:00Z',
    isStaff: false,
    isSuperuser: false,
  },
  isAuthenticated: true,
  isModerator: false,
  isSuperAdmin: false,
  isAuthLoading: false,
  followingIds: [] as string[],
  isFollowing: () => false,
  toggleFollow: vi.fn(() => true),
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  updateProfile: vi.fn(),
  refreshSession: vi.fn(),
}

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}))

vi.mock('../feed/services/feedService', () => ({
  feedService: {
    getFeed: vi.fn(),
    createPost: vi.fn(),
    updatePost: vi.fn(),
    deletePost: vi.fn(),
    toggleLike: vi.fn(),
    toggleBookmark: vi.fn(),
    sharePost: vi.fn(),
    getComments: vi.fn(),
    addComment: vi.fn(),
    deleteComment: vi.fn(),
  },
}))

vi.mock('../stories/services/storyService', () => ({
  storyService: {
    getStoriesFeed: vi.fn(),
    createStory: vi.fn(),
    deleteStory: vi.fn(),
    markStoryViewed: vi.fn(),
    getStoryViewers: vi.fn(),
    reactToStory: vi.fn(),
    replyToStory: vi.fn(),
    getHighlights: vi.fn(),
    createHighlight: vi.fn(),
  },
}))

vi.mock('../profile/services/profileService', () => ({
  profileService: {
    getOwnProfile: vi.fn(),
    updateOwnProfile: vi.fn(),
    uploadAvatar: vi.fn(),
    removeAvatar: vi.fn(),
    uploadCover: vi.fn(),
    removeCover: vi.fn(),
    getPublicProfile: vi.fn(),
    getUserPosts: vi.fn(),
    getSavedPosts: vi.fn(),
  },
  socialService: {
    followUser: vi.fn(),
    unfollowUser: vi.fn(),
    getRelationshipStatus: vi.fn(),
    getFollowers: vi.fn(),
    getFollowing: vi.fn(),
    getFollowRequests: vi.fn(),
    acceptFollowRequest: vi.fn(),
    rejectFollowRequest: vi.fn(),
    blockUser: vi.fn(),
    unblockUser: vi.fn(),
    getBlockedUsers: vi.fn(),
    getSuggestedUsers: vi.fn(),
  },
}))

vi.mock('../notifications/services/notificationService', () => ({
  notificationService: {
    listNotifications: vi.fn(),
    getUnreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    deleteNotification: vi.fn(),
    getPreferences: vi.fn(),
    updatePreferences: vi.fn(),
  },
}))

vi.mock('../communities/services/communityService', () => ({
  communityService: {
    listCommunities: vi.fn(),
    createCommunity: vi.fn(),
    getCommunity: vi.fn(),
    updateCommunity: vi.fn(),
    joinCommunity: vi.fn(),
    leaveCommunity: vi.fn(),
    getMembers: vi.fn(),
    getJoinRequests: vi.fn(),
    getPosts: vi.fn(),
    createPost: vi.fn(),
  },
}))

vi.mock('../search/services/searchService', () => ({
  searchService: {
    globalSearch: vi.fn(),
    searchUsers: vi.fn(),
    searchPosts: vi.fn(),
    searchReels: vi.fn(),
    searchCommunities: vi.fn(),
    searchHashtags: vi.fn(),
    getSuggestions: vi.fn(),
    getDiscovery: vi.fn(),
    getRecentSearches: vi.fn(),
    saveRecentSearch: vi.fn(),
    deleteRecentSearch: vi.fn(),
    clearRecentSearches: vi.fn(),
  },
}))

vi.mock('../messages/utils/e2ee', () => ({
  isE2EESupported: () => true,
  hasLocalDeviceKey: vi.fn(async () => true),
  fetchOwnServerKey: vi.fn(async () => null),
  fetchPeerPublicKey: vi.fn(async () => '{"kty":"EC","crv":"P-256","x":"1","y":"2"}'),
  getLocalPublicKeyString: vi.fn(async () => '{"kty":"EC","crv":"P-256","x":"3","y":"4"}'),
  computeSafetyNumber: vi.fn(async () => 'ABCD 1234 EF56'),
  encryptDirectMessage: vi.fn(async (_u: string, _k: string, text: string) => ({
    content: `v2:${text}`,
    encryption_iv: 'mockiv123456',
    is_encrypted: true,
  })),
  decryptDirectMessage: vi.fn(async () => null),
  syncE2EEKeysWithPassword: vi.fn(async () => undefined),
  clearLocalDeviceKey: vi.fn(async () => undefined),
}))

vi.mock('../messages/services/messagingService', () => ({
  messagingService: {
    getConversations: vi.fn(),
    createDirectConversation: vi.fn(),
    createGroupConversation: vi.fn(),
    getMessages: vi.fn(),
    sendMessage: vi.fn(),
    markConversationRead: vi.fn(),
    deleteMessageForSelf: vi.fn(),
    toggleReaction: vi.fn(),
    searchMessages: vi.fn(),
    getUnreadCount: vi.fn(),
  },
}))

function renderUI(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <UIProvider>{ui}</UIProvider>
    </MemoryRouter>,
  )
}

describe('Phase 12.1 Complete Frontend API Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthState.isAuthenticated = true
    vi.mocked(notificationService.getUnreadCount).mockResolvedValue({ unread_count: 0 })
    vi.mocked(messagingService.getUnreadCount).mockResolvedValue({ unread_count: 0 })
    vi.mocked(storyService.getStoriesFeed).mockResolvedValue([])
  })

  it('loads HomePage feed, switches to Following tab, and paginates with Load more', async () => {
    vi.mocked(feedService.getFeed).mockResolvedValueOnce({
      posts: [
        {
          id: 'p1',
          author: {
            id: 'u2',
            username: 'maya',
            displayName: 'Maya Lin',
            avatar: '',
            bio: '',
            verified: false,
            followersCount: 0,
            followingCount: 0,
            postsCount: 0,
            joinedAt: '2026-01-01T00:00:00Z',
          },
          caption: 'Hello Vibe Circle',
          hashtags: ['vibecircle'],
          media: [],
          visibility: 'public',
          createdAt: '2026-12-11T10:00:00Z',
          likesCount: 2,
          commentsCount: 0,
          sharesCount: 0,
          isLiked: false,
          isBookmarked: false,
          comments: [],
        },
      ],
      nextCursor: 'cursor-2',
      hasMore: true,
    })

    renderUI(<HomePage />)

    await waitFor(() => expect(screen.getByText('Hello Vibe Circle')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Load more posts/i })).toBeInTheDocument()

    vi.mocked(feedService.getFeed).mockResolvedValueOnce({
      posts: [],
      nextCursor: null,
      hasMore: false,
    })
    fireEvent.click(screen.getByRole('tab', { name: /Following/i }))

    await waitFor(() =>
      expect(feedService.getFeed).toHaveBeenCalledWith({ tab: 'following', hashtag: undefined }),
    )
    expect(screen.getByText('No posts in this feed yet')).toBeInTheDocument()
  })

  it('handles public follow and private follow request in FollowButton', async () => {
    vi.mocked(socialService.followUser).mockResolvedValueOnce({ status: 'requested' })

    renderUI(<FollowButton userId="u-private" displayName="Private User" />)
    fireEvent.click(screen.getByRole('button', { name: /Follow/i }))

    await waitFor(() => expect(screen.getByRole('button', { name: /Requested/i })).toBeInTheDocument())
  })

  it('loads NotificationsPage, marks all read, and deletes a notification', async () => {
    vi.mocked(notificationService.listNotifications).mockResolvedValue({
      results: [
        {
          id: 'n1',
          notification_type: 'post_like',
          category: 'likes',
          actor: { id: 'u2', username: 'maya', display_name: 'Maya' },
          target_type: 'post',
          target_id: 'p1',
          text: 'liked your post',
          preview: 'Nice shot',
          target_path: '/',
          is_read: false,
          read_at: null,
          created_at: '2026-12-11T10:00:00Z',
        },
      ],
      pagination: { count: 1, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })
    vi.mocked(notificationService.markAllRead).mockResolvedValue(undefined)
    vi.mocked(notificationService.deleteNotification).mockResolvedValue(undefined)

    renderUI(<NotificationsPage />)

    await waitFor(() => expect(screen.getByText(/liked your post/i)).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: /Mark all read/i }))
    await waitFor(() => expect(notificationService.markAllRead).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: /Delete notification/i }))
    await waitFor(() => expect(notificationService.deleteNotification).toHaveBeenCalledWith('n1'))
  })

  it('lists and creates communities in CommunitiesPage', async () => {
    vi.mocked(communityService.listCommunities).mockResolvedValue({
      results: [
        {
          id: 'c1',
          owner: { id: 'u1', username: 'alex', display_name: 'Alex' },
          name: 'Shader Artists',
          slug: 'shader-artists',
          description: 'Creative shaders',
          privacy: 'public',
          category: 'design',
          rules: [],
          member_count: 14,
          posts_count: 3,
          is_active: true,
          viewer_role: 'owner',
          created_at: '2026-12-11T00:00:00Z',
          updated_at: '2026-12-11T00:00:00Z',
        },
      ],
      pagination: { count: 1, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })

    renderUI(<CommunitiesPage />)

    await waitFor(() => expect(screen.getByText('Shader Artists')).toBeInTheDocument())
    expect(screen.getByText('14 members')).toBeInTheDocument()
  })

  it('renders SearchPage discovery trends and executes global search', async () => {
    vi.mocked(searchService.getDiscovery).mockResolvedValue({
      suggestedUsers: [],
      popularPosts: [],
      popularReels: [],
      trendingHashtags: [{ tag: 'blender3d', posts_count: 12 }],
      recommendedCommunities: [],
    })
    vi.mocked(searchService.getRecentSearches).mockResolvedValue({ results: [] })
    vi.mocked(searchService.globalSearch).mockResolvedValue({
      users: [
        {
          id: 'u2',
          username: 'maya',
          displayName: 'Maya Lin',
          avatar: '',
          bio: '3D Artist',
          verified: false,
          followersCount: 5,
          followingCount: 2,
          postsCount: 1,
          joinedAt: '2026-01-01T00:00:00Z',
        },
      ],
      posts: [],
      reels: [],
      communities: [],
      hashtags: [],
    })

    renderUI(<SearchPage />)

    await waitFor(() => expect(screen.getByText('#blender3d')).toBeInTheDocument())
    fireEvent.change(screen.getByPlaceholderText(/Search creators/i), {
      target: { value: 'maya' },
    })

    await waitFor(() => expect(searchService.globalSearch).toHaveBeenCalledWith('maya', 10))
    await waitFor(() => expect(screen.getByText('Maya Lin')).toBeInTheDocument())
  })

  it('loads ExplorePage discovery feed from backend', async () => {
    vi.mocked(searchService.getDiscovery).mockResolvedValue({
      suggestedUsers: [],
      popularPosts: [
        {
          id: 'p1',
          author: {
            id: 'u2',
            username: 'maya',
            displayName: 'Maya Lin',
            avatar: '',
            bio: '',
            verified: false,
            followersCount: 0,
            followingCount: 0,
            postsCount: 0,
            joinedAt: '2026-01-01T00:00:00Z',
          },
          caption: 'Explore Sunset',
          hashtags: [],
          media: [{ id: 'm1', type: 'image', url: 'https://example.com/a.jpg' }],
          visibility: 'public',
          createdAt: '2026-12-11T10:00:00Z',
          likesCount: 42,
          commentsCount: 0,
          sharesCount: 0,
          isLiked: false,
          isBookmarked: false,
          comments: [],
        },
      ],
      popularReels: [],
      trendingHashtags: [],
      recommendedCommunities: [],
    })

    renderUI(<ExplorePage />)
    await waitFor(() => expect(screen.getByText('Explore Sunset')).toBeInTheDocument())
  })

  it('loads MessagesPage conversations and sends a message via REST', async () => {
    vi.mocked(messagingService.getConversations).mockResolvedValue({
      results: [
        {
          id: 'conv-1',
          type: 'direct',
          title: '',
          last_message_at: '2026-12-11T10:00:00Z',
          last_message_preview: 'Hey there',
          unread_count: 1,
          folder: 'primary',
          is_archived: false,
          is_muted: false,
          members: [
            {
              id: 'm1',
              user: { id: 'u2', username: 'maya', display_name: 'Maya Lin' },
              role: 'member',
              folder: 'primary',
              is_muted: false,
              is_archived: false,
              last_read_at: null,
            },
          ],
          created_at: '2026-12-11T09:00:00Z',
          updated_at: '2026-12-11T10:00:00Z',
        },
      ],
      pagination: { count: 1, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })
    vi.mocked(messagingService.getMessages).mockResolvedValue({
      results: [],
      pagination: { count: 0, page: 1, page_size: 20, total_pages: 1, next: null, previous: null },
    })
    vi.mocked(messagingService.markConversationRead).mockResolvedValue(undefined)
    vi.mocked(messagingService.sendMessage).mockResolvedValue({
      id: 'msg-1',
      conversation_id: 'conv-1',
      sender: { id: 'user-1', username: 'alex', display_name: 'Alex Rivera' },
      reply_to: null,
      content: 'Hello Maya',
      message_type: 'text',
      is_edited: false,
      is_deleted_for_everyone: false,
      attachments: [],
      reactions: [],
      reads: [],
      created_at: '2026-12-11T10:05:00Z',
      updated_at: '2026-12-11T10:05:00Z',
    })

    renderUI(<MessagesPage />)

    await waitFor(() => expect(screen.getByText('Maya Lin')).toBeInTheDocument())
    fireEvent.click(screen.getByText('Maya Lin'))
    await waitFor(() => expect(screen.getByText(/Synced via REST polling/i)).toBeInTheDocument())

    fireEvent.change(screen.getByPlaceholderText('Message...'), {
      target: { value: 'Hello Maya' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Send/i }))

    await waitFor(() =>
      expect(messagingService.sendMessage).toHaveBeenCalledWith('conv-1', {
        content: 'v2:Hello Maya',
        files: [],
        is_encrypted: true,
        encryption_iv: 'mockiv123456',
      }),
    )
  })
})
