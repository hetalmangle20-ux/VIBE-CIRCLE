export type NavRouteKey =
  | 'home'
  | 'explore'
  | 'search'
  | 'reels'
  | 'messages'
  | 'notifications'
  | 'create'
  | 'profile'
  | 'dashboard'
  | 'settings'

export interface NavItem {
  key: NavRouteKey
  label: string
  path: string
  badgeCount?: number
}
