<template>
  <div class="sidebar">
    <div class="sidebar-logo">
      <div class="logo-img-wrap">
        <img src="/logo.png" alt="Apollo Networks" />
      </div>
      <div class="logo-text">
        <h1>Apollo Networks</h1>
        <p>Staff Database</p>
      </div>
    </div>

    <nav class="sidebar-nav">
      <template v-for="section in visibleSections" :key="section.label || '__top__'">
        <div v-if="section.label" class="nav-section-label">{{ section.label }}</div>
        <template v-for="item in section.items" :key="item.path">
          <button
            class="nav-item"
            :class="{ active: isActive(item.path) }"
            @click="handleNavClick(item)"
          >
            <span class="nav-icon" v-html="item.icon" />
            <div class="nav-item-body">
              <span class="nav-label">{{ item.label }}</span>
              <span v-if="item.desc" class="nav-desc">{{ item.desc }}</span>
            </div>
            <span v-if="SUB_NAV[item.page]?.length" class="nav-chevron" :class="{ open: openGroups[item.page] }">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </span>
          </button>
          <!-- Sub-nav group -->
          <div v-if="SUB_NAV[item.page]?.length && openGroups[item.page]" class="nav-sub-group">
            <button
              v-for="sub in SUB_NAV[item.page]"
              :key="sub.path"
              class="nav-item nav-sub-item"
              :class="{ active: route.path === sub.path }"
              @click="router.push(sub.path)"
            >
              <span class="nav-sub-dot" />
              <span class="nav-label">{{ sub.label }}</span>
            </button>
          </div>
        </template>
      </template>
    </nav>

    <div class="sidebar-footer">
      <div class="user-pill">
        <div class="user-avatar">{{ user?.username?.[0]?.toUpperCase() }}</div>
        <div class="user-info">
          <div class="name">{{ user?.username }}</div>
          <div class="role" :style="footerRoleStyle">{{ footerRoleLabel }}</div>
        </div>
        <div class="user-online-wrap">
          <span class="user-online-dot" />
          <button class="logout-btn" @click="handleLogout" title="Sign out">⏻</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'
import { useAuth } from '../context/useAuth'

const { user, logout } = useAuth()
const router = useRouter()
const route  = useRoute()

const perms = ref({})
onMounted(async () => {
  try { const { data } = await axios.get('/api/permissions'); perms.value = data } catch {}
})

const userRoleDef     = computed(() => perms.value[user.value?.role])
const footerRoleLabel = computed(() => userRoleDef.value?.label || user.value?.role || '')
const footerRoleStyle = computed(() => {
  const c = userRoleDef.value?.color; return c ? { color: c } : {}
})

// ── Icons ──────────────────────────────────────────────────
const icons = {
  dash:        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>`,
  users:       `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  flag:        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
  car:         `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
  catalog:     `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  phone:       `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  box:         `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  brief:       `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
  home:        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  card:        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>`,
  scan:        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>`,
  report:      `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
  db:          `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
  terminal:    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
  shield:      `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  bell:        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  list:        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
  settings:    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
}

// ── Sub-navs (expandable children) ────────────────────────
const SUB_NAV = {
  players: [
    { label: 'Player Outfits', path: '/players/outfits' },
  ],
  phones: [
    { label: 'Calls',     path: '/phones/calls' },
    { label: 'Messages',  path: '/phones/messages' },
    { label: 'Darkchat',  path: '/phones/darkchat' },
    { label: 'Birdy',     path: '/phones/twitter' },
    { label: 'Instapic',  path: '/phones/instagram' },
  ],
  'vehicle-catalog': [
    { label: 'Gold Dealership',     path: '/vehicle-catalog/gold-dealership' },
    { label: 'Platinum Dealership', path: '/vehicle-catalog/platinum-dealership' },
  ],
  jobs: [
    { label: 'Addon Accounts', path: '/jobs/addon-accounts' },
  ],
}

// ── Section definitions ────────────────────────────────────
const SECTIONS_DEF = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard',       desc: 'Platform overview',      icon: icons.dash,     path: '/dashboard' },
    ],
  },
  {
    label: 'Players & Entities',
    items: [
      { label: 'Characters',      desc: 'All registered chars',   icon: icons.users,    path: '/players',         page: 'players' },
      { label: 'Flagged Players', desc: 'Requires attention',     icon: icons.flag,     path: '/flagged',         page: 'flagged' },
      { label: 'Owned Vehicles',  desc: 'Vehicle registry',       icon: icons.car,      path: '/vehicles',        page: 'vehicles' },
      { label: 'Vehicle Catalog', desc: 'Browse all models',      icon: icons.catalog,  path: '/vehicle-catalog', page: 'vehicle-catalog' },
      { label: 'Phones',          desc: 'Device records',         icon: icons.phone,    path: '/phones',          page: 'phones' },
      { label: 'Inventory',       desc: 'Item database',          icon: icons.box,      path: '/inventory',       page: 'inventory' },
    ],
  },
  {
    label: 'World & Economy',
    items: [
      { label: 'Jobs',            desc: 'Job registry',           icon: icons.brief,    path: '/jobs',            page: 'jobs' },
      { label: 'Housing',         desc: 'Property records',       icon: icons.home,     path: '/housing',         page: 'housing' },
      { label: 'Billing',         desc: 'Finance & invoices',     icon: icons.card,     path: '/billing',         page: 'billing' },
      { label: 'Content Audit',   desc: 'Integrity overview',     icon: icons.scan,     path: '/content-audit',   page: 'content-audit' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { label: 'Reports',         desc: 'Player reports',         icon: icons.report,   path: '/reports',         page: 'reports' },
      { label: 'SQL Browser',     desc: 'Database tables',        icon: icons.db,       path: '/sql-browser',     page: 'sql-browser' },
      { label: 'Query Runner',    desc: 'Run SQL queries',        icon: icons.terminal, path: '/query-runner',    page: 'query-runner' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Settings',        desc: 'System configuration',   icon: icons.settings, path: '/settings' },
      { label: 'Access Control',  desc: 'Staff & permissions',    icon: icons.shield,   path: '/access-control',  page: 'access-control' },
      { label: 'Notifications',   desc: 'System alerts',          icon: icons.bell,     path: '/notifications',   page: 'notifications' },
      { label: 'Audit Logs',      desc: 'Staff & system changes', icon: icons.list,     path: '/logs',            page: 'logs' },
    ],
  },
]

const visibleSections = computed(() => {
  const role = userRoleDef.value
  return SECTIONS_DEF.map(section => ({
    ...section,
    items: section.items.filter(item => {
      if (item.disabled) return true
      if (!item.page)    return true
      if (!role)         return false
      return role.locked || (role.pages || []).includes(item.page)
    }),
  })).filter(s => s.items.length > 0)
})

// ── Sub-nav open state ─────────────────────────────────────
const openGroups = ref({})

watch(() => route.path, (path) => {
  for (const [parent, children] of Object.entries(SUB_NAV)) {
    if (children.some(c => path.startsWith(c.path))) {
      openGroups.value[parent] = true
    }
  }
}, { immediate: true })

function handleNavClick(item) {
  router.push(item.path)
  if (SUB_NAV[item.page]?.length) {
    const onSubPage = (SUB_NAV[item.page] || []).some(s => route.path.startsWith(s.path))
    openGroups.value[item.page] = onSubPage ? true : !openGroups.value[item.page]
  }
}

function isActive(path) {
  return route.path === path || (path !== '/' && route.path.startsWith(path + '/'))
}

function handleLogout() { logout(); router.push('/login') }
</script>

<style scoped>
/* ── Logo ── */
.logo-img-wrap {
  width: 32px; height: 32px; border-radius: 7px;
  background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.12);
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; overflow: hidden;
}
.logo-img-wrap img { width: 100%; height: 100%; object-fit: contain; }
.logo-text h1 { font-size: 13px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; color: #F5F7FB; }
.logo-text p  { font-size: 9px; color: rgba(255,255,255,0.32); margin-top: 2px; letter-spacing: 0.01em; }

/* ── Nav icon ── */
.nav-icon {
  display: flex; align-items: center; justify-content: center;
  width: 16px; flex-shrink: 0;
  color: rgba(255,255,255,0.38);
  transition: color 0.15s;
}

/* ── Nav item body ── */
.nav-item-body {
  display: flex; flex-direction: column; gap: 1px;
  flex: 1; min-width: 0;
}
.nav-label {
  font-size: 13px; font-weight: 500; line-height: 1.2;
  color: #C2CCD8;
  transition: color 0.15s;
}
.nav-desc {
  font-size: 10px; line-height: 1.3;
  color: rgba(255,255,255,0.34);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  transition: color 0.15s;
}

/* ── Hover ── */
.nav-item:hover { background: rgba(255,255,255,0.055); }
.nav-item:hover .nav-icon  { color: rgba(255,255,255,0.65); }
.nav-item:hover .nav-label { color: #E8EDF4; }
.nav-item:hover .nav-desc  { color: rgba(255,255,255,0.46); }

/* ── Active — clear navy highlight ── */
.nav-item.active { background: #273556; }
.nav-item.active .nav-icon  { color: rgba(255,255,255,0.88); }
.nav-item.active .nav-label { color: #F5F7FB; font-weight: 600; }
.nav-item.active .nav-desc  { color: rgba(255,255,255,0.52); }

/* ── Chevron ── */
.nav-chevron {
  margin-left: auto; display: flex; align-items: center;
  color: rgba(255,255,255,0.22); flex-shrink: 0;
  transition: transform 0.18s ease, color 0.15s;
}
.nav-chevron.open { transform: rotate(90deg); color: rgba(255,255,255,0.48); }

/* ── Sub-nav group ── */
.nav-sub-group {
  display: flex; flex-direction: column; gap: 1px;
  margin: 2px 0 6px 12px;
  padding: 4px 0 4px 12px;
  border-left: 2px solid rgba(255,255,255,0.08);
}

/* ── Sub-nav items ── */
.nav-sub-item {
  padding: 7px 10px;
  gap: 9px;
  align-items: center;
  border-radius: 6px;
  min-height: 32px;
  outline: none;
}
.nav-sub-item .nav-label {
  font-size: 12.5px;
  font-weight: 400;
  color: rgba(255,255,255,0.48);
  line-height: 1.3;
}
.nav-sub-item:hover { background: rgba(255,255,255,0.05); }
.nav-sub-item:hover .nav-label { color: rgba(255,255,255,0.85); }
.nav-sub-item.active { background: #1E2D48; }
.nav-sub-item.active .nav-label { color: #E8EDF4; font-weight: 600; }

.nav-sub-dot {
  width: 5px; height: 5px; border-radius: 50%;
  background: rgba(255,255,255,0.22); flex-shrink: 0;
  transition: background 0.15s;
}
.nav-sub-item:hover .nav-sub-dot { background: rgba(255,255,255,0.48); }
.nav-sub-item.active .nav-sub-dot { background: #60A5FA; }

/* ── User footer ── */
.sidebar-footer { padding: 10px 10px 14px; border-top: 1px solid var(--border); }
.user-pill {
  display: flex; align-items: center; gap: 9px;
  padding: 9px 10px; border-radius: 8px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
}
.user-avatar {
  width: 30px; height: 30px; border-radius: 50%;
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.14);
  color: rgba(255,255,255,0.85);
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 700; flex-shrink: 0;
}
.user-info { flex: 1; min-width: 0; }
.user-info .name { font-size: 12.5px; font-weight: 600; color: rgba(255,255,255,0.9); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.user-info .role { font-size: 10px; color: rgba(255,255,255,0.38); margin-top: 1px; }
.user-online-wrap { display: flex; align-items: center; gap: 6px; }
.user-online-dot  { width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
.logout-btn { background: none; border: none; color: rgba(255,255,255,0.28); cursor: pointer; font-size: 15px; padding: 2px 3px; border-radius: 4px; transition: color 0.15s; line-height: 1; }
.logout-btn:hover { color: var(--red); }
</style>
