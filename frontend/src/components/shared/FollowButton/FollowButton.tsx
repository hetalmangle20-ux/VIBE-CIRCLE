import { Clock, UserCheck, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { socialService } from '../../../features/profile/services/profileService'
import { Button } from '../../ui/Button'

export interface FollowButtonProps {
  userId: string
  displayName?: string
  size?: 'sm' | 'md'
  initialFollowing?: boolean
  initialRequested?: boolean
  onStatusChange?: (status: 'following' | 'requested' | 'none') => void
}

export function FollowButton({
  userId,
  displayName,
  size = 'sm',
  initialFollowing,
  initialRequested = false,
  onStatusChange,
}: FollowButtonProps) {
  const { user, isFollowing, toggleFollow } = useAuth()
  const { showToast } = useUI()
  const [requested, setRequested] = useState(initialRequested)
  const [overrideFollowing, setOverrideFollowing] = useState<boolean | undefined>(initialFollowing)
  const [isLoading, setIsLoading] = useState(false)

  if (user?.id === userId) return null

  const following = overrideFollowing ?? isFollowing(userId)

  const handleClick = async () => {
    if (isLoading) return
    setIsLoading(true)
    try {
      if (following || requested) {
        await socialService.unfollowUser(userId)
        setOverrideFollowing(false)
        setRequested(false)
        if (isFollowing(userId)) toggleFollow(userId)
        onStatusChange?.('none')
        showToast(`Unfollowed ${displayName ?? 'creator'}`, { variant: 'info' })
      } else {
        const res = await socialService.followUser(userId)
        if (res.status === 'requested') {
          setRequested(true)
          setOverrideFollowing(false)
          onStatusChange?.('requested')
          showToast(`Follow request sent to ${displayName ?? 'creator'}`, { variant: 'info' })
        } else {
          setOverrideFollowing(true)
          setRequested(false)
          if (!isFollowing(userId)) toggleFollow(userId)
          onStatusChange?.('following')
          showToast(`Following ${displayName ?? 'creator'}`, { variant: 'success' })
        }
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update follow status', {
        variant: 'error',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button
      variant={following || requested ? 'secondary' : 'primary'}
      size={size}
      isLoading={isLoading}
      onClick={() => void handleClick()}
      leftIcon={
        requested ? (
          <Clock className="h-3.5 w-3.5" />
        ) : following ? (
          <UserCheck className="h-3.5 w-3.5" />
        ) : (
          <UserPlus className="h-3.5 w-3.5" />
        )
      }
    >
      {requested ? 'Requested' : following ? 'Following' : 'Follow'}
    </Button>
  )
}
