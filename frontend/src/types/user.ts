import type { ID } from './common'

export interface User {
  id: ID
  username: string
  displayName: string
  avatar: string
  coverImage?: string
  bio: string
  website?: string
  location?: string
  verified: boolean
  isOnline?: boolean
  followersCount: number
  followingCount: number
  postsCount: number
  joinedAt: string
  role?: string
  isStaff?: boolean
  isSuperuser?: boolean
}

export interface AuthUser extends User {
  email: string
}
