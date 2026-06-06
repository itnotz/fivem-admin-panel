import { Navigate } from 'react-router-dom'
import { useAuth } from '../providers/AuthProvider.jsx'
import { usePermissions } from '../hooks/usePermissions.js'
import { firstAllowedPath } from '../lib/pageRegistry.js'
import FullScreenLoader from '../components/shell/FullScreenLoader.jsx'

/** Gate: must be signed in. Ports main.js `if (!public && !token) → /login`. */
export function RequireAuth({ children }) {
  const { isAuthed, isLoading } = useAuth()
  if (isLoading) return <FullScreenLoader />
  if (!isAuthed) return <Navigate to="/login" replace />
  return children
}

/**
 * Gate: role must be allowed to see `page` (null = ungated).
 * Ports main.js page-permission check; redirects to the role's first allowed page.
 * Critical: waits for perms+user before deciding (avoids deep-link misroute).
 */
export function RequirePage({ page, children }) {
  const { isAuthed, isLoading } = useAuth()
  const { roleDef, isReady } = usePermissions()
  if (isLoading || (isAuthed && !isReady)) return <FullScreenLoader />
  if (!isAuthed) return <Navigate to="/login" replace />
  if (!page) return children // ungated (dashboard, settings)
  if (!roleDef) return <Navigate to="/login" replace />
  if (!roleDef.locked && !(roleDef.pages || []).includes(page)) {
    return <Navigate to={firstAllowedPath(roleDef)} replace />
  }
  return children
}

/** On /login: if already authed, bounce to the first allowed page. Ports main.js. */
export function RedirectIfAuthed({ children }) {
  const { isAuthed, isLoading } = useAuth()
  const { roleDef, isReady } = usePermissions()
  if (isLoading) return <FullScreenLoader />
  if (isAuthed) {
    if (!isReady) return <FullScreenLoader />
    return <Navigate to={firstAllowedPath(roleDef)} replace />
  }
  return children
}
