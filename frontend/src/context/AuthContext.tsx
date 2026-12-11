import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  AUTH_CLEARED_EVENT,
  apiClient,
  clearClientAuth,
  getStoredTokens,
  setStoredTokens,
  type AuthTokens,
} from '../services/api/apiClient'
import { CURRENT_USER } from '../services/mock/mockData'
import { storage } from '../services/storage/localStorage'
import type { AuthUser } from '../types/user'
import { STORAGE_KEYS } from '../utils/constants'

interface BackendUserSummary {
  id: string
  email: string
  username: string
  display_name: string
  bio?: string
  avatar_url?: string
  is_staff?: boolean
  is_superuser?: boolean
  created_at?: string
}

function mapBackendUser(u: BackendUserSummary, prev?: AuthUser | null): AuthUser {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    displayName: u.display_name || u.username,
    bio: u.bio ?? prev?.bio ?? '',
    avatar: u.avatar_url || prev?.avatar || CURRENT_USER.avatar,
    verified: prev?.verified ?? false,
    followersCount: prev?.followersCount ?? 0,
    followingCount: prev?.followingCount ?? 0,
    postsCount: prev?.postsCount ?? 0,
    joinedAt: u.created_at ?? prev?.joinedAt ?? new Date().toISOString(),
    isStaff: Boolean(u.is_staff),
    isSuperuser: Boolean(u.is_superuser),
    role: u.is_superuser ? 'superadmin' : u.is_staff ? 'moderator' : 'user',
  }
}

interface AuthContextValue {
  user: AuthUser | null
  isAuthenticated: boolean
  isModerator: boolean
  isSuperAdmin: boolean
  isAuthLoading: boolean
  followingIds: string[]
  isFollowing: (userId: string) => boolean
  toggleFollow: (userId: string) => boolean
  login: (email: string, password?: string) => Promise<void>
  register: (payload: {
    displayName: string
    username: string
    email: string
    password?: string
  }) => Promise<void>
  logout: () => void
  updateProfile: (updates: Partial<AuthUser>) => void
  refreshSession: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() =>
    storage.get<AuthUser | null>(STORAGE_KEYS.AUTH_USER, CURRENT_USER),
  )
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(() => Boolean(getStoredTokens()?.access))

  const [followingIds, setFollowingIds] = useState<string[]>(() =>
    storage.get<string[]>(STORAGE_KEYS.FOLLOWING_IDS, ['u-1', 'u-2', 'u-4']),
  )

  const refreshSession = useCallback(async () => {
    const tokens = getStoredTokens()
    if (!tokens?.access) {
      setIsAuthLoading(false)
      return
    }
    try {
      const me = await apiClient.get<BackendUserSummary>('/auth/me/')
      setUser((prev) => {
        const mapped = mapBackendUser(me, prev)
        storage.set(STORAGE_KEYS.AUTH_USER, mapped)
        return mapped
      })
    } catch {
      // Token invalid/expired or user suspended — apiClient already clears tokens on 401
    } finally {
      setIsAuthLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  useEffect(() => {
    const handleCleared = () => {
      setUser(null)
    }
    window.addEventListener(AUTH_CLEARED_EVENT, handleCleared)
    return () => window.removeEventListener(AUTH_CLEARED_EVENT, handleCleared)
  }, [])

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

  const login = useCallback(async (email: string, password?: string) => {
    if (password) {
      const data = await apiClient.post<{ user: BackendUserSummary; tokens: AuthTokens }>(
        '/auth/login/',
        { email: email.trim(), password },
        { skipAuth: true },
      )
      setStoredTokens(data.tokens)
      const mapped = mapBackendUser(data.user)
      setUser(mapped)
      storage.set(STORAGE_KEYS.AUTH_USER, mapped)
      return
    }

    await new Promise((resolve) => setTimeout(resolve, 450))
    const loggedInUser: AuthUser = {
      ...CURRENT_USER,
      email: email.trim() || CURRENT_USER.email,
    }
    setUser(loggedInUser)
    storage.set(STORAGE_KEYS.AUTH_USER, loggedInUser)
  }, [])

  const register = useCallback(
    async (payload: {
      displayName: string
      username: string
      email: string
      password?: string
    }) => {
      if (payload.password) {
        const data = await apiClient.post<{ user: BackendUserSummary; tokens: AuthTokens }>(
          '/auth/register/',
          {
            display_name: payload.displayName.trim(),
            username: payload.username.trim().toLowerCase(),
            email: payload.email.trim(),
            password: payload.password,
          },
          { skipAuth: true },
        )
        setStoredTokens(data.tokens)
        const mapped = mapBackendUser(data.user)
        setUser(mapped)
        storage.set(STORAGE_KEYS.AUTH_USER, mapped)
        return
      }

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
    const tokens = getStoredTokens()
    if (tokens?.refresh) {
      void apiClient.post('/auth/logout/', { refresh: tokens.refresh }).catch(() => {})
    }
    clearClientAuth()
    setUser(null)
  }, [])

  const updateProfile = useCallback((updates: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev
      const updated = { ...prev, ...updates }
      storage.set(STORAGE_KEYS.AUTH_USER, updated)
      return updated
    })
  }, [])

  const isModerator = Boolean(user?.isStaff || user?.isSuperuser)
  const isSuperAdmin = Boolean(user?.isSuperuser)

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isModerator,
      isSuperAdmin,
      isAuthLoading,
      followingIds,
      isFollowing,
      toggleFollow,
      login,
      register,
      logout,
      updateProfile,
      refreshSession,
    }),
    [
      user,
      isModerator,
      isSuperAdmin,
      isAuthLoading,
      followingIds,
      isFollowing,
      toggleFollow,
      login,
      register,
      logout,
      updateProfile,
      refreshSession,
    ],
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
