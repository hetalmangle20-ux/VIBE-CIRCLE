import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { storage } from '../services/storage/localStorage'
import { CURRENT_USER } from '../services/mock/mockData'
import type { AuthUser } from '../types/user'
import { STORAGE_KEYS } from '../utils/constants'

interface AuthContextValue {
  user: AuthUser | null
  isAuthenticated: boolean
  followingIds: string[]
  isFollowing: (userId: string) => boolean
  toggleFollow: (userId: string) => boolean
  login: (email: string) => Promise<void>
  register: (payload: { displayName: string; username: string; email: string }) => Promise<void>
  logout: () => void
  updateProfile: (updates: Partial<AuthUser>) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    storage.get<AuthUser | null>(STORAGE_KEYS.AUTH_USER, CURRENT_USER),
  )

  const [followingIds, setFollowingIds] = useState<string[]>(() =>
    storage.get<string[]>(STORAGE_KEYS.FOLLOWING_IDS, ['u-1', 'u-2', 'u-4']),
  )

  const isFollowing = useCallback(
    (userId: string) => followingIds.includes(userId),
    [followingIds],
  )

  const toggleFollow = useCallback((userId: string) => {
    let nowFollowing = false
    setFollowingIds((prev) => {
      const exists = prev.includes(userId)
      const next = exists ? prev.filter((id) => id !== userId) : [...prev, userId]
      nowFollowing = !exists
      storage.set(STORAGE_KEYS.FOLLOWING_IDS, next)
      return next
    })
    return nowFollowing
  }, [])

  const login = useCallback(async (email: string) => {
    await new Promise((resolve) => setTimeout(resolve, 450))
    const loggedInUser: AuthUser = {
      ...CURRENT_USER,
      email: email.trim() || CURRENT_USER.email,
    }
    setUser(loggedInUser)
    storage.set(STORAGE_KEYS.AUTH_USER, loggedInUser)
  }, [])

  const register = useCallback(
    async (payload: { displayName: string; username: string; email: string }) => {
      await new Promise((resolve) => setTimeout(resolve, 550))
      const createdUser: AuthUser = {
        ...CURRENT_USER,
        displayName: payload.displayName.trim(),
        username: payload.username.trim().toLowerCase(),
        email: payload.email.trim(),
        followersCount: 1,
        followingCount: 3,
        postsCount: 0,
        joinedAt: new Date().toISOString(),
      }
      setUser(createdUser)
      storage.set(STORAGE_KEYS.AUTH_USER, createdUser)
    },
    [],
  )

  const logout = useCallback(() => {
    setUser(null)
    storage.remove(STORAGE_KEYS.AUTH_USER)
  }, [])

  const updateProfile = useCallback((updates: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev
      const updated = { ...prev, ...updates }
      storage.set(STORAGE_KEYS.AUTH_USER, updated)
      return updated
    })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      followingIds,
      isFollowing,
      toggleFollow,
      login,
      register,
      logout,
      updateProfile,
    }),
    [user, followingIds, isFollowing, toggleFollow, login, register, logout, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
