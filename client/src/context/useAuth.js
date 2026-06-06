import { ref, readonly } from 'vue'
import axios from 'axios'

const user = ref(JSON.parse(localStorage.getItem('admin_user') || 'null'))

// If token exists but no cached user (e.g. logged in before auth fix), fetch from API
if (!user.value && localStorage.getItem('admin_token')) {
  axios.get('/api/auth/me').then(({ data }) => {
    user.value = data.user
    localStorage.setItem('admin_user', JSON.stringify(data.user))
  }).catch(() => {
    localStorage.removeItem('admin_token')
    delete axios.defaults.headers.common['Authorization']
  })
}

export function useAuth() {
  async function login(username, password) {
    const { data } = await axios.post('/api/auth/login', { username, password })
    localStorage.setItem('admin_token', data.token)
    localStorage.setItem('admin_user', JSON.stringify(data.user))
    axios.defaults.headers.common['Authorization'] = `Bearer ${data.token}`
    user.value = data.user
    return data.user
  }
  function logout() {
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
  }
  return { user: readonly(user), login, logout, setToken }
}
