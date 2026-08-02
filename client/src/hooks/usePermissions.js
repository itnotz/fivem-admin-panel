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
  const pages = roleDef?.pages || []
  const pagesWrite = roleDef?.pagesWrite

  /**
   * May this role write to `page`?
   *
   * Mirrors hasPageWrite in server/middleware.js. `canEdit` is global and
   * cannot express "read characters, write flags", so a role may carry a
   * pagesWrite list instead. Roles without one fall back to global canEdit,
   * keeping older definitions working unchanged.
   */
  const canWritePage = (page) => {
    if (isLocked) return true
    if (!pages.includes(page)) return false
    if (Array.isArray(pagesWrite)) return pagesWrite.includes(page)
    return !!roleDef?.canEdit
  }

  return {
    perms,
    roleDef,
    isLocked,
    canEdit: isLocked || !!roleDef?.canEdit,
    canDelete: isLocked || !!roleDef?.canDelete,
    canWritePage,
    pages,
    pagesWrite: pagesWrite || null,
    // perms is "ready" once we have data OR there's no user to gate.
    isReady: !isAuthed || perms !== undefined,
    isLoading,
  }
}
