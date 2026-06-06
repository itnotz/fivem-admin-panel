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
      <div class="nav-section-label">Database</div>
      <button
        v-for="item in navItems" :key="item.path"
        class="nav-item"
        :class="{ active: isActive(item.path) }"
        @click="router.push(item.path)"
      >
        <span class="nav-icon" v-html="item.icon" />
        <span>{{ item.label }}</span>
      </button>

      <template v-if="user?.role === 'management'">
        <div class="nav-section-label" style="margin-top:16px">Management</div>
        <button class="nav-item" :class="{ active: route.path === '/staff' }" @click="router.push('/staff')">
          <span class="nav-icon" v-html="icons.key" />
          <span>Account Management</span>
        </button>
        <button class="nav-item" :class="{ active: route.path === '/logs' }" @click="router.push('/logs')">
          <span class="nav-icon" v-html="icons.list" />
          <span>Logs</span>
        </button>
      </template>
    </nav>

    <div class="sidebar-footer">
      <div class="user-pill">
        <div class="user-avatar">{{ user?.username?.[0]?.toUpperCase() }}</div>
        <div class="user-info">
          <div class="name">{{ user?.username }}</div>
          <div class="role" :class="{ 'role-admin': user?.role === 'admin', 'role-management': user?.role === 'management', 'role-viewer': user?.role === 'viewer' }">
            {{ user?.role === 'admin' ? 'Admin' : user?.role === 'management' ? 'Management' : 'Read only' }}
          </div>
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
import { useRouter, useRoute } from 'vue-router'
import { useAuth } from '../context/useAuth'

const { user, logout } = useAuth()
const router = useRouter()
const route = useRoute()

function isActive(path) {
  return route.path === path || (path !== '/' && route.path.startsWith(path + '/'))
}
function handleLogout() { logout(); router.push('/login') }

const icons = {
  users: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  flag:  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>`,
  car:   `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
  box:   `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  brief: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
  home:  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  card:  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>`,
  key:   `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/></svg>`,
  list:  `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
}

const navItems = [
  { label: 'Players',         icon: icons.users, path: '/players' },
  { label: 'Flagged Players', icon: icons.flag,  path: '/flagged' },
  { label: 'Vehicles',        icon: icons.car,   path: '/vehicles' },
  { label: 'Inventory',       icon: icons.box,   path: '/inventory' },
  { label: 'Jobs',            icon: icons.brief, path: '/jobs' },
  { label: 'Housing',         icon: icons.home,  path: '/housing' },
  { label: 'Billing',         icon: icons.card,  path: '/billing' },
]
</script>

<style scoped>
.logo-img-wrap {
  width: 40px; height: 40px; border-radius: 10px;
  background: var(--bg-elevated); border: 1px solid var(--border-light);
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; overflow: hidden;
}
.logo-img-wrap img { width: 100%; height: 100%; object-fit: contain; }
.logo-text h1 { font-size: 15px; font-weight: 800; letter-spacing: -0.01em; line-height: 1.1; color: #ffffff; }
.logo-text p  { font-size: 10.5px; color: rgba(255,255,255,0.5); margin-top: 2px; }

.nav-icon { display: flex; align-items: center; justify-content: center; width: 18px; flex-shrink: 0; }
.nav-item.active { background: rgba(255,255,255,0.1); color: #ffffff; font-weight: 600; box-shadow: none; }
.nav-item.active .nav-icon { color: #ffffff; }

.user-online-wrap { display: flex; align-items: center; gap: 6px; }
.user-online-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--green); flex-shrink: 0; }

.role-admin      { color: var(--brand-pink) !important; }
.role-management { color: #dc2626 !important; }
.role-viewer     { color: var(--text-muted) !important; }
</style>
