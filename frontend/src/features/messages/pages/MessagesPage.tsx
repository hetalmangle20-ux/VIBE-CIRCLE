import { ArrowLeft, Image, Paperclip, Send, Smile } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { PageContainer } from '../../../components/layout/PageContainer'
import { VerifiedBadge } from '../../../components/shared/VerifiedBadge'
import { Avatar } from '../../../components/ui/Avatar'
import { Card } from '../../../components/ui/Card'
import { IconButton } from '../../../components/ui/IconButton'
import { SearchInput } from '../../../components/ui/SearchInput'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { formatRelativeTime, formatShortTime } from '../../../utils/formatDate'
import { MOCK_CONVERSATIONS } from '../data/mockMessages'
import type { Conversation } from '../types/message.types'

const QUICK_EMOJIS = ['✨', '🔥', '💜', '🙌', '🎧']

export function MessagesPage() {
  const { user } = useAuth()
  const { showToast } = useUI()
  const [conversations, setConversations] = useState<Conversation[]>(MOCK_CONVERSATIONS)
  const [activeId, setActiveId] = useState<string>(MOCK_CONVERSATIONS[0].id)
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [showEmojis, setShowEmojis] = useState(false)

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter(
      (c) =>
        c.participant.displayName.toLowerCase().includes(q) ||
        c.participant.username.toLowerCase().includes(q),
    )
  }, [conversations, search])

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? conversations[0]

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
    <AppLayout title="Messages">
      <PageContainer maxWidth="wide">
        <Card padding="none" className="grid grid-cols-1 md:grid-cols-[320px_1fr] h-[calc(100dvh-10.5rem)] min-h-[520px] overflow-hidden">
          {/* Conversation List */}
          <div
            className={`border-r border-[var(--border-default)] flex flex-col ${
              mobileChatOpen ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-3.5 border-b border-[var(--border-default)]">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search messages..."
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {filteredConversations.map((conv) => {
                const lastMsg = conv.messages[conv.messages.length - 1]
                const isActive = conv.id === activeConversation?.id
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => selectConversation(conv.id)}
                    className={[
                      'w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer',
                      isActive
                        ? 'bg-[var(--accent-violet-soft)]'
                        : 'hover:bg-[var(--bg-hover)]',
                    ].join(' ')}
                  >
                    <Avatar
                      src={conv.participant.avatar}
                      name={conv.participant.displayName}
                      size="md"
                      status={conv.participant.isOnline ? 'online' : 'offline'}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {conv.participant.displayName}
                        </span>
                        {lastMsg && (
                          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                            {formatRelativeTime(lastMsg.timestamp)}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-[var(--text-secondary)]">
                          {lastMsg?.content ?? 'No messages yet'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-pink)] px-1.5 text-[10px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Active Chat Window */}
          {activeConversation && (
            <div
              className={`flex flex-col h-full ${
                mobileChatOpen ? 'flex' : 'hidden md:flex'
              }`}
            >
              {/* Chat Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-default)] px-4 py-3">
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
                      {activeConversation.participant.isOnline ? 'Active now' : 'Offline'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {activeConversation.messages.map((msg) => {
                  const isMine = msg.senderId === user?.id
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={[
                          'max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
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
                  )
                })}
              </div>

              {/* Composer */}
              <div className="border-t border-[var(--border-default)] p-3 space-y-2">
                {showEmojis && (
                  <div className="flex items-center gap-2 px-2">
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

                <form onSubmit={handleSend} className="flex items-center gap-2">
                  <IconButton
                    icon={<Paperclip className="h-4 w-4" />}
                    label="Attach file"
                    onClick={() =>
                      showToast('Attachment picker is simulated in demo mode', { variant: 'info' })
                    }
                  />
                  <IconButton
                    icon={<Image className="h-4 w-4" />}
                    label="Send image"
                    onClick={() =>
                      showToast('Image picker is simulated in demo mode', { variant: 'info' })
                    }
                  />
                  <IconButton
                    icon={<Smile className="h-4 w-4" />}
                    label="Toggle emoji bar"
                    active={showEmojis}
                    onClick={() => setShowEmojis((prev) => !prev)}
                  />
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    className="h-10 flex-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-violet)]"
                  />
                  <IconButton
                    type="submit"
                    icon={<Send className="h-4 w-4" />}
                    label="Send message"
                    variant="primary"
                    disabled={!draft.trim()}
                  />
                </form>
              </div>
            </div>
          )}
        </Card>
      </PageContainer>
    </AppLayout>
  )
}
