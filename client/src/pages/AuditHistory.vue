<template>
  <div>
    <div class="page-header">
      <h2>Audit History</h2>
      <p>Account and permission changes by staff</p>
    </div>

    <div class="page-body">
      <!-- Controls -->
      <div class="ah-controls">
        <div class="ah-search-wrap">
          <span class="ah-search-icon" v-html="searchIcon" />
          <input v-model="search" class="ah-search" type="text" placeholder="Filter by staff or action…" @input="debounceLoad" />
        </div>
        <button class="ah-refresh-btn" @click="load" title="Refresh" v-html="refreshIcon" />
      </div>

      <!-- Summary strip -->
      <div class="ah-summary-strip">
        <div class="ah-stat">
          <div class="ah-stat-val">{{ summary.total }}</div>
          <div class="ah-stat-label">Total Actions</div>
        </div>
        <div class="ah-stat-divider" />
        <div class="ah-stat">
          <div class="ah-stat-val">{{ summary.today }}</div>
          <div class="ah-stat-label">Today</div>
        </div>
        <div class="ah-stat-divider" />
        <div class="ah-stat">
          <div class="ah-stat-val">{{ summary.actors }}</div>
          <div class="ah-stat-label">Staff Active</div>
        </div>
        <div class="ah-stat-divider" />
        <div class="ah-stat ah-stat-main">
          <div class="ah-stat-val">{{ summary.topActor || '—' }}</div>
          <div class="ah-stat-label">Most Active</div>
        </div>
      </div>

      <!-- Timeline grouped by day -->
      <div v-if="error" class="ah-error">{{ error }}</div>
      <div v-else-if="loading && !groups.length" class="ah-loading">Loading…</div>
      <div v-else-if="!groups.length" class="ah-empty">No audit records found.</div>

      <div v-else class="ah-timeline">
        <div v-for="group in groups" :key="group.date" class="ah-day-group">
          <div class="ah-day-header">
            <div class="ah-day-line" />
            <span class="ah-day-label">{{ group.dateLabel }}</span>
            <div class="ah-day-line" />
          </div>

          <div class="sec-card ah-day-card">
            <div
              v-for="log in group.logs" :key="log.id"
              class="ah-entry"
              :class="'ah-entry-' + getType(log)"
            >
              <div class="ah-entry-stripe" :class="'ah-stripe-' + getType(log)" />
              <div class="ah-entry-avatar" :class="'ah-avatar-' + getType(log)">{{ log.performed_by?.[0]?.toUpperCase() }}</div>
              <div class="ah-entry-main">
                <div class="ah-entry-action">
                  <span class="ah-entry-by">{{ log.performed_by }}</span>
                  {{ log.action }}
                  <span v-if="log.target_name && log.target_name.trim() !== ' '" class="ah-entry-target">{{ log.target_name }}</span>
                  <span v-else-if="log.target" class="ah-entry-target-id">{{ log.target }}</span>
                </div>
                <div class="ah-entry-meta">
                  <span class="ah-entry-time">{{ fmtTime(log.created_at) }}</span>
                  <span v-if="log.ip" class="ah-entry-ip">{{ log.ip }}</span>
                </div>
              </div>
              <span class="ah-type-badge" :class="'ah-badge-' + getType(log)">{{ getTypeLabel(log) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Load more -->
      <div v-if="canLoadMore" class="ah-load-more-wrap">
        <button class="ah-load-more-btn" :disabled="loading" @click="loadMore">
          {{ loading ? 'Loading…' : 'Load more' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'

const logs    = ref([])
const total   = ref(0)
const page    = ref(1)
const limit   = 100
const loading = ref(false)
const error   = ref('')
const search  = ref('')

let debounceTimer = null
function debounceLoad() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; logs.value = []; load() }, 350)
}

async function load() {
  loading.value = true; error.value = ''
  try {
    const { data } = await axios.get('/api/logs', {
      params: { page: page.value, limit, search: search.value }
    })
    if (page.value === 1) logs.value = data.logs || []
    else logs.value.push(...(data.logs || []))
    total.value = data.total || 0
  } catch (e) {
    error.value = e.response?.data?.error || e.message
  } finally {
    loading.value = false
  }
}

async function loadMore() { page.value++; await load() }

const canLoadMore = computed(() => logs.value.length < total.value)

// Group logs by date
const groups = computed(() => {
  const byDate = {}
  for (const log of logs.value) {
    const d = new Date(log.created_at)
    const key = d.toLocaleDateString('en-CA') // YYYY-MM-DD
    if (!byDate[key]) byDate[key] = { date: key, dateLabel: fmtDayLabel(d), logs: [] }
    byDate[key].logs.push(log)
  }
  return Object.values(byDate).sort((a, b) => b.date.localeCompare(a.date))
})

// Summary stats
const summary = computed(() => {
  const today = new Date().toLocaleDateString('en-CA')
  const todayCount = logs.value.filter(l => new Date(l.created_at).toLocaleDateString('en-CA') === today).length
  const actors = new Set(logs.value.map(l => l.performed_by)).size
  const actorCounts = {}
  for (const l of logs.value) actorCounts[l.performed_by] = (actorCounts[l.performed_by] || 0) + 1
  const topActor = Object.entries(actorCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || ''
  return { total: total.value, today: todayCount, actors, topActor }
})

function getType(log) {
  const a = (log.action || '').toLowerCase()
  if (a.startsWith('deleted') || a.startsWith('removed')) return 'delete'
  if (a.startsWith('edited') || a.startsWith('toggled') || a.startsWith('changed')) return 'edit'
  if (a.startsWith('created') || a.startsWith('added')) return 'create'
  if (a.includes('login')) return 'login'
  if (a.startsWith('viewed') || a.startsWith('searched')) return 'view'
  return 'info'
}

function getTypeLabel(log) {
  const m = { edit: 'Edit', create: 'Create', delete: 'Delete', login: 'Login', view: 'View', info: 'Info' }
  return m[getType(log)] || 'Info'
}

function fmtTime(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function fmtDayLabel(d) {
  const today = new Date()
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (d.toLocaleDateString('en-CA') === today.toLocaleDateString('en-CA')) return 'Today'
  if (d.toLocaleDateString('en-CA') === yesterday.toLocaleDateString('en-CA')) return 'Yesterday'
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}

const searchIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`
const refreshIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`

onMounted(load)
</script>

<style scoped>
.ah-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
.ah-search-wrap { position: relative; flex: 1; max-width: 420px; }
.ah-search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-muted); display: flex; }
.ah-search { width: 100%; padding: 9px 12px 9px 38px; border-radius: 10px; background: var(--bg-elevated); border: 1px solid var(--border-light); color: #fff; font-size: 13.5px; box-sizing: border-box; }
.ah-search::placeholder { color: var(--text-muted); }
.ah-refresh-btn { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 8px; padding: 8px; color: var(--text-muted); cursor: pointer; display: flex; align-items: center; }
.ah-refresh-btn:hover { color: #fff; }

/* Summary */
.ah-summary-strip {
  display: flex; align-items: center; gap: 0;
  background: var(--bg-elevated); border: 1px solid var(--border-light);
  border-radius: 12px; padding: 16px 20px; margin-bottom: 20px;
}
.ah-stat { display: flex; flex-direction: column; align-items: center; flex: 1; }
.ah-stat-val { font-size: 22px; font-weight: 800; color: #fff; line-height: 1; }
.ah-stat-label { font-size: 11px; color: var(--text-muted); margin-top: 4px; text-transform: uppercase; letter-spacing: .05em; }
.ah-stat-main .ah-stat-val { font-size: 15px; color: var(--accent-hover); }
.ah-stat-divider { width: 1px; height: 36px; background: var(--border-light); flex-shrink: 0; }

.ah-error  { color: #ef4444; background: rgba(239,68,68,.08); border: 1px solid rgba(239,68,68,.2); border-radius: 8px; padding: 12px 16px; font-size: 13px; margin-bottom: 12px; }
.ah-loading, .ah-empty { color: var(--text-muted); font-size: 13px; padding: 24px 0; }

/* Timeline */
.ah-timeline { display: flex; flex-direction: column; gap: 24px; }
.ah-day-group { }
.ah-day-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.ah-day-line { flex: 1; height: 1px; background: var(--border-light); }
.ah-day-label { font-size: 11.5px; color: var(--text-muted); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; white-space: nowrap; }

.sec-card { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 12px; overflow: hidden; }
.ah-day-card { }

/* Entries */
.ah-entry {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border-light);
}
.ah-entry:last-child { border-bottom: none; }
.ah-entry-stripe { width: 3px; height: 32px; border-radius: 2px; flex-shrink: 0; }
.ah-stripe-edit   { background: #eab308; }
.ah-stripe-create { background: #22c55e; }
.ah-stripe-delete { background: #ef4444; }
.ah-stripe-login  { background: #64748b; }
.ah-stripe-view   { background: rgba(255,255,255,.15); }
.ah-stripe-info   { background: rgba(255,255,255,.1); }

.ah-entry-avatar { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; flex-shrink: 0; }
.ah-avatar-edit   { background: rgba(234,179,8,.15); color: #eab308; }
.ah-avatar-create { background: rgba(100,116,139,.15); color: #94A3B8; }
.ah-avatar-delete { background: rgba(239,68,68,.15);  color: #ef4444; }
.ah-avatar-login  { background: rgba(100,116,139,.15); color: #94A3B8; }
.ah-avatar-view   { background: rgba(255,255,255,.07); color: var(--text-muted); }
.ah-avatar-info   { background: rgba(255,255,255,.07); color: var(--text-muted); }

.ah-entry-main { flex: 1; min-width: 0; }
.ah-entry-action { font-size: 13px; color: #fff; line-height: 1.4; }
.ah-entry-by { font-weight: 700; color: #fff; }
.ah-entry-target { margin-left: 4px; font-weight: 600; color: var(--accent-hover); }
.ah-entry-target-id { margin-left: 4px; font-family: monospace; font-size: 11.5px; color: var(--text-muted); }
.ah-entry-meta { display: flex; align-items: center; gap: 10px; margin-top: 2px; }
.ah-entry-time { font-size: 11px; color: var(--text-muted); font-family: monospace; }
.ah-entry-ip { font-size: 10.5px; color: rgba(255,255,255,.2); font-family: monospace; }

.ah-type-badge { font-size: 10px; padding: 2px 8px; border-radius: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; }
.ah-badge-edit   { background: rgba(234,179,8,.12); color: #eab308; }
.ah-badge-create { background: rgba(100,116,139,.12); color: #94A3B8; }
.ah-badge-delete { background: rgba(239,68,68,.12);  color: #ef4444; }
.ah-badge-login  { background: rgba(100,116,139,.12); color: #94A3B8; }
.ah-badge-view   { background: rgba(255,255,255,.05); color: var(--text-muted); }
.ah-badge-info   { background: rgba(255,255,255,.04); color: var(--text-muted); }

.ah-load-more-wrap { display: flex; justify-content: center; margin-top: 20px; }
.ah-load-more-btn { padding: 8px 24px; border-radius: 8px; font-size: 13px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; transition: all .15s; }
.ah-load-more-btn:hover { color: #fff; border-color: var(--accent); }
.ah-load-more-btn:disabled { opacity: .5; cursor: default; }
</style>

