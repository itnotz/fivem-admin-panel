<template>
  <div>
    <div class="page-header">
      <h2>Flagged Players</h2>
      <p>Players marked for review or monitoring</p>
    </div>

    <div class="page-body">

      <!-- Search + Add -->
      <div class="fl-controls">
        <div class="fl-search-wrap">
          <svg class="fl-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="fl-search" v-model="search" placeholder="Search name, license or reason…" @input="debounce" />
        </div>
        <button v-if="isAdmin" class="fl-add-btn" @click="openAdd">+ Add Flag</button>
      </div>

      <!-- Filter chips -->
      <div class="fl-chips">
        <button class="fl-chip" :class="{ active: filter === 'all' }" @click="setFilter('all')">
          All <span class="fl-chip-count">{{ total.toLocaleString() }}</span>
        </button>
        <button class="fl-chip fl-chip-red" :class="{ active: filter === 'active' }" @click="setFilter('active')">
          <span class="fl-chip-dot fl-dot-red" /> Active
        </button>
        <button class="fl-chip fl-chip-purple" :class="{ active: filter === 'admin' }" @click="setFilter('admin')">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          Admin Only
        </button>
      </div>

      <!-- Table card -->
      <div class="sec-card" style="padding:0">

        <!-- Table -->
        <div v-if="loading" class="loading"><div class="spinner" />Loading…</div>
        <div v-else-if="!records.length" class="inv-empty">No flagged players found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:44px">ID</th>
                  <th>Player</th>
                  <th>Reason</th>
                  <th style="width:80px">Status</th>
                  <th style="width:90px">Admin Only</th>
                  <th style="width:150px">Flagged At</th>
                  <th>Added By</th>
                  <th class="col-actions"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in records" :key="r.id" class="data-row">
                  <td class="col-id">{{ r.id }}</td>
                  <td>
                    <div v-if="r.player_name && r.player_name.trim() !== ' '" class="player-name">{{ r.player_name }}</div>
                    <div class="license-text">{{ r.license }}</div>
                  </td>
                  <td>
                    <div class="reason-main">{{ reasonMain(r.reason) }}</div>
                    <div v-if="reasonSub(r.reason)" class="reason-sub">{{ reasonSub(r.reason) }}</div>
                  </td>
                  <td>
                    <span :class="flaggedClass(r.flagged)">{{ flaggedLabel(r.flagged) }}</span>
                  </td>
                  <td>
                    <span v-if="r.admin_only" class="admin-badge">Admin Only</span>
                    <span v-else class="col-muted">—</span>
                  </td>
                  <td class="col-date">{{ formatDate(r.timestamp) }}</td>
                  <td>
                    <div v-if="r.added_by_name && r.added_by_name.trim() !== ' '" class="player-name" style="font-size:12px">{{ r.added_by_name }}</div>
                    <div class="license-text" style="font-size:10px">{{ r.added_by }}</div>
                  </td>
                  <td>
                    <div class="row-actions">
                      <button v-if="isAdmin" class="row-action-btn" @click="openEdit(r)" title="Edit Flag">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button v-if="isAdmin" class="row-action-btn row-action-danger" @click="confirmDelete(r)" title="Remove Flag">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="inv-pagination">
            <span class="inv-page-info">Showing {{ (page - 1) * limit + 1 }} to {{ Math.min(page * limit, total) }} of {{ total }} records</span>
            <div class="inv-page-controls">
              <button class="inv-page-btn" :disabled="page <= 1" @click="page--; load()">‹</button>
              <button v-for="p in visiblePages" :key="p" class="inv-page-btn" :class="{ active: p === page }" @click="page = p; load()">{{ p }}</button>
              <button class="inv-page-btn" :disabled="page >= totalPages" @click="page++; load()">›</button>
            </div>
            <div class="inv-perpage">
              <select v-model.number="limit" class="inv-sort-select" style="font-size:11px;padding:4px 6px" @change="page=1; load()">
                <option :value="25">25 / page</option>
                <option :value="50">50 / page</option>
                <option :value="100">100 / page</option>
              </select>
            </div>
          </div>
        </template>

      </div><!-- /.sec-card -->
    </div>

    <!-- Edit Modal -->
    <div v-if="editModal" class="modal-overlay" @click.self="editModal = null">
      <div class="modal">
        <div class="modal-title-row">
          <h3>{{ editModal._new ? 'Add Flag' : 'Edit Flag' }}</h3>
          <span v-if="!editModal._new" class="record-id">ID #{{ editModal.id }}</span>
        </div>

        <div class="form-group">
          <label>License <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="editForm.license" style="font-family:monospace;font-size:12px" placeholder="license:abc123…" />
        </div>

        <div class="form-group">
          <label>Reason <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="editForm.reason" placeholder="Rule 18 | 03/05/2026" />
        </div>

        <div class="form-group">
          <label>Added By (identifier)</label>
          <input type="text" v-model="editForm.added_by" style="font-family:monospace;font-size:12px" placeholder="char1:abc123…" />
        </div>

        <div class="form-group">
          <label>Notify <span style="color:var(--text-muted);font-weight:400">(JSON array)</span></label>
          <input type="text" v-model="editForm.notifyRaw" placeholder="[]" style="font-family:monospace;font-size:12px" />
          <div v-if="notifyError" style="color:var(--red);font-size:11px;margin-top:4px">{{ notifyError }}</div>
        </div>

        <div style="display:flex;gap:16px;margin-bottom:16px;align-items:center">
          <div class="form-group" style="margin-bottom:0;flex:1">
            <label>Status</label>
            <select v-model="editForm.flagged" style="width:100%">
              <option :value="1">Flagged</option>
              <option :value="2">Soft Ban</option>
              <option :value="0">Disabled</option>
            </select>
          </div>
          <div style="padding-top:20px">
            <label class="toggle-pill" :class="{ 'toggle-admin': editForm.admin_only }" @click="editForm.admin_only = !editForm.admin_only">
              <span class="toggle-dot" />{{ editForm.admin_only ? 'Admin Only' : 'All Staff' }}
            </label>
          </div>
        </div>

        <div v-if="editError" class="error-msg">{{ editError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="saving" @click="editModal = null">Cancel</button>
          <button class="btn btn-primary" :disabled="saving" @click="doSave">{{ saving ? 'Saving…' : (editModal._new ? 'Add Flag' : 'Save') }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:400px">
        <h3>Remove Flag</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Remove flag on <strong>{{ deleteTarget.player_name || deleteTarget.license }}</strong>? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deleting" @click="doDelete">{{ deleting ? 'Removing…' : 'Yes, remove' }}</button>
        </div>
      </div>
    </div>

    <transition name="toast">
      <div v-if="toast.show" class="toast" :class="'toast-' + toast.type">{{ toast.msg }}</div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'
import { usePerms } from '../context/usePerms.js'

const router = useRouter()
const { user } = useAuth()
const { canEdit: isAdmin } = usePerms()

const records = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const loading = ref(true)
const search = ref('')
const filter = ref('all')

const editModal = ref(null)
const editForm = ref({})
const editError = ref('')
const notifyError = ref('')
const saving = ref(false)

const deleteTarget = ref(null)
const deleting = ref(false)

const toast = ref({ show: false, msg: '', type: 'success' })

const FILTERS = [
  { key: 'all',    label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'admin',  label: 'Admin Only' },
]

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const visiblePages = computed(() => {
  const tot = totalPages.value
  const cur = page.value
  if (tot <= 7) return Array.from({ length: tot }, (_, i) => i + 1)
  const pages = new Set([1, tot, cur])
  for (let i = cur - 1; i <= cur + 1; i++) if (i > 0 && i <= tot) pages.add(i)
  return [...pages].sort((a, b) => a - b)
})

function flaggedLabel(v) {
  if (v === 2) return 'Soft Ban'
  if (v === 1) return 'Flagged'
  return 'Disabled'
}
function flaggedClass(v) {
  if (v === 2) return 'status-softban'
  if (v === 1) return 'status-active'
  return 'status-inactive'
}

function reasonMain(r) {
  if (!r) return '—'
  const parts = r.split('|')
  return parts[0].trim()
}
function reasonSub(r) {
  if (!r) return ''
  const parts = r.split('|')
  return parts.length > 1 ? parts.slice(1).join('|').trim() : ''
}
function formatDate(v) {
  if (!v) return '—'
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toLocaleString()
}

function setFilter(key) { filter.value = key; page.value = 1; load() }

let debounceTimer = null
function debounce() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; load() }, 350)
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/flagged', {
      params: { page: page.value, limit: limit.value, search: search.value, filter: filter.value }
    })
    records.value = data.records || []
    total.value = data.total || 0
  } catch (err) {
    console.error('Flagged load failed:', err)
  }
  loading.value = false
}

function openAdd() {
  editError.value = ''
  notifyError.value = ''
  editForm.value = { license: '', reason: '', added_by: '', notifyRaw: '[]', flagged: 1, admin_only: false }
  editModal.value = { _new: true }
}

function openEdit(r) {
  editError.value = ''
  notifyError.value = ''
  let notifyRaw = '[]'
  try { notifyRaw = JSON.stringify(typeof r.notify === 'string' ? JSON.parse(r.notify) : (r.notify || [])) } catch {}
  editForm.value = {
    license: r.license || '',
    reason: r.reason || '',
    added_by: r.added_by || '',
    notifyRaw,
    flagged: typeof r.flagged === 'number' ? r.flagged : (r.flagged ? 1 : 0),
    admin_only: !!r.admin_only,
  }
  editModal.value = r
}

async function doSave() {
  editError.value = ''
  notifyError.value = ''
  const f = editForm.value
  if (!f.license.trim()) { editError.value = 'License is required'; return }
  if (!f.reason.trim()) { editError.value = 'Reason is required'; return }
  let notify = []
  try { notify = JSON.parse(f.notifyRaw || '[]') }
  catch { notifyError.value = 'Notify must be valid JSON array'; return }

  saving.value = true
  try {
    const payload = { license: f.license.trim(), reason: f.reason.trim(), added_by: f.added_by.trim() || null, notify, flagged: f.flagged, admin_only: f.admin_only }
    if (editModal.value._new) {
      await axios.post('/api/flagged', payload)
      showToast('Flag added')
    } else {
      await axios.put(`/api/flagged/${editModal.value.id}`, payload)
      showToast('Flag updated')
    }
    editModal.value = null
    await load()
  } catch (err) {
    editError.value = err.response?.data?.error || 'Failed to save'
  }
  saving.value = false
}

function confirmDelete(r) { deleteTarget.value = r }

async function doDelete() {
  deleting.value = true
  try {
    await axios.delete(`/api/flagged/${deleteTarget.value.id}`)
    records.value = records.value.filter(r => r.id !== deleteTarget.value.id)
    total.value = Math.max(0, total.value - 1)
    showToast('Flag removed')
    deleteTarget.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to remove', 'error')
  }
  deleting.value = false
}

let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}

load()
</script>

<style scoped>
/* Controls row (Players-page style) */
.fl-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.fl-search-wrap { position: relative; flex: 1; min-width: 220px; }
.fl-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.fl-search { width: 100%; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 9px 13px 9px 34px; color: var(--text-primary); font-size: 13px; font-family: inherit; outline: none; transition: border-color 0.15s; box-sizing: border-box; }
.fl-search:focus { border-color: var(--accent); }
.fl-search::placeholder { color: var(--text-muted); }
.fl-add-btn { padding: 9px 16px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; font-weight: 600; font-family: inherit; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.fl-add-btn:hover { border-color: var(--border-light); color: var(--text-primary); }

/* Filter chips */
.fl-chips { display: flex; align-items: center; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; }
.fl-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; border: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.fl-chip:hover { border-color: var(--border-light); color: var(--text-primary); background: rgba(255,255,255,0.05); }
.fl-chip.active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); font-weight: 600; }
.fl-chip-count { font-size: 11px; font-weight: 700; opacity: 0.7; }
.fl-chip-dot { width: 7px; height: 7px; border-radius: 50%; }
.fl-dot-red { background: var(--red); }
.fl-chip-red.active { background: rgba(248,113,113,0.1); border-color: rgba(248,113,113,0.3); color: var(--red); }
.fl-chip-purple.active { background: rgba(139,92,246,0.1); border-color: rgba(139,92,246,0.3); color: #a78bfa; }

/* Card + table */
.sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }
.inv-empty { padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px; }
.col-actions { width: 80px; }
.row-actions { display: flex; gap: 5px; align-items: center; }
.row-action-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.row-action-btn:hover { background: rgba(255,255,255,0.06); color: var(--text-primary); border-color: rgba(255,255,255,0.12); }
.row-action-danger:hover { background: var(--red-dim); color: var(--red); border-color: rgba(248,113,113,0.3); }

/* Pagination */
.inv-pagination { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--border); }
.inv-page-info { font-size: 11px; color: var(--text-muted); }
.inv-page-controls { display: flex; gap: 3px; margin-left: auto; }
.inv-page-btn { background: transparent; border: 1px solid var(--border); color: var(--text-muted); border-radius: var(--radius); padding: 3px 8px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
.inv-page-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-primary); }
.inv-page-btn.active { background: var(--bg-active); color: var(--text-primary); border-color: var(--border-strong); }
.inv-page-btn:disabled { opacity: 0.3; cursor: default; }
.inv-perpage { margin-left: 8px; }
.inv-sort-select { background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-secondary); border-radius: var(--radius); outline: none; cursor: pointer; }

.data-row:hover { background: var(--bg-hover); }

.col-id { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: var(--text-muted); text-align: center; }
.col-date { font-size: 12px; color: var(--text-muted); }
.col-muted { color: var(--text-muted); font-size: 12px; }

.player-name { font-size: 13px; font-weight: 700; color: var(--text-primary); }
.license-text { font-size: 10.5px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); word-break: break-all; margin-top: 2px; }

.reason-main { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.reason-sub { font-size: 11.5px; color: var(--text-muted); margin-top: 2px; }

.status-active   { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 9px; border-radius: 10px; background: rgba(248,113,113,0.12); color: #f87171; border: 1px solid rgba(248,113,113,0.25); }
.status-softban  { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 9px; border-radius: 10px; background: rgba(251,191,36,0.12); color: #fbbf24; border: 1px solid rgba(251,191,36,0.25); }
.status-inactive { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 9px; border-radius: 10px; background: var(--bg-elevated); color: var(--text-muted); border: 1px solid var(--border); }
.admin-badge { display: inline-block; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 10px; background: rgba(139,92,246,0.12); color: #a78bfa; border: 1px solid rgba(139,92,246,0.25); }

.modal-title-row { display: flex; align-items: baseline; gap: 10px; margin-bottom: 16px; }
.modal-title-row h3 { margin: 0; }
.record-id { font-size: 12px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 6px; padding: 2px 8px; }

.toggle-pill { display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 7px 14px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); font-size: 13px; font-weight: 600; color: var(--text-muted); transition: all 0.15s; user-select: none; }
.toggle-pill:hover { border-color: var(--border-light); color: var(--text-primary); }
.toggle-on { border-color: rgba(248,113,113,0.4); background: rgba(248,113,113,0.08); color: #f87171; }
.toggle-admin { border-color: rgba(139,92,246,0.4); background: rgba(139,92,246,0.08); color: #a78bfa; }
.toggle-dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; flex-shrink: 0; }

.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }

.toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

