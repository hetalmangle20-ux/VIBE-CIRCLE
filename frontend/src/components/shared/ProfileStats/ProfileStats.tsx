import { formatCompactNumber } from '../../../utils/formatNumber'

export interface ProfileStatsProps {
  postsCount: number
  followersCount: number
  followingCount: number
}

export function ProfileStats({ postsCount, followersCount, followingCount }: ProfileStatsProps) {
  const items = [
    { label: 'Posts', value: formatCompactNumber(postsCount) },
    { label: 'Followers', value: formatCompactNumber(followersCount) },
    { label: 'Following', value: formatCompactNumber(followingCount) },
  ]

  return (
    <div className="flex items-center gap-6 sm:gap-8">
      {items.map((item) => (
        <div key={item.label} className="text-center sm:text-left">
          <p className="text-base sm:text-lg font-bold text-[var(--text-primary)]">{item.value}</p>
          <p className="text-xs text-[var(--text-secondary)]">{item.label}</p>
        </div>
      ))}
    </div>
  )
}
