import {
  ArrowLeft,
  Flag,
  ImagePlus,
  Lock,
  MessageCircle,
  Send,
  SquarePen,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AppLayout } from '../../../components/layout/AppLayout'
import { Avatar } from '../../../components/ui/Avatar'
import { Button } from '../../../components/ui/Button'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { IconButton } from '../../../components/ui/IconButton'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Skeleton } from '../../../components/ui/Skeleton'
import { useAuth } from '../../../context/AuthContext'
import { useUI } from '../../../context/UIContext'
import { formatRelativeTime, formatShortTime } from '../../../utils/formatDate'
import { ReportDialog } from '../../moderation/components/ReportDialog'
import { socialService } from '../../profile/services/profileService'
import { searchService, type BackendSearchUser } from '../../search/services/searchService'
import {
  messagingService,
  type BackendConversation,
  type BackendMessage,
} from '../services/messagingService'
import {
  clearLocalDeviceKey,
  computeSafetyNumber,
  decryptDirectMessage,
  encryptDirectMessage,
  fetchOwnServerKey,
  fetchPeerPublicKey,
  getLocalPublicKeyString,
  hasLocalDeviceKey,
  isE2EESupported,
  resetE2EEKeysWithPassword,
  syncE2EEKeysWithPassword,
} from '../utils/e2ee'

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
  const [followerContacts, setFollowerContacts] = useState<BackendSearchUser[]>([])
  const [reportMessage, setReportMessage] = useState<BackendMessage | null>(null)

  const [hasDeviceKey, setHasDeviceKey] = useState(false)
  const [isInitializingKeys, setIsInitializingKeys] = useState(true)
  const [peerKeyStatus, setPeerKeyStatus] = useState<'loading' | 'available' | 'unavailable'>('loading')
  const [needsUnlockPrompt, setNeedsUnlockPrompt] = useState(false)
  const [unlockModalOpen, setUnlockModalOpen] = useState(false)
  const [unlockPassword, setUnlockPassword] = useState('')
  const [unlockError, setUnlockError] = useState('')
  const [isUnlocking, setIsUnlocking] = useState(false)
  const [confirmKeyReset, setConfirmKeyReset] = useState(false)
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({})
  const [safetyNumber, setSafetyNumber] = useState<string | null>(null)
  const peerKeysRef = useRef<Record<string, string | null>>({})

  useEffect(() => {
    setDecryptedMap({})
    setMessages([])
    setActiveId(null)
    setSafetyNumber(null)
    peerKeysRef.current = {}
  }, [user?.id])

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

  const getPeerUserId = useCallback(
    (conv: BackendConversation | null): string | null => {
      if (!conv || conv.type !== 'direct') return null
      const other = conv.members.find((m) => m.user.id !== user?.id)?.user ?? conv.members[0]?.user
      return other?.id ?? null
    },
    [user?.id],
  )

  const getCachedPeerKey = useCallback(async (peerId: string): Promise<string | null> => {
    if (peerId in peerKeysRef.current) {
      return peerKeysRef.current[peerId]
    }
    const key = await Promise.resolve(fetchPeerPublicKey(peerId)).catch(() => null)
    peerKeysRef.current[peerId] = key
    return key
  }, [])

  const decryptMessageList = useCallback(
    async (convId: string, list: BackendMessage[]) => {
      if (!user?.id) return
      const conv = conversations.find((c) => c.id === convId) ?? null
      const peerId = getPeerUserId(conv)
      if (!peerId) return
      const peerKey = await getCachedPeerKey(peerId)
      if (!peerKey) return

      const updates: Record<string, string> = {}
      await Promise.all(
        list.map(async (m) => {
          if (m.is_encrypted && m.encryption_iv && m.content) {
            const recipientId = m.sender.id === user.id ? peerId : user.id
            const plain = await decryptDirectMessage(user.id, peerKey, m.content, m.encryption_iv, {
              conversationId: convId,
              senderId: m.sender.id,
              recipientId,
            })
            if (plain !== null) {
              updates[m.id] = plain
            }
          }
        }),
      )
      if (Object.keys(updates).length > 0) {
        setDecryptedMap((prev) => ({ ...prev, ...updates }))
      }
    },
    [user?.id, conversations, getPeerUserId, getCachedPeerKey],
  )

  const loadMessages = useCallback(
    async (conversationId: string) => {
      try {
        const res = await messagingService.getMessages(conversationId)
        const ordered = [...(res?.results ?? [])].reverse()
        setMessages(ordered)
        void decryptMessageList(conversationId, ordered)
        void messagingService.markConversationRead(conversationId).catch(() => {})
      } catch {
        setMessages([])
      }
    },
    [decryptMessageList],
  )

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setIsInitializingKeys(false)
      setHasDeviceKey(false)
      return
    }
    let cancelled = false
    setIsInitializingKeys(true)
    void Promise.all([
      hasLocalDeviceKey(user.id),
      Promise.resolve(fetchOwnServerKey()).catch(() => null),
    ])
      .then(([localOk, serverBundle]) => {
        if (cancelled) return
        setHasDeviceKey(localOk)
        if (!localOk && serverBundle) {
          setNeedsUnlockPrompt(true)
          setUnlockModalOpen(true)
        }
      })
      .finally(() => {
        if (!cancelled) setIsInitializingKeys(false)
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, user?.id])

  useEffect(() => {
    const conv = conversations.find((c) => c.id === activeId) ?? null
    const peerId = getPeerUserId(conv)
    if (!conv || conv.type !== 'direct' || !peerId) {
      setPeerKeyStatus('unavailable')
      setSafetyNumber(null)
      return
    }
    let cancelled = false
    setPeerKeyStatus('loading')
    void getCachedPeerKey(peerId)
      .then((peerPub) => {
        if (cancelled) return
        setPeerKeyStatus(peerPub ? 'available' : 'unavailable')
        if (!peerPub || !user?.id || !hasDeviceKey) {
          setSafetyNumber(null)
          return
        }
        return getLocalPublicKeyString(user.id).then((myPub) =>
          myPub ? computeSafetyNumber(myPub, peerPub) : null,
        )
      })
      .then((sn) => {
        if (!cancelled && typeof sn !== 'undefined') setSafetyNumber(sn)
      })
      .catch(() => {
        if (!cancelled) {
          setPeerKeyStatus('unavailable')
          setSafetyNumber(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [activeId, conversations, user?.id, hasDeviceKey, getPeerUserId, getCachedPeerKey])

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return
    let cancelled = false
    void Promise.all([
      Promise.resolve(socialService.getFollowers(user.id, 1)).catch(() => null),
      Promise.resolve(socialService.getFollowing(user.id, 1)).catch(() => null),
    ]).then(([followersRes, followingRes]) => {
      if (cancelled) return
      const seen = new Set<string>()
      const merged: BackendSearchUser[] = []
      const entries = [
        ...(followingRes?.results ?? []).map((r) => r.user),
        ...(followersRes?.results ?? []).map((r) => r.user),
      ]
      for (const u of entries) {
        if (!u || u.id === user.id || seen.has(u.id)) continue
        seen.add(u.id)
        merged.push({
          id: u.id,
          username: u.username,
          display_name: u.display_name,
          avatar_url: u.avatar_url,
          is_verified: u.is_verified,
          role_title: u.role_title,
          followers_count: u.followers_count,
        })
      }
      setFollowerContacts(merged)
    })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, user?.id])

  useEffect(() => {
    void loadConversations()
  }, [loadConversations])

  useEffect(() => {
    if (activeId) {
      void loadMessages(activeId)
    }
  }, [activeId, loadMessages])

  // Faster REST polling (3s when a chat is open, 10s otherwise)
  useEffect(() => {
    if (!isAuthenticated) return
    const timer = window.setInterval(() => {
      void loadConversations()
      if (activeId) {
        void loadMessages(activeId)
      }
    }, activeId ? 3000 : 10000)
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

  const e2eeSupported = isE2EESupported()
  const directEncryptionState = useMemo(() => {
    if (!activeConversation) return 'none' as const
    if (activeConversation.type === 'group') return 'group_not_e2ee' as const
    if (!e2eeSupported) return 'unavailable' as const
    if (isInitializingKeys) return 'initializing' as const
    if (!hasDeviceKey) return 'locked' as const
    if (peerKeyStatus === 'loading') return 'checking' as const
    if (peerKeyStatus === 'unavailable') return 'peer_unavailable' as const
    return 'encrypted' as const
  }, [activeConversation, e2eeSupported, isInitializingKeys, hasDeviceKey, peerKeyStatus])

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeConversation || (!draft.trim() && attachmentFiles.length === 0)) return
    try {
      const plaintext = draft.trim()
      let sendContent: string | undefined = plaintext || undefined
      let isEncrypted = false
      let encryptionIv = ''

      const peerId = getPeerUserId(activeConversation)
      const isDirect = activeConversation.type === 'direct'

      if (isDirect && plaintext) {
        if (!e2eeSupported) {
          showToast('Encryption unavailable in this browser. Direct message was not sent.', {
            variant: 'error',
          })
          return
        }
        if (isInitializingKeys || peerKeyStatus === 'loading') {
          showToast('Encryption keys are still initializing. Please wait a moment.', {
            variant: 'info',
          })
          return
        }
        if (!user?.id || !hasDeviceKey) {
          setUnlockModalOpen(true)
          showToast('Encryption key locked. Unlock with your password before sending.', {
            variant: 'error',
          })
          return
        }
        const peerKey = peerId ? await getCachedPeerKey(peerId) : null
        if (!peerKey || !peerId) {
          showToast(
            'Recipient encryption key unavailable. Direct message was not sent.',
            { variant: 'error' },
          )
          return
        }
        const encrypted = await encryptDirectMessage(user.id, peerKey, plaintext, {
          conversationId: activeConversation.id,
          recipientId: peerId,
        })
        if (!encrypted) {
          showToast('Encryption failed. Direct message was not sent.', { variant: 'error' })
          return
        }
        sendContent = encrypted.content
        isEncrypted = true
        encryptionIv = encrypted.encryption_iv
      }

      const sent = await messagingService.sendMessage(activeConversation.id, {
        content: sendContent,
        files: attachmentFiles,
        ...(isEncrypted ? { is_encrypted: true, encryption_iv: encryptionIv } : {}),
      })
      if (isEncrypted && plaintext) {
        setDecryptedMap((prev) => ({ ...prev, [sent.id]: plaintext }))
      }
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

  const handleUnlockKeys = async (e: FormEvent) => {
    e.preventDefault()
    if (!user?.id || !unlockPassword) return
    setUnlockError('')
    setIsUnlocking(true)
    try {
      await syncE2EEKeysWithPassword(user.id, unlockPassword)
      setHasDeviceKey(true)
      setNeedsUnlockPrompt(false)
      setUnlockModalOpen(false)
      setUnlockPassword('')
      setConfirmKeyReset(false)
      showToast('Encrypted messages unlocked on this device!', { variant: 'success' })
      if (activeId) {
        void loadMessages(activeId)
      }
    } catch (err) {
      const isWrongPassword =
        typeof DOMException !== 'undefined' &&
        err instanceof DOMException &&
        err.name === 'OperationError'
      setUnlockError(
        isWrongPassword
          ? 'Incorrect password. If you reset your account password recently, enter your previous password or reset your encryption key below.'
          : err instanceof Error && err.message
            ? err.message
            : 'Unable to unlock encryption keys. Please try again.',
      )
    } finally {
      setIsUnlocking(false)
    }
  }

  const handleResetEncryptionKey = async () => {
    if (!user?.id || !unlockPassword) {
      setUnlockError('Enter your current account password above to protect the new encryption key.')
      return
    }
    setUnlockError('')
    setIsUnlocking(true)
    try {
      await resetE2EEKeysWithPassword(user.id, unlockPassword)
      setHasDeviceKey(true)
      setNeedsUnlockPrompt(false)
      setUnlockModalOpen(false)
      setUnlockPassword('')
      setConfirmKeyReset(false)
      showToast('New encryption key created for future messages.', { variant: 'success' })
      if (activeId) {
        void loadMessages(activeId)
      }
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Unable to reset encryption key.')
    } finally {
      setIsUnlocking(false)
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
                    <p className="flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                      {directEncryptionState === 'encrypted' ? (
                        <>
                          <Lock className="h-3 w-3 text-[var(--accent-secondary)]" />
                          <span>End-to-end encrypted · Synced via REST polling</span>
                        </>
                      ) : directEncryptionState === 'unavailable' ? (
                        <span>Encryption unavailable · Synced via REST polling</span>
                      ) : directEncryptionState === 'locked' ? (
                        <span>Encryption key locked · Synced via REST polling</span>
                      ) : directEncryptionState === 'peer_unavailable' ? (
                        <span>Recipient encryption key unavailable · Synced via REST polling</span>
                      ) : directEncryptionState === 'group_not_e2ee' ? (
                        <span>Group chat not end-to-end encrypted · Synced via REST polling</span>
                      ) : (
                        <span>Checking encryption status... · Synced via REST polling</span>
                      )}
                    </p>
                  </div>
                </div>
                {needsUnlockPrompt ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Lock className="h-3.5 w-3.5" />}
                    onClick={() => setUnlockModalOpen(true)}
                  >
                    Unlock History
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    {safetyNumber && (
                      <span
                        title={`E2EE Safety Number: ${safetyNumber}`}
                        className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[10px] font-mono text-[var(--text-secondary)]"
                      >
                        <Lock className="h-2.5 w-2.5 text-[var(--accent-secondary)]" />
                        {safetyNumber.slice(0, 9)}
                      </span>
                    )}
                    {hasDeviceKey && user?.id && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await clearLocalDeviceKey(user.id)
                          setHasDeviceKey(false)
                          setNeedsUnlockPrompt(true)
                          setDecryptedMap({})
                          setSafetyNumber(null)
                          showToast('Device encryption key cleared', { variant: 'info' })
                        }}
                      >
                        Lock Device
                      </Button>
                    )}
                  </div>
                )}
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
                              {msg.content && (
                                <p>
                                  {msg.is_encrypted
                                    ? decryptedMap[msg.id] ??
                                      '🔒 Encrypted message (unlock with your password to view)'
                                    : msg.content}
                                </p>
                              )}
                              {!msg.is_encrypted && activeConversation.type === 'direct' && (
                                <span className="mt-1 block text-[9px] opacity-70">
                                  Legacy unencrypted message
                                </span>
                              )}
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
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                    <span>
                      {attachmentFiles.length} attachment(s) ready — attachments are uploaded over
                      HTTPS and are not end-to-end encrypted.
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachmentFiles([])}
                      className="font-medium text-[var(--accent-secondary)] hover:underline cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  </div>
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

      <Modal isOpen={newChatOpen} onClose={() => setNewChatOpen(false)} title="New Message">
        <div className="space-y-4">
          <SearchInput
            value={userQuery}
            onChange={(val) => void handleUserSearch(val)}
            placeholder="Search followers or users..."
          />
          {!userQuery.trim() && followerContacts.length > 0 && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Followers &amp; Following
            </p>
          )}
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(userQuery.trim() ? foundUsers : followerContacts).length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                {userQuery.trim()
                  ? 'No matching users found.'
                  : 'Follow creators or search a username to start messaging.'}
              </p>
            ) : (
              (userQuery.trim() ? foundUsers : followerContacts).map((u) => (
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
              ))
            )}
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={unlockModalOpen}
        onClose={() => setUnlockModalOpen(false)}
        title="New Device Detected"
      >
        <form onSubmit={handleUnlockKeys} className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Enter your account password once to unlock your end-to-end encrypted message history on
            this device. Same-device logins won&apos;t ask again.
          </p>
          {unlockError && (
            <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-xs text-[var(--color-danger)]">
              {unlockError}
            </div>
          )}
          <Input
            label="Account Password"
            type="password"
            value={unlockPassword}
            onChange={(e) => setUnlockPassword(e.target.value)}
            placeholder="Enter your password"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!confirmKeyReset ? (
              <button
                type="button"
                onClick={() => setConfirmKeyReset(true)}
                className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline"
              >
                Forgot old key password?
              </button>
            ) : (
              <div className="w-full rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
                <p className="text-[11px] text-amber-200 leading-relaxed">
                  Resetting your encryption key creates a new key protected by the password entered
                  above. <strong>Old encrypted messages cannot be decrypted</strong> with the new key.
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmKeyReset(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    isLoading={isUnlocking}
                    onClick={handleResetEncryptionKey}
                  >
                    Confirm Reset Key
                  </Button>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 ml-auto">
              <Button type="button" variant="secondary" onClick={() => setUnlockModalOpen(false)}>
                Later
              </Button>
              <Button type="submit" variant="gradient" isLoading={isUnlocking}>
                Unlock Messages
              </Button>
            </div>
          </div>
        </form>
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
