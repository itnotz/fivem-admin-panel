import { reactive } from 'vue'
import axios from 'axios'

export const auth = reactive({
  user: null,
  loading: true,

  async init() {
    const token = localStorage.getItem('admin_token')
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
      try {
        const { data } = await axios.get('/api/auth/me')
        this.user = data.user
      } catch {
        localStorage.removeItem('admin_token')
        delete axios.defaults.headers.common['Authorization']
      }
    }
    this.loading = false
  },

  async login(username, password) {
    const { data } = await axios.post('/api/auth/login', { username, password })
    localStorage.setItem('admin_token', data.token)
    axios.defaults.headers.common['Authorization'] = `Bearer ${data.token}`
    this.user = data.user
    return data.user
  },

  logout() {
    localStorage.removeItem('admin_token')
    delete axios.defaults.headers.common['Authorization']
    this.user = null
  }
})