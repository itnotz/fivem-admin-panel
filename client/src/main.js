import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import axios from 'axios'
import App from './App.vue'
import './style.css'

import Login from './pages/Login.vue'
import Players from './pages/Players.vue'
import PlayerProfile from './pages/PlayerProfile.vue'
import Vehicles from './pages/Vehicles.vue'
import Jobs from './pages/Jobs.vue'
import Housing from './pages/Housing.vue'
import Staff from './pages/Staff.vue'
import Logs from './pages/Logs.vue'
import Inventory from './pages/Inventory.vue'
import Billing from './pages/Billing.vue'
import FlaggedPlayers from './pages/FlaggedPlayers.vue'

const token = localStorage.getItem('admin_token')
if (token) axios.defaults.headers.common['Authorization'] = `Bearer ${token}`

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: Login, meta: { public: true } },
    { path: '/', redirect: '/players' },
    { path: '/players', component: Players },
    { path: '/players/:identifier', component: PlayerProfile },
    { path: '/vehicles', component: Vehicles },
    { path: '/jobs', component: Jobs },
    { path: '/housing', component: Housing },
    { path: '/inventory', component: Inventory },
    { path: '/billing', component: Billing },
    { path: '/flagged', component: FlaggedPlayers },
    { path: '/staff', component: Staff, meta: { managementOnly: true } },
    { path: '/logs', component: Logs, meta: { managementOnly: true } },
    { path: '/:pathMatch(.*)*', redirect: '/players' }
  ]
})

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('admin_token')
  const user = JSON.parse(localStorage.getItem('admin_user') || 'null')
  if (!to.meta.public && !token) return next('/login')
  if (to.path === '/login' && token) return next('/players')
  if (to.meta.managementOnly && user?.role !== 'management') return next('/players')
  next()
})

const app = createApp(App)
app.use(router)
app.mount('#app')
