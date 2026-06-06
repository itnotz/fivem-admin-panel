import { ref, readonly } from 'vue'
import axios from 'axios'

const user = ref(JSON.parse(localStorage.getItem('admin_user') || 'null'))
let refreshTimer = null

// Fetch fresh user + token from DB — replaces stale JWT role
async function refreshUser() {
  if (!localStorage.getItem('admin_token')) return
  try {
    const { data } = await axios.get('/api/auth/me')
    // Server returns fresh token with current role
    if (data.token) {
      localStorage.setItem('admin_token', data.token)
      axios.defaults.headers.common['Authorization'] = `Bearer ${data.token}`
    }
    localStorage.setItem('admin_user', JSON.stringify(data.user))
    user.value = data.user
  } catch (e) {
    if (e.response?.status === 401 || e.response?.status === 403) {
      // Account deleted or disabled — force logout
      localStorage.removeItem('admin_token')
      localStorage.removeItem('admin_user')
      delete axios.defaults.headers.common['Authorization']
      user.value = null
      window.location.href = '/login'
    }
  }
}

function startRefresh() {
  if (!refreshTimer) refreshTimer = setInterval(refreshUser, 60_000)
}

function stopRefresh() {
  if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null }
}

// Initialise on module load — sets auth header and kicks off polling
const storedToken = localStorage.getItem('admin_token')
if (storedToken) {
  axios.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`
  if (!user.value) {
    // Fetch user if not cached (e.g. first load after token-only storage)
    refreshUser()
  }
  startRefresh()
}

export function useAuth() {
  async function login(username, password) {
    const { data } = await axios.post('/api/auth/login', { username, password })
    localStorage.setItem('admin_token', data.token)
    localStorage.setItem('admin_user', JSON.stringify(data.user))
    axios.defaults.headers.common['Authorization'] = `Bearer ${data.token}`
    user.value = data.user
    startRefresh()
    return data.user
  }

  function logout() {
    stopRefresh()
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_user')
    delete axios.defaults.headers.common['Authorization']
    user.value = null
  }

  function setToken(token, userData) {
    localStorage.setItem('admin_token', token)
    localStorage.setItem('admin_user', JSON.stringify(userData))
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
    user.value = userData
    startRefresh()
  }

  return { user: readonly(user), login, logout, setToken, refreshUser }
}
