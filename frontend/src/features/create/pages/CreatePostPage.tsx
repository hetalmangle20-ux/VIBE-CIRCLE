import { Clapperboard, FileText, Globe, Lock, MapPin, Sparkles, CircleDot, Users } from 'lucide-react'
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
import { reelService } from '../../reels/services/reelService'
import { storyService } from '../../stories/services/storyService'

type CreateMode = 'post' | 'reel' | 'story'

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

  const [createMode, setCreateMode] = useState<CreateMode>('post')
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image')
  const [mediaUrl, setMediaUrl] = useState(PRESET_BACKDROPS[0])
  const [title, setTitle] = useState('')
  const [caption, setCaption] = useState('')
  const [hashtagsInput, setHashtagsInput] = useState('#vibecircle #creative')
  const [location, setLocation] = useState('')
  const [visibility, setVisibility] = useState<PostVisibility>('public')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [error, setError] = useState('')

  const handleModeChange = (mode: CreateMode) => {
    setCreateMode(mode)
    setError('')
    setSelectedFiles([])
    setUploadProgress(null)
    if (mode === 'reel') {
      setMediaType('video')
      setMediaUrl('')
    } else if (mode === 'story') {
      setMediaType('image')
      setMediaUrl('')
      if (visibility === 'private') setVisibility('public')
    } else {
      setMediaType('image')
      setMediaUrl(PRESET_BACKDROPS[0])
    }
  }

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault()

    if (createMode === 'reel') {
      if (!selectedFiles[0]) {
        setError('Please select a video file for your reel.')
        return
      }
      setError('')
      setUploadProgress(50)
      try {
        await reelService.uploadReel({
          videoFile: selectedFiles[0],
          title: title.trim() || undefined,
          caption: caption.trim() || undefined,
          visibility,
        })
        setUploadProgress(100)
        showToast('Reel published!', { variant: 'success' })
        navigate('/reels')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to publish reel.')
        setUploadProgress(null)
      }
      return
    }

    if (createMode === 'story') {
      if (!selectedFiles[0]) {
        setError('Please select a photo or video file for your story.')
        return
      }
      setError('')
      setUploadProgress(50)
      try {
        await storyService.createStory({
          file: selectedFiles[0],
          caption: caption.trim() || undefined,
          visibility: visibility === 'followers' ? 'followers' : 'public',
        })
        setUploadProgress(100)
        showToast('Story published!', { variant: 'success' })
        navigate('/')
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to publish story.')
        setUploadProgress(null)
      }
      return
    }

    if (!caption.trim() && selectedFiles.length === 0) {
      setError('Please write a caption or select media before publishing.')
      return
    }
    setError('')
    setUploadProgress(50)

    const parsedTags = Array.from(
      new Set([...extractHashtags(caption), ...extractHashtags(hashtagsInput)]),
    )

    try {
      await createPost({
        caption: caption.trim(),
        hashtags: parsedTags,
        location: location.trim() || undefined,
        mediaUrl: mediaUrl.trim() || undefined,
        mediaType,
        visibility,
        files: selectedFiles,
      })

      setUploadProgress(100)
      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish post.')
      setUploadProgress(null)
    }
  }

  const modeTitle =
    createMode === 'post' ? 'Create Post' : createMode === 'reel' ? 'Create Reel' : 'Create Story'
  const publishLabel =
    createMode === 'post'
      ? 'Publish Post'
      : createMode === 'reel'
        ? 'Publish Reel'
        : 'Publish Story'

  return (
    <AppLayout title={modeTitle}>
      <PageContainer maxWidth="wide">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form */}
          <Card padding="lg">
            <form onSubmit={handlePublish} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">{modeTitle}</h2>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={createMode === 'post' ? 'primary' : 'secondary'}
                    leftIcon={<FileText className="h-3.5 w-3.5" />}
                    onClick={() => handleModeChange('post')}
                  >
                    Post
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={createMode === 'reel' ? 'primary' : 'secondary'}
                    leftIcon={<Clapperboard className="h-3.5 w-3.5" />}
                    onClick={() => handleModeChange('reel')}
                  >
                    Reels
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={createMode === 'story' ? 'primary' : 'secondary'}
                    leftIcon={<CircleDot className="h-3.5 w-3.5" />}
                    onClick={() => handleModeChange('story')}
                  >
                    Story
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  {createMode === 'reel'
                    ? 'Upload Reel Video'
                    : createMode === 'story'
                      ? 'Upload Story Photo or Video'
                      : 'Upload Media (Photos or Videos)'}
                </label>
                <input
                  key={createMode}
                  type="file"
                  multiple={createMode === 'post'}
                  accept={createMode === 'reel' ? 'video/*' : 'image/*,video/*'}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? [])
                    setSelectedFiles(files)
                    if (files[0]) {
                      setMediaUrl(URL.createObjectURL(files[0]))
                      setMediaType(files[0].type.startsWith('video/') ? 'video' : 'image')
                    }
                  }}
                  className="block w-full text-xs text-[var(--text-secondary)] file:mr-3 file:rounded-lg file:border file:border-[var(--border-default)] file:bg-[var(--bg-elevated)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--text-primary)] hover:file:bg-[var(--bg-hover)]"
                />
                {selectedFiles.length > 0 && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {selectedFiles.length} file{selectedFiles.length === 1 ? '' : 's'} selected
                  </p>
                )}
              </div>

              {createMode === 'reel' && (
                <Input
                  label="Reel Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Give your reel a title..."
                />
              )}

              <Textarea
                label="Caption"
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                error={error}
                placeholder={
                  createMode === 'reel'
                    ? 'Describe your reel and add #hashtags...'
                    : createMode === 'story'
                      ? 'Add a caption to your story...'
                      : 'Tell the story behind this post...'
                }
              />

              {createMode === 'post' && (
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
              )}

              <Select
                label="Visibility"
                value={visibility}
                onChange={setVisibility}
                options={
                  createMode === 'story'
                    ? [
                        { label: 'Public — Everyone on VIBE-CIRCLE', value: 'public' },
                        { label: 'Followers only', value: 'followers' },
                      ]
                    : [
                        { label: 'Public — Everyone on VIBE-CIRCLE', value: 'public' },
                        { label: 'Followers only', value: 'followers' },
                        { label: 'Private draft', value: 'private' },
                      ]
                }
              />

              {uploadProgress !== null && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                    <span>Uploading &amp; publishing...</span>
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
                  {publishLabel}
                </Button>
              </div>
            </form>
          </Card>

          {/* Live Preview */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Live {createMode === 'post' ? 'Feed' : createMode === 'reel' ? 'Reel' : 'Story'} Preview
            </h3>
            <Card padding="md" className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar src={user?.avatar} name={user?.displayName ?? 'You'} size="md" />
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {user?.displayName ?? 'Creator'}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      @{user?.username ?? 'creator'} · Just now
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

              {createMode === 'reel' && title.trim() && (
                <p className="text-sm font-semibold text-[var(--text-primary)]">{title.trim()}</p>
              )}

              <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                {caption.trim() || 'Your caption preview will appear here as you type...'}
              </p>

              {mediaUrl && (
                <div className="relative overflow-hidden rounded-xl border border-[var(--border-default)] bg-black">
                  {mediaType === 'video' ? (
                    <video
                      src={mediaUrl}
                      controls
                      muted
                      className="w-full max-h-72 object-cover"
                    />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt="Preview"
                      className="w-full max-h-72 object-cover"
                    />
                  )}
                  <span className="absolute top-2.5 right-2.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white capitalize">
                    {createMode}
                  </span>
                </div>
              )}
            </Card>
          </div>
        </div>
      </PageContainer>
    </AppLayout>
  )
}
