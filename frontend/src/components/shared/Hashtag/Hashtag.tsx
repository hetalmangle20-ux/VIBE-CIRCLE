import { Link } from 'react-router-dom'

export interface HashtagProps {
  tag: string
  className?: string
}

export function Hashtag({ tag, className = '' }: HashtagProps) {
  const cleanTag = tag.replace(/^#/, '')
  return (
    <Link
      to={`/search?q=%23${encodeURIComponent(cleanTag)}`}
      className={`inline-flex items-center text-xs font-medium text-[var(--accent-secondary)] hover:text-[var(--accent-pink)] transition-colors ${className}`}
    >
      #{cleanTag}
    </Link>
  )
}
