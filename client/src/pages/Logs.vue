<template>
  <div>
    <div class="page-header">
      <h2>Audit Logs</h2>
      <p>Complete trail of every action performed by staff</p>
    </div>

    <div class="page-body">
      <!-- Summary strip -->
      <div class="summary-strip">
        <div class="sum-stat">
          <div class="sum-val">{{ total.toLocaleString() }}</div>
          <div class="sum-label">Total Actions</div>
        </div>
        <div class="sum-divider" />
        <div class="sum-stat">
          <div class="sum-val">{{ todayCount }}</div>
          <div class="sum-label">Today</div>
        </div>
        <div class="sum-divider" />
        <div class="sum-stat">
          <div class="sum-val">{{ uniqueActors }}</div>
          <div class="sum-label">Staff Active</div>
        </div>
        <div class="sum-divider" />
        <div class="sum-stat">
          <div class="sum-val sum-pink">{{ topActor || '—' }}</div>
          <div class="sum-label">Most Active</div>
        </div>
      </div>

      <div class="toolbar">
        <input v-model="search" type="text" placeholder="Search by staff, action or target…" @input="debounceSearch" style="max-width:340px" />
        <div class="filter-pills">
          <button v-for="f in FILTERS" :key="f.key" class="pill" :class="{ active: typeFilter === f.key }" @click="setFilter(f.key)">
            <span class="pill-dot" :class="'dot-' + f.key" />{{ f.label }}
          </button>
        </div>
        <span class="entry-count">{{ total.toLocaleString() }} entries</span>
        <button class="btn btn-ghost btn-sm" style="margin-left:auto" @click="load()">Refresh</button>
      </div>

      <div class="log-card">
        <div v-if="loading" class="loading" style="padding:48px"><div class="spinner" />Loading…</div>
        <div v-else-if="!logs.length" class="empty" style="padding:48px">No log entries found</div>

        <template v-else>
          <div v-for="log in logs" :key="log.id" class="log-entry" :class="'entry-' + getType(log)">
            <div class="log-row" @click="toggle(log.id)">
              <div class="type-stripe" :class="'stripe-' + getType(log)" />

              <div class="col-time">
                <div class="time-date">{{ fmtDate(log.created_at) }}</div>
                <div class="time-clock">{{ fmtClock(log.created_at) }}</div>
              </div>

              <div class="col-staff">
                <div class="staff-avatar" :class="'avatar-' + getType(log)">{{ log.performed_by?.[0]?.toUpperCase() }}</div>
                <span class="staff-name">{{ log.performed_by }}</span>
              </div>

              <div class="col-main">
                <div class="action-text">{{ friendlyAction(log) }}</div>
                <div v-if="getChangedFields(log).length" class="action-sub">
                  {{ getChangedFields(log).slice(0, 4).join(', ') }}{{ getChangedFields(log).length > 4 ? ` +${getChangedFields(log).length - 4} more` : '' }}
                </div>
              </div>

              <div class="col-meta">
                <span v-if="log.target_name && log.target_name.trim() !== ' '" class="target-pill target-pill-name">{{ log.target_name }}</span>
                <span v-else-if="log.target" class="target-pill">{{ log.target }}</span>
                <span v-if="log.ip" class="ip-text">{{ log.ip }}</span>
              </div>

              <div class="col-badge">
                <span :class="'lbadge lbadge-' + getType(log)">{{ getTypeLabel(log) }}</span>
              </div>

              <div class="col-chevron" :class="{ open: expanded === log.id }">›</div>
            </div>

            <!-- Expanded diff -->
            <transition name="expand">
              <div v-if="expanded === log.id" class="log-diff" @click.stop>

                <!-- Target block — always shown when a target exists -->
                <div v-if="log.target" class="target-block">
                  <div v-if="log.target_name && log.target_name.trim() !== ' '" class="target-block-name">{{ log.target_name }}</div>
                  <div class="target-block-id">{{ log.target }}</div>
                </div>

                <!-- Before/After diff for edits -->
                <template v-if="getDiff(log)">
                  <div class="diff-summary">
                    <span class="diff-count">{{ getDiff(log).filter(r => r.changed).length }} field{{ getDiff(log).filter(r => r.changed).length !== 1 ? 's' : '' }} changed</span>
                    <label class="show-all-toggle">
                      <input type="checkbox" v-model="showAllFields" style="width:auto;margin-right:5px" />
                      Show unchanged
                    </label>
                  </div>
                  <div class="diff-rows">
                    <template v-for="r in getDiff(log)" :key="r.key">
                      <div v-if="r.changed || showAllFields" class="diff-row" :class="{ 'diff-row-changed': r.changed }">
                        <div class="diff-field">{{ r.label }}</div>
                        <div class="diff-values">
                          <span class="val-before">{{ fmt(r.before) }}</span>
                          <span class="diff-arrow">→</span>
                          <span class="val-after">{{ fmt(r.after) }}</span>
                        </div>
                      </div>
                    </template>
                  </div>
                </template>

                <!-- Data dump for creates/deletes -->
                <template v-else-if="getBody(log)">
                  <div class="diff-summary"><span class="diff-count">{{ getType(log) === 'delete' ? 'Removed' : 'Created' }}</span></div>
                  <div class="diff-rows">
                    <div v-for="[k, v] in Object.entries(getBody(log))" :key="k" class="diff-row">
                      <div class="diff-field">{{ fieldLabel(k) }}</div>
                      <div class="diff-values"><span class="val-neutral">{{ fmt(v) }}</span></div>
                    </div>
                  </div>
                </template>

                <!-- Search query for views -->
                <template v-else-if="getQuery(log)">
                  <div class="diff-summary"><span class="diff-count">Search parameters</span></div>
                  <div class="diff-rows">
                    <div v-for="[k, v] in Object.entries(getQuery(log))" :key="k" class="diff-row">
                      <div class="diff-field">{{ fieldLabel(k) }}</div>
                      <div class="diff-values"><span class="val-neutral">{{ fmt(v) }}</span></div>
                    </div>
                  </div>
                </template>

                <div v-else-if="!log.target" class="diff-empty">No detail recorded</div>
              </div>
            </transition>
          </div>
        </template>
      </div>

      <div class="pagination">
        <button :disabled="page <= 1" @click="page--; load()">← Prev</button>
        <span class="page-info">Page {{ page }} of {{ totalPages }}</span>
        <button :disabled="page >= totalPages" @click="page++; load()">Next →</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'

const logs = ref([])
const total = ref(0)
const page = ref(1)
const limit = 50
const loading = ref(true)
const search = ref('')
const typeFilter = ref('')
const expanded = ref(null)
const showAllFields = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

const todayKey   = new Date().toLocaleDateString('en-CA')
const todayCount  = computed(() => logs.value.filter(l => new Date(l.created_at).toLocaleDateString('en-CA') === todayKey).length)
const uniqueActors = computed(() => new Set(logs.value.map(l => l.performed_by)).size)
const topActor    = computed(() => {
  const counts = {}
  for (const l of logs.value) counts[l.performed_by] = (counts[l.performed_by] || 0) + 1
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || ''
})

const FILTERS = [
  { key: '',       label: 'All' },
  { key: 'edit',   label: 'Edits' },
  { key: 'create', label: 'Creates' },
  { key: 'delete', label: 'Deletes' },
  { key: 'view',   label: 'Views' },
  { key: 'login',  label: 'Logins' },
]

// Human-readable field name map
const FIELD_LABELS = {
  firstname: 'First Name', lastname: 'Last Name', dateofbirth: 'Date of Birth',
  gender: 'Gender', nationality: 'Nationality', height: 'Height',
  job: 'Job', job_grade: 'Job Grade', job_label: 'Job Title',
  cash: 'Cash', bank: 'Bank', dirty_money: 'Dirty Money', crypto: 'Crypto',
  model: 'Vehicle Model', plate: 'Plate', garage: 'Garage', fuel: 'Fuel Level',
  engine: 'Engine Health', body: 'Body Health', color1: 'Primary Colour',
  color2: 'Secondary Colour', nickname: 'Nickname', label: 'Label',
  amount: 'Amount', status: 'Status', paid: 'Paid', paid_at: 'Paid At',
  target_type: 'Target Type', target: 'Target', sender: 'Sender',
  recipient: 'Recipient', summary: 'Summary', identifier: 'Identifier',
  owner: 'Owner', name: 'Inventory Name', items: 'Items',
  disabled: 'Disabled', group: 'Group', role: 'Role',
  username: 'Username', password: 'Password',
  mods: 'Modifications', extras: 'Extras',
  search: 'Search Query',
}

function fieldLabel(k) {
  return FIELD_LABELS[k] || k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

function getType(log) {
  const a = (log.action || '').toLowerCase()
  if (a.includes('failed') || a.includes('error')) return 'failed'
  if (a.startsWith('deleted') || a.startsWith('removed')) return 'delete'
  if (a.startsWith('edited') || a.startsWith('toggled') || a.startsWith('changed')) return 'edit'
  if (a.startsWith('created') || a.startsWith('added')) return 'create'
  if (a.includes('login')) return 'login'
  if (a.startsWith('viewed') || a.startsWith('searched')) return 'view'
  return 'info'
}

function getTypeLabel(log) {
  const map = { edit: 'Edit', create: 'Create', delete: 'Delete', failed: 'Failed', login: 'Login', view: 'View', info: 'Info' }
  return map[getType(log)] || 'Info'
}

function friendlyAction(log) {
  return log.action || '—'
}

function parsedDetails(log) {
  try { return JSON.parse(log.details) } catch { return null }
}

function getDiff(log) {
  const d = parsedDetails(log)
  if (!d?.before || !d?.after) return null
  const skip = new Set(['success', 'newPlate', 'password'])
  const keys = [...new Set([...Object.keys(d.before), ...Object.keys(d.after)])].filter(k => !skip.has(k))
  return keys.map(k => ({
    key: k,
    label: fieldLabel(k),
    before: d.before[k],
    after: d.after[k],
    changed: JSON.stringify(d.before[k]) !== JSON.stringify(d.after[k])
  }))
}

function getChangedFields(log) {
  const diff = getDiff(log)
  if (!diff) return []
  return diff.filter(r => r.changed).map(r => r.label)
}

function getBody(log) {
  const d = parsedDetails(log)
  if (!d) return null
  const body = d.after || d.before || d.body
  if (!body || typeof body !== 'object') return null
  const skip = new Set(['success', 'password'])
  const out = Object.fromEntries(Object.entries(body).filter(([k]) => !skip.has(k)))
  return Object.keys(out).length ? out : null
}

function getQuery(log) {
  const d = parsedDetails(log)
  if (!d?.query) return null
  const q = { ...d.query }
  delete q.page; delete q.limit
  return Object.keys(q).length ? q : null
}

function fmt(val) {
  if (val === null || val === undefined) return '—'
  if (typeof val === 'boolean') return val ? 'Yes' : 'No'
  if (typeof val === 'object') {
    const s = JSON.stringify(val)
    return s.length > 120 ? s.slice(0, 118) + '…' : s
  }
  const s = String(val)
  return s.length > 120 ? s.slice(0, 118) + '…' : s
}

function fmtDate(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}
function fmtClock(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function toggle(id) {
  expanded.value = expanded.value === id ? null : id
  showAllFields.value = false
}

function setFilter(key) { typeFilter.value = key; page.value = 1; load() }

let searchTimer = null
function debounceSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { page.value = 1; load() }, 350)
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/logs', {
      params: { page: page.value, limit, search: search.value, type: typeFilter.value }
    })
    logs.value = data.logs
    total.value = data.total
  } catch {}
  loading.value = false
}

onMounted(load)
</script>

<style scoped>
.summary-strip { display: flex; align-items: center; background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 12px; padding: 16px 20px; margin-bottom: 16px; gap: 0; }
.sum-stat { display: flex; flex-direction: column; align-items: center; flex: 1; }
.sum-val { font-size: 22px; font-weight: 800; color: #fff; line-height: 1; }
.sum-pink { font-size: 15px; color: var(--accent-hover); }
.sum-label { font-size: 11px; color: var(--text-muted); margin-top: 4px; text-transform: uppercase; letter-spacing: .05em; }
.sum-divider { width: 1px; height: 36px; background: var(--border-light); flex-shrink: 0; }

.toolbar { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
.filter-pills { display: flex; gap: 5px; flex-wrap: wrap; }
.pill { display: flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 20px; border: 1px solid var(--border); background: transparent; color: var(--text-muted); font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.pill:hover { color: var(--text-primary); border-color: var(--border-light); }
.pill.active { background: var(--bg-elevated); color: var(--text-primary); border-color: var(--border-light); }
.pill-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.dot-edit   { background: #fbbf24; }
.dot-create { background: #4ade80; }
.dot-delete { background: #f87171; }
.dot-view   { background: rgba(255,255,255,0.2); }
.dot-login  { background: #38bdf8; }
.dot-       { background: rgba(255,255,255,0.15); }
.entry-count { font-size: 12px; color: var(--text-muted); white-space: nowrap; }

/* Log card */
.log-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }

/* Entry */
.log-entry { border-bottom: 1px solid var(--border); }
.log-entry:last-child { border-bottom: none; }

/* Row */
.log-row {
  display: grid;
  grid-template-columns: 4px 80px 140px 1fr auto auto 28px;
  align-items: center;
  gap: 0 12px;
  padding: 10px 16px 10px 0;
  cursor: pointer;
  transition: background 0.1s;
}
.log-row:hover { background: var(--bg-hover); }

/* Stripe */
.type-stripe { width: 4px; height: 100%; min-height: 40px; border-radius: 0; align-self: stretch; flex-shrink: 0; }
.stripe-edit    { background: #fbbf24; }
.stripe-create  { background: #4ade80; }
.stripe-delete  { background: #f87171; }
.stripe-failed  { background: #f87171; }
.stripe-login   { background: #38bdf8; }
.stripe-view    { background: rgba(255,255,255,0.1); }
.stripe-info    { background: rgba(255,255,255,0.08); }

/* Time */
.col-time { display: flex; flex-direction: column; gap: 1px; }
.time-date { font-size: 12px; font-weight: 600; color: var(--text-secondary); }
.time-clock { font-size: 10.5px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; }

/* Staff */
.col-staff { display: flex; align-items: center; gap: 8px; overflow: hidden; }
.staff-avatar { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; flex-shrink: 0; }
.avatar-edit    { background: rgba(251,191,36,0.15);  color: #fbbf24; }
.avatar-create  { background: rgba(100,116,139,0.15); color: #94A3B8; }
.avatar-delete  { background: rgba(248,113,113,0.15); color: #f87171; }
.avatar-failed  { background: rgba(248,113,113,0.15); color: #f87171; }
.avatar-login   { background: rgba(56,189,248,0.15);  color: #38bdf8; }
.avatar-view    { background: rgba(255,255,255,0.06); color: var(--text-muted); }
.avatar-info    { background: rgba(255,255,255,0.06); color: var(--text-muted); }
.staff-name { font-size: 13px; font-weight: 700; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Main */
.col-main { overflow: hidden; }
.action-text { font-size: 13px; color: var(--text-primary); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.action-sub { font-size: 11px; color: var(--text-muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* Meta */
.col-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; }
.target-pill { font-size: 10.5px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 6px; padding: 1px 7px; white-space: nowrap; max-width: 180px; overflow: hidden; text-overflow: ellipsis; }
.target-pill-name { font-family: inherit !important; font-size: 12px !important; font-weight: 600; color: var(--text-secondary) !important; }

.target-block { padding: 10px 12px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 10px; }
.target-block-name { font-size: 14px; font-weight: 700; color: var(--text-primary); margin-bottom: 3px; }
.target-block-id { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); }
.ip-text { font-size: 10px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; }

/* Badge */
.lbadge { display: inline-block; padding: 2px 9px; border-radius: 20px; font-size: 10px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; white-space: nowrap; }
.lbadge-edit    { background: rgba(251,191,36,0.12);  color: #fbbf24; border: 1px solid rgba(251,191,36,0.2); }
.lbadge-create  { background: rgba(100,116,139,0.12); color: #94A3B8; border: 1px solid rgba(100,116,139,0.2); }
.lbadge-delete  { background: rgba(248,113,113,0.12); color: #f87171; border: 1px solid rgba(248,113,113,0.2); }
.lbadge-failed  { background: rgba(248,113,113,0.12); color: #f87171; border: 1px solid rgba(248,113,113,0.2); }
.lbadge-login   { background: rgba(56,189,248,0.1);   color: #38bdf8; border: 1px solid rgba(56,189,248,0.2); }
.lbadge-view    { background: var(--bg-elevated); color: var(--text-muted);  border: 1px solid var(--border); }
.lbadge-info    { background: var(--bg-elevated); color: var(--text-muted);  border: 1px solid var(--border); }

/* Chevron */
.col-chevron { font-size: 20px; color: var(--text-muted); text-align: right; line-height: 1; display: inline-block; transition: transform 0.18s; }
.col-chevron.open { transform: rotate(90deg); color: var(--text-secondary); }

/* Diff panel */
.log-diff { padding: 0 16px 16px 20px; }

.diff-summary { display: flex; align-items: center; justify-content: space-between; padding: 10px 0 10px; }
.diff-count { font-size: 12px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; }
.show-all-toggle { font-size: 11.5px; color: var(--text-muted); cursor: pointer; display: flex; align-items: center; }

.diff-rows { display: flex; flex-direction: column; gap: 2px; }

.diff-row {
  display: grid;
  grid-template-columns: 160px 1fr;
  align-items: center;
  border-radius: 6px;
  padding: 7px 10px;
  gap: 12px;
  background: var(--bg-elevated);
}
.diff-row-changed { background: var(--bg-active); }

.diff-field { font-size: 12px; font-weight: 600; color: var(--text-secondary); }
.diff-values { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; font-family: 'JetBrains Mono', monospace; }

.val-before { color: #f87171; text-decoration: line-through; opacity: 0.8; }
.val-after  { color: #4ade80; font-weight: 600; }
.val-neutral { color: var(--text-secondary); }
.diff-arrow { color: var(--text-muted); font-size: 14px; flex-shrink: 0; }

.diff-empty { font-size: 12.5px; color: var(--text-muted); padding: 8px 0; font-style: italic; }

/* Expand animation */
.expand-enter-active, .expand-leave-active { transition: opacity 0.15s; }
.expand-enter-from, .expand-leave-to { opacity: 0; }
</style>

