import axios from 'axios'

/**
 * Single axios instance for the whole app.
 * - Request interceptor attaches the Bearer token from localStorage on every
 *   request (survives the 12h token rotation done by GET /api/auth/me).
 * - Response interceptor centralises 401/403 handling: clear auth + notify
 *   listeners (AuthProvider redirects to /login). Backend + endpoints unchanged.
 */
export const TOKEN_KEY = 'admin_token'
export const USER_KEY = 'admin_user'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Subscribers notified on hard auth failure (AuthProvider hooks in here).
const unauthorizedListeners = new Set()
export function onUnauthorized(fn) {
  unauthorizedListeners.add(fn)
  return () => unauthorizedListeners.delete(fn)
}

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error?.response?.status
    const url = error?.config?.url || ''
    // Don't trigger global logout on the login attempt itself.
    const isLoginCall = url.includes('/auth/login')
    if ((status === 401 || status === 403) && !isLoginCall) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      unauthorizedListeners.forEach((fn) => {
        try { fn(status) } catch { /* noop */ }
      })
    }
    return Promise.reject(error)
  }
)

/** Pull a human-readable message out of an axios error. */
export function errMsg(error, fallback = 'Something went wrong') {
  return error?.response?.data?.error || error?.message || fallback
}

export default api
