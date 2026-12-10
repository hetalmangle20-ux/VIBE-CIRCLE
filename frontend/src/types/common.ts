export type ID = string

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error'

export interface SelectOption<T extends string = string> {
  label: string
  value: T
  disabled?: boolean
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

export type ThemePreset = 'obsidian' | 'midnight' | 'plum'
