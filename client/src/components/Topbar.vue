<template>
  <div class="topbar">
    <div class="topbar-left">
      <span class="topbar-page">{{ pageName }}</span>
      <span class="topbar-sep">·</span>
      <span class="topbar-dot" />
      <span class="topbar-server-name">Apollo Networks</span>
    </div>

    <div class="topbar-search">
      <GlobalSearch />
    </div>

    <div class="topbar-right">
      <NotificationBell />
      <button class="topbar-btn" title="Refresh page" @click="$router.go(0)">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
      </button>
      <div class="topbar-clock">{{ clock }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import NotificationBell from './NotificationBell.vue'
import GlobalSearch from './GlobalSearch.vue'

const route = useRoute()
const clock = ref('')

const PAGE_NAMES = {
  '/players':                           'Players',
  '/players/outfits':                   'Player Outfits',
  '/flagged':                           'Flagged Players',
  '/vehicles':                          'Vehicles',
  '/inventory':                         'Inventory',
  '/jobs':                              'Jobs',
  '/jobs/addon-accounts':               'Addon Accounts',
  '/housing':                           'Housing',
  '/billing':                           'Billing',
  '/staff':                             'Account Management',
  '/permissions':                       'Permissions',
  '/logs':                              'Audit Logs',
  '/sql-browser':                       'SQL Browser',
  '/notifications':                     'Notifications',
  '/reports':                           'Reports',
  '/access-control':                    'Access Control',
  '/content-audit':                     'Content Audit',
  '/vehicle-catalog':                   'Vehicle Catalog',
  '/vehicle-catalog/gold-dealership':   'Gold Dealership',
  '/vehicle-catalog/platinum-dealership': 'Platinum Dealership',
  '/phones':                            'Phones',
  '/phones/calls':                      'Phone Calls',
  '/phones/messages':                   'Messages',
  '/phones/darkchat':                   'Darkchat',
  '/phones/twitter':                    'Birdy',
  '/phones/instagram':                  'Instapic',
  '/query-runner':                      'Query Runner',
  '/settings':                          'Settings',
  '/dashboard':                         'Dashboard',
}

const pageName = computed(() => {
  const path = route.path
  if (PAGE_NAMES[path]) return PAGE_NAMES[path]
  if (path.startsWith('/players/')) return 'Player Profile'
  return 'Dashboard'
})

let timer = null
function tick() {
  const now = new Date()
  const date = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
  clock.value = `${date}  ${time}`
}
onMounted(() => { tick(); timer = setInterval(tick, 1000) })
onUnmounted(() => clearInterval(timer))
</script>

<style scoped>
.topbar-left { display: flex; align-items: center; gap: 10px; }
.topbar-page { font-size: 13px; font-weight: 600; color: var(--text-primary); letter-spacing: -0.01em; }
.topbar-sep { color: var(--border-strong); font-size: 14px; font-weight: 300; }
.topbar-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
.topbar-server-name { font-size: 12px; color: var(--text-muted); font-weight: 400; }
</style>
