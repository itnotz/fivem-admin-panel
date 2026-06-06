import { createRouter, createWebHistory } from 'vue-router'
import { auth } from './context/auth.js'

import Login from './pages/Login.vue'
import Dashboard from './pages/Dashboard.vue'
import Players from './pages/Players.vue'
import PlayerProfile from './pages/PlayerProfile.vue'
import Vehicles from './pages/Vehicles.vue'
import Jobs from './pages/Jobs.vue'
import Staff from './pages/Staff.vue'
import Housing from './pages/Housing.vue'
import Inventory from './pages/Inventory.vue'
import Billing from './pages/Billing.vue'

const routes = [
  { path: '/login', component: Login, meta: { public: true } },
  { path: '/', component: Dashboard },
  { path: '/players', component: Players },
  { path: '/players/:identifier', component: PlayerProfile, meta: { hideTopbar: true } },
  { path: '/vehicles', component: Vehicles },
  { path: '/housing', component: Housing },
  { path: '/inventory', component: Inventory },
  { path: '/billing', component: Billing },
  { path: '/jobs', component: Jobs },
  { path: '/staff', component: Staff, meta: { adminOnly: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

export const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  if (auth.loading) return true
  if (!to.meta.public && !auth.user) return '/login'
  if (to.path === '/login' && auth.user) return '/'
  if (to.meta.adminOnly && auth.user?.role !== 'admin') return '/'
  return true
})
