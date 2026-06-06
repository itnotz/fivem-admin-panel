<template>
  <div class="pl-page">

    <!-- Page Header -->
    <div class="pl-header">
      <div>
        <h2 class="pl-title">Characters</h2>
        <p class="pl-subtitle">{{ stats.total || 0 }} total registered characters</p>
      </div>
    </div>

    <!-- Stats Cards -->
    <div class="pl-stats">
      <div class="pl-stat-card">
        <div class="pl-stat-icon pl-si-purple">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
        <div class="pl-stat-body">
          <div class="pl-stat-val">{{ stats.total || 0 }}</div>
          <div class="pl-stat-label">Total Characters</div>
          <div class="pl-stat-sub">All registered characters</div>
        </div>
      </div>
      <div class="pl-stat-card">
        <div class="pl-stat-icon pl-si-red">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        </div>
        <div class="pl-stat-body">
          <div class="pl-stat-val">{{ stats.admins || 0 }}</div>
          <div class="pl-stat-label">Admins</div>
          <div class="pl-stat-sub">With elevated access</div>
        </div>
      </div>
      <div class="pl-stat-card">
        <div class="pl-stat-icon pl-si-orange">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
        </div>
        <div class="pl-stat-body">
          <div class="pl-stat-val">{{ stats.flagged || 0 }}</div>
          <div class="pl-stat-label">Flagged</div>
          <div class="pl-stat-sub">Requires attention</div>
        </div>
      </div>
      <div class="pl-stat-card">
        <div class="pl-stat-icon pl-si-green">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
        </div>
        <div class="pl-stat-body">
          <div class="pl-stat-val">{{ stats.recently_active || 0 }}</div>
          <div class="pl-stat-label">Recently Active</div>
          <div class="pl-stat-sub">Last 7 days</div>
        </div>
      </div>
    </div>

    <!-- Controls -->
    <div class="pl-controls">
      <div class="pl-search-wrap">
        <svg class="pl-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input class="pl-search" v-model="search" placeholder="Search by name or identifier..." @input="onSearch" />
      </div>
      <select class="pl-select" v-model="roleFilter" @change="applyFilters">
        <option value="">All Roles</option>
        <option value="user">User</option>
        <option value="admin">Admin</option>
      </select>
      <select class="pl-select" v-model="sortBy" @change="applyFilters">
        <option value="name">Name (A–Z)</option>
        <option value="recent">Recently Active</option>
      </select>
    </div>

    <!-- Quick Filter Chips -->
    <div class="pl-chips">
      <button class="pl-chip" :class="{ active: activeChip === 'all' }" @click="setChip('all')">
        All <span class="pl-chip-count">{{ stats.total || 0 }}</span>
      </button>
      <button class="pl-chip pl-chip-green" :class="{ active: activeChip === 'active' }" @click="setChip('active')">
        <span class="pl-chip-dot pl-dot-green" /> Active <span class="pl-chip-count">{{ stats.active || 0 }}</span>
      </button>
      <button class="pl-chip pl-chip-red" :class="{ active: activeChip === 'admins' }" @click="setChip('admins')">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        Admins <span class="pl-chip-count">{{ stats.admins || 0 }}</span>
      </button>
      <button class="pl-chip pl-chip-orange" :class="{ active: activeChip === 'flagged' }" @click="setChip('flagged')">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
        Flagged <span class="pl-chip-count">{{ stats.flagged || 0 }}</span>
      </button>
      <button class="pl-chip pl-chip-blue" :class="{ active: activeChip === 'recent' }" @click="setChip('recent')">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
        Recently Active <span class="pl-chip-count">{{ stats.recently_active || 0 }}</span>
      </button>
    </div>

    <!-- Table -->
    <div class="pl-table-card">
      <div v-if="loading" class="pl-loading">
        <div class="spinner" /> Loading...
      </div>
      <div v-else-if="!players.length" class="pl-empty">No characters found</div>
      <template v-else>
        <div class="pl-table-wrap">
          <table class="pl-table">
            <thead>
              <tr>
                <th>Character</th>
                <th>Role</th>
                <th>Last Active</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="p in players"
                :key="p.identifier"
                class="pl-row"
                :class="{ 'pl-row-flagged': p.flag_count > 0 }"
                @click="router.push('/players/' + encodeURIComponent(p.identifier))"
              >
                <td>
                  <div class="pl-player-cell">
                    <div class="pl-avatar">
                      <img v-if="p.photoId" :src="p.photoId" class="pl-avatar-img" @error="e => e.target.style.display='none'" />
                      <span v-if="!p.photoId">{{ p.firstname?.[0]?.toUpperCase() || '?' }}</span>
                    </div>
                    <div class="pl-player-info">
                      <div class="pl-player-name">{{ p.firstname }} {{ p.lastname }}</div>
                      <div class="pl-player-id">{{ p.identifier }}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <span :class="roleClass(p)">{{ roleLabel(p) }}</span>
                </td>
                <td class="pl-last-active">
                  {{ relativeTime(p.last_seen) }}
                  <span v-if="isRecent(p.last_seen)" class="pl-active-ping" />
                </td>
                <td @click.stop>
                  <div class="pl-actions">
                    <button class="pl-action-btn" title="View profile" @click="router.push('/players/' + encodeURIComponent(p.identifier))">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    </button>
                    <button class="pl-action-btn" title="Inventory" @click="router.push('/players/' + encodeURIComponent(p.identifier) + '?tab=inventory')">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                    </button>
                    <button class="pl-action-btn" title="Vehicles" @click="router.push('/players/' + encodeURIComponent(p.identifier) + '?tab=vehicles')">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination Footer -->
        <div class="pl-pagination">
          <span class="pl-pag-info">Showing {{ paginationFrom }} to {{ paginationTo }} of {{ total }} characters</span>
          <div class="pl-pag-controls">
            <button class="pl-pag-btn" :disabled="page === 1" @click="prevPage">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <button
              v-for="n in visiblePages" :key="n"
              class="pl-pag-num"
              :class="{ active: n === page }"
              @click="goPage(n)"
            >{{ n }}</button>
            <button class="pl-pag-btn" :disabled="page >= totalPages" @click="nextPage">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>
          <div class="pl-pag-limit">
            Rows per page
            <select v-model.number="limit" @change="onLimitChange">
              <option :value="10">10</option>
              <option :value="25">25</option>
              <option :value="50">50</option>
            </select>
          </div>
        </div>
      </template>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'

const router = useRouter()
const route  = useRoute()
const players = ref([])
const stats   = ref({})
const search  = ref('')
const page    = ref(1)
const limit   = ref(25)
const total   = ref(0)
const loading = ref(true)
const roleFilter = ref('')
const sortBy     = ref('name')
const activeChip = ref('all')
const selectedId = ref(null)

let debounce = null

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const paginationFrom = computed(() => Math.min((page.value - 1) * limit.value + 1, total.value))
const paginationTo   = computed(() => Math.min(page.value * limit.value, total.value))
const visiblePages   = computed(() => {
  const pages = []
  const start = Math.max(1, page.value - 2)
  const end   = Math.min(totalPages.value, start + 4)
  for (let i = start; i <= end; i++) pages.push(i)
  return pages
})

const chipFilters = {
  all:    {},
  active: { filter: 'active' },
  admins: { filter: 'admins' },
  flagged:{ filter: 'flagged' },
  recent: { filter: 'recent' },
}

async function loadStats() {
  try { stats.value = (await axios.get('/api/players/stats')).data } catch {}
}

async function loadPlayers() {
  loading.value = true
  try {
    const params = {
      search: search.value,
      page: page.value,
      limit: limit.value,
      sort: sortBy.value,
      role: roleFilter.value,
      ...chipFilters[activeChip.value],
    }
    const { data } = await axios.get('/api/players', { params })
    players.value = data.players
    total.value   = data.total
  } catch {}
  loading.value = false
}

function onSearch() {
  clearTimeout(debounce)
  debounce = setTimeout(() => { page.value = 1; loadPlayers() }, 300)
}

function applyFilters() { page.value = 1; loadPlayers() }

function setChip(chip) {
  activeChip.value = chip
  page.value = 1
  loadPlayers()
}

function prevPage() { if (page.value > 1) { page.value--; loadPlayers() } }
function nextPage() { if (page.value < totalPages.value) { page.value++; loadPlayers() } }
function goPage(n)  { page.value = n; loadPlayers() }
function onLimitChange() { page.value = 1; loadPlayers() }

function parseDate(d) {
  if (!d) return null
  const dt = new Date(typeof d === 'string' ? d.replace(' ', 'T') : d)
  return isNaN(dt.getTime()) ? null : dt
}

function playerStatus(p) {
  if (Number(p.flag_count) > 0) return 'flagged'
  const dt = parseDate(p.last_seen)
  if (!dt) return 'offline'
  const diff = Date.now() - dt.getTime()
  if (diff < 24 * 60 * 60 * 1000)      return 'active'  // played today
  if (diff < 7 * 24 * 60 * 60 * 1000)  return 'idle'    // played this week
  return 'offline'
}

function isRecent(date) {
  const dt = parseDate(date)
  return dt ? Date.now() - dt.getTime() < 24 * 60 * 60 * 1000 : false
}

function statusLabel(p) {
  const s = playerStatus(p)
  return s === 'active' ? 'Active' : s === 'idle' ? 'Idle' : s === 'flagged' ? 'Flagged' : 'Offline'
}

function statusClass(p) {
  const s = playerStatus(p)
  return {
    'pl-status': true,
    'pl-status-active':  s === 'active',
    'pl-status-idle':    s === 'idle',
    'pl-status-flagged': s === 'flagged',
    'pl-status-offline': s === 'offline',
  }
}

function roleLabel(p) {
  const g = p.group_name
  if (g === 'admin' || g === 'superadmin') return 'Admin'
  if (g === 'management') return 'Management'
  return 'User'
}

function roleClass(p) {
  const g = p.group_name
  if (g === 'admin' || g === 'superadmin' || g === 'management') return 'pl-role pl-role-admin'
  return 'pl-role pl-role-user'
}

function relativeTime(date) {
  const dt = parseDate(date)
  if (!dt) return '—'
  const diff = Date.now() - dt.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'just now'
  if (mins < 60) return mins + 'm ago'
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return hrs + 'h ago'
  const days = Math.floor(hrs / 24)
  return days + 'd ago'
}

onMounted(() => {
  if (route.query.search) search.value = String(route.query.search)
  loadStats()
  loadPlayers()
})
</script>

<style scoped>
.pl-page { display: flex; flex-direction: column; min-height: 100%; }

/* Header */
.pl-header { padding: 22px 28px 18px; border-bottom: 1px solid var(--border); }
.pl-title   { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: var(--text-primary); }
.pl-subtitle { font-size: 12.5px; color: var(--text-muted); margin-top: 3px; }

/* Stats */
.pl-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; padding: 20px 28px 0; }
.pl-stat-card {
  background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: 18px 20px; display: flex; align-items: flex-start; gap: 14px;
}
.pl-stat-icon {
  width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
.pl-si-purple { background: var(--accent-dim); color: var(--accent); }
.pl-si-red    { background: var(--red-dim);    color: var(--red); }
.pl-si-orange { background: var(--orange-dim); color: var(--orange); }
.pl-si-green  { background: rgba(255,255,255,0.07); color: var(--text-secondary); }
.pl-stat-val   { font-size: 26px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.1; color: var(--text-primary); }
.pl-stat-label { font-size: 12px; font-weight: 600; color: var(--text-secondary); margin-top: 3px; }
.pl-stat-sub   { font-size: 11px; color: var(--text-muted); margin-top: 2px; }

/* Controls */
.pl-controls { display: flex; align-items: center; gap: 10px; padding: 16px 28px 0; flex-wrap: wrap; }
.pl-search-wrap { position: relative; flex: 1; min-width: 220px; }
.pl-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.pl-search {
  width: 100%; background: var(--bg-elevated); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 9px 13px 9px 34px;
  color: var(--text-primary); font-size: 13px; font-family: inherit; outline: none;
  transition: border-color 0.15s;
}
.pl-search:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
.pl-search::placeholder { color: var(--text-muted); }
.pl-select {
  background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: var(--radius);
  color: var(--text-secondary); font-size: 12.5px; font-family: inherit;
  padding: 8px 28px 8px 12px; outline: none; cursor: pointer; width: auto;
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='rgba(255,255,255,0.3)' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 8px center;
}
.pl-select:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }

/* Chips */
.pl-chips { display: flex; align-items: center; gap: 6px; padding: 12px 28px 0; flex-wrap: wrap; }
.pl-chip {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 500;
  border: 1px solid var(--border); background: transparent; color: var(--text-secondary);
  cursor: pointer; transition: all 0.15s; white-space: nowrap;
}
.pl-chip:hover { border-color: var(--border-strong); color: var(--text-secondary); background: var(--bg-elevated); }
.pl-chip.active { background: var(--bg-active); color: var(--text-primary); border-color: var(--border-strong); font-weight: 600; }
.pl-chip-count { font-size: 10.5px; font-weight: 700; opacity: 0.75; }
.pl-chip-dot   { width: 6px; height: 6px; border-radius: 50%; }
.pl-dot-green  { background: var(--green); }
.pl-chip-green.active { background: var(--bg-active); border-color: var(--border-strong); color: var(--text-primary); }
.pl-chip-red.active   { background: var(--red-dim);   border-color: rgba(248,113,113,0.3); color: var(--red); }
.pl-chip-orange.active{ background: var(--orange-dim); border-color: rgba(251,146,60,0.3); color: var(--orange); }
.pl-chip-blue.active  { background: rgba(100,116,139,0.12); border-color: rgba(100,116,139,0.25); color: #94A3B8; }

/* Table Card */
.pl-table-card {
  margin: 16px 28px 28px;
  background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg);
  overflow: hidden;
}
.pl-loading, .pl-empty {
  padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px;
  display: flex; align-items: center; justify-content: center; gap: 10px;
}
.pl-table-wrap { overflow-x: auto; }
.pl-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.pl-table thead th {
  padding: 10px 16px; text-align: left; font-size: 10.5px; font-weight: 600;
  color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.06em;
  background: var(--bg-elevated); border-bottom: 1px solid var(--border);
  white-space: nowrap;
}
.pl-row { border-bottom: 1px solid var(--border); transition: background 0.1s; cursor: pointer; }
.pl-row:last-child { border-bottom: none; }
.pl-row:hover { background: var(--bg-hover); }
.pl-row-selected { background: var(--bg-active) !important; }
.pl-row-flagged { border-left: 3px solid var(--orange); }
.pl-table td { padding: 12px 16px; white-space: nowrap; vertical-align: middle; }

/* Player Cell */
.pl-player-cell { display: flex; align-items: center; gap: 12px; }
.pl-avatar {
  width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0;
  background: rgba(255,255,255,0.1); color: var(--text-secondary);
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 700; overflow: hidden;
}
.pl-avatar-img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
.pl-player-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.pl-player-id   { font-size: 11px; color: var(--text-muted); margin-top: 1px; max-width: 260px; overflow: hidden; text-overflow: ellipsis; }

/* Role badge */
.pl-role { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; }
.pl-role-user  { background: rgba(255,255,255,0.07); color: var(--text-secondary); }
.pl-role-admin { background: rgba(248,113,113,0.12); color: var(--red); }

/* Status badge */
.pl-status { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; }
.pl-status-dot { width: 6px; height: 6px; border-radius: 50%; }
.pl-status-active  { background: rgba(255,255,255,0.07); color: var(--text-secondary); }
.pl-status-active .pl-status-dot  { background: var(--green); }
.pl-status-idle    { background: rgba(255,255,255,0.05); color: var(--text-muted); }
.pl-status-idle .pl-status-dot    { background: var(--text-muted); }
.pl-status-flagged { background: rgba(251,146,60,0.12);  color: var(--orange); }
.pl-status-flagged .pl-status-dot { background: var(--orange); }
.pl-status-offline { background: rgba(255,255,255,0.05); color: var(--text-muted); }
.pl-status-offline .pl-status-dot { background: var(--text-muted); }

/* Last active */
.pl-last-active { display: flex; align-items: center; gap: 8px; color: var(--text-secondary); font-size: 12.5px; }
.pl-active-ping {
  width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0;
}

/* Action Buttons */
.pl-actions { display: flex; align-items: center; gap: 4px; }
.pl-action-btn {
  width: 30px; height: 30px; border-radius: var(--radius); border: 1px solid var(--border);
  background: var(--bg-elevated); color: var(--text-secondary);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all 0.15s;
}
.pl-action-btn:hover { border-color: var(--border-light); color: var(--text-primary); background: var(--bg-hover); }
.pl-action-muted { opacity: 0.5; }
.pl-action-muted:hover { opacity: 1; }

/* Pagination */
.pl-pagination {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 16px; border-top: 1px solid var(--border);
  flex-wrap: wrap;
}
.pl-pag-info { font-size: 12px; color: var(--text-muted); flex: 1; }
.pl-pag-controls { display: flex; align-items: center; gap: 4px; }
.pl-pag-btn {
  width: 30px; height: 30px; border-radius: var(--radius); border: 1px solid var(--border);
  background: var(--bg-elevated); color: var(--text-secondary);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all 0.15s;
}
.pl-pag-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.pl-pag-btn:not(:disabled):hover { border-color: var(--border-light); color: var(--text-primary); }
.pl-pag-num {
  min-width: 30px; height: 30px; padding: 0 6px; border-radius: var(--radius);
  border: 1px solid transparent; background: transparent; color: var(--text-secondary);
  font-size: 12.5px; font-family: inherit; cursor: pointer; transition: all 0.15s;
}
.pl-pag-num:hover { border-color: var(--border); color: var(--text-primary); }
.pl-pag-num.active { background: var(--bg-active); color: var(--text-primary); border-color: var(--border-strong); font-weight: 600; }
.pl-pag-limit { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-muted); }
.pl-pag-limit select {
  background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius);
  color: var(--text-secondary); font-size: 12px; font-family: inherit;
  padding: 4px 8px; outline: none; width: auto;
}
</style>

