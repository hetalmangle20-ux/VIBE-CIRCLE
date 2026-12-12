export const APP_NAME = 'VIBE-CIRCLE'

export const STORAGE_KEYS = {
  AUTH_USER: 'vc_auth_user',
  AUTH_TOKENS: 'vc_auth_tokens',
  THEME: 'vc_theme',
  FOLLOWING_IDS: 'vc_following_ids',
  LIKED_POST_IDS: 'vc_liked_post_ids',
  BOOKMARKED_POST_IDS: 'vc_bookmarked_post_ids',
  READ_NOTIFICATION_IDS: 'vc_read_notification_ids',
  RECENT_SEARCHES: 'vc_recent_searches',
  USER_POSTS: 'vc_user_posts',
  DRAFT_POST: 'vc_draft_post',
  SETTINGS: 'vc_user_settings',
} as const

export const FALLBACK_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'

export const FALLBACK_MEDIA =
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1000&q=80'
