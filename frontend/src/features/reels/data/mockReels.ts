import { MOCK_USERS } from '../../../services/mock/mockData'
import type { Reel } from '../types/reel.types'

export const MOCK_REELS: Reel[] = [
  {
    id: 'r-1',
    author: MOCK_USERS[0],
    title: 'Volumetric Shader Breakdown',
    caption: 'How I layered iridescent fresnel gradients in 60 seconds. #motiondesign #3dart',
    audioTrack: 'Kai Thorne — Midnight Pulse (Original Mix)',
    posterUrl:
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=900&q=85',
    duration: '0:42',
    likesCount: 18400,
    commentsCount: 312,
    sharesCount: 920,
    isLiked: false,
    isBookmarked: false,
  },
  {
    id: 'r-2',
    author: MOCK_USERS[1],
    title: 'Analog Synth Patch Session',
    caption: 'Building a warm arpeggio from scratch using hardware oscillators. #synthwave #studio',
    audioTrack: 'Original Sound — Kai Thorne',
    posterUrl:
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=900&q=85',
    duration: '0:58',
    likesCount: 24900,
    commentsCount: 488,
    sharesCount: 1340,
    isLiked: true,
    isBookmarked: true,
  },
  {
    id: 'r-3',
    author: MOCK_USERS[2],
    title: 'Golden Hour Coastal Drive',
    caption: 'Chasing Atlantic sunset light along the cliffs of Portugal. #travel #photography',
    audioTrack: 'Sienna Cole — Coastal Drift',
    posterUrl:
      'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=85',
    duration: '0:34',
    likesCount: 11200,
    commentsCount: 174,
    sharesCount: 540,
    isLiked: false,
    isBookmarked: false,
  },
]
