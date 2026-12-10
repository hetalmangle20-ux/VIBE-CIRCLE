import { ALL_USERS, INITIAL_POSTS, TRENDING_HASHTAGS } from '../../../services/mock/mockData'
import { storage } from '../../../services/storage/localStorage'
import type { Post } from '../../../types/post'
import type { User } from '../../../types/user'
import { STORAGE_KEYS } from '../../../utils/constants'

export const searchService = {
  searchUsers(query: string): User[] {
    const q = query.trim().toLowerCase().replace(/^@/, '')
    if (!q) return ALL_USERS
    return ALL_USERS.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.bio.toLowerCase().includes(q),
    )
  },

  searchPosts(query: string): Post[] {
    const q = query.trim().toLowerCase().replace(/^#/, '')
    const customPosts = storage.get<Post[]>(STORAGE_KEYS.USER_POSTS, [])
    const allPosts = [...customPosts, ...INITIAL_POSTS]
    if (!q) return allPosts
    return allPosts.filter(
      (p) =>
        p.caption.toLowerCase().includes(q) ||
        p.hashtags.some((t) => t.toLowerCase().includes(q)) ||
        p.author.displayName.toLowerCase().includes(q),
    )
  },

  searchHashtags(query: string) {
    const q = query.trim().toLowerCase().replace(/^#/, '')
    if (!q) return TRENDING_HASHTAGS
    return TRENDING_HASHTAGS.filter((h) => h.tag.toLowerCase().includes(q))
  },
}
