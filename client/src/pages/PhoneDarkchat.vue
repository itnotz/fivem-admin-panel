<template>
  <div>
    <div class="page-header">
      <h2>Darkchat</h2>
      <p>{{ [total, chanTotal, msgTotal].some(v => v > 0) ? `${total} accounts · ${chanTotal} channels · ${msgTotal} messages` : 'Loading…' }}</p>
    </div>

    <div class="page-body">

      <!-- Tabs -->
      <div class="tabs">
        <button class="tab" :class="{ active: tab === 'messages' }" @click="tab = 'messages'">Messages <span class="tab-count">{{ msgTotal }}</span></button>
        <button class="tab" :class="{ active: tab === 'accounts' }" @click="tab = 'accounts'">Accounts <span class="tab-count">{{ total }}</span></button>
        <button class="tab" :class="{ active: tab === 'channels' }" @click="tab = 'channels'">Channels <span class="tab-count">{{ chanTotal }}</span></button>
      </div>

      <!-- ── MESSAGES TAB ── -->
      <template v-if="tab === 'messages'">
        <div class="veh-controls">
          <div class="veh-search-wrap">
            <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input class="veh-search" v-model="msgSearch" placeholder="Search message, sender or channel…" @input="onMsgSearch" />
          </div>
          <select class="veh-filter-select" v-model="msgChanFilter" @change="onMsgChanFilter">
            <option value="">All Channels</option>
            <option v-for="c in chanRows" :key="c.name" :value="c.name">#{{ c.name }}</option>
          </select>
          <button v-if="msgSenderFilter" class="sender-clear-btn" @click="clearSenderFilter">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            {{ msgSenderFilter }}
          </button>
        </div>

        <div class="sec-card" style="padding:0">
          <div v-if="msgLoading" class="loading"><div class="spinner"/>Loading…</div>
          <div v-else-if="!msgRows.length" class="inv-empty">No messages found.</div>
          <template v-else>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style="width:200px">SENDER</th>
                    <th>MESSAGE</th>
                    <th style="width:130px">CHANNEL</th>
                    <th style="width:140px">TIME</th>
                    <th v-if="canEdit" class="col-actions-hd"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in msgRows" :key="row.id" class="inv-row" :class="{ editing: msgEditing?.id === row.id }">
                    <template v-if="msgEditing?.id === row.id">
                      <td><span class="mono dc-num">{{ row.sender || '—' }}</span></td>
                      <td><input v-model="msgEditing.content" class="inline-edit" placeholder="Message content" /></td>
                      <td></td><td></td>
                      <td class="act-cell">
                        <button class="row-save-btn" @click="saveMsgEdit" :disabled="msgSaving">Save</button>
                        <button class="row-act-icon" @click="msgEditing = null" title="Cancel">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </td>
                    </template>
                    <template v-else>
                      <td>
                        <div class="dc-sender-cell">
                          <div
                            class="dc-sender-info"
                            :class="{ 'dc-sender-link': row.sender_identifier }"
                            @click="row.sender_identifier && router.push(`/players/${encodeURIComponent(row.sender_identifier)}`)"
                            :title="row.sender_identifier ? 'View player profile' : undefined"
                          >
                            <span v-if="row.sender_name" class="dc-primary">{{ row.sender_name }}</span>
                            <span class="dc-secondary" :class="{ 'dc-primary': !row.sender_name }">@{{ row.sender_dc_username || row.sender }}</span>
                            <span v-if="row.sender_phone" class="dc-num">{{ row.sender_phone }}</span>
                          </div>
                          <div class="dc-row-actions">
                            <button class="dc-action-btn" @click="filterBySender(row)" title="Filter by sender">
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
                            </button>
                          </div>
                        </div>
                      </td>
                      <td class="dc-content">{{ truncateMsg(row.content) }}</td>
                      <td>
                        <span v-if="row.channel" class="dc-chan-badge"><span class="dc-hash">#</span>{{ row.channel }}</span>
                        <span v-else class="cell-null">—</span>
                      </td>
                      <td class="dc-time">{{ row.timestamp ? new Date(row.timestamp).toLocaleString() : '—' }}</td>
                      <td v-if="canEdit" class="act-cell">
                        <button class="row-act-icon" @click="msgEditing = { id: row.id, content: row.content || '' }" title="Edit">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button class="row-act-icon danger" @click="msgDeleteTarget = row" title="Delete">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                        </button>
                      </td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="veh-pagination">
              <span class="pag-info">{{ msgTotal.toLocaleString() }} message{{ msgTotal !== 1 ? 's' : '' }}</span>
              <div class="pag-btns">
                <button class="pag-btn" :disabled="msgPage <= 1" @click="msgPage--; loadMsgs()">‹ Prev</button>
                <span class="pag-page">{{ msgPage }} / {{ msgTotalPages }}</span>
                <button class="pag-btn" :disabled="msgPage >= msgTotalPages" @click="msgPage++; loadMsgs()">Next ›</button>
              </div>
            </div>
          </template>
        </div>
      </template>

      <!-- ── ACCOUNTS TAB ── -->
      <template v-if="tab === 'accounts'">
        <div class="veh-controls">
          <div class="veh-search-wrap">
            <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input class="veh-search" v-model="search" placeholder="Search username or phone…" @input="onSearch" />
          </div>
        </div>
        <div class="sec-card" style="padding:0">
          <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
          <div v-else-if="!rows.length" class="inv-empty">No accounts found.</div>
          <template v-else>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>USERNAME</th>
                    <th style="width:160px">PHONE</th>
                    <th>OWNER</th>
                    <th v-if="canEdit" class="col-actions-hd"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.username" class="inv-row" :class="{ editing: editing?.orig === row.username }">
                    <template v-if="editing?.orig === row.username">
                      <td><input v-model="editing.username" class="inline-edit mono" placeholder="username" /></td>
                      <td><input v-model="editing.phone_number" class="inline-edit mono" placeholder="phone" /></td>
                      <td></td>
                      <td class="act-cell">
                        <button class="row-save-btn" @click="saveEdit" :disabled="saving">Save</button>
                        <button class="row-act-icon" @click="editing = null" title="Cancel">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </td>
                    </template>
                    <template v-else>
                      <td class="dc-primary mono">{{ row.username }}</td>
                      <td>
                        <span v-if="row.phone_number" class="mono dc-num copy-cell" :class="{ copied: copiedPhone === row.username }" @click="copyPhone(row)" title="Click to copy">
                          {{ copiedPhone === row.username ? '✓ copied' : row.phone_number }}
                        </span>
                        <span v-else class="cell-null">—</span>
                      </td>
                      <td>
                        <div
                          v-if="row.owner_id"
                          class="dc-sender-info dc-sender-link"
                          @click="router.push(`/players/${encodeURIComponent(row.owner_id)}`)"
                          title="View player profile"
                        >
                          <span class="dc-primary">{{ row.owner_name || '—' }}</span>
                          <span class="dc-num">{{ row.owner_id }}</span>
                        </div>
                        <span v-else class="cell-null">—</span>
                      </td>
                      <td v-if="canEdit" class="act-cell">
                        <button class="row-act-icon" @click="startEdit(row)" title="Edit">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                      </td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="veh-pagination">
              <span class="pag-info">{{ total.toLocaleString() }} account{{ total !== 1 ? 's' : '' }}</span>
              <div class="pag-btns">
                <button class="pag-btn" :disabled="page <= 1" @click="page--; load()">‹ Prev</button>
                <span class="pag-page">{{ page }} / {{ totalPages }}</span>
                <button class="pag-btn" :disabled="page >= totalPages" @click="page++; load()">Next ›</button>
              </div>
            </div>
          </template>
        </div>
      </template>

      <!-- ── CHANNELS TAB ── -->
      <template v-if="tab === 'channels'">
        <div class="veh-controls">
          <div class="veh-search-wrap">
            <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input class="veh-search" v-model="chanSearch" placeholder="Search channel name…" @input="onChanSearch" />
          </div>
        </div>
        <div class="sec-card">
          <div v-if="chanLoading" class="loading"><div class="spinner"/>Loading…</div>
          <div v-else-if="!chanRows.length" class="inv-empty">No channels found.</div>
          <template v-else>
            <div class="chan-grid">
              <div v-for="row in chanRows" :key="row.name" class="chan-item" @click="jumpToChannel(row.name)" title="Filter messages by this channel">
                <span class="chan-hash">#</span>
                <span class="chan-name">{{ row.name }}</span>
                <span v-if="row.password" class="chan-lock" title="Password protected">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                </span>
              </div>
            </div>
            <div class="veh-pagination" style="border-top:1px solid var(--border-light)">
              <span class="pag-info">{{ chanTotal.toLocaleString() }} channel{{ chanTotal !== 1 ? 's' : '' }}</span>
              <div class="pag-btns">
                <button class="pag-btn" :disabled="chanPage <= 1" @click="chanPage--; loadChans()">‹ Prev</button>
                <span class="pag-page">{{ chanPage }} / {{ chanTotalPages }}</span>
                <button class="pag-btn" :disabled="chanPage >= chanTotalPages" @click="chanPage++; loadChans()">Next ›</button>
              </div>
            </div>
          </template>
        </div>
      </template>

    </div>

  <!-- Toast -->
  <transition name="toast">
    <div v-if="msgToast.show" class="toast" :class="'toast-' + msgToast.type">{{ msgToast.msg }}</div>
  </transition>

  <!-- Delete Modal -->
  <div v-if="msgDeleteTarget" class="modal-overlay" @click.self="msgDeleteTarget = null">
    <div class="modal" style="max-width:400px">
      <h3>Delete Message</h3>
      <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">Delete this message? This cannot be undone.</p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="msgDeleteTarget = null">Cancel</button>
        <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="msgSaving" @click="confirmMsgDelete">{{ msgSaving ? 'Deleting…' : 'Yes, delete' }}</button>
      </div>
    </div>
  </div>
</div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'
import { usePerms } from '../context/usePerms.js'

const router = useRouter()
const route  = useRoute()
const { canEdit } = usePerms()

const tab = ref('messages')

// Accounts
const rows    = ref([])
const total   = ref(0)
const loading = ref(true)
const search  = ref('')
const page    = ref(1)
const limit   = 50
const saving  = ref(false)
const editing = ref(null)
const copiedPhone = ref(null)
const copiedId    = ref(null)
const totalPages  = computed(() => Math.max(1, Math.ceil(total.value / limit)))

// Channels
const chanRows       = ref([])
const chanTotal      = ref(0)
const chanLoading    = ref(true)
const chanSearch     = ref('')
const chanPage       = ref(1)
const chanTotalPages = computed(() => Math.max(1, Math.ceil(chanTotal.value / limit)))

// Messages
const msgRows         = ref([])
const msgTotal        = ref(0)
const msgLoading      = ref(true)
const msgSearch       = ref('')
const msgChanFilter   = ref('')
const msgSenderFilter = ref('')
const msgPage         = ref(1)
const msgEditing      = ref(null)
const msgDeleteTarget = ref(null)
const msgSaving       = ref(false)
const msgTotalPages   = computed(() => Math.max(1, Math.ceil(msgTotal.value / limit)))

const msgToast = ref({ show: false, msg: '', type: 'success' })
let msgToastTimer = null
function showMsgToast(msg, type = 'success') {
  clearTimeout(msgToastTimer)
  msgToast.value = { show: true, msg, type }
  msgToastTimer = setTimeout(() => { msgToast.value.show = false }, 3000)
}

function truncateMsg(v) {
  if (!v) return '—'
  return v.length > 120 ? v.slice(0, 118) + '…' : v
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/phone-darkchat', { params: { search: search.value, page: page.value, limit } })
    rows.value = data.rows; total.value = data.total
  } catch {}
  loading.value = false
}

async function loadChans() {
  chanLoading.value = true
  try {
    const { data } = await axios.get('/api/phone-darkchat/channels', { params: { search: chanSearch.value, page: chanPage.value, limit } })
    chanRows.value = data.rows; chanTotal.value = data.total
  } catch {}
  chanLoading.value = false
}

async function loadMsgs() {
  msgLoading.value = true
  try {
    const { data } = await axios.get('/api/phone-darkchat/messages', {
      params: { search: msgSearch.value, channel: msgChanFilter.value, sender: msgSenderFilter.value, page: msgPage.value, limit }
    })
    msgRows.value = data.rows; msgTotal.value = data.total
  } catch {}
  msgLoading.value = false
}

let searchTimer = null
function onSearch() { page.value = 1; clearTimeout(searchTimer); searchTimer = setTimeout(load, 300) }
let chanTimer = null
function onChanSearch() { chanPage.value = 1; clearTimeout(chanTimer); chanTimer = setTimeout(loadChans, 300) }
let msgTimer = null
function onMsgSearch() { msgPage.value = 1; clearTimeout(msgTimer); msgTimer = setTimeout(loadMsgs, 300) }
function onMsgChanFilter() { msgPage.value = 1; loadMsgs() }

function filterBySender(row) { msgSenderFilter.value = row.sender; msgPage.value = 1; loadMsgs() }
function clearSenderFilter() { msgSenderFilter.value = ''; msgPage.value = 1; loadMsgs() }

function jumpToChannel(name) {
  tab.value = 'messages'
  msgChanFilter.value = name
  msgPage.value = 1
  loadMsgs()
}

function copyPhone(row) {
  navigator.clipboard.writeText(row.phone_number)
  copiedPhone.value = row.username
  setTimeout(() => { copiedPhone.value = null }, 1500)
}
function copyId(row) {
  navigator.clipboard.writeText(row.owner_id)
  copiedId.value = row.username
  setTimeout(() => { copiedId.value = null }, 1500)
}

function startEdit(row) {
  editing.value = { orig: row.username, username: row.username, phone_number: row.phone_number || '' }
}
async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  try {
    await axios.put(`/api/phone-darkchat/${encodeURIComponent(editing.value.orig)}`, editing.value)
    const idx = rows.value.findIndex(r => r.username === editing.value.orig)
    if (idx >= 0) rows.value[idx] = { ...rows.value[idx], ...editing.value, username: editing.value.username }
    editing.value = null
  } catch (e) { alert(e.response?.data?.error || 'Save failed') }
  saving.value = false
}

async function saveMsgEdit() {
  if (!msgEditing.value) return
  msgSaving.value = true
  try {
    await axios.put(`/api/phone-darkchat/messages/${msgEditing.value.id}`, { content: msgEditing.value.content })
    const idx = msgRows.value.findIndex(r => r.id === msgEditing.value.id)
    if (idx >= 0) msgRows.value[idx] = { ...msgRows.value[idx], content: msgEditing.value.content }
    msgEditing.value = null
    showMsgToast('Message updated')
  } catch (e) { showMsgToast(e.response?.data?.error || 'Save failed', 'error') }
  msgSaving.value = false
}

async function confirmMsgDelete() {
  if (!msgDeleteTarget.value) return
  msgSaving.value = true
  try {
    await axios.delete(`/api/phone-darkchat/messages/${msgDeleteTarget.value.id}`)
    msgRows.value = msgRows.value.filter(r => r.id !== msgDeleteTarget.value.id)
    msgTotal.value--
    showMsgToast('Message deleted')
    msgDeleteTarget.value = null
  } catch (e) { showMsgToast(e.response?.data?.error || 'Delete failed', 'error') }
  msgSaving.value = false
}

onMounted(() => { load(); loadChans(); loadMsgs() })
watch(() => route.path, (path) => {
  if (path === '/phones/darkchat') { page.value = 1; chanPage.value = 1; msgPage.value = 1; load(); loadChans(); loadMsgs() }
})
</script>

<style scoped>
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.inv-row.editing td { background: var(--bg-elevated); }
.col-actions-hd { width: 70px; }
.mono { font-family: 'JetBrains Mono', monospace; }

/* Tab counts */
.tab-count { display: inline-flex; align-items: center; justify-content: center; background: rgba(255,255,255,0.08); border-radius: 10px; padding: 1px 7px; font-size: 10px; font-weight: 600; margin-left: 6px; color: var(--text-muted); }
.tab.active .tab-count { background: var(--accent-dim); color: var(--accent); }

/* Sender clear button */
.sender-clear-btn { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,0.06); border: 1px solid var(--border-light); border-radius: 20px; padding: 5px 12px; color: var(--text-secondary); font-size: 12px; font-family: 'JetBrains Mono', monospace; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.sender-clear-btn:hover { border-color: var(--accent); color: var(--text-primary); }

/* Text hierarchy */
.dc-primary  { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.dc-secondary { font-size: 11px; color: var(--text-muted); }
.dc-num      { font-size: 11px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; }
.dc-content  { font-size: 13px; color: var(--text-secondary); max-width: 400px; word-break: break-word; }
.dc-time     { font-size: 11px; color: var(--text-muted); white-space: nowrap; }

/* Sender cell */
.dc-sender-cell { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.dc-sender-info { display: flex; flex-direction: column; gap: 1px; min-width: 0; border-radius: 5px; padding: 2px 4px; margin: -2px -4px; transition: background 0.15s; }
.dc-sender-link { cursor: pointer; }
.dc-sender-link:hover { background: rgba(255,255,255,0.05); }
.dc-sender-link:hover .dc-primary { color: var(--text-primary); }
.dc-row-actions { display: flex; gap: 4px; flex-shrink: 0; opacity: 0; transition: opacity 0.15s; }
.inv-row:hover .dc-row-actions { opacity: 1; }
.dc-action-btn { display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 5px; border: 1px solid var(--border-light); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.dc-action-btn:hover { border-color: var(--accent); color: var(--text-primary); }


/* Channel badge */
.dc-chan-badge { display: inline-flex; align-items: center; gap: 1px; background: rgba(255,255,255,0.05); border: 1px solid var(--border-light); border-radius: 6px; padding: 2px 8px; font-family: 'JetBrains Mono', monospace; font-size: 11px; color: var(--text-secondary); }
.dc-hash { color: var(--text-muted); }

/* Channel grid */
.chan-grid { display: flex; flex-wrap: wrap; gap: 8px; padding: 16px; }
.chan-item { display: inline-flex; align-items: center; gap: 4px; background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 8px; padding: 6px 12px; font-family: 'JetBrains Mono', monospace; font-size: 12px; color: var(--text-secondary); cursor: pointer; transition: border-color 0.15s, color 0.15s; }
.chan-item:hover { border-color: var(--accent); color: var(--text-primary); }
.chan-hash { color: var(--text-muted); }
.chan-name  { font-weight: 600; }
.chan-lock  { display: flex; align-items: center; color: var(--text-muted); margin-left: 2px; }

/* Copy cells */
.copy-cell { cursor: pointer; transition: color 0.15s; }
.copy-cell:hover { color: var(--text-primary); }
.copy-cell.copied { color: var(--text-primary) !important; }

/* Toast */
.toast { position: fixed; bottom: 24px; right: 24px; padding: 10px 16px; border-radius: var(--radius); font-size: 13px; font-weight: 500; z-index: 9999; pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red); color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

