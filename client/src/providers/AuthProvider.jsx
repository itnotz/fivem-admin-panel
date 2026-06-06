import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import api, { TOKEN_KEY, USER_KEY, onUnauthorized } from '../lib/api.js'

/**
 * Auth state — drop-in parity with context/useAuth.js:
 *  - localStorage keys admin_token + admin_user (unchanged)
 *  - 60s GET /api/auth/me poll that PERSISTS the rotated token (live-role mechanism)
 *  - setToken() for the Discord OAuth redirect branch
 *  - hard logout on 401/403 (via the axios interceptor → onUnauthorized)
 */
const AuthContext = createContext(null)

function readUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null') } catch { return null }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser)
  const [isLoading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY))
  const timerRef = useRef(null)

  const stopPoll = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
  }, [])

  const clearAuth = useCallback(() => {
    stopPoll()
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setUser(null)
  }, [stopPoll])

  // Fetch fresh user + rotated token; replaces a stale JWT role.
  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    try {
      const { data } = await api.get('/auth/me')
      if (data.token) localStorage.setItem(TOKEN_KEY, data.token)
      localStorage.setItem(USER_KEY, JSON.stringify(data.user))
      setUser(data.user)
    } catch (e) {
      const status = e?.response?.status
      if (status === 401 || status === 403) clearAuth()
    } finally {
      setLoading(false)
    }
  }, [clearAuth])

  const startPoll = useCallback(() => {
    if (timerRef.current) return
    timerRef.current = setInterval(refreshUser, 60_000)
  }, [refreshUser])

  const login = useCallback(async (username, password) => {
    const { data } = await api.post('/auth/login', { username, password })
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    setUser(data.user)
    startPoll()
    return data.user
  }, [startPoll])

  const setToken = useCallback((token, userData) => {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(userData))
    setUser(userData)
    startPoll()
  }, [startPoll])

  const logout = useCallback(() => { clearAuth() }, [clearAuth])

  // On mount: hydrate from /me if a token exists, then poll.
  useEffect(() => {
    if (localStorage.getItem(TOKEN_KEY)) {
      refreshUser()
      startPoll()
    } else {
      setLoading(false)
    }
    return stopPoll
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The axios interceptor fires this on any 401/403 → reflect in React state.
  useEffect(() => onUnauthorized(() => { stopPoll(); setUser(null) }), [stopPoll])

  const value = { user, isLoading, isAuthed: !!user, login, logout, setToken, refreshUser }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
