import {
  ArrowLeft,
  Flag,
  ImagePlus,
  MessageCircle,
  Send,
  SquarePen,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { IconButton } from '../../../components/ui/IconButton'
import { Modal } from '../../../components/ui/Modal'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Skeleton } from '../../../components/ui/Skeleton'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { formatRelativeTime, formatShortTime } from '../../../utils/formatDate'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import { searchService, type BackendSearchUser } from '../../search/services/searchService'
import {
  messagingService,
  type BackendConversation,
  type BackendMessage,
} from '../services/messagingService'

type MessageFolder = 'primary' | 'general' | 'requests'
const QUICK_EMOJIS = ['✨', '🔥', '💜', '🙌']

export function MessagesPage() {
  const { user, isAuthenticated } = useAuth()
  const { showToast } = useUI()

  const [conversations, setConversations] = useState<BackendConversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<BackendMessage[]>([])
  const [folder, setFolder] = useState<MessageFolder>('primary')
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [newChatOpen, setNewChatOpen] = useState(false)
  const [userQuery, setUserQuery] = useState('')
  const [foundUsers, setFoundUsers] = useState<BackendSearchUser[]>([])
  const [reportMessage, setReportMessage] = useState<BackendMessage | null>(null)

  const loadConversations = useCallback(async () => {
    if (!isAuthenticated) {
      setIsLoading(false)
      return
    }
    try {
      const res = await messagingService.getConversations({ folder, search })
      setConversations(res.results)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversations.')
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated, folder, search])

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      const res = await messagingService.getMessages(conversationId)
      setMessages([...res.results].reverse())
      void messagingService.markConversationRead(conversationId).catch(() => {})
    } catch {
      setMessages([])
    }
  }, [])

  useEffect(() => {
    void loadConversations()
  }, [loadConversations])

  useEffect(() => {
    if (activeId) {
      void loadMessages(activeId)
    }
  }, [activeId, loadMessages])

  // Documented REST polling (every 10s) when WebSockets are not active
  useEffect(() => {
    if (!isAuthenticated) return
    const timer = window.setInterval(() => {
      void loadConversations()
      if (activeId) {
        void loadMessages(activeId)
      }
    }, 10000)
    return () => window.clearInterval(timer)
  }, [isAuthenticated, activeId, loadConversations, loadMessages])

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  )

  const getConversationMeta = (conv: BackendConversation) => {
    if (conv.type === 'group') {
      return {
        name: conv.title || 'Group Chat',
        avatar: conv.avatar_url,
        online: false,
      }
    }
    const other = conv.members.find((m) => m.user.id !== user?.id)?.user ?? conv.members[0]?.user
    return {
      name: other?.display_name || other?.username || 'Conversation',
      avatar: other?.avatar_url,
      online: Boolean(other?.is_online),
    }
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeConversation || (!draft.trim() && attachmentFiles.length === 0)) return
    try {
      const sent = await messagingService.sendMessage(activeConversation.id, {
        content: draft.trim() || undefined,
        files: attachmentFiles,
      })
      setMessages((prev) => [...prev, sent])
      setDraft('')
      setAttachmentFiles([])
      void loadConversations()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', {
        variant: 'error',
      })
    }
  }

  const handleUserSearch = async (q: string) => {
    setUserQuery(q)
    if (!q.trim()) {
      setFoundUsers([])
      return
    }
    try {
      const res = await searchService.searchUsers(q)
      setFoundUsers(
        res.users.map((u) => ({
          id: u.id,
          username: u.username,
          display_name: u.displayName,
          avatar_url: u.avatar,
          followers_count: u.followersCount,
        })),
      )
    } catch {
      setFoundUsers([])
    }
  }

  if (!isAuthenticated) {
    return (
      <AppLayout title="Messages" hideDesktopHeader>
        <div className="p-8">
          <EmptyState
            icon={<MessageCircle className="h-6 w-6" />}
            title="Sign in to view messages"
            description="Direct and group messages are private to your account."
          />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Messages" hideDesktopHeader>
      <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] lg:grid-cols-[360px_1fr] h-[calc(100dvh-8rem)] lg:h-dvh overflow-hidden">
        <div
          className={`border-r border-[var(--border-default)] bg-[var(--bg-primary)] flex flex-col h-full overflow-hidden ${
            mobileChatOpen ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <span className="text-base font-bold text-[var(--text-primary)]">
              @{user?.username}
            </span>
            <IconButton
              icon={<SquarePen className="h-5 w-5" />}
              label="New message"
              onClick={() => setNewChatOpen(true)}
            />
          </div>

          <div className="px-4 pb-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search conversations" />
          </div>

          <div className="grid grid-cols-3 border-b border-[var(--border-default)] px-2">
            {(['primary', 'general', 'requests'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFolder(tab)}
                className={`py-2.5 text-xs font-semibold capitalize border-b-2 cursor-pointer transition-colors ${
                  folder === tab
                    ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-default)]/40">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : error ? (
              <div className="p-4">
                <ErrorState message={error} onRetry={() => void loadConversations()} />
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<MessageCircle className="h-5 w-5" />}
                  title="No conversations"
                  description="Start a direct or group conversation."
                />
              </div>
            ) : (
              conversations.map((conv) => {
                const meta = getConversationMeta(conv)
                const isSelected = conv.id === activeId
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveId(conv.id)
                      setMobileChatOpen(true)
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <Avatar
                      src={meta.avatar}
                      name={meta.name}
                      size="md"
                      status={meta.online ? 'online' : undefined}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {meta.name}
                        </span>
                        {conv.last_message_at && (
                          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                            {formatRelativeTime(conv.last_message_at)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {conv.last_message_preview || 'No messages yet'}
                      </p>
                    </div>
                    {conv.unread_count > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-violet)] px-1.5 text-[10px] font-bold text-white">
                        {conv.unread_count}
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>

        <div
          className={`flex flex-col h-full bg-[var(--bg-primary)] overflow-hidden ${
            mobileChatOpen ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activeConversation ? (
            <>
              <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 sm:px-6 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <IconButton
                    icon={<ArrowLeft className="h-4 w-4" />}
                    label="Back"
                    className="md:hidden"
                    onClick={() => setMobileChatOpen(false)}
                  />
                  <Avatar
                    src={getConversationMeta(activeConversation).avatar}
                    name={getConversationMeta(activeConversation).name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {getConversationMeta(activeConversation).name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Synced via REST polling (10s)
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3">
                {messages.map((msg) => {
                  const mine = msg.sender.id === user?.id
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-end gap-1.5 max-w-[78%]">
                        <div
                          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            mine
                              ? 'vc-gradient-bg text-white rounded-br-sm'
                              : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-default)] rounded-bl-sm'
                          }`}
                        >
                          {msg.is_deleted_for_everyone ? (
                            <span className="italic opacity-75">Message deleted</span>
                          ) : (
                            <>
                              {msg.content && <p>{msg.content}</p>}
                              {msg.attachments.map((att) => (
                                <a
                                  key={att.id}
                                  href={att.file_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1.5 block text-xs underline"
                                >
                                  {att.original_name}
                                </a>
                              ))}
                            </>
                          )}
                          <div
                            className={`mt-1 flex items-center gap-2 text-[10px] ${
                              mine ? 'text-white/75' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            <span>{formatShortTime(msg.created_at)}</span>
                            {msg.reactions.length > 0 && (
                              <span>{msg.reactions.map((r) => r.emoji).join(' ')}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-0.5">
                          {!mine && (
                            <IconButton
                              icon={<Flag className="h-3 w-3" />}
                              label="Report message"
                              size="sm"
                              onClick={() => setReportMessage(msg)}
                            />
                          )}
                          <IconButton
                            icon={<Trash2 className="h-3 w-3" />}
                            label="Delete for me"
                            size="sm"
                            onClick={() =>
                              void messagingService
                                .deleteMessageForSelf(msg.id)
                                .then(() =>
                                  setMessages((prev) => prev.filter((m) => m.id !== msg.id)),
                                )
                            }
                          />
                        </div>
                      </div>
                      {!mine && (
                        <div className="flex gap-1 mt-1">
                          {QUICK_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() =>
                                void messagingService
                                  .toggleReaction(msg.id, emoji)
                                  .then(() => loadMessages(activeConversation.id))
                              }
                              className="text-xs hover:scale-110 transition-transform cursor-pointer"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <form
                onSubmit={handleSend}
                className="border-t border-[var(--border-default)] p-3 sm:p-4 space-y-2"
              >
                {attachmentFiles.length > 0 && (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {attachmentFiles.length} attachment(s) ready
                  </p>
                )}
                <div className="flex items-center gap-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-default)] px-3 py-1.5">
                  <label className="cursor-pointer p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    <ImagePlus className="h-4 w-4" />
                    <input
                      type="file"
                      multiple
                      className="sr-only"
                      onChange={(e) => setAttachmentFiles(Array.from(e.target.files ?? []))}
                    />
                  </label>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Message..."
                    className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  <Button type="submit" size="sm" leftIcon={<Send className="h-3.5 w-3.5" />}>
                    Send
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                icon={<MessageCircle className="h-6 w-6" />}
                title="Your messages"
                description="Select a conversation or start a new one."
                actionLabel="New Message"
                onAction={() => setNewChatOpen(true)}
              />
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={newChatOpen} onClose={() => setNewChatOpen(false)} title="New Conversation">
        <div className="space-y-4">
          <SearchInput
            value={userQuery}
            onChange={(val) => void handleUserSearch(val)}
            placeholder="Search users to message..."
          />
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {foundUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={async () => {
                  const conv = await messagingService.createDirectConversation(u.id)
                  setNewChatOpen(false)
                  setActiveId(conv.id)
                  setMobileChatOpen(true)
                  void loadConversations()
                }}
                className="w-full flex items-center gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Avatar src={u.avatar_url} name={u.display_name || u.username} size="sm" />
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {u.display_name || u.username}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">@{u.username}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      <ReportDialog
        isOpen={Boolean(reportMessage)}
        onClose={() => setReportMessage(null)}
        targetType="message"
        targetId={reportMessage?.id ?? ''}
        targetLabel={reportMessage ? `message from @${reportMessage.sender.username}` : undefined}
      />
    </AppLayout>
  )
}
