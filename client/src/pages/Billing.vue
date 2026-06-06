<template>
  <div>
    <div class="page-header">
      <h2>Billing</h2>
      <p>Invoices from billing &amp; vivum_invoices, ordered by date</p>
    </div>

    <div class="page-body">

      <!-- Search -->
      <div class="bl-controls">
        <div class="bl-search-wrap">
          <svg class="bl-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="bl-search" v-model="search" placeholder="Search recipient, sender, label…" @input="debounce" />
        </div>
      </div>

      <!-- Filter chips -->
      <div class="bl-chips">
        <button class="bl-chip" :class="{ active: filter === 'all' }" @click="setFilter('all')">
          All <span class="bl-chip-count">{{ total.toLocaleString() }}</span>
        </button>
        <button class="bl-chip bl-chip-purple" :class="{ active: filter === 'billing' }" @click="setFilter('billing')">
          <span class="bl-chip-dot bl-dot-purple" /> Billing
        </button>
        <button class="bl-chip bl-chip-blue" :class="{ active: filter === 'invoice' }" @click="setFilter('invoice')">
          <span class="bl-chip-dot bl-dot-blue" /> Invoices
        </button>
      </div>

      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner" />Loading…</div>
        <div v-else-if="!records.length" class="bl-empty">No records found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:80px">Source</th>
                  <th>Recipient</th>
                  <th>Sender</th>
                  <th>Description</th>
                  <th style="width:100px">Amount</th>
                  <th style="width:140px">Date</th>
                  <th style="width:100px">Status</th>
                  <th style="width:80px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in records" :key="r.source + r.id" class="bl-row">
                  <td><span :class="'source-badge badge-' + r.source">{{ r.source === 'billing' ? 'Billing' : 'Invoice' }}</span></td>
                  <td>
                    <div v-if="r.recipient_name && r.recipient_name.trim() !== ' '" class="player-link" @click="goPlayer(r.recipient)">{{ r.recipient_name }}</div>
                    <div class="owner-id">{{ r.recipient }}</div>
                  </td>
                  <td>
                    <div class="owner-id">{{ r.sender_label || r.sender }}</div>
                    <div v-if="r.sender_label" class="sub-text">{{ r.sender }}</div>
                  </td>
                  <td>
                    <div class="label-text">{{ r.label || r.summary || '—' }}</div>
                    <div v-if="r.target" class="sub-text">{{ r.target_type }} › {{ r.target }}</div>
                  </td>
                  <td class="col-amount">{{ formatAmount(r.amount) }}</td>
                  <td class="col-date">{{ formatDate(r.ts) }}</td>
                  <td>
                    <span v-if="r.source === 'billing'" :class="'status-badge ' + (r.paid ? 'status-paid' : 'status-unpaid')">{{ r.paid ? 'Paid' : 'Unpaid' }}</span>
                    <span v-else :class="'status-badge status-' + (r.status || 'pending')">{{ r.status || 'pending' }}</span>
                  </td>
                  <td>
                    <div class="row-actions">
                      <button v-if="isAdmin" class="row-action-btn" @click="openEdit(r)" title="Edit">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button v-if="isAdmin" class="row-action-btn row-action-danger" @click="confirmDelete(r)" title="Delete">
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
      </div>
    </div>

    <!-- Edit Modal — Billing -->
    <div v-if="editModal && editModal.source === 'billing'" class="modal-overlay" @click.self="editModal = null">
      <div class="modal">
        <div class="modal-title-row">
          <h3>Edit Billing Record</h3>
          <span class="record-id">ID #{{ editModal.id }}</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Recipient (identifier)</label>
            <input type="text" v-model="editForm.identifier" style="font-family:monospace;font-size:12px" placeholder="char1:abc123…" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Sender (identifier)</label>
            <input type="text" v-model="editForm.sender" style="font-family:monospace;font-size:12px" placeholder="char1:abc123…" />
          </div>
        </div>
        <div class="form-group">
          <label>Description</label>
          <input type="text" v-model="editForm.label" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Target Type</label>
            <input type="text" v-model="editForm.target_type" placeholder="e.g. society" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Target</label>
            <input type="text" v-model="editForm.target" placeholder="e.g. society_police" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Amount</label>
            <input type="number" v-model.number="editForm.amount" min="0" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Date</label>
            <input type="text" v-model="editForm.date" placeholder="YYYY-MM-DDTHH:MM" class="dt-input" />
          </div>
        </div>
        <div class="paid-row">
          <label class="paid-toggle" :class="{ 'paid-on': editForm.paid }" @click="editForm.paid = !editForm.paid">
            <span class="paid-dot" />
            <span>{{ editForm.paid ? 'Paid' : 'Unpaid' }}</span>
          </label>
          <div v-if="editForm.paid" class="form-group" style="margin:0;flex:1">
            <label>Paid At</label>
            <input type="text" v-model="editForm.paid_at" placeholder="YYYY-MM-DDTHH:MM" class="dt-input" />
          </div>
        </div>
        <div v-if="editError" class="error-msg">{{ editError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="saving" @click="editModal = null">Cancel</button>
          <button class="btn btn-primary" :disabled="saving" @click="doEdit">{{ saving ? 'Saving…' : 'Save' }}</button>
        </div>
      </div>
    </div>

    <!-- Edit Modal — Invoice -->
    <div v-if="editModal && editModal.source === 'invoice'" class="modal-overlay" @click.self="editModal = null">
      <div class="modal">
        <h3>Edit Invoice <span class="col-id">#{{ editModal.id }}</span></h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Sender (identifier)</label>
            <input type="text" v-model="editForm.sender" style="font-family:monospace;font-size:12px" placeholder="char1:abc123…" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Sender Partner</label>
            <input type="text" v-model="editForm.sender_partner" style="font-family:monospace;font-size:12px" placeholder="optional" />
          </div>
        </div>
        <div class="form-group">
          <label>Recipient (identifier)</label>
          <input type="text" v-model="editForm.recipient" style="font-family:monospace;font-size:12px" placeholder="char1:abc123…" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Sender Label</label>
            <input type="text" v-model="editForm.sender_label" placeholder="Business name…" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Recipient Label</label>
            <input type="text" v-model="editForm.recipient_label" placeholder="Business name…" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Status</label>
            <select v-model="editForm.status">
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="cancelled">Cancelled</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label>Amount</label>
            <input type="number" v-model.number="editForm.amount" min="0" />
          </div>
        </div>
        <div class="form-group">
          <label>Timestamp</label>
          <input type="datetime-local" v-model="editForm.timestamp" />
        </div>
        <div class="form-group">
          <label>Summary</label>
          <textarea v-model="editForm.summary" rows="3" style="resize:vertical" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Payments</label>
            <input type="number" v-model.number="editForm.payments_num" min="1" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Period (days)</label>
            <input type="number" v-model.number="editForm.payments_period" min="1" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Completed</label>
            <input type="number" v-model.number="editForm.current_payment" min="0" />
          </div>
        </div>
        <div v-if="editError" class="error-msg">{{ editError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="saving" @click="editModal = null">Cancel</button>
          <button class="btn btn-primary" :disabled="saving" @click="doEdit">{{ saving ? 'Saving…' : 'Save' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Record</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete this {{ deleteTarget.source === 'billing' ? 'billing record' : 'invoice' }} for
          <strong>{{ formatAmount(deleteTarget.amount) }}</strong>? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deleting" @click="doDelete">{{ deleting ? 'Deleting…' : 'Yes, delete' }}</button>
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
const saving = ref(false)

const deleteTarget = ref(null)
const deleting = ref(false)

const toast = ref({ show: false, msg: '', type: 'success' })

const FILTERS = [
  { key: 'all',     label: 'All' },
  { key: 'billing', label: 'Billing' },
  { key: 'invoice', label: 'Invoices' },
]

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const visiblePages = computed(() => {
  const tot = totalPages.value, cur = page.value
  if (tot <= 7) return Array.from({ length: tot }, (_, i) => i + 1)
  const pages = new Set([1, tot, cur])
  for (let i = cur - 1; i <= cur + 1; i++) if (i > 0 && i <= tot) pages.add(i)
  return [...pages].sort((a, b) => a - b)
})

function formatAmount(v) {
  if (v == null) return '—'
  return '$' + Number(v).toLocaleString()
}
function formatDate(v) {
  if (!v) return '—'
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toLocaleString()
}
function goPlayer(identifier) {
  if (identifier) router.push('/players/' + encodeURIComponent(identifier))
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
    const { data } = await axios.get('/api/billing', {
      params: { page: page.value, limit: limit.value, search: search.value, filter: filter.value }
    })
    records.value = data.records || []
    total.value = data.total || 0
  } catch (err) {
    console.error('Billing load failed:', err)
  }
  loading.value = false
}

function toLocalDT(v) {
  if (!v) return ''
  const d = new Date(v)
  if (isNaN(d.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function openEdit(r) {
  editError.value = ''
  if (r.source === 'billing') {
    editForm.value = {
      identifier: r.recipient || '',
      sender: r.sender || '',
      label: r.label || '',
      amount: r.amount || 0,
      paid: !!r.paid,
      paid_at: toLocalDT(r.paid_at),
      target_type: r.target_type || '',
      target: r.target || '',
      date: toLocalDT(r.ts),
    }
  } else {
    editForm.value = {
      status: r.status || 'pending',
      sender: r.sender || '',
      sender_partner: r.sender_partner || '',
      recipient: r.recipient || '',
      sender_label: r.sender_label || '',
      recipient_label: r.recipient_label || '',
      amount: r.amount || 0,
      summary: r.summary || '',
      payments_num: r.payments_num || 1,
      payments_period: r.payments_period || 1,
      current_payment: r.current_payment || 0,
      timestamp: toLocalDT(r.ts),
    }
  }
  editModal.value = r
}

async function doEdit() {
  saving.value = true
  editError.value = ''
  try {
    const endpoint = editModal.value.source === 'billing'
      ? `/api/billing/billing/${editModal.value.id}`
      : `/api/billing/invoice/${editModal.value.id}`
    await axios.put(endpoint, editForm.value)
    await load()
    editModal.value = null
    showToast('Saved')
  } catch (err) {
    editError.value = err.response?.data?.error || 'Failed to save'
  }
  saving.value = false
}

function confirmDelete(r) { deleteTarget.value = r }

async function doDelete() {
  deleting.value = true
  try {
    const endpoint = deleteTarget.value.source === 'billing'
      ? `/api/billing/billing/${deleteTarget.value.id}`
      : `/api/billing/invoice/${deleteTarget.value.id}`
    await axios.delete(endpoint)
    records.value = records.value.filter(r => !(r.source === deleteTarget.value.source && r.id === deleteTarget.value.id))
    total.value = Math.max(0, total.value - 1)
    showToast('Deleted')
    deleteTarget.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to delete', 'error')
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
/* ── Controls ── */
.bl-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.bl-search-wrap { position: relative; flex: 1; }
.bl-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.bl-search { width: 100%; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 9px 13px 9px 34px; color: var(--text-primary); font-size: 13px; font-family: inherit; outline: none; transition: border-color 0.15s; box-sizing: border-box; }
.bl-search:focus { border-color: var(--accent); }
.bl-search::placeholder { color: var(--text-muted); }

/* ── Chips ── */
.bl-chips { display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; }
.bl-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; border: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.bl-chip:hover { border-color: var(--border-light); color: var(--text-primary); background: rgba(255,255,255,0.05); }
.bl-chip.active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); font-weight: 600; }
.bl-chip-count { font-size: 11px; font-weight: 700; opacity: 0.7; }
.bl-chip-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.bl-dot-purple { background: #a78bfa; }
.bl-dot-blue   { background: #94A3B8; }
.bl-chip-purple.active { background: rgba(139,92,246,0.1); border-color: rgba(139,92,246,0.3); color: #a78bfa; }
.bl-chip-blue.active   { background: rgba(100,116,139,0.12); border-color: rgba(100,116,139,0.25); color: #94A3B8; }

/* ── Card ── */
.sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }
.bl-empty { padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px; }

/* ── Table ── */
.bl-row:hover { background: var(--bg-hover); }
.row-actions { display: flex; gap: 5px; align-items: center; }
.row-action-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.row-action-btn:hover { background: rgba(255,255,255,0.06); color: var(--text-primary); border-color: rgba(255,255,255,0.12); }
.row-action-danger:hover { background: var(--red-dim); color: var(--red); border-color: rgba(248,113,113,0.3); }

/* ── Pagination ── */
.inv-pagination { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--border); }
.inv-page-info { font-size: 11px; color: var(--text-muted); }
.inv-page-controls { display: flex; gap: 3px; margin-left: auto; }
.inv-page-btn { background: transparent; border: 1px solid var(--border); color: var(--text-muted); border-radius: var(--radius); padding: 3px 8px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
.inv-page-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-primary); }
.inv-page-btn.active { background: var(--bg-active); color: var(--text-primary); border-color: var(--border-strong); }
.inv-page-btn:disabled { opacity: 0.3; cursor: default; }
.inv-perpage { margin-left: 8px; }
.inv-sort-select { background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-secondary); border-radius: var(--radius); outline: none; cursor: pointer; }

.source-badge { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 10px; white-space: nowrap; }
.badge-billing { background: rgba(139,92,246,0.12); color: #a78bfa; border: 1px solid rgba(139,92,246,0.25); }
.badge-invoice { background: rgba(100,116,139,0.12); color: #94A3B8; border: 1px solid rgba(100,116,139,0.22); }

.owner-id { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); word-break: break-all; }
.sub-text { font-size: 11px; color: var(--text-muted); margin-top: 1px; }
.player-link { color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 13px; }
.player-link:hover { text-decoration: underline; }

.label-text { font-size: 13px; color: var(--text-primary); }
.col-id { color: var(--text-muted); font-family: 'JetBrains Mono', monospace; font-size: 11px; }
.col-amount { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 600; color: var(--text-primary); text-align: right; padding-right: 12px !important; }
.col-date { font-size: 12px; color: var(--text-muted); }

.data-row:hover { background: var(--bg-hover); }

.status-badge { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 10px; white-space: nowrap; }
.status-paid    { background: rgba(255,255,255,0.07); color: var(--text-secondary); border: 1px solid rgba(255,255,255,0.12); }
.status-unpaid  { background: rgba(248,113,113,0.1); color: var(--red);   border: 1px solid rgba(248,113,113,0.25); }
.status-pending { background: rgba(251,191,36,0.12); color: #fbbf24;      border: 1px solid rgba(251,191,36,0.25); }
.status-cancelled { background: var(--bg-elevated); color: var(--text-muted); border: 1px solid var(--border); }
.status-overdue { background: rgba(248,113,113,0.1); color: var(--red);   border: 1px solid rgba(248,113,113,0.25); }

select { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); border-radius: var(--radius); padding: 8px 10px; font-family: inherit; font-size: 13px; outline: none; width: 100%; transition: border-color 0.15s; }
select:focus { border-color: rgba(59,130,246,0.5); box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }

textarea { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); border-radius: var(--radius); padding: 8px 10px; font-family: inherit; outline: none; width: 100%; transition: border-color 0.15s; font-size: 13px; }
textarea:focus { border-color: rgba(59,130,246,0.5); box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }

.modal-title-row { display: flex; align-items: baseline; gap: 10px; margin-bottom: 16px; }
.modal-title-row h3 { margin: 0; }
.record-id { font-size: 12px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 6px; padding: 2px 8px; }

.dt-input { font-family: 'JetBrains Mono', monospace !important; font-size: 12px !important; letter-spacing: 0.03em; }

.paid-row { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 16px; }
.paid-toggle { display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 8px 14px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); font-size: 13px; font-weight: 600; color: var(--text-muted); transition: all 0.15s; user-select: none; white-space: nowrap; }
.paid-toggle:hover { border-color: var(--border-light); color: var(--text-primary); }
.paid-toggle.paid-on { border-color: rgba(255,255,255,0.2); background: rgba(255,255,255,0.07); color: var(--text-primary); }
.paid-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--text-muted); transition: background 0.15s; flex-shrink: 0; }
.paid-on .paid-dot { background: rgba(255,255,255,0.7); }

.toggle-label { display: flex; align-items: center; font-size: 13px; color: var(--text-secondary); cursor: pointer; }

.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }

.toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

