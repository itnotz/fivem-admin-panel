<template>
  <div>
    <div class="page-header">
      <h2>Housing</h2>
      <p>All properties registered in the database</p>
    </div>

    <div class="page-body">

      <!-- Search -->
      <div class="hs-controls">
        <div class="hs-search-wrap">
          <svg class="hs-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="hs-search" v-model="search" placeholder="Search by owner or property…" @input="debounce" />
        </div>
      </div>

      <!-- Chips -->
      <div class="hs-chips">
        <button class="hs-chip" :class="{ active: filter === 'all' }" @click="setFilter('all')">
          All <span class="hs-chip-count">{{ allCount.toLocaleString() }}</span>
        </button>
        <button class="hs-chip" :class="{ active: filter === 'for_sale' }" @click="setFilter('for_sale')">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>
          For Sale <span class="hs-chip-count">{{ forSaleCount.toLocaleString() }}</span>
        </button>
        <button class="hs-chip" :class="{ active: filter === 'locked' }" @click="setFilter('locked')">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          Locked <span class="hs-chip-count">{{ lockedCount.toLocaleString() }}</span>
        </button>
      </div>

      <div v-if="!loading && tableFound === false" class="sec-card hs-error">
        Failed to load <span class="mono">housing_v3</span>. Check the server console for the error.
      </div>

      <template v-else>
        <div class="sec-card" style="padding:0">

          <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
          <div v-else-if="!houses.length" class="hs-empty">No properties found.</div>
          <template v-else>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th v-for="col in displayCols" :key="col">{{ colLabel(col) }}</th>
                    <th v-if="extraCols.length" style="width:36px"></th>
                    <th style="width:90px"></th>
                  </tr>
                </thead>
                <tbody>
                  <template v-for="h in houses" :key="rowKey(h)">
                    <tr class="hs-row" :class="{ 'row-expanded': expandedKey === rowKey(h) }" @click="toggleExpand(h)">
                      <td v-for="col in displayCols" :key="col">
                        <template v-if="col === 'player_name'">
                          <div v-if="h.player_identifier" class="hs-owner" @click.stop="goPlayer(h.player_identifier)">
                            <span class="hs-owner-name">{{ h.player_name || h[ownerCol] || '—' }}</span>
                            <span class="hs-owner-id">{{ h.player_identifier.length > 22 ? h.player_identifier.slice(0, 22) + '…' : h.player_identifier }}</span>
                          </div>
                          <div v-else class="hs-owner hs-owner-anon">
                            <span class="hs-owner-name">{{ h[ownerCol] || '—' }}</span>
                            <span class="hs-owner-id">No identifier</span>
                          </div>
                        </template>
                        <template v-else-if="col === 'address'">
                          <div class="hs-address-cell">
                            <svg class="hs-addr-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                            <span>{{ h[col] || '—' }}</span>
                          </div>
                        </template>
                        <template v-else-if="isPriceCol(col)">
                          <span class="money">${{ Number(h[col] || 0).toLocaleString() }}</span>
                        </template>
                        <template v-else-if="isStatusCol(col)">
                          <span :class="'badge ' + statusBadge(col, h[col])">{{ statusLabel(col, h[col]) }}</span>
                        </template>
                        <template v-else-if="col === 'purchased_on' || col === 'lastEntry' || col === 'lastupdate' || col === 'last_entry' || col === 'last_update'">
                          <span style="font-size:12px;color:var(--text-secondary)">{{ formatDate(h[col]) }}</span>
                        </template>
                        <template v-else-if="ID_COLS.has(col)">
                          <span class="badge badge-gray">{{ h[col] }}</span>
                        </template>
                        <template v-else-if="COUNT_COLS.has(col)">
                          <div class="hs-keys-cell">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>
                            <span>{{ parseJson(h[col]).length }} key{{ parseJson(h[col]).length !== 1 ? 's' : '' }}</span>
                          </div>
                        </template>
                        <template v-else-if="col === 'shell_model'">
                          <span style="font-family:'JetBrains Mono',monospace;font-size:11.5px;color:var(--text-secondary)">{{ h[col] || '—' }}</span>
                        </template>
                        <template v-else>
                          <span>{{ display(h[col]) }}</span>
                        </template>
                      </td>
                      <td v-if="extraCols.length" class="hs-expand-toggle">
                        {{ expandedKey === rowKey(h) ? '▲' : '▼' }}
                      </td>
                      <td @click.stop>
                        <div class="row-actions">
                          <button class="row-action-btn" @click.stop="openEdit(h)" title="Edit Property">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button class="row-action-btn row-action-danger" @click.stop="confirmDelete(h)" title="Delete Property">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                    <tr v-if="expandedKey === rowKey(h)" class="detail-row">
                      <td :colspan="displayCols.length + 2">
                        <div class="detail-grid">
                          <div v-for="col in extraCols" :key="col" class="detail-field" :class="{ 'detail-wide': col === 'coords' || col === 'key_holders' || col === 'houseKeys' }">
                            <div class="detail-label">{{ col }}</div>
                            <template v-if="col === 'coords'">
                              <div class="coords-grid">
                                <span v-for="(v, k) in parseCoords(h[col])" :key="k" class="coord-pill">
                                  <span class="coord-axis">{{ k }}</span>{{ v }}
                                </span>
                              </div>
                            </template>
                            <template v-else-if="col === 'key_holders' || col === 'houseKeys'">
                              <div v-if="parseJson(h[col]).length" class="key-list">
                                <span v-for="(k, i) in parseJson(h[col])" :key="i" class="key-tag">{{ k }}</span>
                              </div>
                              <span v-else style="color:var(--text-muted);font-size:12px">None</span>
                            </template>
                            <template v-else>
                              <div class="detail-val">{{ display(h[col], true) }}</div>
                            </template>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </template>
                </tbody>
              </table>
            </div>

            <!-- Pagination -->
            <div class="inv-pagination">
              <span class="inv-page-info">Showing {{ (page - 1) * limit + 1 }} to {{ Math.min(page * limit, total) }} of {{ total }} properties</span>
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
      </template>
    </div>

    <!-- Delete Confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:420px">
        <h3>Delete Property</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Permanently delete <strong>{{ deleteTarget.address || deleteTarget.houseId }}</strong>
          owned by <strong>{{ deleteTarget.player_name || '—' }}</strong>? This cannot be undone.
        </p>
        <div v-if="deleteError" class="error-msg">{{ deleteError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deleting" @click="doDelete">{{ deleting ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>

    <!-- Edit Modal -->
    <div v-if="editModal" class="modal-overlay" @click.self="editModal = null">
      <div class="modal">
        <h3 style="display:flex;align-items:center;gap:10px;margin-bottom:16px">
          Edit Property
          <span class="badge badge-gray" style="font-family:'JetBrains Mono',monospace;font-size:11px">{{ editModal.houseId }}</span>
        </h3>

        <div class="form-group">
          <label>Owner Name</label>
          <input v-model="editForm.player_name" type="text" placeholder="Jordan Hemsworth" />
        </div>
        <div class="form-group">
          <label>Owner Identifier</label>
          <input v-model="editForm.player_identifier" type="text" placeholder="char1:abc123…" style="font-family:'JetBrains Mono',monospace;font-size:12px" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Locked</label>
            <select v-model="editForm.locked">
              <option :value="0">Unlocked</option>
              <option :value="1">Locked</option>
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label>For Sale</label>
            <select v-model="editForm.for_sale">
              <option :value="0">Private</option>
              <option :value="1">For Sale</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Sale Price</label>
          <input v-model.number="editForm.sale_price" type="number" min="0" placeholder="0" />
        </div>
        <div class="form-group">
          <label>Key Holders</label>
          <div class="key-editor">
            <div v-if="editForm.houseKeys && editForm.houseKeys.length" class="key-tag-list">
              <span v-for="(k, i) in editForm.houseKeys" :key="i" class="key-edit-tag">
                {{ k }}
                <button class="key-remove-btn" @click="removeKey(i)">×</button>
              </span>
            </div>
            <span v-else style="font-size:12px;color:var(--text-muted)">No key holders</span>
            <div class="key-add-row">
              <input v-model="newKeyInput" type="text" placeholder="char1:abc123… then Enter" @keydown.enter.prevent="addKey" style="font-family:'JetBrains Mono',monospace;font-size:12px" />
              <button class="btn btn-ghost btn-sm" @click="addKey">Add</button>
            </div>
          </div>
        </div>

        <div v-if="editError" class="error-msg">{{ editError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="editModal = null">Cancel</button>
          <button class="btn btn-primary" :disabled="saving" @click="saveEdit">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'

const router = useRouter()
const route = useRoute()

const houses = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const loading = ref(true)
const search = ref('')
const filter = ref('all')
const tableFound = ref(null)
const ownerCol = ref(null)
const expandedKey = ref(null)
const allCount = ref(0)
const forSaleCount = ref(0)
const lockedCount = ref(0)

const editModal = ref(null)
const editForm = ref({})
const editError = ref('')
const saving = ref(false)
const newKeyInput = ref('')
const deleteTarget = ref(null)
const deleteError = ref('')
const deleting = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const visiblePages = computed(() => {
  const tot = totalPages.value, cur = page.value
  if (tot <= 7) return Array.from({ length: tot }, (_, i) => i + 1)
  const pages = new Set([1, tot, cur])
  for (let i = cur - 1; i <= cur + 1; i++) if (i > 0 && i <= tot) pages.add(i)
  return [...pages].sort((a, b) => a - b)
})

const SKIP_COLS = new Set(['player_identifier', 'suburb'])
const OWNER_COLS = new Set(['owner', 'identifier', 'citizenid'])
const EXPAND_ONLY = new Set(['coords', 'spawn', 'door_data', 'garage_data', 'furniture', 'data', 'metadata', 'extra'])
const COUNT_COLS = new Set(['key_holders', 'houseKeys'])
const ID_COLS = new Set(['id', 'houseId'])

const PRIORITY = ['houseId', 'id', 'address', 'name', 'label', 'for_sale', 'sale_price', 'locked', 'shell_model', 'lastEntry', 'purchased_on', 'houseKeys', 'key_holders', 'street', 'price', 'owned', 'house_status', 'property_status', 'status']
const PRICE_COLS = new Set(['price', 'value', 'cost', 'sale_price'])
const STATUS_COLS = new Set(['owned', 'house_status', 'garage_status', 'property_status', 'status', 'locked', 'for_sale'])

const displayCols = computed(() => {
  if (!houses.value.length) return []
  const keys = Object.keys(houses.value[0]).filter(k => !SKIP_COLS.has(k))
  const cols = []
  if (ownerCol.value) cols.push(keys.includes('player_name') ? 'player_name' : ownerCol.value)
  for (const p of PRIORITY) {
    if (keys.includes(p) && !OWNER_COLS.has(p) && !cols.includes(p)) cols.push(p)
  }
  for (const k of keys) {
    if (cols.length >= 7) break
    if (!cols.includes(k) && !OWNER_COLS.has(k) && k !== 'player_name' && !EXPAND_ONLY.has(k)) cols.push(k)
  }
  return cols.filter(c => !EXPAND_ONLY.has(c))
})

const extraCols = computed(() => {
  if (!houses.value.length) return []
  const shown = new Set(displayCols.value)
  return Object.keys(houses.value[0]).filter(k =>
    !SKIP_COLS.has(k) && !OWNER_COLS.has(k) && k !== 'player_name' && k !== 'player_identifier' &&
    (!shown.has(k) || EXPAND_ONLY.has(k) || COUNT_COLS.has(k))
  )
})

function rowKey(h) { return h.houseId ?? h.id ?? h.name ?? JSON.stringify(h).slice(0, 40) }
function toggleExpand(h) {
  const k = rowKey(h)
  expandedKey.value = expandedKey.value === k ? null : k
}

const COL_LABELS = { player_name: 'Owner', houseId: 'ID', for_sale: 'Sale', sale_price: 'Price', shell_model: 'Shell', lastEntry: 'Last Entry' }
function colLabel(col) {
  return COL_LABELS[col] ?? col.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

function isPriceCol(col) { return PRICE_COLS.has(col) }
function isStatusCol(col) { return STATUS_COLS.has(col) }

function statusBadge(col, val) {
  const v = Number(val)
  if (col === 'for_sale') return v === 1 ? 'badge-gray' : 'badge-gray'
  if (col === 'locked')   return v === 1 ? 'badge-red'  : 'badge-gray'
  if (v === 1 || val === true  || val === 'owned')   return 'badge-gray'
  if (v === 0 || val === false || val === 'unowned') return 'badge-gray'
  return 'badge-yellow'
}

function statusLabel(col, val) {
  const v = Number(val)
  if (col === 'for_sale') return v === 1 ? 'For Sale' : 'Private'
  if (col === 'locked')   return v === 1 ? 'Locked'   : 'Unlocked'
  return val ?? '—'
}

function formatDate(val) {
  if (!val) return '—'
  const ts = Number(val)
  if (!isNaN(ts) && ts > 0) {
    const ms = ts < 1e10 ? ts * 1000 : ts
    return new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  }
  return String(val)
}

function parseCoords(val) {
  if (!val) return {}
  try {
    const obj = typeof val === 'string' ? JSON.parse(val) : val
    const out = {}
    if (obj.x !== undefined) out.x = Number(obj.x).toFixed(2)
    if (obj.y !== undefined) out.y = Number(obj.y).toFixed(2)
    if (obj.z !== undefined) out.z = Number(obj.z).toFixed(2)
    if (obj.w !== undefined) out.w = Number(obj.w).toFixed(2)
    return out
  } catch { return { raw: String(val).slice(0, 60) } }
}

function parseJson(val) {
  if (!val) return []
  try {
    const parsed = typeof val === 'string' ? JSON.parse(val) : val
    return Array.isArray(parsed) ? parsed : Object.values(parsed)
  } catch { return [] }
}

function display(val, full = false) {
  if (val === null || val === undefined) return '—'
  const s = String(val)
  return full ? s : s.slice(0, 48) + (s.length > 48 ? '…' : '')
}

function goPlayer(identifier) { router.push('/players/' + encodeURIComponent(identifier)) }

function openEdit(h) {
  editModal.value = h
  editForm.value = {
    player_name:       h.player_name       || '',
    player_identifier: h.player_identifier || '',
    locked:            h.locked ?? 0,
    for_sale:          h.for_sale ?? 0,
    sale_price:        h.sale_price ?? 0,
    houseKeys:         parseJson(h.houseKeys),
  }
  editError.value = ''
  newKeyInput.value = ''
}

function addKey() {
  const k = newKeyInput.value.trim()
  if (!k) return
  if (!editForm.value.houseKeys.includes(k)) editForm.value.houseKeys.push(k)
  newKeyInput.value = ''
}

function removeKey(i) {
  editForm.value.houseKeys.splice(i, 1)
}

function confirmDelete(h) {
  deleteTarget.value = h
  deleteError.value = ''
}

async function doDelete() {
  deleting.value = true
  deleteError.value = ''
  try {
    await axios.delete(`/api/houses/${encodeURIComponent(deleteTarget.value.houseId)}`)
    await load()
    deleteTarget.value = null
  } catch (err) {
    deleteError.value = err.response?.data?.error || err.message
  } finally {
    deleting.value = false
  }
}

async function saveEdit() {
  saving.value = true
  editError.value = ''
  try {
    await axios.put(`/api/houses/${encodeURIComponent(editModal.value.houseId)}`, editForm.value)
    await load()
    editModal.value = null
  } catch (err) {
    editError.value = err.response?.data?.error || err.message
  } finally {
    saving.value = false
  }
}

function setFilter(f) {
  filter.value = f
  page.value = 1
  load()
}

let debounceTimer = null
function debounce() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; load() }, 350)
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/houses', { params: { page: page.value, limit: limit.value, search: search.value, filter: filter.value } })
    houses.value = data.houses || []
    total.value = data.total || 0
    tableFound.value = !!data.table
    ownerCol.value = data.ownerCol || null
    allCount.value = data.allCount ?? data.total ?? 0
    forSaleCount.value = data.forSaleCount || 0
    lockedCount.value = data.lockedCount || 0
    expandedKey.value = null
  } catch (err) {
    console.error('[Housing] load failed:', err.response?.data || err.message)
    tableFound.value = false
    houses.value = []
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (route.query.search) search.value = route.query.search
  load()
})
</script>

<style scoped>
/* ── Controls ── */
.hs-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.hs-search-wrap { position: relative; flex: 1; }
.hs-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.hs-search { width: 100%; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 9px 13px 9px 34px; color: var(--text-primary); font-size: 13px; font-family: inherit; outline: none; transition: border-color 0.15s; box-sizing: border-box; }
.hs-search:focus { border-color: var(--accent); }
.hs-search::placeholder { color: var(--text-muted); }

/* ── Chips ── */
.hs-chips { display: flex; gap: 6px; margin-bottom: 14px; }
.hs-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; border: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; font-family: inherit; }
.hs-chip:hover { border-color: var(--border-light); color: var(--text-primary); }
.hs-chip.active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); font-weight: 600; }
.hs-chip-count { font-size: 11px; font-weight: 700; opacity: 0.7; }

/* ── Card ── */
.sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }
.hs-error { padding: 24px; font-size: 13px; color: var(--text-secondary); }
.hs-empty { padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px; }
.mono { font-family: 'JetBrains Mono', monospace; font-size: 11.5px; color: var(--yellow); background: var(--bg-elevated); padding: 2px 6px; border-radius: 4px; }

/* ── Table rows ── */
.hs-row { cursor: pointer; transition: background 0.1s; }
.hs-row:hover { background: var(--bg-hover); }
.row-expanded { background: var(--bg-elevated); }
.hs-expand-toggle { color: var(--text-muted); font-size: 10px; text-align: center; }

/* ── Action buttons ── */
.row-actions { display: flex; gap: 5px; align-items: center; }
.row-action-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.row-action-btn:hover { background: rgba(255,255,255,0.06); color: var(--text-primary); border-color: rgba(255,255,255,0.12); }
.row-action-danger:hover { background: var(--red-dim); color: var(--red); border-color: rgba(248,113,113,0.3); }

/* ── Expand detail ── */
.detail-row td { padding: 0 !important; }
.detail-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; padding: 16px 20px; background: var(--bg-elevated); border-top: 1px solid var(--border); }
.detail-wide { grid-column: 1 / -1; }
.detail-label { font-size: 10.5px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px; }
.detail-val { font-size: 12px; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; word-break: break-all; }
.coords-grid { display: flex; gap: 8px; flex-wrap: wrap; }
.coord-pill { display: flex; align-items: center; gap: 4px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 3px 8px; font-size: 12px; font-family: 'JetBrains Mono', monospace; }
.coord-axis { font-size: 10px; color: var(--yellow); font-weight: 700; text-transform: uppercase; margin-right: 2px; }
.key-list { display: flex; flex-wrap: wrap; gap: 6px; }
.key-tag { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 3px 8px; font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-secondary); }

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

/* ── Edit modal key editor ── */
.key-editor { display: flex; flex-direction: column; gap: 8px; padding: 10px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); }
.key-tag-list { display: flex; flex-wrap: wrap; gap: 6px; }
.key-edit-tag { display: flex; align-items: center; gap: 4px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 3px 8px; font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-secondary); }
.key-remove-btn { background: transparent; border: none; color: var(--text-muted); font-size: 14px; line-height: 1; padding: 0 2px; cursor: pointer; }
.key-remove-btn:hover { color: var(--red); }
.key-add-row { display: flex; gap: 6px; }
.key-add-row input { flex: 1; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius); color: var(--text-primary); padding: 6px 10px; font-size: 12px; outline: none; }
.key-add-row input:focus { border-color: var(--accent); }

/* ── Owner cell ── */
.hs-owner { display: flex; flex-direction: column; gap: 2px; cursor: pointer; }
.hs-owner-anon { cursor: default; }
.hs-owner-name { font-weight: 600; font-size: 13px; color: var(--text-primary); line-height: 1.3; }
.hs-owner:not(.hs-owner-anon):hover .hs-owner-name { text-decoration: underline; }
.hs-owner-id { font-family: 'JetBrains Mono', monospace; font-size: 10px; color: var(--text-muted); line-height: 1; }
.hs-owner-anon .hs-owner-name { color: var(--text-muted); font-weight: 400; }

/* ── Address cell ── */
.hs-address-cell { display: flex; align-items: center; gap: 5px; font-size: 13px; }
.hs-addr-icon { color: var(--text-muted); flex-shrink: 0; }

/* ── Keys cell ── */
.hs-keys-cell { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text-secondary); }
.hs-keys-cell svg { color: var(--text-muted); flex-shrink: 0; }

/* ── Misc ── */
.player-link { color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 13px; }
.player-link:hover { text-decoration: underline; }
.money { color: var(--text-primary); font-weight: 600; font-family: 'JetBrains Mono', monospace; font-size: 12.5px; }
.badge-red { background: rgba(248,113,113,0.12); color: #f87171; border: 1px solid rgba(248,113,113,0.25); }
.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }
</style>

