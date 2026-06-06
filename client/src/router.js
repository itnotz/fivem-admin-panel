import { createRouter, createWebHistory } from 'vue-router'
import { auth } from './context/auth.js'
import { useAuth } from './context/useAuth.js'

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
import FlaggedPlayers from './pages/FlaggedPlayers.vue'
import Permissions from './pages/Permissions.vue'
import AuditHistory from './pages/AuditHistory.vue'
import Logs from './pages/Logs.vue'
import SQLBrowser from './pages/SQLBrowser.vue'
import ContentAudit from './pages/ContentAudit.vue'
import VehicleCatalog from './pages/VehicleCatalog.vue'
import Phones from './pages/Phones.vue'

const routes = [
  { path: '/login', component: Login, meta: { public: true } },
  { path: '/', component: Dashboard },
  { path: '/players', component: Players },
  { path: '/players/:identifier', component: PlayerProfile, meta: { hideTopbar: true } },
  { path: '/flagged', component: FlaggedPlayers },
  { path: '/vehicles', component: Vehicles },
  { path: '/housing', component: Housing },
  { path: '/inventory', component: Inventory },
  { path: '/billing', component: Billing },
  { path: '/jobs', component: Jobs },
  { path: '/staff', component: Staff, meta: { managementOnly: true } },
  { path: '/permissions', component: Permissions, meta: { managementOnly: true } },
  { path: '/audit', component: AuditHistory, meta: { managementOnly: true } },
  { path: '/logs', component: Logs, meta: { managementOnly: true } },
  { path: '/sql-browser', component: SQLBrowser, meta: { adminOnly: true } },
  { path: '/content-audit', component: ContentAudit, meta: { managementOnly: true } },
  { path: '/vehicle-catalog', component: VehicleCatalog },
  { path: '/phones', component: Phones },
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
  if (to.meta.adminOnly && !['owner','management','admin'].includes(auth.user?.role)) return '/'
  if (to.meta.managementOnly && !['owner','management','admin'].includes(auth.user?.role)) return '/'
  // Silently refresh role from DB on every navigation — picks up role changes without re-login
  const { refreshUser } = useAuth()
  refreshUser()
  return true
})
