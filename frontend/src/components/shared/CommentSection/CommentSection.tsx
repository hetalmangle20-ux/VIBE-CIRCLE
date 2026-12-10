import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../../../context/AuthContext'
import type { Comment } from '../../../types/post'
import { Avatar } from '../../ui/Avatar'
import { Button } from '../../ui/Button'
import { CommentItem } from '../CommentItem'

export interface CommentSectionProps {
  comments: Comment[]
  onAddComment: (content: string) => void
}

export function CommentSection({ comments, onAddComment }: CommentSectionProps) {
  const { user } = useAuth()
  const [draft, setDraft] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return
    onAddComment(trimmed)
    setDraft('')
  }

  return (
    <div className="mt-3 space-y-3 border-t border-[var(--border-default)] pt-3">
      {comments.length > 0 && (
        <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
        <Avatar src={user?.avatar} name={user?.displayName ?? 'You'} size="sm" />
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a thoughtful comment..."
          className="h-9 flex-1 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-violet)]"
        />
        <Button
          type="submit"
          size="sm"
          variant="primary"
          disabled={!draft.trim()}
          leftIcon={<Send className="h-3.5 w-3.5" />}
        >
          Post
        </Button>
      </form>
    </div>
  )
}
