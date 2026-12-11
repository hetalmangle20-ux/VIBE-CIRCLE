import { storage } from '../storage/localStorage'
import { STORAGE_KEYS } from '../../utils/constants'

export interface AuthTokens {
  access: string
  refresh: string
}

export interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
  errors?: Record<string, string[] | string>
}

export interface PaginationMeta {
  count: number
  page: number
  page_size: number
  total_pages: number
  next: string | null
  previous: string | null
}

export interface PaginatedData<T> {
  results: T[]
  pagination: PaginationMeta
}

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[] | string>

  constructor(message: string, status: number, errors?: Record<string, string[] | string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1'

export const AUTH_CLEARED_EVENT = 'vc:auth-cleared'

export function getStoredTokens(): AuthTokens | null {
  return storage.get<AuthTokens | null>(STORAGE_KEYS.AUTH_TOKENS, null)
}

export function setStoredTokens(tokens: AuthTokens | null): void {
  if (!tokens) {
    storage.remove(STORAGE_KEYS.AUTH_TOKENS)
    return
  }
  storage.set(STORAGE_KEYS.AUTH_TOKENS, tokens)
}

export function clearClientAuth(): void {
  storage.remove(STORAGE_KEYS.AUTH_TOKENS)
  storage.remove(STORAGE_KEYS.AUTH_USER)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_CLEARED_EVENT))
  }
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise

  refreshPromise = (async () => {
    const tokens = getStoredTokens()
    if (!tokens?.refresh) return null

    try {
      const response = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: tokens.refresh }),
      })

      if (!response.ok) {
        clearClientAuth()
        return null
      }

      const payload = (await response.json()) as ApiEnvelope<{ access: string; refresh?: string }>
      const nextAccess = payload?.data?.access
      if (!nextAccess) {
        clearClientAuth()
        return null
      }

      setStoredTokens({
        access: nextAccess,
        refresh: payload.data.refresh ?? tokens.refresh,
      })
      return nextAccess
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

function extractErrorMessage(payload: unknown, fallbackStatus: number): string {
  if (!payload || typeof payload !== 'object') {
    return `Request failed (${fallbackStatus})`
  }
  const obj = payload as Record<string, unknown>
  if (typeof obj.message === 'string' && obj.message.trim()) {
    return obj.message
  }
  if (typeof obj.detail === 'string' && obj.detail.trim()) {
    return obj.detail
  }
  if (obj.errors && typeof obj.errors === 'object') {
    const firstKey = Object.keys(obj.errors as Record<string, unknown>)[0]
    const firstVal = firstKey ? (obj.errors as Record<string, unknown>)[firstKey] : undefined
    if (Array.isArray(firstVal) && typeof firstVal[0] === 'string') {
      return firstVal[0]
    }
    if (typeof firstVal === 'string') {
      return firstVal
    }
  }
  return `Request failed (${fallbackStatus})`
}

export interface RequestOptions {
  params?: Record<string, string | number | boolean | undefined | null>
  skipAuth?: boolean
  signal?: AbortSignal
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  const base = `${API_BASE_URL}${normalized}`
  if (!params) return base

  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  return qs ? `${base}?${qs}` : base
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  options: RequestOptions = {},
  isRetry = false,
): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData

  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }

  if (!options.skipAuth) {
    const tokens = getStoredTokens()
    if (tokens?.access) {
      headers.Authorization = `Bearer ${tokens.access}`
    }
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, options.params), {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal: options.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err
    }
    throw new ApiError('Network error. Please check your connection and try again.', 0)
  }

  if (response.status === 401 && !options.skipAuth && !isRetry) {
    const newAccess = await refreshAccessToken()
    if (newAccess) {
      return request<T>(method, path, body, options, true)
    }
    clearClientAuth()
  }

  const text = await response.text()
  let parsed: unknown = null
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
  }

  if (!response.ok) {
    const message = extractErrorMessage(parsed, response.status)
    const errors =
      parsed && typeof parsed === 'object' && 'errors' in parsed
        ? (parsed as { errors?: Record<string, string[] | string> }).errors
        : undefined
    throw new ApiError(message, response.status, errors)
  }

  if (parsed && typeof parsed === 'object' && 'data' in parsed) {
    return (parsed as ApiEnvelope<T>).data
  }

  return parsed as T
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, body, options),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>('DELETE', path, undefined, options),
}
