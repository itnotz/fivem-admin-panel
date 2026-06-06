<template>
  <div>
    <div class="page-header">
      <h2>Billing</h2>
      <p>Invoices from billing &amp; vivum_invoices, ordered by date</p>
    </div>

    <div class="page-body">
      <div class="toolbar">
        <input v-model="search" type="text" placeholder="Search recipient, sender, label…" @input="debounce" style="max-width:340px" />
        <div class="filter-pills">
          <button v-for="f in FILTERS" :key="f.key" class="pill" :class="{ active: filter === f.key }" @click="setFilter(f.key)">{{ f.label }}</button>
        </div>
        <span class="item-count">{{ total.toLocaleString() }} records</span>
      </div>

      <div class="card" style="padding:0">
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
                <th style="width:90px"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="8" style="text-align:center;padding:32px;color:var(--text-muted)">
                  <div class="loading" style="padding:0"><div class="spinner" />Loading…</div>
                </td>
              </tr>
              <tr v-else-if="!records.length">
                <td colspan="8" class="empty">No records found</td>
              </tr>
              <tr v-else v-for="r in records" :key="r.source + r.id" class="data-row">
                <td>
                  <span :class="'source-badge badge-' + r.source">{{ r.source === 'billing' ? 'Billing' : 'Invoice' }}</span>
                </td>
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
                  <span v-if="r.source === 'billing'" :class="'status-badge ' + (r.paid ? 'status-paid' : 'status-unpaid')">
                    {{ r.paid ? 'Paid' : 'Unpaid' }}
                  </span>
                  <span v-else :class="'status-badge status-' + (r.status || 'pending')">
                    {{ r.status || 'pending' }}
                  </span>
                </td>
                <td>
                  <div style="display:flex;gap:4px">
                    <button v-if="isAdmin" class="btn btn-ghost btn-sm" @click="openEdit(r)">Edit</button>
                    <button v-if="isAdmin" class="btn-danger btn-sm" @click="confirmDelete(r)" title="Delete">×</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="pagination">
        <button :disabled="page <= 1" @click="page--; load()">← Prev</button>
        <span class="page-info">Page {{ page }} of {{ totalPages }}</span>
        <button :disabled="page >= totalPages" @click="page++; load()">Next →</button>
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

const router = useRouter()
const { user } = useAuth()
const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'management')

const records = ref([])
const total = ref(0)
const page = ref(1)
const limit = 50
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

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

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
      params: { page: page.value, limit, search: search.value, filter: filter.value }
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
.toolbar { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; }
.filter-pills { display: flex; gap: 6px; }
.pill { padding: 4px 12px; border-radius: 20px; border: 1px solid var(--border); background: transparent; color: var(--text-muted); font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.pill:hover { color: var(--text-primary); border-color: var(--border-light); }
.pill.active { background: var(--bg-elevated); color: var(--text-primary); border-color: var(--border-light); }
.item-count { font-size: 12px; color: var(--text-muted); white-space: nowrap; }

.source-badge { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 10px; white-space: nowrap; }
.badge-billing { background: rgba(139,92,246,0.12); color: #a78bfa; border: 1px solid rgba(139,92,246,0.25); }
.badge-invoice { background: rgba(59,130,246,0.12); color: #60a5fa; border: 1px solid rgba(59,130,246,0.25); }

.owner-id { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); word-break: break-all; }
.sub-text { font-size: 11px; color: var(--text-muted); margin-top: 1px; }
.player-link { color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 13px; }
.player-link:hover { text-decoration: underline; }

.label-text { font-size: 13px; color: var(--text-primary); }
.col-id { color: var(--text-muted); font-family: 'JetBrains Mono', monospace; font-size: 11px; }
.col-amount { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 600; color: var(--text-primary); text-align: right; padding-right: 12px !important; }
.col-date { font-size: 12px; color: var(--text-muted); }

.data-row:hover { background: rgba(255,255,255,0.03); }

.status-badge { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 10px; white-space: nowrap; }
.status-paid    { background: rgba(34,197,94,0.12);  color: var(--green); border: 1px solid rgba(34,197,94,0.25); }
.status-unpaid  { background: rgba(248,113,113,0.1); color: var(--red);   border: 1px solid rgba(248,113,113,0.25); }
.status-pending { background: rgba(251,191,36,0.12); color: #fbbf24;      border: 1px solid rgba(251,191,36,0.25); }
.status-cancelled { background: var(--bg-elevated); color: var(--text-muted); border: 1px solid var(--border); }
.status-overdue { background: rgba(248,113,113,0.1); color: var(--red);   border: 1px solid rgba(248,113,113,0.25); }

.btn-danger { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 4px 9px; font-size: 13px; font-weight: 700; cursor: pointer; line-height: 1; transition: all 0.15s; }
.btn-danger:hover { background: var(--red); color: #fff; }

select { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); border-radius: var(--radius); padding: 8px 10px; font-family: inherit; font-size: 13px; outline: none; width: 100%; transition: border-color 0.15s; }
select:focus { border-color: rgba(255,255,255,0.3); }

textarea { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); border-radius: var(--radius); padding: 8px 10px; font-family: inherit; outline: none; width: 100%; transition: border-color 0.15s; font-size: 13px; }
textarea:focus { border-color: rgba(255,255,255,0.3); }

.modal-title-row { display: flex; align-items: baseline; gap: 10px; margin-bottom: 16px; }
.modal-title-row h3 { margin: 0; }
.record-id { font-size: 12px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 6px; padding: 2px 8px; }

.dt-input { font-family: 'JetBrains Mono', monospace !important; font-size: 12px !important; letter-spacing: 0.03em; }

.paid-row { display: flex; align-items: flex-end; gap: 12px; margin-bottom: 16px; }
.paid-toggle { display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 8px 14px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); font-size: 13px; font-weight: 600; color: var(--text-muted); transition: all 0.15s; user-select: none; white-space: nowrap; }
.paid-toggle:hover { border-color: var(--border-light); color: var(--text-primary); }
.paid-toggle.paid-on { border-color: rgba(34,197,94,0.4); background: rgba(34,197,94,0.08); color: var(--green); }
.paid-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--text-muted); transition: background 0.15s; flex-shrink: 0; }
.paid-on .paid-dot { background: var(--green); }

.toggle-label { display: flex; align-items: center; font-size: 13px; color: var(--text-secondary); cursor: pointer; }

.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }

.toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--green); color: var(--green); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
