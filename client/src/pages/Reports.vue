<template>
  <div>
    <div class="page-header">
      <h2>Reports</h2>
      <p>Browse, filter, and analyse player report history from the server.</p>
    </div>

    <div class="page-body">

      <!-- Stat cards -->
      <div class="rp-stat-row">
        <div
          v-for="s in statCards" :key="s.key"
          class="rp-stat"
          :class="{ 'rp-stat-link': s.filter }"
          @click="s.filter && applyQuickFilter(s.filter)"
          :title="s.filter ? `Filter: ${s.label}` : ''"
        >
          <div class="rp-stat-icon" v-html="s.icon" :style="s.color ? `color:${s.color}` : ''" />
          <div class="rp-stat-val" :style="s.color ? `color:${s.color}` : ''">{{ s.value }}</div>
          <div class="rp-stat-label">{{ s.label }}</div>
          <div class="rp-stat-sub">{{ s.sub }}</div>
        </div>
      </div>

      <!-- Filters -->
      <div class="sec-card rp-filter-card">
        <div class="rp-filter-row">
          <div class="rp-search-wrap">
            <svg class="rp-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              class="rp-search-input"
              v-model="filters.search"
              @input="debounceLoad"
              placeholder="Search by ID, player name, identifier, staff name…"
              autocomplete="off"
            />
            <button v-if="filters.search" class="rp-search-clear" @click="filters.search = ''; load()">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <select class="rp-select" v-model="filters.status" @change="load">
            <option value="">All Status</option>
            <option value="closed">Closed</option>
            <option value="open">Open</option>
          </select>
          <select class="rp-select" v-model="sortKey" @change="load">
            <option value="created_at|desc">Newest First</option>
            <option value="created_at|asc">Oldest First</option>
            <option value="close_time|asc">Fastest Close</option>
            <option value="close_time|desc">Slowest Close</option>
          </select>
          <div class="rp-date-wrap">
            <input class="rp-date-input" type="date" v-model="filters.dateFrom" @change="load" title="From date" />
            <span class="rp-date-sep">→</span>
            <input class="rp-date-input" type="date" v-model="filters.dateTo" @change="load" title="To date" />
          </div>
        </div>
        <div class="rp-quick-row">
          <button
            v-for="q in QUICK_FILTERS" :key="q.key"
            class="btn btn-sm"
            :class="activeQuick === q.key ? 'btn-primary' : 'btn-ghost'"
            @click="toggleQuick(q.key)"
          >{{ q.label }}</button>
          <span class="rp-filter-sep" v-if="hasActiveFilters" />
          <button v-if="hasActiveFilters" class="btn btn-ghost btn-sm rp-clear-btn" @click="clearFilters">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            Clear all
          </button>
        </div>
      </div>

      <!-- Table card -->
      <div class="sec-card">
        <div class="sec-header">
          <span class="sec-title">Reports</span>
          <span class="tab-count" v-if="!loading">{{ total.toLocaleString() }}</span>
          <div v-if="filters.closedByName" class="rp-active-filter">
            Filtered: {{ filters.closedByName }}
            <button @click="filters.closedByName = ''; load()">✕</button>
          </div>
        </div>

        <!-- Loading -->
        <div v-if="loading" class="loading"><div class="spinner" />Loading reports…</div>

        <!-- Error -->
        <div v-else-if="error" class="rp-error">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          {{ error }}
        </div>

        <!-- Empty -->
        <div v-else-if="!rows.length" class="rp-empty">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.25"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
          <div class="rp-empty-title">No reports found</div>
          <div class="rp-empty-sub">Try adjusting your filters or search term</div>
          <button class="btn btn-ghost btn-sm" style="margin-top:10px" @click="clearFilters">Clear filters</button>
        </div>

        <!-- Table -->
        <template v-else>
          <div class="rp-table-wrap">
            <table class="rp-table">
              <thead>
                <tr>
                  <th class="rp-th-id">#</th>
                  <th>Player</th>
                  <th>Status</th>
                  <th>Closed By</th>
                  <th>Close Time</th>
                  <th>Created</th>
                  <th class="rp-th-actions" />
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="r in rows"
                  :key="r.id"
                  class="rp-row"
                  @click="openDrawer(r)"
                >
                  <td class="rp-td-id">
                    <span class="rp-id-badge">#{{ r.id }}</span>
                  </td>
                  <td class="rp-td-player">
                    <button class="rp-name-btn" @click.stop="goToProfile(r.player_identifier)" :title="`Open profile for ${r.player_name}`">{{ r.player_name || '—' }}</button>
                    <div class="rp-player-id">{{ truncateId(r.player_identifier) }}</div>
                  </td>
                  <td>
                    <span class="rp-badge" :class="statusClass(r.status)">{{ r.status || '—' }}</span>
                  </td>
                  <td class="rp-td-closer">
                    <span v-if="isSelfClosed(r)" class="rp-self-pill">Self-Closed</span>
                    <span v-else class="rp-closer-text">{{ r.closed_by_name || '—' }}</span>
                  </td>
                  <td>
                    <span
                      v-if="r.close_minutes !== null && r.close_minutes !== undefined"
                      class="rp-time-chip"
                      :class="closeTimeClass(r.close_minutes)"
                    >{{ formatDuration(r.close_minutes) }}</span>
                    <span v-else class="rp-no-data">—</span>
                  </td>
                  <td class="rp-td-date">{{ fmtDate(r.created_at) }}</td>
                  <td class="rp-td-actions" @click.stop>
                    <button class="rp-icon-btn" title="Copy report ID" @click="copy('#' + r.id, 'Report ID copied')">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="rp-pagination">
            <span class="rp-page-info">{{ paginationText }}</span>
            <div class="rp-page-btns">
              <button class="btn btn-ghost btn-sm" :disabled="page <= 1" @click="changePage(-1)">← Prev</button>
              <span class="rp-page-num">{{ page }} / {{ totalPages }}</span>
              <button class="btn btn-ghost btn-sm" :disabled="page >= totalPages" @click="changePage(1)">Next →</button>
            </div>
          </div>
        </template>
      </div>

      <!-- Staff Leaderboard + Top Players (side by side) -->
      <div class="rp-analytics-row" v-if="staffData.length || playerData.top.length">
        <div class="sec-card" v-if="staffData.length">
          <div class="sec-header">
            <span class="sec-title">Staff Leaderboard</span>
            <span class="ds-sub-note">All time · staff-closed</span>
          </div>
          <div>
            <div v-for="(s, i) in staffData" :key="s.closed_by" class="rp-lb-row">
              <span class="rp-lb-rank" :class="'rp-rank-' + Math.min(i + 1, 4)">{{ i + 1 }}</span>
              <div class="rp-lb-body">
                <button class="rp-staff-btn" @click="filterByStaff(s.closed_by_name)">{{ s.closed_by_name }}</button>
                <span class="rp-lb-meta">Avg {{ formatDuration(s.avg_minutes) }} · Fastest {{ formatDuration(s.fastest_minutes) }}</span>
              </div>
              <span class="rp-lb-count">{{ Number(s.total_closed).toLocaleString() }}</span>
            </div>
          </div>
        </div>

        <div class="sec-card" v-if="playerData.repeat.length">
          <div class="sec-header">
            <span class="sec-title">Frequent Reporters</span>
            <span class="ds-sub-note">Filed more than 1 report</span>
          </div>
          <div>
            <div v-for="p in playerData.repeat" :key="p.player_identifier" class="rp-player-row">
              <div class="rp-player-row-body">
                <button class="rp-name-btn" @click="filterByPlayer(p.player_name)">{{ p.player_name }}</button>
                <span class="rp-player-row-id">{{ truncateId(p.player_identifier) }}</span>
              </div>
              <div class="rp-player-row-right">
                <span class="rp-repeat-count">{{ p.times_reported }}×</span>
                <button class="rp-icon-btn" title="Open profile" @click="goToProfile(p.player_identifier)">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>

    <!-- ─── Report Detail Drawer ──────────────────────────────── -->
    <transition name="rp-drawer">
      <div v-if="drawer" class="rp-drawer-overlay" @click.self="closeDrawer">
        <div class="rp-drawer-panel">

          <div class="rp-drawer-header">
            <div class="rp-drawer-title">
              <span class="rp-drawer-id">Report #{{ drawer.id }}</span>
              <span class="rp-badge" :class="statusClass(drawer.status)">{{ drawer.status }}</span>
              <span v-if="isSelfClosed(drawer)" class="rp-self-pill">Self-Closed</span>
            </div>
            <button class="rp-drawer-close" @click="closeDrawer">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div class="rp-drawer-body">

            <!-- Player section -->
            <div class="rp-drawer-section">
              <div class="rp-drawer-section-label">Player</div>
              <div class="rp-drawer-player-name">{{ drawer.player_name || '—' }}</div>
              <div class="rp-drawer-id-row">
                <span class="rp-drawer-id-val">{{ drawer.player_identifier }}</span>
                <button class="rp-copy-btn" @click="copy(drawer.player_identifier, 'Identifier copied')" title="Copy identifier">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
              </div>
              <div class="rp-drawer-actions">
                <button class="btn btn-ghost btn-sm" @click="goToProfile(drawer.player_identifier)">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  Open Profile
                </button>
                <button class="btn btn-ghost btn-sm" @click="filterByPlayer(drawer.player_name)">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  All Reports for Player
                </button>
              </div>
            </div>

            <!-- Timeline -->
            <div class="rp-drawer-section">
              <div class="rp-drawer-section-label">Timeline</div>
              <div class="rp-timeline">
                <div class="rp-tl-item rp-tl-open">
                  <div class="rp-tl-dot" />
                  <div class="rp-tl-body">
                    <div class="rp-tl-event">Report Opened</div>
                    <div class="rp-tl-time">{{ fmtDateFull(drawer.created_at) }}</div>
                  </div>
                </div>
                <div class="rp-tl-line" :style="drawer.close_minutes !== null ? '' : 'opacity:0.2'" />
                <div class="rp-tl-item rp-tl-close" :class="{ 'rp-tl-pending': drawer.close_minutes === null }">
                  <div class="rp-tl-dot" />
                  <div class="rp-tl-body">
                    <div class="rp-tl-event">
                      {{ drawer.close_minutes !== null
                          ? (isSelfClosed(drawer) ? 'Self-Closed' : `Closed by ${drawer.closed_by_name}`)
                          : 'Still Open' }}
                    </div>
                    <div class="rp-tl-time">{{ drawer.closed_at ? fmtDateFull(drawer.closed_at) : '—' }}</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Duration -->
            <div class="rp-drawer-section rp-duration-section" v-if="drawer.close_minutes !== null">
              <div class="rp-drawer-section-label">Total Duration</div>
              <div class="rp-duration-val">
                <span class="rp-time-chip rp-time-lg" :class="closeTimeClass(drawer.close_minutes)">
                  ⏱ {{ formatDuration(drawer.close_minutes) }}
                </span>
              </div>
            </div>

            <!-- Closed by -->
            <div class="rp-drawer-section" v-if="drawer.closed_at">
              <div class="rp-drawer-section-label">Closed By</div>
              <div v-if="isSelfClosed(drawer)" class="rp-drawer-self-note">
                <span class="rp-self-pill">Self-Closed</span>
                <span class="rp-drawer-self-desc">The player closed this report themselves.</span>
              </div>
              <template v-else>
                <div class="rp-drawer-player-name" style="margin-bottom:4px">{{ drawer.closed_by_name }}</div>
                <div class="rp-drawer-actions">
                  <button class="btn btn-ghost btn-sm" @click="filterByPlayer(drawer.player_name)">
                    All Reports for {{ drawer.player_name || 'this player' }}
                  </button>
                </div>
              </template>
            </div>

            <!-- Quick links -->
            <div class="rp-drawer-section">
              <div class="rp-drawer-section-label">Quick Actions</div>
              <div class="rp-drawer-actions" style="flex-direction:column;align-items:flex-start;gap:6px">
                <button class="btn btn-ghost btn-sm" @click="copy('#' + drawer.id, 'Report ID copied')">Copy Report ID</button>
                <button class="btn btn-ghost btn-sm" @click="filterNearby(drawer.created_at)">
                  Show Reports Around This Time (±1h)
                </button>
              </div>
            </div>

          </div>
        </div>
      </div>
    </transition>

    <!-- Toast -->
    <transition name="toast">
      <div v-if="toast.show" class="rp-toast">{{ toast.msg }}</div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'

const router = useRouter()
const route  = useRoute()

// ── Data ─────────────────────────────────────────────────
const rows       = ref([])
const total      = ref(0)
const page       = ref(1)
const loading    = ref(false)
const error      = ref(null)
const stats      = ref(null)
const staffData  = ref([])
const playerData = ref({ top: [], repeat: [] })
const drawer     = ref(null)
const activeQuick = ref('')
const sortKey    = ref('created_at|desc')
const toast      = ref({ show: false, msg: '' })
let toastTimer   = null
let debounceTimer = null

const LIMIT = 25

const filters = ref({
  search:       '',
  status:       '',
  closedByName: '',
  playerName:   '',
  dateFrom:     '',
  dateTo:       '',
  selfClosed:   '',
  staffClosed:  '',
  slowOnly:     '',
})

const QUICK_FILTERS = [
  { key: 'today',       label: 'Today',         apply: f => { f.dateFrom = todayStr(); f.dateTo = todayStr() } },
  { key: 'week',        label: 'This Week',      apply: f => { f.dateFrom = weekStartStr(); f.dateTo = todayStr() } },
  { key: 'month',       label: 'This Month',     apply: f => { f.dateFrom = monthStartStr(); f.dateTo = todayStr() } },
  { key: 'self',        label: 'Self-Closed',    apply: f => { f.selfClosed = 'true'; f.staffClosed = '' } },
  { key: 'staff',       label: 'Staff-Closed',   apply: f => { f.staffClosed = 'true'; f.selfClosed = '' } },
  { key: 'slow',        label: 'Slow (>10 min)', apply: f => { f.slowOnly = 'true' } },
]

// ── Computed ──────────────────────────────────────────────
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / LIMIT)))

const paginationText = computed(() => {
  const from = (page.value - 1) * LIMIT + 1
  const to   = Math.min(page.value * LIMIT, total.value)
  return `${from}–${to} of ${total.value.toLocaleString()}`
})

const hasActiveFilters = computed(() =>
  filters.value.search || filters.value.status || filters.value.closedByName ||
  filters.value.playerName || filters.value.dateFrom || filters.value.dateTo ||
  filters.value.selfClosed || filters.value.staffClosed || filters.value.slowOnly || activeQuick.value
)

const [sortBy, sortOrder] = computed(() => sortKey.value.split('|')).value

const statCards = computed(() => {
  if (!stats.value) return []
  const s = stats.value
  const trend = s.weekTrend || { thisWeek: 0, lastWeek: 0, change: null }
  const weekSub = trend.change !== null
    ? `${trend.change > 0 ? '↑' : '↓'}${Math.abs(trend.change)}% vs last week`
    : 'vs last week'
  return [
    {
      key: 'total',
      label: 'Total Reports',
      value: Number(s.total).toLocaleString(),
      sub: 'All time',
      icon: iconReport,
    },
    {
      key: 'today',
      label: 'Today',
      value: Number(s.today).toLocaleString(),
      sub: 'Reports today',
      icon: iconClock,
      filter: 'today',
    },
    {
      key: 'week',
      label: 'This Week',
      value: Number(trend.thisWeek).toLocaleString(),
      sub: weekSub,
      icon: iconCalendar,
      filter: 'week',
      color: trend.change > 15 ? 'var(--orange)' : null,
    },
    {
      key: 'avg',
      label: 'Avg Close Time',
      value: s.avgCloseMinutes !== null ? formatDuration(s.avgCloseMinutes) : '—',
      sub: 'Staff-closed only',
      icon: iconTimer,
      filter: null,
    },
    {
      key: 'self',
      label: 'Self-Closed',
      value: s.selfClosedPct + '%',
      sub: Number(s.selfClosedCount).toLocaleString() + ' reports',
      icon: iconUser,
      filter: 'self',
    },
  ]
})

// ── Icons ─────────────────────────────────────────────────
const iconReport   = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`
const iconClock    = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
const iconCalendar = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
const iconTimer    = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="6.34" y1="6.34" x2="7.76" y2="7.76"/></svg>`
const iconUser     = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`

// ── Data loading ──────────────────────────────────────────
onMounted(() => {
  // Apply incoming query params before loading so the first request respects them
  if (route.query.closedByName) filters.value.closedByName = route.query.closedByName
  if (route.query.playerName)   filters.value.playerName   = route.query.playerName
  if (route.query.selfClosed)   filters.value.selfClosed   = route.query.selfClosed
  if (route.query.slowOnly)     filters.value.slowOnly     = route.query.slowOnly
  if (route.query.dateFrom)     filters.value.dateFrom     = route.query.dateFrom
  if (route.query.dateTo)       filters.value.dateTo       = route.query.dateTo
  loadAll()
})

async function loadAll() {
  await Promise.allSettled([ load(), loadStats(), loadAnalytics() ])
}

async function loadStats() {
  try {
    const { data } = await axios.get('/api/reports/stats')
    stats.value = data
  } catch {}
}

async function loadAnalytics() {
  try {
    const [staffRes, playersRes] = await Promise.all([
      axios.get('/api/reports/analytics/staff'),
      axios.get('/api/reports/analytics/players'),
    ])
    staffData.value  = staffRes.data.slice(0, 10)
    playerData.value = playersRes.data
  } catch {}
}

async function load() {
  loading.value = true
  error.value   = null
  const [sb, so] = sortKey.value.split('|')
  try {
    const { data } = await axios.get('/api/reports', {
      params: {
        search:       filters.value.search || undefined,
        status:       filters.value.status || undefined,
        closedByName: filters.value.closedByName || undefined,
        playerName:   filters.value.playerName   || undefined,
        dateFrom:     filters.value.dateFrom      || undefined,
        dateTo:       filters.value.dateTo        || undefined,
        selfClosed:   filters.value.selfClosed    || undefined,
        staffClosed:  filters.value.staffClosed   || undefined,
        slowOnly:     filters.value.slowOnly       || undefined,
        sortBy:       sb,
        sortOrder:    so,
        page:         page.value,
        limit:        LIMIT,
      }
    })
    if (!Array.isArray(data?.rows)) throw new Error('Unexpected response — restart the server to apply new routes')
    rows.value  = data.rows
    total.value = Number(data.total) || 0
  } catch (err) {
    error.value = err.response?.data?.error || err.message || 'Failed to load reports'
  } finally {
    loading.value = false
  }
}

function debounceLoad() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; load() }, 320)
}

function changePage(dir) {
  page.value = Math.max(1, Math.min(totalPages.value, page.value + dir))
  load()
}

// ── Filter helpers ────────────────────────────────────────
function toggleQuick(key) {
  if (activeQuick.value === key) {
    activeQuick.value = ''
    clearQuickFilters()
    load()
    return
  }
  activeQuick.value = key
  clearQuickFilters()
  const q = QUICK_FILTERS.find(f => f.key === key)
  if (q) q.apply(filters.value)
  page.value = 1
  load()
}

function applyQuickFilter(key) {
  if (activeQuick.value === key) return
  toggleQuick(key)
}

function clearQuickFilters() {
  filters.value.dateFrom    = ''
  filters.value.dateTo      = ''
  filters.value.selfClosed  = ''
  filters.value.staffClosed = ''
  filters.value.slowOnly    = ''
}

function clearFilters() {
  filters.value = { search: '', status: '', closedByName: '', playerName: '', dateFrom: '', dateTo: '', selfClosed: '', staffClosed: '', slowOnly: '' }
  activeQuick.value = ''
  sortKey.value = 'created_at|desc'
  page.value = 1
  load()
}

function filterByStaff(name) {
  if (!name) return
  drawer.value = null
  filters.value.closedByName = name
  activeQuick.value = ''
  page.value = 1
  load()
}

function filterByPlayer(name) {
  if (!name) return
  drawer.value = null
  filters.value.playerName = name
  activeQuick.value = ''
  page.value = 1
  load()
}

function filterNearby(createdAt) {
  const d = new Date(createdAt)
  const from = new Date(d.getTime() - 60 * 60 * 1000)
  const to   = new Date(d.getTime() + 60 * 60 * 1000)
  clearFilters()
  filters.value.dateFrom = from.toISOString().slice(0, 10)
  filters.value.dateTo   = to.toISOString().slice(0, 10)
  drawer.value = null
  load()
}

// ── Drawer ────────────────────────────────────────────────
function openDrawer(report) {
  drawer.value = report
}
function closeDrawer() {
  drawer.value = null
}

// ── Navigation ────────────────────────────────────────────
function goToProfile(identifier) {
  if (!identifier) return
  drawer.value = null
  router.push('/players/' + encodeURIComponent(identifier))
}

// ── Clipboard ─────────────────────────────────────────────
function copy(text, msg = 'Copied') {
  navigator.clipboard.writeText(text).catch(() => {})
  showToast(msg)
}

function showToast(msg) {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg }
  toastTimer = setTimeout(() => { toast.value.show = false }, 2200)
}

// ── Formatting helpers ────────────────────────────────────
function isSelfClosed(r) {
  return r.closed_by_name === '(Self-Closed)'
}

function statusClass(status) {
  if (!status) return 'rp-badge-muted'
  if (status === 'open')   return 'rp-badge-green'
  if (status === 'closed') return 'rp-badge-muted'
  return 'rp-badge-muted'
}

function closeTimeClass(mins) {
  if (mins === null || mins === undefined) return ''
  if (mins < 5)  return 'rp-chip-green'
  if (mins < 15) return 'rp-chip-amber'
  return 'rp-chip-red'
}

function formatDuration(mins) {
  if (mins === null || mins === undefined) return '—'
  mins = Math.round(mins)
  if (mins < 1)  return '< 1 min'
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function truncateId(id) {
  if (!id) return '—'
  const parts = id.split(':')
  if (parts.length < 2) return id
  return `${parts[0]}:${parts[1].slice(0, 8)}…`
}

function fmtDate(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function fmtDateFull(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

// ── Date helpers ──────────────────────────────────────────
function todayStr() {
  return new Date().toISOString().slice(0, 10)
}
function weekStartStr() {
  const d = new Date()
  d.setDate(d.getDate() - d.getDay() + 1)
  return d.toISOString().slice(0, 10)
}
function monthStartStr() {
  const d = new Date()
  d.setDate(1)
  return d.toISOString().slice(0, 10)
}
</script>

<style scoped>
/* ── Stat cards ───────────────────────────────────────────── */
.rp-stat-row { display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
.rp-stat {
  flex: 1; min-width: 160px;
  background: var(--bg-surface); border: 1px solid var(--border);
  border-radius: var(--radius-lg); padding: 16px 18px;
  display: flex; flex-direction: column; gap: 4px;
  position: relative; overflow: hidden;
}
.rp-stat::before {
  content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1px;
  background: linear-gradient(90deg, rgba(255,255,255,.2) 0%, rgba(255,255,255,.05) 60%, transparent 100%);
}
.rp-stat-link { cursor: pointer; transition: transform .15s, border-color .15s; }
.rp-stat-link:hover { transform: translateY(-2px); border-color: var(--border-light); }
.rp-stat-icon { color: var(--text-muted); margin-bottom: 4px; }
.rp-stat-val   { font-size: 22px; font-weight: 800; letter-spacing: -0.03em; color: var(--text-primary); line-height: 1; }
.rp-stat-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); }
.rp-stat-sub   { font-size: 11px; color: var(--text-muted); }

/* ── Filter card ─────────────────────────────────────────── */
.rp-filter-card { padding: 14px 16px; margin-bottom: 16px; }
.rp-filter-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 10px; }
.rp-search-wrap { flex: 1; min-width: 240px; position: relative; display: flex; align-items: center; }
.rp-search-icon { position: absolute; left: 11px; color: var(--text-muted); pointer-events: none; flex-shrink: 0; }
.rp-search-input {
  width: 100%; padding: 7px 32px 7px 34px; border: 1px solid var(--border-light);
  background: var(--bg-elevated); color: var(--text-primary); border-radius: var(--radius);
  font-size: 13px; font-family: inherit; outline: none;
}
.rp-search-input:focus { border-color: var(--accent); }
.rp-search-input::placeholder { color: var(--text-muted); }
.rp-search-clear {
  position: absolute; right: 10px; background: none; border: none; cursor: pointer;
  color: var(--text-muted); display: flex; align-items: center; padding: 2px;
}
.rp-search-clear:hover { color: var(--text-primary); }
.rp-select {
  padding: 7px 10px; border: 1px solid var(--border-light); background: var(--bg-elevated);
  color: var(--text-primary); border-radius: var(--radius); font-size: 12.5px;
  font-family: inherit; outline: none; cursor: pointer;
}
.rp-select:focus { border-color: var(--accent); }
.rp-select option { background: var(--bg-elevated); }
.rp-date-wrap { display: flex; align-items: center; gap: 4px; }
.rp-date-input {
  padding: 6px 8px; border: 1px solid var(--border-light); background: var(--bg-elevated);
  color: var(--text-primary); border-radius: var(--radius); font-size: 12px;
  font-family: inherit; outline: none;
}
.rp-date-input:focus { border-color: var(--accent); }
.rp-date-sep { font-size: 11px; color: var(--text-muted); }
.rp-quick-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.rp-filter-sep { width: 1px; height: 16px; background: var(--border-light); margin: 0 2px; }
.rp-clear-btn { display: flex; align-items: center; gap: 5px; color: var(--text-muted) !important; }

/* ── Table ───────────────────────────────────────────────── */
.rp-table-wrap { overflow-x: auto; }
.rp-table { width: 100%; border-collapse: collapse; }
.rp-table th {
  text-align: left; font-size: 10.5px; font-weight: 700; text-transform: uppercase;
  letter-spacing: .07em; color: var(--text-muted); padding: 10px 14px;
  border-bottom: 1px solid var(--border); white-space: nowrap;
}
.rp-th-id      { width: 60px; }
.rp-th-actions { width: 60px; }
.rp-row {
  border-bottom: 1px solid var(--border); cursor: pointer;
  transition: background .1s;
}
.rp-row:last-child { border-bottom: none; }
.rp-row:hover { background: rgba(255,255,255,.03); }
.rp-row td { padding: 11px 14px; vertical-align: middle; }
.rp-td-id { width: 60px; }
.rp-id-badge { font-size: 11px; font-weight: 700; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); }
.rp-td-player { min-width: 160px; }
.rp-player-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.rp-player-id   { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); margin-top: 1px; }
.rp-td-closer { min-width: 120px; }
.rp-td-date { font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.rp-td-actions { width: 60px; }

/* ── Badges ──────────────────────────────────────────────── */
.rp-badge {
  display: inline-block; font-size: 10.5px; font-weight: 700;
  text-transform: uppercase; letter-spacing: .06em;
  padding: 2px 8px; border-radius: 20px;
}
.rp-badge-green { background: rgba(255,255,255,.07); color: var(--text-secondary); }
.rp-badge-muted { background: rgba(255,255,255,.06); color: var(--text-muted); }
.rp-self-pill   { display: inline-block; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; padding: 2px 8px; border-radius: 20px; background: rgba(251,191,36,.1); color: var(--yellow); }

/* ── Staff link button in table ──────────────────────────── */
.rp-staff-btn {
  background: none; border: none; cursor: pointer; font-family: inherit;
  font-size: 13px; color: var(--accent); padding: 0; transition: opacity .15s;
}
.rp-staff-btn:hover { opacity: .75; text-decoration: underline; }

.rp-name-btn {
  background: none; border: none; cursor: pointer; font-family: inherit;
  font-size: 13px; font-weight: 600; color: var(--accent); padding: 0; transition: opacity .15s; text-align: left;
}
.rp-name-btn:hover { opacity: .75; text-decoration: underline; }

.rp-closer-text { font-size: 13px; color: var(--text-secondary); }

/* ── Close time chips ────────────────────────────────────── */
.rp-time-chip {
  display: inline-block; font-size: 11.5px; font-weight: 700;
  padding: 2px 8px; border-radius: 6px;
}
.rp-chip-green { background: rgba(255,255,255,.07); color: var(--text-secondary); }
.rp-chip-amber { background: rgba(251,191,36,.12);  color: var(--yellow); }
.rp-chip-red   { background: rgba(248,113,113,.12); color: var(--red); }
.rp-time-lg { font-size: 14px; padding: 4px 12px; }
.rp-no-data { color: var(--text-muted); font-size: 12px; }

/* ── Icon buttons ────────────────────────────────────────── */
.rp-icon-btn {
  width: 26px; height: 26px; border: 1px solid var(--border); background: var(--bg-elevated);
  border-radius: 6px; color: var(--text-muted); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  transition: all .15s; margin-left: 2px;
}
.rp-icon-btn:hover { border-color: var(--border-light); color: var(--text-primary); }

/* ── Active filter pill (in header) ─────────────────────── */
.rp-active-filter {
  display: flex; align-items: center; gap: 6px; font-size: 11.5px;
  background: rgba(255,255,255,.06); border-radius: 20px; padding: 3px 10px;
  color: var(--text-secondary);
}
.rp-active-filter button { background: none; border: none; cursor: pointer; color: var(--text-muted); font-size: 11px; padding: 0 0 0 4px; }
.rp-active-filter button:hover { color: var(--text-primary); }

/* ── Pagination ──────────────────────────────────────────── */
.rp-pagination { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-top: 1px solid var(--border); }
.rp-page-info  { font-size: 12px; color: var(--text-muted); }
.rp-page-btns  { display: flex; align-items: center; gap: 6px; }
.rp-page-num   { font-size: 12px; color: var(--text-muted); padding: 0 4px; }

/* ── Empty / error / loading ─────────────────────────────── */
.rp-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 48px 24px; color: var(--text-muted); text-align: center; }
.rp-empty-title { font-size: 14px; font-weight: 600; color: var(--text-secondary); }
.rp-empty-sub   { font-size: 12.5px; }
.rp-error { display: flex; align-items: center; gap: 8px; padding: 20px; color: var(--red); font-size: 13px; }

/* ── Analytics row ───────────────────────────────────────── */
.rp-analytics-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
@media (max-width: 800px) { .rp-analytics-row { grid-template-columns: 1fr; } }
.ds-sub-note { font-size: 11px; color: var(--text-muted); white-space: nowrap; }

/* ── Leaderboard ─────────────────────────────────────────── */
.rp-lb-row { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid var(--border); }
.rp-lb-row:last-child { border-bottom: none; }
.rp-lb-rank {
  width: 22px; height: 22px; border-radius: 6px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 800; background: rgba(255,255,255,.06); color: var(--text-muted);
}
.rp-rank-1 { background: rgba(251,191,36,.15); color: var(--yellow); }
.rp-rank-2 { background: rgba(255,255,255,.1);  color: rgba(255,255,255,.7); }
.rp-rank-3 { background: rgba(251,146,60,.12);  color: var(--orange); }
.rp-lb-body { flex: 1; min-width: 0; }
.rp-lb-meta { font-size: 11px; color: var(--text-muted); display: block; margin-top: 1px; }
.rp-lb-count { font-size: 14px; font-weight: 700; color: var(--text-primary); white-space: nowrap; }

/* ── Player repeat table ─────────────────────────────────── */
.rp-player-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; border-bottom: 1px solid var(--border); }
.rp-player-row:last-child { border-bottom: none; }
.rp-player-row-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.rp-player-row-id   { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); }
.rp-player-row-right { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.rp-repeat-count { font-size: 13px; font-weight: 700; color: var(--orange); }

/* ── Drawer overlay ──────────────────────────────────────── */
.rp-drawer-overlay {
  position: fixed; inset: 0; z-index: 500;
  background: rgba(0,0,0,.45); backdrop-filter: blur(3px);
  display: flex; justify-content: flex-end;
}
.rp-drawer-panel {
  width: 440px; max-width: 95vw; height: 100%;
  background: var(--bg-surface); border-left: 1px solid var(--border);
  display: flex; flex-direction: column; overflow: hidden;
  box-shadow: -8px 0 40px rgba(0,0,0,.5);
}
.rp-drawer-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 20px; border-bottom: 1px solid var(--border); flex-shrink: 0;
}
.rp-drawer-title  { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rp-drawer-id     { font-size: 16px; font-weight: 800; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; }
.rp-drawer-close {
  width: 30px; height: 30px; border-radius: 8px; border: 1px solid var(--border);
  background: var(--bg-elevated); color: var(--text-muted); cursor: pointer;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  transition: all .15s;
}
.rp-drawer-close:hover { border-color: var(--border-light); color: var(--text-primary); }
.rp-drawer-body { flex: 1; overflow-y: auto; padding: 0; }

/* ── Drawer sections ─────────────────────────────────────── */
.rp-drawer-section { padding: 16px 20px; border-bottom: 1px solid var(--border); }
.rp-drawer-section:last-child { border-bottom: none; }
.rp-drawer-section-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--text-muted); margin-bottom: 10px; }
.rp-drawer-player-name { font-size: 15px; font-weight: 700; color: var(--text-primary); margin-bottom: 4px; }
.rp-drawer-id-row { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; }
.rp-drawer-id-val { font-size: 11.5px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); word-break: break-all; }
.rp-drawer-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.rp-drawer-self-note { display: flex; align-items: center; gap: 10px; }
.rp-drawer-self-desc { font-size: 12px; color: var(--text-muted); }
.rp-copy-btn {
  width: 24px; height: 24px; border: 1px solid var(--border); background: var(--bg-elevated);
  border-radius: 6px; color: var(--text-muted); cursor: pointer; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center; transition: all .15s;
}
.rp-copy-btn:hover { border-color: var(--border-light); color: var(--text-primary); }

/* ── Timeline ────────────────────────────────────────────── */
.rp-timeline { display: flex; flex-direction: column; }
.rp-tl-item  { display: flex; align-items: flex-start; gap: 12px; }
.rp-tl-dot   { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; margin-top: 3px; }
.rp-tl-open  .rp-tl-dot { background: var(--green); }
.rp-tl-close .rp-tl-dot { background: rgba(255,255,255,0.4); }
.rp-tl-pending .rp-tl-dot { background: var(--text-muted); }
.rp-tl-line  { width: 1px; height: 28px; background: var(--border-light); margin-left: 4.5px; }
.rp-tl-event { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.rp-tl-time  { font-size: 11.5px; color: var(--text-muted); margin-top: 2px; }
.rp-duration-section { background: rgba(255,255,255,.02); }
.rp-duration-val { margin-top: 0; }

/* ── Drawer transition ───────────────────────────────────── */
.rp-drawer-enter-active, .rp-drawer-leave-active { transition: opacity .2s; }
.rp-drawer-enter-active .rp-drawer-panel, .rp-drawer-leave-active .rp-drawer-panel { transition: transform .2s cubic-bezier(.22,1,.36,1); }
.rp-drawer-enter-from, .rp-drawer-leave-to { opacity: 0; }
.rp-drawer-enter-from .rp-drawer-panel, .rp-drawer-leave-to .rp-drawer-panel { transform: translateX(100%); }

/* ── Toast ───────────────────────────────────────────────── */
.rp-toast {
  position: fixed; bottom: 24px; right: 24px; z-index: 600;
  padding: 9px 16px; border-radius: var(--radius); font-size: 13px; font-weight: 600;
  background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary);
  pointer-events: none; box-shadow: 0 8px 32px rgba(0,0,0,.5);
}
.toast-enter-active, .toast-leave-active { transition: all .2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(6px); }
</style>

