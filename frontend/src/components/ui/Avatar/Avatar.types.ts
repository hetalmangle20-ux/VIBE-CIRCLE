export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'

export interface AvatarProps {
  src?: string
  name: string
  size?: AvatarSize
  status?: 'online' | 'offline'
  storyRing?: boolean
  storySeen?: boolean
  onClick?: () => void
  className?: string
}
