import { MOCK_STORIES } from '../data/mockStories'
import type { StoryGroup } from '../types/story.types'

let storiesStore: StoryGroup[] = [...MOCK_STORIES]

export const storyService = {
  async getStories(): Promise<StoryGroup[]> {
    return storiesStore
  },

  async getStoryById(id: string): Promise<StoryGroup | undefined> {
    return storiesStore.find((s) => s.id === id)
  },

  markSeen(id: string): StoryGroup[] {
    storiesStore = storiesStore.map((s) => (s.id === id ? { ...s, seen: true } : s))
    return storiesStore
  },

  addStory(story: StoryGroup): StoryGroup[] {
    storiesStore = [story, ...storiesStore]
    return storiesStore
  },
}
