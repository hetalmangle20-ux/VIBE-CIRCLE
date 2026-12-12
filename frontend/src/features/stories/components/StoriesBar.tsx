import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { storyService } from '../services/storyService'
import type { StoryGroup } from '../types/story.types'
import { StoryViewer } from './StoryViewer'

export function StoriesBar() {
  const { user } = useAuth()
  const { showToast } = useUI()
  const [stories, setStories] = useState<StoryGroup[]>([])
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [caption, setCaption] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)

  const loadStories = useCallback(async () => {
    try {
      const feed = await storyService.getStoriesFeed()
      setStories(feed)
    } catch {
      // Keep current state if unauthenticated or offline
    }
  }, [])

  useEffect(() => {
    void loadStories()
  }, [loadStories])

  const handleMarkSeen = useCallback((groupId: string) => {
    setStories((prev) => {
      const target = prev.find((g) => g.id === groupId)
      if (!target || target.seen) return prev
      return prev.map((g) => (g.id === groupId ? { ...g, seen: true } : g))
    })
  }, [])

  const handleCreateStory = async () => {
    if (!user || !selectedFile || isUploading) return
    setIsUploading(true)
    try {
      await storyService.createStory({
        file: selectedFile,
        caption: caption.trim() || undefined,
      })
      await loadStories()
      setCaption('')
      setSelectedFile(null)
      setIsCreateOpen(false)
      showToast('Story published!', { variant: 'success' })
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish story.', {
        variant: 'error',
      })
    } finally {
      setIsUploading(false)
    }
  }

  const ownStoryIndex = user ? stories.findIndex((s) => s.user.id === user.id) : -1
  const ownStory = ownStoryIndex >= 0 ? stories[ownStoryIndex] : null
  const otherStories = stories
    .map((story, idx) => ({ story, idx }))
    .filter(({ story }) => !user || story.user.id !== user.id)

  return (
    <>
      <div className="py-2">
        <div className="flex items-center gap-4 sm:gap-5 overflow-x-auto vc-scrollbar-hide py-1 px-1">
          <div className="flex flex-col items-center gap-2 shrink-0 w-20 group">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (ownStory) {
                    setActiveIndex(ownStoryIndex)
                  } else {
                    setIsCreateOpen(true)
                  }
                }}
                aria-label={ownStory ? 'View your story' : 'Add to your story'}
                className={`block p-[3px] rounded-full transition-transform duration-150 group-hover:scale-105 cursor-pointer ${
                  ownStory
                    ? ownStory.seen
                      ? 'bg-[var(--border-default)]'
                      : 'bg-gradient-to-tr from-[#F59E0B] via-[#EC4899] to-[#7C3AED]'
                    : 'border border-[var(--border-default)]'
                }`}
              >
                <div className="rounded-full bg-[var(--bg-primary)] p-[2px]">
                  <Avatar
                    src={user?.avatar}
                    name={user?.displayName ?? 'You'}
                    size="xl"
                    className="[&>div]:!h-[66px] [&>div]:!w-[66px]"
                  />
                </div>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsCreateOpen(true)
                }}
                aria-label="Create story"
                className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full vc-gradient-bg text-white ring-2 ring-[var(--bg-primary)] cursor-pointer hover:scale-110 transition-transform"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <span className="text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] truncate w-full text-center">
              Your story
            </span>
          </div>

          {otherStories.map(({ story, idx }) => (
            <button
              key={story.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="flex flex-col items-center gap-2 shrink-0 w-20 cursor-pointer group"
            >
              <div
                className={`p-[3px] rounded-full transition-transform duration-150 group-hover:scale-105 ${
                  story.seen
                    ? 'bg-[var(--border-default)]'
                    : 'bg-gradient-to-tr from-[#F59E0B] via-[#EC4899] to-[#7C3AED]'
                }`}
              >
                <div className="rounded-full bg-[var(--bg-primary)] p-[2px]">
                  <Avatar
                    src={story.user.avatar}
                    name={story.user.displayName}
                    size="xl"
                    className="[&>div]:!h-[66px] [&>div]:!w-[66px]"
                  />
                </div>
              </div>
              <span className="text-xs font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] truncate w-full text-center">
                {story.user.username}
              </span>
            </button>
          ))}
        </div>
      </div>

      {activeIndex !== null && stories[activeIndex] && (
        <StoryViewer
          stories={stories}
          initialGroupIndex={activeIndex}
          onClose={() => setActiveIndex(null)}
          onMarkSeen={handleMarkSeen}
          onDeleted={() => void loadStories()}
        />
      )}

      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Add to Your Story"
        description="Upload an image or video story (expires automatically after 24 hours)."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Story Media (Image or Video)
            </label>
            <input
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[var(--text-secondary)] file:mr-3 file:rounded-lg file:border file:border-[var(--border-default)] file:bg-[var(--bg-elevated)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--text-primary)]"
            />
          </div>
          <Input
            label="Caption (optional)"
            placeholder="What's the vibe right now?"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!selectedFile}
              isLoading={isUploading}
              onClick={() => void handleCreateStory()}
            >
              Publish Story
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
