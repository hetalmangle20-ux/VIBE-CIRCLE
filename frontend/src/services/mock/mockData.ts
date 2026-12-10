import type { AuthUser, User } from '../../types/user'
import type { Post } from '../../types/post'

export const CURRENT_USER: AuthUser = {
  id: 'u-me',
  username: 'alex.rivera',
  displayName: 'Alex Rivera',
  email: 'alex.rivera@vibecircle.app',
  avatar:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
  coverImage:
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1400&q=80',
  bio: 'Digital creator & visual storyteller. Exploring minimal design, late-night synth, and urban architecture.',
  website: 'https://alexrivera.studio',
  location: 'San Francisco, CA',
  verified: true,
  isOnline: true,
  followersCount: 14820,
  followingCount: 412,
  postsCount: 86,
  joinedAt: '2024-03-14T10:00:00Z',
  role: 'Visual Creator',
}

export const MOCK_USERS: User[] = [
  {
    id: 'u-1',
    username: 'maya.lin',
    displayName: 'Maya Lin',
    avatar:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1400&q=80',
    bio: '3D motion designer & creative coder. Building dreamy interactive worlds.',
    website: 'https://mayalin.design',
    location: 'Tokyo, Japan',
    verified: true,
    isOnline: true,
    followersCount: 42900,
    followingCount: 318,
    postsCount: 142,
    joinedAt: '2023-11-02T09:00:00Z',
    role: 'Motion Designer',
  },
  {
    id: 'u-2',
    username: 'kai.thorne',
    displayName: 'Kai Thorne',
    avatar:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1400&q=80',
    bio: 'Electronic producer & sound architect. New EP out everywhere.',
    website: 'https://kaithorne.fm',
    location: 'Berlin, Germany',
    verified: true,
    isOnline: true,
    followersCount: 89300,
    followingCount: 205,
    postsCount: 210,
    joinedAt: '2023-07-19T14:30:00Z',
    role: 'Music Producer',
  },
  {
    id: 'u-3',
    username: 'sienna.cole',
    displayName: 'Sienna Cole',
    avatar:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=300&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1400&q=80',
    bio: 'Editorial photographer chasing golden hour across coastal highways.',
    website: 'https://siennacole.co',
    location: 'Lisbon, Portugal',
    verified: false,
    isOnline: false,
    followersCount: 19450,
    followingCount: 510,
    postsCount: 94,
    joinedAt: '2024-01-22T08:15:00Z',
    role: 'Photographer',
  },
  {
    id: 'u-4',
    username: 'devon.k',
    displayName: 'Devon Brooks',
    avatar:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80',
    bio: 'Product engineer & minimalist setup enthusiast. Coffee + clean interfaces.',
    website: 'https://devonbrooks.dev',
    location: 'Toronto, Canada',
    verified: true,
    isOnline: true,
    followersCount: 31200,
    followingCount: 420,
    postsCount: 118,
    joinedAt: '2023-09-10T11:20:00Z',
    role: 'Product Engineer',
  },
  {
    id: 'u-5',
    username: 'zara.vance',
    displayName: 'Zara Vance',
    avatar:
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=300&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1400&q=80',
    bio: 'Digital fashion stylist & creative director. Curating future silhouettes.',
    location: 'London, UK',
    verified: true,
    isOnline: false,
    followersCount: 64100,
    followingCount: 289,
    postsCount: 175,
    joinedAt: '2023-05-04T16:40:00Z',
    role: 'Creative Director',
  },
  {
    id: 'u-6',
    username: 'leo.nakamura',
    displayName: 'Leo Nakamura',
    avatar:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
    coverImage:
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1400&q=80',
    bio: 'Culinary artist & matcha obsessive. Plating textures and flavor.',
    location: 'Kyoto, Japan',
    verified: false,
    isOnline: true,
    followersCount: 12700,
    followingCount: 390,
    postsCount: 67,
    joinedAt: '2024-04-11T12:00:00Z',
    role: 'Culinary Creator',
  },
]

export const ALL_USERS: User[] = [CURRENT_USER, ...MOCK_USERS]

export const INITIAL_POSTS: Post[] = [
  {
    id: 'p-1',
    author: MOCK_USERS[0],
    caption:
      'Spent the last 48 hours dialing in iridescent shaders and volumetric fog for our upcoming interactive exhibition. Darkness makes light feel earned.',
    hashtags: ['motiondesign', '3dart', 'creativecoding', 'vibecircle'],
    location: 'Shibuya Studio, Tokyo',
    media: [
      {
        id: 'm-1',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=85',
        alt: 'Abstract violet and pink iridescent 3D wave',
        aspectRatio: 'landscape',
      },
    ],
    visibility: 'public',
    createdAt: new Date(Date.now() - 1000 * 60 * 38).toISOString(),
    likesCount: 1428,
    commentsCount: 2,
    sharesCount: 94,
    isLiked: false,
    isBookmarked: true,
    comments: [
      {
        id: 'c-1',
        postId: 'p-1',
        author: MOCK_USERS[3],
        content: 'The specular highlights on that surface are unreal. What renderer did you use?',
        createdAt: new Date(Date.now() - 1000 * 60 * 24).toISOString(),
        likesCount: 18,
      },
      {
        id: 'c-2',
        postId: 'p-1',
        author: MOCK_USERS[1],
        content: 'Need this as the visual backdrop for the Berlin live set.',
        createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
        likesCount: 9,
      },
    ],
  },
  {
    id: 'p-2',
    author: MOCK_USERS[2],
    caption:
      'Last light over Cabo da Roca. Shot on medium format with zero heavy grading—just ocean mist and Atlantic wind.',
    hashtags: ['photography', 'goldenhour', 'travel', 'portugal'],
    location: 'Cabo da Roca, Portugal',
    media: [
      {
        id: 'm-2',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=85',
        alt: 'Coastal ocean waves at twilight',
        aspectRatio: 'landscape',
      },
    ],
    visibility: 'public',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    likesCount: 892,
    commentsCount: 1,
    sharesCount: 41,
    isLiked: true,
    isBookmarked: false,
    comments: [
      {
        id: 'c-3',
        postId: 'p-2',
        author: MOCK_USERS[4],
        content: 'The color palette here is pure calm.',
        createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
        likesCount: 11,
      },
    ],
  },
  {
    id: 'p-3',
    author: MOCK_USERS[3],
    caption:
      'Updated the late-night desk setup with warm bias lighting and a custom split mechanical keyboard. Minimal distractions, maximum flow.',
    hashtags: ['desksetup', 'minimalism', 'productdesign', 'tech'],
    location: 'Toronto, Canada',
    media: [
      {
        id: 'm-3',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=1200&q=85',
        alt: 'Minimal dark developer desk setup with ambient lighting',
        aspectRatio: 'landscape',
      },
    ],
    visibility: 'public',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 7).toISOString(),
    likesCount: 2340,
    commentsCount: 1,
    sharesCount: 165,
    isLiked: false,
    isBookmarked: false,
    comments: [
      {
        id: 'c-4',
        postId: 'p-3',
        author: CURRENT_USER,
        content: 'Clean cable management! Which monitor arm is that?',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
        likesCount: 6,
      },
    ],
  },
  {
    id: 'p-4',
    author: MOCK_USERS[1],
    caption:
      'Testing analog modular patches at 2 AM before mastering the final track. Nothing beats hardware warmth through tape saturation.',
    hashtags: ['synthwave', 'musicproduction', 'analog', 'studio'],
    location: 'Kreuzberg, Berlin',
    media: [
      {
        id: 'm-4',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1200&q=85',
        alt: 'Music production studio with glowing synth hardware',
        aspectRatio: 'landscape',
      },
    ],
    visibility: 'public',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
    likesCount: 3180,
    commentsCount: 0,
    sharesCount: 218,
    isLiked: true,
    isBookmarked: true,
    comments: [],
  },
  {
    id: 'p-5',
    author: MOCK_USERS[5],
    caption:
      'Morning ritual: ceremonial Uji matcha whisked at 76°C paired with black sesame financiers. Texture is everything.',
    hashtags: ['culinary', 'matcha', 'kyoto', 'foodart'],
    location: 'Kyoto, Japan',
    media: [
      {
        id: 'm-5',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=1200&q=85',
        alt: 'Artisan matcha latte served on dark ceramic plate',
        aspectRatio: 'landscape',
      },
    ],
    visibility: 'public',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(),
    likesCount: 745,
    commentsCount: 0,
    sharesCount: 29,
    isLiked: false,
    isBookmarked: false,
    comments: [],
  },
]

export const TRENDING_HASHTAGS = [
  { tag: 'motiondesign', postsCount: 48200, growth: '+24%' },
  { tag: 'desksetup', postsCount: 31900, growth: '+18%' },
  { tag: 'synthwave', postsCount: 27400, growth: '+32%' },
  { tag: 'vibecircle', postsCount: 64100, growth: '+41%' },
  { tag: 'photography', postsCount: 92500, growth: '+12%' },
  { tag: 'creativecoding', postsCount: 19800, growth: '+29%' },
]
