export type DateRangeOption = '7d' | '30d' | '90d'

export interface GrowthDataPoint {
  label: string
  reach: number
  engagement: number
  followers: number
}

export const ANALYTICS_BY_RANGE: Record<
  DateRangeOption,
  {
    followers: string
    followersChange: string
    reach: string
    reachChange: string
    engagementRate: string
    engagementChange: string
    likes: string
    comments: string
    profileVisits: string
    series: GrowthDataPoint[]
  }
> = {
  '7d': {
    followers: '14,820',
    followersChange: '+4.2%',
    reach: '84.6K',
    reachChange: '+18.4%',
    engagementRate: '6.8%',
    engagementChange: '+1.1%',
    likes: '12.4K',
    comments: '1,290',
    profileVisits: '5,410',
    series: [
      { label: 'Mon', reach: 9400, engagement: 640, followers: 14200 },
      { label: 'Tue', reach: 11200, engagement: 790, followers: 14310 },
      { label: 'Wed', reach: 10800, engagement: 720, followers: 14420 },
      { label: 'Thu', reach: 13600, engagement: 950, followers: 14560 },
      { label: 'Fri', reach: 14900, engagement: 1080, followers: 14680 },
      { label: 'Sat', reach: 12500, engagement: 890, followers: 14750 },
      { label: 'Sun', reach: 12200, engagement: 910, followers: 14820 },
    ],
  },
  '30d': {
    followers: '14,820',
    followersChange: '+14.8%',
    reach: '342.1K',
    reachChange: '+26.2%',
    engagementRate: '6.4%',
    engagementChange: '+0.8%',
    likes: '48.9K',
    comments: '4,820',
    profileVisits: '21.3K',
    series: [
      { label: 'Wk 1', reach: 68000, engagement: 4100, followers: 12900 },
      { label: 'Wk 2', reach: 79000, engagement: 4950, followers: 13540 },
      { label: 'Wk 3', reach: 91000, engagement: 5820, followers: 14180 },
      { label: 'Wk 4', reach: 104100, engagement: 6790, followers: 14820 },
    ],
  },
  '90d': {
    followers: '14,820',
    followersChange: '+38.5%',
    reach: '980.4K',
    reachChange: '+44.0%',
    engagementRate: '6.1%',
    engagementChange: '+1.5%',
    likes: '142K',
    comments: '13.6K',
    profileVisits: '62.8K',
    series: [
      { label: 'Oct', reach: 240000, engagement: 14200, followers: 10700 },
      { label: 'Nov', reach: 330000, engagement: 20400, followers: 12650 },
      { label: 'Dec', reach: 410400, engagement: 26800, followers: 14820 },
    ],
  },
}

export const TOP_CONTENT = [
  {
    id: 'tc-1',
    title: 'Iridescent Shader Study 04',
    type: 'Post',
    reach: '42.8K',
    likes: '4,280',
    engagement: '8.4%',
  },
  {
    id: 'tc-2',
    title: 'Minimal Dark Desk 2026',
    type: 'Post',
    reach: '38.1K',
    likes: '5,120',
    engagement: '7.9%',
  },
  {
    id: 'tc-3',
    title: 'Volumetric Shader Breakdown',
    type: 'Reel',
    reach: '61.5K',
    likes: '6,840',
    engagement: '9.2%',
  },
]
