import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import axios from 'axios'
import App from './App.vue'
import './style.css'
import { initTheme } from './composables/useTheme.js'
initTheme()

import Login from './pages/Login.vue'
import Dashboard from './pages/Dashboard.vue'
import Players from './pages/Players.vue'
import PlayerProfile from './pages/PlayerProfile.vue'
import Vehicles from './pages/Vehicles.vue'
import Jobs from './pages/Jobs.vue'
import Housing from './pages/Housing.vue'
import AccessControl from './pages/AccessControl.vue'
import Logs from './pages/Logs.vue'
import Inventory from './pages/Inventory.vue'
import Billing from './pages/Billing.vue'
import FlaggedPlayers from './pages/FlaggedPlayers.vue'
// Permissions.vue replaced by AccessControl.vue
import SQLBrowser from './pages/SQLBrowser.vue'
import Notifications from './pages/Notifications.vue'
import ContentAudit from './pages/ContentAudit.vue'
import VehicleCatalog from './pages/VehicleCatalog.vue'
import Phones from './pages/Phones.vue'
import AddonAccounts       from './pages/AddonAccounts.vue'
import PlayerOutfits      from './pages/PlayerOutfits.vue'
import GoldDealership     from './pages/GoldDealership.vue'
import PlatinumDealership from './pages/PlatinumDealership.vue'
import PhoneInstagram  from './pages/PhoneInstagram.vue'
import PhoneTwitter    from './pages/PhoneTwitter.vue'
import PhoneDarkchat   from './pages/PhoneDarkchat.vue'
import PhoneMessages   from './pages/PhoneMessages.vue'
import PhoneCalls      from './pages/PhoneCalls.vue'
import QueryRunner     from './pages/QueryRunner.vue'
import Settings       from './pages/Settings.vue'
import Reports        from './pages/Reports.vue'

const token = localStorage.getItem('admin_token')
if (token) axios.defaults.headers.common['Authorization'] = `Bearer ${token}`

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: Login, meta: { public: true } },
    { path: '/', redirect: '/dashboard' },
    { path: '/dashboard',            component: Dashboard },
    { path: '/players',              component: Players,        meta: { page: 'players' } },
    { path: '/players/outfits',      component: PlayerOutfits,  meta: { page: 'players' } },
    { path: '/players/:identifier',  component: PlayerProfile,  meta: { page: 'players' } },
    { path: '/vehicles',             component: Vehicles,       meta: { page: 'vehicles' } },
    { path: '/jobs',                        component: Jobs,          meta: { page: 'jobs' } },
    { path: '/jobs/addon-accounts',         component: AddonAccounts, meta: { page: 'jobs' } },
    { path: '/housing',              component: Housing,        meta: { page: 'housing' } },
    { path: '/inventory',            component: Inventory,      meta: { page: 'inventory' } },
    { path: '/billing',              component: Billing,        meta: { page: 'billing' } },
    { path: '/flagged',              component: FlaggedPlayers, meta: { page: 'flagged' } },
    { path: '/access-control',       component: AccessControl,  meta: { page: 'access-control' } },
    { path: '/staff',      redirect: '/access-control' },
    { path: '/permissions', redirect: '/access-control' },
    { path: '/audit', redirect: '/logs' },
    { path: '/notifications',        component: Notifications,  meta: { page: 'notifications' } },
    { path: '/logs',                 component: Logs,           meta: { page: 'logs' } },
    { path: '/sql-browser',          component: SQLBrowser,     meta: { page: 'sql-browser' } },
    { path: '/content-audit',        component: ContentAudit,   meta: { page: 'content-audit' } },
    { path: '/vehicle-catalog',                        component: VehicleCatalog,     meta: { page: 'vehicle-catalog' } },
    { path: '/vehicle-catalog/gold-dealership',        component: GoldDealership,     meta: { page: 'vehicle-catalog' } },
    { path: '/vehicle-catalog/platinum-dealership',    component: PlatinumDealership, meta: { page: 'vehicle-catalog' } },
    { path: '/phones',                   component: Phones,         meta: { page: 'phones' } },
    { path: '/phones/instagram',         component: PhoneInstagram, meta: { page: 'phones' } },
    { path: '/phones/twitter',           component: PhoneTwitter,   meta: { page: 'phones' } },
    { path: '/phones/darkchat',          component: PhoneDarkchat,  meta: { page: 'phones' } },
    { path: '/phones/messages',          component: PhoneMessages,  meta: { page: 'phones' } },
    { path: '/phones/calls',             component: PhoneCalls,     meta: { page: 'phones' } },
    { path: '/query-runner',             component: QueryRunner,    meta: { page: 'query-runner' } },
    { path: '/settings',                 component: Settings },
    { path: '/reports',                  component: Reports,   meta: { page: 'reports' } },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
  ]
})

// Cache permissions for 30s to avoid a fetch on every navigation
let _permCache = null
let _permCacheAt = 0
async function getPerms() {
  if (_permCache && Date.now() - _permCacheAt < 30000) return _permCache
  try {
    const r = await axios.get('/api/permissions')
    _permCache = r.data; _permCacheAt = Date.now()
  } catch {}
  return _permCache || {}
}

const ALL_PAGES_ORDER = [
  'players','flagged','vehicles','vehicle-catalog','phones','inventory','jobs','housing','billing','content-audit',
  'reports','access-control','notifications','logs','sql-browser','query-runner',
]
const PAGE_PATHS = {
  players: '/players', flagged: '/flagged', vehicles: '/vehicles',
  'vehicle-catalog': '/vehicle-catalog', phones: '/phones',
  inventory: '/inventory', jobs: '/jobs', housing: '/housing', billing: '/billing',
  'content-audit': '/content-audit', reports: '/reports', 'access-control': '/access-control',
  notifications: '/notifications', logs: '/logs', 'sql-browser': '/sql-browser',
  'query-runner': '/query-runner',
}

router.beforeEach(async (to, from, next) => {
  const token = localStorage.getItem('admin_token')
  const user  = JSON.parse(localStorage.getItem('admin_user') || 'null')
  if (!to.meta.public && !token) return next('/login')
  if (to.path === '/login' && token) {
    const perms = await getPerms()
    const role  = perms[user?.role]
    if (role?.locked) return next('/players')
    const firstPage = ALL_PAGES_ORDER.find(p => (role?.pages || []).includes(p))
    return next(firstPage ? PAGE_PATHS[firstPage] : '/login')
  }
  if (to.meta.page) {
    const perms = await getPerms()
    const role  = perms[user?.role]
    if (!role) return next('/login')
    if (!role.locked && !(role.pages || []).includes(to.meta.page)) {
      const firstPage = ALL_PAGES_ORDER.find(p => (role.pages || []).includes(p))
      return next(firstPage ? PAGE_PATHS[firstPage] : '/login')
    }
  }
  next()
})

const app = createApp(App)
app.use(router)
app.mount('#app')
