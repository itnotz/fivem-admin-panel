<template>
  <div>
    <div class="page-header">
      <h2>Messages</h2>
      <p>Phone message history — {{ total.toLocaleString() }} total</p>
    </div>

    <div class="page-body">
      <div class="veh-controls">
        <div class="veh-search-wrap">
          <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="veh-search" v-model="search" placeholder="Search sender or content…" @input="onSearch" />
        </div>
      </div>

      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!rows.length" class="inv-empty">No messages found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:180px">FROM</th>
                  <th style="width:180px">TO</th>
                  <th>CONTENT</th>
                  <th style="width:140px">TIMESTAMP</th>
                  <th v-if="canEdit" class="col-actions-hd"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.id" class="inv-row" :class="{ editing: editing?.id === row.id }">
                  <template v-if="editing?.id === row.id">
                    <td colspan="2"></td>
                    <td><input v-model="editing.content" class="inline-edit" placeholder="Message content" /></td>
                    <td></td>
                    <td class="act-cell">
                      <button class="row-save-btn" @click="saveEdit" :disabled="saving">Save</button>
                      <button class="row-act-icon" @click="editing = null" title="Cancel">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </td>
                  </template>
                  <template v-else>
                    <td>
                      <div class="msg-party">
                        <span v-if="row.sender_name" class="msg-char">{{ row.sender_name }}</span>
                        <span class="mono msg-num">{{ row.sender || '—' }}</span>
                      </div>
                    </td>
                    <td>
                      <div class="msg-party">
                        <span v-if="row.recipient_name" class="msg-char">{{ row.recipient_name }}</span>
                        <span v-if="row.recipient" class="mono msg-num">{{ row.recipient }}</span>
                        <span v-else-if="!row.recipient_name" class="cell-null">—</span>
                      </div>
                    </td>
                    <td class="msg-content">{{ truncate(row.content) }}</td>
                    <td style="font-size:11px;color:var(--text-muted)">{{ row.timestamp ? new Date(row.timestamp).toLocaleString() : '—' }}</td>
                    <td v-if="canEdit" class="act-cell">
                      <button class="row-act-icon" @click="editing = { id: row.id, content: row.content || '' }" title="Edit">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="row-act-icon danger" @click="deleteTarget = row" title="Delete">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                      </button>
                    </td>
                  </template>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="veh-pagination">
            <span class="pag-info">{{ total.toLocaleString() }} message{{ total !== 1 ? 's' : '' }}</span>
            <div class="pag-btns">
              <button class="pag-btn" :disabled="page <= 1" @click="page--; load()">‹ Prev</button>
              <span class="pag-page">{{ page }} / {{ totalPages }}</span>
              <button class="pag-btn" :disabled="page >= totalPages" @click="page++; load()">Next ›</button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Toast -->
    <transition name="toast">
      <div v-if="toast.show" class="toast" :class="'toast-' + toast.type">{{ toast.msg }}</div>
    </transition>

    <!-- Delete Modal -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Message</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete this message? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="saving" @click="confirmDelete">{{ saving ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'
import { usePerms } from '../context/usePerms.js'

const { canEdit } = usePerms()

const rows    = ref([])
const total   = ref(0)
const loading = ref(true)
const search  = ref('')
const page    = ref(1)
const limit   = 50
const saving  = ref(false)
const editing    = ref(null)
const deleteTarget = ref(null)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

function truncate(v) {
  if (!v) return '—'
  return v.length > 100 ? v.slice(0, 98) + '…' : v
}

const toast = ref({ show: false, msg: '', type: 'success' })
let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/phone-messages', {
      params: { search: search.value, page: page.value, limit }
    })
    rows.value  = data.rows
    total.value = data.total
  } catch {}
  loading.value = false
}

let searchTimer = null
function onSearch() {
  page.value = 1
  clearTimeout(searchTimer)
  searchTimer = setTimeout(load, 300)
}

async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  try {
    await axios.put(`/api/phone-messages/${editing.value.id}`, { content: editing.value.content })
    const idx = rows.value.findIndex(r => r.id === editing.value.id)
    if (idx >= 0) rows.value[idx] = { ...rows.value[idx], content: editing.value.content }
    editing.value = null
    showToast('Message updated')
  } catch (e) {
    showToast(e.response?.data?.error || 'Save failed', 'error')
  }
  saving.value = false
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  saving.value = true
  try {
    await axios.delete(`/api/phone-messages/${deleteTarget.value.id}`)
    rows.value = rows.value.filter(r => r.id !== deleteTarget.value.id)
    total.value--
    showToast('Message deleted')
    deleteTarget.value = null
  } catch (e) {
    showToast(e.response?.data?.error || 'Delete failed', 'error')
  }
  saving.value = false
}

onMounted(load)
</script>

<style scoped>
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.inv-row.editing td { background: var(--bg-elevated); }
.col-actions-hd { width: 80px; }
.mono { font-family: 'JetBrains Mono', monospace; }
.msg-party { display: flex; flex-direction: column; gap: 2px; }
.msg-char  { font-size: 12px; font-weight: 600; color: var(--text-primary); }
.msg-num   { font-size: 11px; color: var(--text-muted); }
.msg-content { font-size: 13px; max-width: 400px; word-break: break-word; }
.toast { position: fixed; bottom: 24px; right: 24px; padding: 10px 16px; border-radius: var(--radius); font-size: 13px; font-weight: 500; z-index: 9999; pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

