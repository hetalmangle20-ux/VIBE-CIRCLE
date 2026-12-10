import { Film, Globe, ImagePlus, Lock, MapPin, Sparkles, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { Avatar } from '../../../components/ui/Avatar'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import { Textarea } from '../../../components/ui/Textarea'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import type { PostVisibility } from '../../../types/post'
import { extractHashtags } from '../../../utils/validators'
import { useFeed } from '../../feed/hooks/useFeed'

const PRESET_BACKDROPS = [
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1593640408182-31c70c8268f5?auto=format&fit=crop&w=1000&q=85',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=85',
]

export function CreatePostPage() {
  const { user } = useAuth()
  const { showToast } = useUI()
  const { createPost } = useFeed()
  const navigate = useNavigate()

  const [mediaType, setMediaType] = useState<'image' | 'video'>('image')
  const [mediaUrl, setMediaUrl] = useState(PRESET_BACKDROPS[0])
  const [caption, setCaption] = useState('')
  const [hashtagsInput, setHashtagsInput] = useState('#vibecircle #creative')
  const [location, setLocation] = useState('')
  const [visibility, setVisibility] = useState<PostVisibility>('public')
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [error, setError] = useState('')

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault()
    if (!caption.trim()) {
      setError('Please write a caption before publishing.')
      return
    }
    setError('')

    // Simulate local upload progress
    for (const step of [25, 60, 90, 100]) {
      setUploadProgress(step)
      await new Promise((r) => setTimeout(r, 120))
    }

    const parsedTags = Array.from(
      new Set([...extractHashtags(caption), ...extractHashtags(hashtagsInput)]),
    )

    await createPost({
      caption: caption.trim(),
      hashtags: parsedTags,
      location: location.trim() || undefined,
      mediaUrl: mediaUrl.trim() || undefined,
      mediaType,
      visibility,
    })

    setUploadProgress(null)
    showToast('Published!', { description: 'Your post is now live on the feed.', variant: 'success' })
    navigate('/')
  }

  return (
    <AppLayout title="Create Post">
      <PageContainer maxWidth="wide">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form */}
          <Card padding="lg">
            <form onSubmit={handlePublish} className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Compose New Post
                </h2>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={mediaType === 'image' ? 'primary' : 'secondary'}
                    leftIcon={<ImagePlus className="h-3.5 w-3.5" />}
                    onClick={() => setMediaType('image')}
                  >
                    Photo
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={mediaType === 'video' ? 'primary' : 'secondary'}
                    leftIcon={<Film className="h-3.5 w-3.5" />}
                    onClick={() => setMediaType('video')}
                  >
                    Video
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  Select Sample Media (Local Demo)
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_BACKDROPS.map((url) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setMediaUrl(url)}
                      className={`aspect-square overflow-hidden rounded-xl border-2 cursor-pointer transition-all ${
                        mediaUrl === url
                          ? 'border-[var(--accent-violet)] ring-2 ring-[var(--accent-violet)]/30'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={url} alt="Preset" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <Input
                label="Or paste custom media URL"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://..."
              />

              <Textarea
                label="Caption"
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                error={error}
                placeholder="Tell the story behind this shot..."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Hashtags"
                  value={hashtagsInput}
                  onChange={(e) => setHashtagsInput(e.target.value)}
                  placeholder="#design #minimal"
                />
                <Input
                  label="Location"
                  leftIcon={<MapPin className="h-4 w-4" />}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="San Francisco, CA"
                />
              </div>

              <Select
                label="Visibility"
                value={visibility}
                onChange={setVisibility}
                options={[
                  { label: 'Public — Everyone on VIBE-CIRCLE', value: 'public' },
                  { label: 'Followers only', value: 'followers' },
                  { label: 'Private draft', value: 'private' },
                ]}
              />

              {uploadProgress !== null && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                    <span>Simulating media processing...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full vc-gradient-bg transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button type="button" variant="secondary" onClick={() => navigate('/')}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="gradient"
                  isLoading={uploadProgress !== null}
                  leftIcon={<Sparkles className="h-4 w-4" />}
                >
                  Publish Post
                </Button>
              </div>
            </form>
          </Card>

          {/* Live Preview */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Live Feed Preview
            </h3>
            <Card padding="md" className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar src={user?.avatar} name={user?.displayName ?? 'You'} size="md" />
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {user?.displayName ?? 'Alex Rivera'}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      @{user?.username ?? 'alex.rivera'} · Just now
                    </p>
                  </div>
                </div>
                <Badge variant="violet">
                  {visibility === 'public' ? (
                    <Globe className="h-3 w-3" />
                  ) : visibility === 'followers' ? (
                    <Users className="h-3 w-3" />
                  ) : (
                    <Lock className="h-3 w-3" />
                  )}
                  <span className="capitalize">{visibility}</span>
                </Badge>
              </div>

              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {caption.trim() || 'Your caption preview will appear here as you type...'}
              </p>

              {mediaUrl && (
                <div className="relative overflow-hidden rounded-xl border border-[var(--border-default)]">
                  <img
                    src={mediaUrl}
                    alt="Preview"
                    className="w-full max-h-72 object-cover"
                  />
                  {mediaType === 'video' && (
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white">
                      Video Post
                    </span>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      </PageContainer>
    </AppLayout>
  )
}
