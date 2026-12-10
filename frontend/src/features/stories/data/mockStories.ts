import { MOCK_USERS } from '../../../services/mock/mockData'
import type { StoryGroup } from '../types/story.types'

export const MOCK_STORIES: StoryGroup[] = [
  {
    id: 'st-1',
    user: MOCK_USERS[0],
    seen: false,
    slides: [
      {
        id: 'sl-1',
        mediaUrl:
          'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=900&q=85',
        caption: 'New shader render test from the Tokyo studio.',
        createdAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
      },
      {
        id: 'sl-2',
        mediaUrl:
          'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=900&q=85',
        caption: 'Color calibration for the exhibition wall.',
        createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
      },
    ],
  },
  {
    id: 'st-2',
    user: MOCK_USERS[1],
    seen: false,
    slides: [
      {
        id: 'sl-3',
        mediaUrl:
          'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=900&q=85',
        caption: 'Late-night synth session in Berlin.',
        createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
      },
    ],
  },
  {
    id: 'st-3',
    user: MOCK_USERS[2],
    seen: false,
    slides: [
      {
        id: 'sl-4',
        mediaUrl:
          'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=85',
        caption: 'On the road toward the Algarve coast.',
        createdAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
      },
    ],
  },
  {
    id: 'st-4',
    user: MOCK_USERS[3],
    seen: true,
    slides: [
      {
        id: 'sl-5',
        mediaUrl:
          'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85',
        caption: 'Custom keycaps finally arrived.',
        createdAt: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
      },
    ],
  },
  {
    id: 'st-5',
    user: MOCK_USERS[4],
    seen: false,
    slides: [
      {
        id: 'sl-6',
        mediaUrl:
          'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=85',
        caption: 'Backstage moodboard for London Editorial.',
        createdAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
      },
    ],
  },
  {
    id: 'st-6',
    user: MOCK_USERS[5],
    seen: true,
    slides: [
      {
        id: 'sl-7',
        mediaUrl:
          'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=85',
        caption: 'Testing plating for the autumn tasting menu.',
        createdAt: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
      },
    ],
  },
]
