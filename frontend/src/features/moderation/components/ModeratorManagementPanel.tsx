import { Shield, ShieldMinus, ShieldPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { ConfirmationDialog } from '../../../components/ui/ConfirmationDialog'
import { EmptyState } from '../../../components/ui/EmptyState'
import { ErrorState } from '../../../components/ui/ErrorState'
import { Pagination } from '../../../components/ui/Pagination'
import { SearchInput } from '../../../components/ui/SearchInput'
import { Skeleton } from '../../../components/ui/Skeleton'
import { useUI } from '../../../context/UIContext'
import { getErrorMessage, useModeratorsManagement } from '../hooks/useModeration'
import { moderationService, type SearchUserItem } from '../services/moderationService'

export function ModeratorManagementPanel({ enabled = true }: { enabled?: boolean }) {
  const { showToast } = useUI()
  const {
    moderators,
    pagination,
    setPage,
    search,
    setSearch,
    isLoading,
    error,
    refresh,
    updateRole,
  } = useModeratorsManagement(enabled)

  const [userQuery, setUserQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchUserItem[]>([])
  const [searching, setSearching] = useState(false)
  const [pendingChange, setPendingChange] = useState<{
    id: string
    username: string
    grant: boolean
  } | null>(null)

  const handleUserSearch = async (e: FormEvent) => {
    e.preventDefault()
    if (!userQuery.trim()) return
    setSearching(true)
    try {
      const res = await moderationService.searchUsers(userQuery.trim())
      setSearchResults(res.results)
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to search users.'), { variant: 'error' })
    } finally {
      setSearching(false)
    }
  }

  const handleConfirmRoleChange = async () => {
    if (!pendingChange) return
    try {
      await updateRole(pendingChange.id, pendingChange.grant)
      showToast(
        pendingChange.grant
          ? `Granted moderator role to @${pendingChange.username}`
          : `Revoked moderator role from @${pendingChange.username}`,
        { variant: 'success' },
      )
      setSearchResults((prev) =>
        prev.map((u) => (u.id === pendingChange.id ? { ...u, is_staff: pendingChange.grant } : u)),
      )
      setPendingChange(null)
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to update moderator role.'), { variant: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      {/* Grant moderator role via user search */}
      <Card padding="lg" className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Assign Moderator Role
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Search platform accounts to grant or revoke moderator access. SuperAdmin privileges cannot be assigned here.
          </p>
        </div>

        <form onSubmit={handleUserSearch} className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1">
            <SearchInput
              placeholder="Search users by username or display name..."
              value={userQuery}
              onChange={(value) => setUserQuery(value)}
            />
          </div>
          <Button type="submit" size="md" isLoading={searching}>
            Search Users
          </Button>
        </form>

        {searchResults.length > 0 && (
          <div className="space-y-2 pt-2">
            {searchResults.map((u) => {
              const isMod = Boolean(u.is_staff)
              const isSuper = Boolean(u.is_superuser)
              return (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {u.display_name || u.username}{' '}
                      <span className="font-normal text-[var(--text-muted)]">@{u.username}</span>
                    </p>
                  </div>
                  {isSuper ? (
                    <Badge variant="violet">SuperAdmin</Badge>
                  ) : (
                    <Button
                      variant={isMod ? 'danger' : 'secondary'}
                      size="sm"
                      leftIcon={
                        isMod ? (
                          <ShieldMinus className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldPlus className="h-3.5 w-3.5" />
                        )
                      }
                      onClick={() =>
                        setPendingChange({ id: u.id, username: u.username, grant: !isMod })
                      }
                    >
                      {isMod ? 'Revoke Moderator' : 'Grant Moderator'}
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* Current Moderators & SuperAdmins */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Current Moderators
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Active staff moderators and SuperAdmins.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <SearchInput
              placeholder="Filter moderators..."
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(1)
              }}
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : error ? (
          <ErrorState title="Could not load moderators" message={error} onRetry={refresh} />
        ) : moderators.length === 0 ? (
          <EmptyState
            icon={<Shield className="h-5 w-5" />}
            title="No moderators found"
            description="No accounts match the current moderator filter."
          />
        ) : (
          <div className="space-y-2">
            {moderators.map((mod) => (
              <div
                key={mod.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {mod.display_name || mod.username}
                    </span>
                    <span className="text-[var(--text-muted)]">@{mod.username}</span>
                    {mod.is_superuser ? (
                      <Badge variant="violet">SuperAdmin</Badge>
                    ) : (
                      <Badge variant="success">Moderator</Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">{mod.email}</p>
                </div>

                {!mod.is_superuser && (
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<ShieldMinus className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setPendingChange({ id: mod.id, username: mod.username, grant: false })
                    }
                  >
                    Revoke Moderator
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {pagination && (
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.total_pages}
            onPageChange={setPage}
          />
        )}
      </Card>

      <ConfirmationDialog
        isOpen={Boolean(pendingChange)}
        onClose={() => setPendingChange(null)}
        onConfirm={handleConfirmRoleChange}
        variant={pendingChange?.grant ? 'primary' : 'danger'}
        title={
          pendingChange?.grant
            ? `Grant moderator role to @${pendingChange.username}?`
            : `Revoke moderator role from @${pendingChange?.username}?`
        }
        description={
          pendingChange?.grant
            ? 'This user will gain access to the moderation queue and enforcement tools.'
            : 'This user will immediately lose access to moderator endpoints and tools.'
        }
        confirmLabel={pendingChange?.grant ? 'Grant Role' : 'Revoke Role'}
      />
    </div>
  )
}
