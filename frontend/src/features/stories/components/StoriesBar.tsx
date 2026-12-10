import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { FALLBACK_MEDIA } from '../../../utils/constants'
import { storyService } from '../services/storyService'
import type { StoryGroup } from '../types/story.types'
import { StoryViewer } from './StoryViewer'

const PRESET_STORY_IMAGES = [
  'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=85',
]

export function StoriesBar() {
  const { user } = useAuth()
  const { showToast } = useUI()
  const [stories, setStories] = useState<StoryGroup[]>([])
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [caption, setCaption] = useState('')
  const [selectedImage, setSelectedImage] = useState(PRESET_STORY_IMAGES[0])

  useEffect(() => {
    storyService.getStories().then(setStories)
  }, [])

  const handleMarkSeen = useCallback((storyId: string) => {
    setStories(storyService.markSeen(storyId))
  }, [])

  const handleCreateStory = () => {
    if (!user) return
    const newStory: StoryGroup = {
      id: `st-${Date.now()}`,
      user,
      seen: false,
      slides: [
        {
          id: `sl-${Date.now()}`,
          mediaUrl: selectedImage || FALLBACK_MEDIA,
          caption: caption.trim() || 'Sharing a quick vibe.',
          createdAt: new Date().toISOString(),
        },
      ],
    }
    setStories(storyService.addStory(newStory))
    setCaption('')
    setIsCreateOpen(false)
    showToast('Story published!', { variant: 'success' })
  }

  return (
    <>
      <div className="py-2">
        <div className="flex items-center gap-4 sm:gap-5 overflow-x-auto vc-scrollbar-hide py-1 px-1">
          {/* Create Story */}
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="flex flex-col items-center gap-2 shrink-0 w-20 cursor-pointer group"
          >
            <div className="relative p-[3px] rounded-full border border-[var(--border-default)]">
              <Avatar
                src={user?.avatar}
                name={user?.displayName ?? 'You'}
                size="xl"
                className="[&>div]:!h-[70px] [&>div]:!w-[70px]"
              />
              <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full vc-gradient-bg text-white ring-2 ring-[var(--bg-primary)]">
                <Plus className="h-3.5 w-3.5" />
              </span>
            </div>
            <span className="text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] truncate w-full text-center">
              Your story
            </span>
          </button>

          {/* Story Avatars */}
          {stories.map((story, idx) => (
            <button
              key={story.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="flex flex-col items-center gap-2 shrink-0 w-20 cursor-pointer group"
            >
              <Avatar
                src={story.user.avatar}
                name={story.user.displayName}
                size="xl"
                storyRing
                storySeen={story.seen}
                className="[&_img]:!h-[70px] [&_img]:!w-[70px] [&>div>div>div]:!h-[70px] [&>div>div>div]:!w-[70px]"
              />
              <span className="text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] truncate w-full text-center">
                {story.user.username}
              </span>
            </button>
          ))}
        </div>
      </div>

      {activeIndex !== null && (
        <StoryViewer
          stories={stories}
          initialGroupIndex={activeIndex}
          onClose={() => setActiveIndex(null)}
          onMarkSeen={handleMarkSeen}
        />
      )}

      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Add to Your Story"
        description="Choose a backdrop and add a quick caption."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {PRESET_STORY_IMAGES.map((url) => (
              <button
                key={url}
                type="button"
                onClick={() => setSelectedImage(url)}
                className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 cursor-pointer transition-all ${
                  selectedImage === url
                    ? 'border-[var(--accent-violet)] ring-2 ring-[var(--accent-violet)]/30'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                <img src={url} alt="Story template" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>

          <Input
            label="Caption"
            placeholder="What's the vibe right now?"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />

          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="gradient" size="sm" onClick={handleCreateStory}>
              Share Story
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
