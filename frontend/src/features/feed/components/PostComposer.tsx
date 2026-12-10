import { Image, MapPin, Send, Sparkles, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { IconButton } from '../../../components/ui/IconButton'
import { useAuth } from '../../../context/AuthContext'
import { extractHashtags } from '../../../utils/validators'
import type { CreatePostPayload } from '../types/feed.types'

const SAMPLE_MEDIA = [
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=80',
]

interface PostComposerProps {
  onPublish: (payload: CreatePostPayload) => Promise<void>
}

export function PostComposer({ onPublish }: PostComposerProps) {
  const { user } = useAuth()
  const [caption, setCaption] = useState('')
  const [mediaUrl, setMediaUrl] = useState('')
  const [location, setLocation] = useState('')
  const [showMediaPicker, setShowMediaPicker] = useState(false)
  const [showLocationInput, setShowLocationInput] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!caption.trim() && !mediaUrl) return

    setIsSubmitting(true)
    try {
      await onPublish({
        caption: caption.trim(),
        hashtags: extractHashtags(caption),
        location: location.trim() || undefined,
        mediaUrl: mediaUrl || undefined,
        mediaType: 'image',
        visibility: 'public',
      })
      setCaption('')
      setMediaUrl('')
      setLocation('')
      setShowMediaPicker(false)
      setShowLocationInput(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card padding="md">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex items-start gap-3">
          <Avatar src={user?.avatar} name={user?.displayName ?? 'You'} size="md" />
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Share a vibe, shot, or creative thought... (#tags supported)"
            rows={2}
            className="w-full resize-none bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none py-1.5"
          />
        </div>

        {mediaUrl && (
          <div className="relative rounded-xl overflow-hidden border border-[var(--border-default)]">
            <img src={mediaUrl} alt="Selected upload" className="max-h-56 w-full object-cover" />
            <button
              type="button"
              onClick={() => setMediaUrl('')}
              aria-label="Remove image"
              className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {showMediaPicker && !mediaUrl && (
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3 border border-[var(--border-default)] space-y-2">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Quick-pick a demo image or paste a URL:
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SAMPLE_MEDIA.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setMediaUrl(url)}
                  className="aspect-video overflow-hidden rounded-lg border border-[var(--border-default)] hover:border-[var(--accent-violet)] cursor-pointer"
                >
                  <img src={url} alt="Sample" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}

        {showLocationInput && (
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Add location (e.g. Tokyo, Japan)"
            className="h-9 w-full rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-violet)]"
          />
        )}

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
          <div className="flex items-center gap-1">
            <IconButton
              icon={<Image className="h-4 w-4" />}
              label="Attach photo"
              active={showMediaPicker || Boolean(mediaUrl)}
              onClick={() => setShowMediaPicker((prev) => !prev)}
            />
            <IconButton
              icon={<MapPin className="h-4 w-4" />}
              label="Add location"
              active={showLocationInput}
              onClick={() => setShowLocationInput((prev) => !prev)}
            />
            <IconButton
              icon={<Sparkles className="h-4 w-4" />}
              label="Add #vibecircle tag"
              onClick={() =>
                setCaption((prev) =>
                  prev.includes('#vibecircle') ? prev : `${prev} #vibecircle`.trim(),
                )
              }
            />
          </div>

          <Button
            type="submit"
            variant="gradient"
            size="sm"
            isLoading={isSubmitting}
            disabled={!caption.trim() && !mediaUrl}
            leftIcon={<Send className="h-3.5 w-3.5" />}
          >
            Post
          </Button>
        </div>
      </form>
    </Card>
  )
}
