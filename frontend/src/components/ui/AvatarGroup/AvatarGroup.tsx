import { Avatar } from '../Avatar'

export interface AvatarGroupItem {
  id: string
  name: string
  avatar?: string
}

export interface AvatarGroupProps {
  users: AvatarGroupItem[]
  max?: number
  size?: 'xs' | 'sm' | 'md'
}

export function AvatarGroup({ users, max = 3, size = 'xs' }: AvatarGroupProps) {
  const visible = users.slice(0, max)
  const remaining = users.length - visible.length

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((u) => (
        <Avatar
          key={u.id}
          src={u.avatar}
          name={u.name}
          size={size}
          className="ring-2 ring-[var(--bg-card)] rounded-full"
        />
      ))}
      {remaining > 0 && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] text-[10px] font-medium text-[var(--text-secondary)] ring-2 ring-[var(--bg-card)]">
          +{remaining}
        </span>
      )}
    </div>
  )
}
