import { UserCheck, UserPlus } from 'lucide-react'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { Button } from '../../ui/Button'

export interface FollowButtonProps {
  userId: string
  displayName?: string
  size?: 'sm' | 'md'
}

export function FollowButton({ userId, displayName, size = 'sm' }: FollowButtonProps) {
  const { user, isFollowing, toggleFollow } = useAuth()
  const { showToast } = useUI()

  if (user?.id === userId) return null

  const following = isFollowing(userId)

  const handleClick = () => {
    const nextState = toggleFollow(userId)
    showToast(
      nextState
        ? `Following ${displayName ?? 'creator'}`
        : `Unfollowed ${displayName ?? 'creator'}`,
      { variant: nextState ? 'success' : 'info' },
    )
  }

  return (
    <Button
      variant={following ? 'secondary' : 'primary'}
      size={size}
      onClick={handleClick}
      leftIcon={following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
    >
      {following ? 'Following' : 'Follow'}
    </Button>
  )
}
