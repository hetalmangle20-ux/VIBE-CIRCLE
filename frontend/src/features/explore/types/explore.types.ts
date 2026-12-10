export type ExploreCategory =
  | 'all'
  | 'design'
  | 'music'
  | 'photography'
  | 'tech'
  | 'culinary'

export interface ExploreItem {
  id: string
  title: string
  category: Exclude<ExploreCategory, 'all'>
  imageUrl: string
  authorName: string
  authorUsername: string
  likesCount: number
  tag: string
}
