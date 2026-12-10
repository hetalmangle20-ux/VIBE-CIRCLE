import {
  ArrowLeft,
  ChevronDown,
  Heart,
  Image,
  Info,
  Mic,
  Phone,
  Send,
  Smile,
  SquarePen,
  Video,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { IconButton } from '../../../components/ui/IconButton'
import { SearchInput } from '../../../components/ui/SearchInput'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { formatRelativeTime, formatShortTime } from '../../../utils/formatDate'
import { MOCK_CONVERSATIONS } from '../data/mockMessages'
import type { Conversation } from '../types/message.types'

type MessageFolder = 'primary' | 'general' | 'requests'
const QUICK_EMOJIS = ['✨', '🔥', '💜', '🙌', '🎧']

export function MessagesPage() {
  const { user } = useAuth()
  const { showToast } = useUI()
  const [conversations, setConversations] = useState<Conversation[]>(MOCK_CONVERSATIONS)
  const [activeId, setActiveId] = useState<string | null>(MOCK_CONVERSATIONS[0].id)
  const [folder, setFolder] = useState<MessageFolder>('primary')
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [showEmojis, setShowEmojis] = useState(false)

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase()
    const base =
      folder === 'primary'
        ? conversations
        : folder === 'general'
          ? conversations.slice(1)
          : []
    if (!q) return base
    return base.filter(
      (c) =>
        c.participant.displayName.toLowerCase().includes(q) ||
        c.participant.username.toLowerCase().includes(q),
    )
  }, [conversations, search, folder])

  const activeConversation = conversations.find((c) => c.id === activeId) ?? null

  const selectConversation = (id: string) => {
    setActiveId(id)
    setMobileChatOpen(true)
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)),
    )
  }

  const handleSend = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed || !activeConversation || !user) return

    const newMessage = {
      id: `msg-${Date.now()}`,
      senderId: user.id,
      content: trimmed,
      timestamp: new Date().toISOString(),
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, messages: [...c.messages, newMessage] }
          : c,
      ),
    )
    setDraft('')
    setShowEmojis(false)
  }

  return (
    <AppLayout title="Messages" hideDesktopHeader>
      <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] lg:grid-cols-[360px_1fr] h-[calc(100dvh-8rem)] lg:h-dvh overflow-hidden">
        {/* Left Conversations Pane */}
        <div
          className={`border-r border-[var(--border-default)] bg-[var(--bg-primary)] flex flex-col h-full overflow-hidden ${
            mobileChatOpen ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Username + New Message */}
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <button
              type="button"
              onClick={() => setActiveId(null)}
              className="inline-flex items-center gap-1.5 text-base font-bold text-[var(--text-primary)] cursor-pointer"
            >
              <span>{user?.username ?? 'alex.rivera'}</span>
              <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" />
            </button>
            <IconButton
              icon={<SquarePen className="h-5 w-5" />}
              label="New message"
              onClick={() => {
                if (conversations[0]) selectConversation(conversations[0].id)
              }}
            />
          </div>

          {/* Primary / General / Requests Tabs */}
          <div className="grid grid-cols-3 border-b border-[var(--border-default)] px-2">
            {(['primary', 'general', 'requests'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFolder(tab)}
                className={[
                  'py-2.5 text-xs font-semibold capitalize transition-colors relative cursor-pointer',
                  folder === tab
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
                ].join(' ')}
              >
                {tab}
                {folder === tab && (
                  <span className="absolute bottom-0 inset-x-3 h-0.5 bg-[var(--text-primary)] rounded-full" />
                )}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="p-3.5">
            <SearchInput value={search} onChange={setSearch} placeholder="Search" />
          </div>

          {/* Notes Row */}
          <div className="px-4 pb-3 flex items-center gap-4 overflow-x-auto vc-scrollbar-hide shrink-0">
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className="relative pt-3">
                <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] shadow-xs">
                  Drop a vibe...
                </span>
                <Avatar src={user?.avatar} name={user?.displayName ?? 'You'} size="lg" />
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">Your note</span>
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto vc-scrollbar-hide">
            {filteredConversations.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
                No conversations in {folder}.
              </p>
            ) : (
              filteredConversations.map((conv) => {
                const lastMsg = conv.messages[conv.messages.length - 1]
                const isActive = conv.id === activeConversation?.id
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => selectConversation(conv.id)}
                    className={[
                      'w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer',
                      isActive ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]',
                    ].join(' ')}
                  >
                    <Avatar
                      src={conv.participant.avatar}
                      name={conv.participant.displayName}
                      size="lg"
                      status={conv.participant.isOnline ? 'online' : 'offline'}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {conv.participant.displayName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                        {lastMsg?.content ?? 'No messages yet'} ·{' '}
                        {lastMsg ? formatRelativeTime(lastMsg.timestamp) : ''}
                      </p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-violet)] shrink-0" />
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Right Chat Pane */}
        <div
          className={`flex flex-col h-full bg-[var(--bg-primary)] overflow-hidden ${
            mobileChatOpen ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[var(--text-primary)]/80 text-[var(--text-primary)]">
                <Send className="h-8 w-8 -ml-0.5 mt-0.5" />
              </div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">Your messages</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Send a message to start a chat.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (conversations[0]) selectConversation(conversations[0].id)
                }}
              >
                Send message
              </Button>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-3.5 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="md:hidden">
                    <IconButton
                      icon={<ArrowLeft className="h-4 w-4" />}
                      label="Back to conversations"
                      onClick={() => setMobileChatOpen(false)}
                    />
                  </div>
                  <Avatar
                    src={activeConversation.participant.avatar}
                    name={activeConversation.participant.displayName}
                    size="md"
                    status={activeConversation.participant.isOnline ? 'online' : 'offline'}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {activeConversation.participant.displayName}
                      </p>
                      {activeConversation.participant.verified && <VerifiedBadge />}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      @{activeConversation.participant.username}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <IconButton
                    icon={<Phone className="h-4 w-4" />}
                    label="Audio call"
                    onClick={() => showToast('Voice call simulated in demo', { variant: 'info' })}
                  />
                  <IconButton
                    icon={<Video className="h-4 w-4" />}
                    label="Video call"
                    onClick={() => showToast('Video call simulated in demo', { variant: 'info' })}
                  />
                  <IconButton
                    icon={<Info className="h-4 w-4" />}
                    label="Conversation info"
                    onClick={() => showToast('Chat details', { variant: 'info' })}
                  />
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto vc-scrollbar-hide p-5 space-y-3">
                {activeConversation.messages.map((msg) => {
                  const isMine = msg.senderId === user?.id
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMine && (
                        <Avatar
                          src={activeConversation.participant.avatar}
                          name={activeConversation.participant.displayName}
                          size="xs"
                        />
                      )}
                      <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={[
                            'max-w-[75vw] sm:max-w-md rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                            isMine
                              ? 'vc-gradient-bg text-white rounded-br-xs'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)] rounded-bl-xs',
                          ].join(' ')}
                        >
                          {msg.content}
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-[var(--text-muted)]">
                          {formatShortTime(msg.timestamp)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Bottom Pill Composer */}
              <div className="p-4 shrink-0">
                {showEmojis && (
                  <div className="mb-2 flex items-center gap-2 px-3">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setDraft((prev) => `${prev}${emoji}`)}
                        className="rounded-lg px-2 py-1 text-base hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-card)] px-3 py-1.5"
                >
                  <IconButton
                    icon={<Smile className="h-5 w-5" />}
                    label="Emoji"
                    size="sm"
                    active={showEmojis}
                    onClick={() => setShowEmojis((prev) => !prev)}
                  />
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Message..."
                    className="h-9 flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  {draft.trim() ? (
                    <button
                      type="submit"
                      className="px-3 text-xs font-semibold text-[var(--accent-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Send
                    </button>
                  ) : (
                    <div className="flex items-center gap-0.5">
                      <IconButton
                        icon={<Mic className="h-4 w-4" />}
                        label="Voice clip"
                        size="sm"
                        onClick={() => showToast('Voice note simulated in demo', { variant: 'info' })}
                      />
                      <IconButton
                        icon={<Image className="h-4 w-4" />}
                        label="Send photo"
                        size="sm"
                        onClick={() => showToast('Photo upload simulated in demo', { variant: 'info' })}
                      />
                      <IconButton
                        icon={<Heart className="h-4 w-4" />}
                        label="Send heart"
                        size="sm"
                        onClick={() => setDraft((prev) => `${prev}❤️`)}
                      />
                    </div>
                  )}
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
