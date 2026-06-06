<template>
  <div>
    <div class="page-header">
      <h2>Housing</h2>
      <p>All properties registered in the database</p>
    </div>

    <div class="page-body">
      <div class="search-bar" style="margin-bottom:16px">
        <input v-model="search" type="text" placeholder="Search by owner or property…" @input="debounce" style="max-width:380px" />
        <span style="font-size:12px;color:var(--text-muted)">{{ total.toLocaleString() }} properties</span>
      </div>

      <div v-if="!loading && tableFound === false" class="card empty-notice">
        Failed to load <span class="mono">housing_v3</span>. Check the server console for the error.
      </div>

      <template v-else>
        <div class="card" style="padding:0">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th v-for="col in displayCols" :key="col">{{ colLabel(col) }}</th>
                  <th v-if="extraCols.length"></th>
                  <th style="width:60px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="loading">
                  <td :colspan="displayCols.length + 2" style="text-align:center;padding:32px;color:var(--text-muted)">
                    <div class="loading" style="padding:0"><div class="spinner"/>Loading…</div>
                  </td>
                </tr>
                <tr v-else-if="!houses.length">
                  <td :colspan="displayCols.length + 2" class="empty">No properties found</td>
                </tr>
                <template v-else v-for="h in houses" :key="rowKey(h)">
                  <tr @click="toggleExpand(h)" :class="{ 'row-expanded': expandedKey === rowKey(h) }" style="cursor:pointer">
                    <td v-for="col in displayCols" :key="col">
                      <template v-if="col === 'player_name'">
                        <span v-if="h.player_identifier" class="player-link" @click.stop="goPlayer(h.player_identifier)">
                          {{ h.player_name || h[ownerCol] || '—' }}
                        </span>
                        <span v-else style="color:var(--text-muted);font-size:12px">{{ h[ownerCol] || '—' }}</span>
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
                        <span class="badge badge-gray">{{ parseJson(h[col]).length }} key{{ parseJson(h[col]).length !== 1 ? 's' : '' }}</span>
                      </template>
                      <template v-else-if="col === 'shell_model'">
                        <span style="font-family:'JetBrains Mono',monospace;font-size:11.5px;color:var(--text-secondary)">{{ h[col] || '—' }}</span>
                      </template>
                      <template v-else>
                        <span>{{ display(h[col]) }}</span>
                      </template>
                    </td>
                    <td v-if="extraCols.length" style="color:var(--text-muted);font-size:11px;text-align:center">
                      {{ expandedKey === rowKey(h) ? '▲' : '▼' }}
                    </td>
                    <td @click.stop style="white-space:nowrap">
                      <div style="display:flex;gap:5px">
                        <button class="btn-sm" @click.stop="openEdit(h)">Edit</button>
                        <button class="btn-sm btn-sm-danger" @click.stop="confirmDelete(h)">Delete</button>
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
        </div>

        <div class="pagination">
          <button :disabled="page <= 1" @click="page--; load()">← Prev</button>
          <span class="page-info">Page {{ page }} of {{ totalPages }}</span>
          <button :disabled="page >= totalPages" @click="page++; load()">Next →</button>
        </div>
      </template>
    </div>

    <!-- Delete Confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:400px">
        <div class="modal-header"><h3>Delete Property</h3></div>
        <div class="modal-body">
          <p style="font-size:13px;color:var(--text-secondary);margin:0">
            Permanently delete <strong>{{ deleteTarget.address || deleteTarget.houseId }}</strong>
            owned by <strong>{{ deleteTarget.player_name || '—' }}</strong>? This cannot be undone.
          </p>
          <div v-if="deleteError" class="error-msg">{{ deleteError }}</div>
        </div>
        <div class="modal-footer">
          <button class="btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn-delete" :disabled="deleting" @click="doDelete">{{ deleting ? 'Deleting…' : 'Yes, Delete' }}</button>
        </div>
      </div>
    </div>

    <!-- Edit Modal -->
    <div v-if="editModal" class="modal-overlay" @click.self="editModal = null">
      <div class="modal">
        <div class="modal-header">
          <h3>Edit Property</h3>
          <span class="badge badge-gray" style="font-family:'JetBrains Mono',monospace">{{ editModal.houseId }}</span>
        </div>

        <div class="modal-body">
          <div class="field-group">
            <label>Owner Name</label>
            <input v-model="editForm.player_name" type="text" placeholder="Jordan Hemsworth" />
          </div>
          <div class="field-group">
            <label>Owner Identifier</label>
            <input v-model="editForm.player_identifier" type="text" placeholder="char1:abc123…" />
          </div>
          <div class="field-row">
            <div class="field-group">
              <label>Locked</label>
              <select v-model="editForm.locked">
                <option :value="0">Unlocked</option>
                <option :value="1">Locked</option>
              </select>
            </div>
            <div class="field-group">
              <label>For Sale</label>
              <select v-model="editForm.for_sale">
                <option :value="0">Private</option>
                <option :value="1">For Sale</option>
              </select>
            </div>
          </div>
          <div class="field-group">
            <label>Sale Price</label>
            <input v-model.number="editForm.sale_price" type="number" min="0" placeholder="0" />
          </div>
          <div class="field-group">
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
                <input v-model="newKeyInput" type="text" placeholder="char1:abc123… then Enter" @keydown.enter.prevent="addKey" />
                <button class="btn-sm" @click="addKey">Add</button>
              </div>
            </div>
          </div>
          <div v-if="editError" class="error-msg">{{ editError }}</div>
        </div>

        <div class="modal-footer">
          <button class="btn-ghost" @click="editModal = null">Cancel</button>
          <button class="btn-primary" :disabled="saving" @click="saveEdit">
            {{ saving ? 'Saving…' : 'Save Changes' }}
          </button>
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
const limit = 50
const loading = ref(true)
const search = ref('')
const tableFound = ref(null)
const ownerCol = ref(null)
const expandedKey = ref(null)

const editModal = ref(null)
const editForm = ref({})
const editError = ref('')
const saving = ref(false)
const newKeyInput = ref('')
const deleteTarget = ref(null)
const deleteError = ref('')
const deleting = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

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
  if (col === 'for_sale') return v === 1 ? 'badge-green' : 'badge-gray'
  if (col === 'locked')   return v === 1 ? 'badge-red'   : 'badge-green'
  if (v === 1 || val === true  || val === 'owned')   return 'badge-green'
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

let debounceTimer = null
function debounce() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; load() }, 350)
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/houses', { params: { page: page.value, limit, search: search.value } })
    houses.value = data.houses || []
    total.value = data.total || 0
    tableFound.value = !!data.table
    ownerCol.value = data.ownerCol || null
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
.player-link { color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 13px; }
.player-link:hover { text-decoration: underline; }
.money { color: var(--green); font-weight: 600; font-family: 'JetBrains Mono', monospace; font-size: 12.5px; }

.empty-notice {
  padding: 32px 24px; font-size: 13px; color: var(--text-secondary);
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
}
.mono { font-family: 'JetBrains Mono', monospace; font-size: 11.5px; color: var(--yellow); background: var(--bg-elevated); padding: 2px 6px; border-radius: 4px; }

.row-expanded { background: rgba(255,255,255,0.04); }
.detail-row td { padding: 0 !important; }
.detail-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; padding: 16px 20px; background: var(--bg-elevated); border-top: 1px solid var(--border); }
.detail-wide { grid-column: 1 / -1; }
.detail-field {}
.detail-label { font-size: 10.5px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px; }
.detail-val { font-size: 12px; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; word-break: break-all; }

.coords-grid { display: flex; gap: 8px; flex-wrap: wrap; }
.coord-pill { display: flex; align-items: center; gap: 4px; background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 3px 8px; font-size: 12px; font-family: 'JetBrains Mono', monospace; }
.coord-axis { font-size: 10px; color: var(--yellow); font-weight: 700; text-transform: uppercase; margin-right: 2px; }

.key-list { display: flex; flex-wrap: wrap; gap: 6px; }
.key-tag { background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--radius); padding: 3px 8px; font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-secondary); }
.badge-red { background: rgba(248,113,113,0.12); color: #f87171; border: 1px solid rgba(248,113,113,0.25); }

.btn-sm { padding: 4px 10px; font-size: 11.5px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-primary); cursor: pointer; white-space: nowrap; }
.btn-sm:hover { background: var(--bg-card); }
.btn-sm-danger { border-color: rgba(248,113,113,0.3); color: #f87171; }
.btn-sm-danger:hover { background: rgba(248,113,113,0.15); }
.btn-delete { padding: 8px 18px; border-radius: var(--radius); border: none; background: #dc2626; color: #fff; cursor: pointer; font-size: 13px; font-weight: 600; }
.btn-delete:disabled { opacity: 0.5; cursor: not-allowed; }

/* Modal */
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal { background: var(--bg-card); border: 1px solid var(--border); border-radius: 12px; width: 460px; max-width: 95vw; }
.modal-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px 0; }
.modal-header h3 { font-size: 15px; font-weight: 700; margin: 0; }
.modal-body { padding: 20px 24px; display: flex; flex-direction: column; gap: 14px; }
.modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 0 24px 20px; }

.field-group { display: flex; flex-direction: column; gap: 6px; }
.field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.field-group label { font-size: 11.5px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
.field-group input, .field-group select { background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); color: var(--text-primary); padding: 8px 10px; font-size: 13px; width: 100%; box-sizing: border-box; }

.btn-ghost { padding: 8px 16px; border-radius: var(--radius); border: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: pointer; font-size: 13px; }
.btn-ghost:hover { background: var(--bg-elevated); }
.btn-primary { padding: 8px 18px; border-radius: var(--radius); border: none; background: var(--brand-pink); color: #fff; cursor: pointer; font-size: 13px; font-weight: 600; }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

.error-msg { font-size: 12px; color: #f87171; background: rgba(248,113,113,0.08); border: 1px solid rgba(248,113,113,0.2); border-radius: var(--radius); padding: 8px 12px; }

.key-editor { display: flex; flex-direction: column; gap: 8px; }
.key-tag-list { display: flex; flex-wrap: wrap; gap: 6px; }
.key-edit-tag { display: flex; align-items: center; gap: 4px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 3px 8px; font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-secondary); }
.key-remove-btn { background: transparent; border: none; color: var(--text-muted); font-size: 14px; line-height: 1; padding: 0 2px; cursor: pointer; }
.key-remove-btn:hover { color: #f87171; }
.key-add-row { display: flex; gap: 6px; }
.key-add-row input { flex: 1; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); color: var(--text-primary); padding: 6px 10px; font-size: 12px; font-family: 'JetBrains Mono', monospace; }
</style>
