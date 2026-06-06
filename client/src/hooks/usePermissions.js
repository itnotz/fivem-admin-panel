import { useQuery } from '@tanstack/react-query'
import api from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'

/**
 * Role permissions — ports context/usePerms.js + the 30s perm cache in main.js.
 * Returns { perms, roleDef, isLocked, canEdit, canDelete, pages, isLoading }.
 * A locked role (owner) can see/do everything.
 */
export function usePermissions() {
  const { user, isAuthed } = useAuth()
  const { data: perms, isLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: () => api.get('/permissions').then((r) => r.data),
    staleTime: 30_000,
    enabled: isAuthed,
  })

  const roleDef = (perms && user?.role && perms[user.role]) || null
  const isLocked = !!roleDef?.locked
  return {
    perms,
    roleDef,
    isLocked,
    canEdit: isLocked || !!roleDef?.canEdit,
    canDelete: isLocked || !!roleDef?.canDelete,
    pages: roleDef?.pages || [],
    // perms is "ready" once we have data OR there's no user to gate.
    isReady: !isAuthed || perms !== undefined,
    isLoading,
  }
}
