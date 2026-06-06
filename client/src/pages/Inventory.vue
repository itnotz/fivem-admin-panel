<template>
  <div>
    <div class="page-header">
      <h2>Inventory</h2>
      <p>All inventories in ox_inventory</p>
    </div>

    <div class="page-body">

      <!-- Search -->
      <div class="inv-controls">
        <div class="inv-search-wrap">
          <svg class="inv-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="inv-search-input" v-model="search" placeholder="Search owner, name or player…" @input="debounce" />
        </div>
      </div>

      <!-- Filter chips -->
      <div class="inv-chips">
        <button class="inv-chip" :class="{ active: typeFilter === 'all' }" @click="setFilter('all')">
          All <span class="inv-chip-count">{{ total.toLocaleString() }}</span>
        </button>
        <button class="inv-chip inv-chip-purple" :class="{ active: typeFilter === 'player' }" @click="setFilter('player')">
          <span class="inv-chip-dot inv-dot-purple" /> Players
        </button>
        <button class="inv-chip inv-chip-gray" :class="{ active: typeFilter === 'stash' }" @click="setFilter('stash')">
          <span class="inv-chip-dot inv-dot-gray" /> Stashes
        </button>
      </div>

      <!-- Table card -->
      <div class="sec-card" style="padding:0">

        <!-- Table -->
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!inventories.length" class="inv-empty">No inventories found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>OWNER</th>
                  <th>INVENTORY NAME</th>
                  <th class="col-items">ITEMS</th>
                  <th class="col-date">LAST UPDATED</th>
                  <th class="col-actions"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="inv in inventories" :key="inv.owner + '::' + inv.name" class="inv-row">
                  <td>
                    <div class="owner-cell">
                      <span :class="'owner-badge ' + ownerBadgeClass(inv.owner)">{{ ownerTypeLabel(inv.owner) }}</span>
                      <span v-if="inv.player_name" class="player-link" @click="goPlayer(inv.identifier)">{{ inv.player_name }}</span>
                      <span v-else class="owner-id" :title="inv.owner">{{ inv.owner }}</span>
                    </div>
                  </td>
                  <td><span class="inv-name">{{ inv.name }}</span></td>
                  <td class="col-items"><span class="item-count-badge">{{ inv.item_count }}</span></td>
                  <td class="col-date">{{ formatDate(inv.lastupdated) }}</td>
                  <td>
                    <div class="row-actions">
                      <button class="row-action-btn" @click="openDetail(inv)" title="Edit Items">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button v-if="isAdmin" class="row-action-btn" @click="openChangeOwner(inv)" title="Change Owner">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                      </button>
                      <button v-if="isAdmin" class="row-action-btn row-action-danger" @click="confirmDelete(inv)" title="Delete Inventory">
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
            <span class="inv-page-info">Showing {{ (page - 1) * limit + 1 }} to {{ Math.min(page * limit, total) }} of {{ total }} inventories</span>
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

    <!-- Inventory Detail Modal -->
    <div v-if="detailModal" class="modal-overlay" @click.self="detailModal = null">
      <div class="modal modal-detail">
        <div class="detail-header">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;flex-wrap:wrap">
              <span :class="'owner-badge ' + ownerBadgeClass(detailModal.owner)">{{ ownerTypeLabel(detailModal.owner) }}</span>
              <span v-if="detailModal.player_name" class="player-link" @click="goPlayer(detailModal.identifier)">{{ detailModal.player_name }}</span>
              <span class="owner-id" style="font-size:11px">{{ detailModal.owner }}</span>
            </div>
            <div style="font-size:12px;color:var(--text-muted)">{{ detailModal.name }}</div>
          </div>
          <div class="detail-tabs">
            <button class="tab-btn" :class="{ active: detailTab === 'items' }" @click="detailTab = 'items'">Items</button>
            <button class="tab-btn" :class="{ active: detailTab === 'json' }" @click="switchToJson">JSON</button>
          </div>
        </div>

        <!-- Items Tab -->
        <template v-if="detailTab === 'items'">
          <div v-if="detailLoading" style="padding:32px;text-align:center;color:var(--text-muted)">Loading items…</div>
          <template v-else>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <span style="font-size:12px;color:var(--text-muted)">{{ detailItems.length }} item{{ detailItems.length !== 1 ? 's' : '' }}</span>
              <button v-if="isAdmin" class="btn btn-primary btn-sm" @click="openAddItem">+ Add Item</button>
            </div>
            <div v-if="!detailItems.length" style="padding:24px;text-align:center;color:var(--text-muted);background:var(--bg-elevated);border-radius:var(--radius);font-size:13px">
              This inventory is empty
            </div>
            <div v-else class="items-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style="width:44px">Slot</th>
                    <th>Item</th>
                    <th style="width:60px">Count</th>
                    <th style="width:80px">Weight</th>
                    <th>Metadata</th>
                    <th style="width:44px"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, idx) in detailItems" :key="idx" class="data-row">
                    <td class="col-num">{{ item.slot ?? idx + 1 }}</td>
                    <td>
                      <div class="item-name" :class="{ 'item-weapon': isWeapon(item.name) }">{{ formatItemName(item.name) }}</div>
                      <div class="item-raw">{{ item.name }}</div>
                    </td>
                    <td class="col-num">{{ item.count ?? 1 }}</td>
                    <td class="col-num">{{ item.weight != null ? Number(item.weight).toFixed(2) : '—' }}</td>
                    <td class="col-meta">
                      <span v-if="hasMetadata(item)" class="meta-preview" :title="JSON.stringify(item.metadata, null, 2)">{{ metaPreview(item) }}</span>
                      <span v-else class="meta-empty">—</span>
                    </td>
                    <td>
                      <div style="display:flex;gap:4px">
                        <button v-if="isAdmin" class="btn btn-ghost btn-sm" @click="openEditItem(idx)">Edit</button>
                        <button v-if="isAdmin" class="btn-danger btn-sm" @click="confirmRemoveItem(idx)" title="Remove">×</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="modal-footer">
              <button class="btn btn-ghost" @click="detailModal = null">Close</button>
              <button v-if="isAdmin" class="btn btn-primary" :disabled="detailSaving" @click="saveDetail">{{ detailSaving ? 'Saving…' : 'Save Changes' }}</button>
            </div>
          </template>
        </template>

        <!-- JSON Tab -->
        <template v-if="detailTab === 'json'">
          <div class="json-meta">
            <span>{{ jsonItemCount }} item{{ jsonItemCount !== 1 ? 's' : '' }}</span>
            <span v-if="jsonError" class="json-error-label">{{ jsonError }}</span>
          </div>
          <textarea v-model="jsonRaw" class="json-textarea" :class="{ 'json-error': !!jsonError }" spellcheck="false" @input="onJsonInput" />
          <div class="modal-footer">
            <button class="btn btn-ghost" @click="detailModal = null">Close</button>
            <button v-if="isAdmin" class="btn btn-primary" :disabled="detailSaving || !!jsonError" @click="saveJson">{{ detailSaving ? 'Saving…' : 'Save JSON' }}</button>
          </div>
        </template>
      </div>
    </div>

    <!-- Edit Item Modal -->
    <div v-if="editItemModal" class="modal-overlay" @click.self="editItemModal = null">
      <div class="modal">
        <h3>Edit Item</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Item Name <span style="color:var(--red)">*</span></label>
            <input type="text" v-model="editItemForm.name" autofocus />
          </div>
          <div class="form-group" style="margin:0">
            <label>Count <span style="color:var(--red)">*</span></label>
            <input type="number" v-model.number="editItemForm.count" min="1" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">
          <div class="form-group" style="margin:0">
            <label>Slot</label>
            <input type="number" v-model.number="editItemForm.slot" min="1" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Weight</label>
            <input type="number" v-model="editItemForm.weight" min="0" step="0.01" placeholder="0" />
          </div>
        </div>
        <div class="form-group" style="margin-top:12px">
          <label>Metadata <span style="color:var(--text-muted);font-weight:400">(raw JSON)</span></label>
          <textarea v-model="editItemForm.metadataRaw" rows="3" style="font-family:'JetBrains Mono',monospace;font-size:12px;resize:vertical" :class="{ 'json-error': !!editItemMetaError }" @input="validateEditMeta" placeholder="{}" />
          <div v-if="editItemMetaError" style="color:var(--red);font-size:11px;margin-top:4px">{{ editItemMetaError }}</div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="editItemModal = null">Cancel</button>
          <button class="btn btn-primary" :disabled="!!editItemMetaError" @click="doEditItem">Save Item</button>
        </div>
      </div>
    </div>

    <!-- Add Item Modal -->
    <div v-if="addItemModal" class="modal-overlay" @click.self="addItemModal = false">
      <div class="modal">
        <h3>Add Item</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Item Name <span style="color:var(--red)">*</span></label>
            <input type="text" v-model="addForm.name" placeholder="e.g. bread, weapon_pistol" autofocus />
          </div>
          <div class="form-group" style="margin:0">
            <label>Count <span style="color:var(--red)">*</span></label>
            <input type="number" v-model.number="addForm.count" min="1" placeholder="1" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">
          <div class="form-group" style="margin:0">
            <label>Slot <span style="color:var(--text-muted);font-weight:400">(optional)</span></label>
            <input type="number" v-model="addForm.slot" min="1" placeholder="auto" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Weight</label>
            <input type="number" v-model="addForm.weight" min="0" step="0.01" placeholder="0" />
          </div>
        </div>
        <div class="form-group" style="margin-top:12px">
          <label>Metadata <span style="color:var(--text-muted);font-weight:400">(raw JSON, optional)</span></label>
          <textarea v-model="addForm.metadataRaw" rows="3" style="font-family:'JetBrains Mono',monospace;font-size:12px;resize:vertical" placeholder="{}" />
        </div>
        <div v-if="addError" class="error-msg">{{ addError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="adding" @click="addItemModal = false">Cancel</button>
          <button class="btn btn-primary" :disabled="adding" @click="doAddItem">{{ adding ? 'Adding…' : 'Add Item' }}</button>
        </div>
      </div>
    </div>

    <!-- Remove Item Confirm -->
    <div v-if="removeItemIdx !== null" class="modal-overlay" @click.self="removeItemIdx = null">
      <div class="modal" style="max-width:380px">
        <h3>Remove Item</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Remove <strong>{{ formatItemName(detailItems[removeItemIdx]?.name) }}</strong> ×{{ detailItems[removeItemIdx]?.count ?? 1 }} from this inventory?
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="removeItemIdx = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" @click="doRemoveItem">Yes, remove</button>
        </div>
      </div>
    </div>

    <!-- Change Owner / Name Modal -->
    <div v-if="changeOwnerModal" class="modal-overlay" @click.self="changeOwnerModal = null">
      <div class="modal" style="max-width:480px">
        <h3>Edit Inventory Identity</h3>
        <div style="margin-bottom:16px;padding:10px 12px;background:var(--bg-elevated);border-radius:var(--radius);border:1px solid var(--border)">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div>
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:3px">Current Owner</div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--text-primary);word-break:break-all">{{ changeOwnerModal.owner }}</div>
              <div v-if="changeOwnerModal.player_name" style="font-size:11px;color:var(--text-muted);margin-top:2px">{{ changeOwnerModal.player_name }}</div>
            </div>
            <div>
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:3px">Current Name</div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--text-secondary);word-break:break-all">{{ changeOwnerModal.name }}</div>
            </div>
          </div>
        </div>
        <div class="form-group">
          <label>New Owner Identifier</label>
          <input type="text" v-model="newOwnerValue" style="font-family:'JetBrains Mono',monospace;font-size:12px" placeholder="leave blank to keep current" autofocus />
        </div>
        <div class="form-group">
          <label>New Inventory Name</label>
          <input type="text" v-model="newNameValue" style="font-family:'JetBrains Mono',monospace;font-size:12px" placeholder="leave blank to keep current" @keydown.enter="doChangeOwner" />
        </div>
        <div v-if="changeOwnerError" class="error-msg">{{ changeOwnerError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="changingOwner" @click="changeOwnerModal = null">Cancel</button>
          <button class="btn btn-primary" :disabled="changingOwner || (!newOwnerValue.trim() && !newNameValue.trim())" @click="doChangeOwner">{{ changingOwner ? 'Saving…' : 'Save' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Inventory Confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:420px">
        <h3>Delete Inventory</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete inventory <code style="font-size:11px">{{ deleteTarget.name }}</code> for <code style="font-size:11px">{{ deleteTarget.owner }}</code>? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deleting" @click="doDeleteInventory">{{ deleting ? 'Deleting…' : 'Yes, delete' }}</button>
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

const inventories = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const loading = ref(true)
const search = ref('')
const typeFilter = ref('all')

const FILTERS = [
  { key: 'all',    label: 'All' },
  { key: 'player', label: 'Players' },
  { key: 'stash',  label: 'Stashes' },
]

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const visiblePages = computed(() => {
  const total = totalPages.value
  const cur = page.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, total, cur])
  for (let i = cur - 1; i <= cur + 1; i++) if (i > 0 && i <= total) pages.add(i)
  return [...pages].sort((a, b) => a - b)
})

const detailModal = ref(null)
const detailTab = ref('items')
const detailItems = ref([])
const detailLoading = ref(false)
const detailSaving = ref(false)

const jsonRaw = ref('')
const jsonError = ref('')
const jsonItemCount = computed(() => {
  try { const p = JSON.parse(jsonRaw.value); return Array.isArray(p) ? p.length : 0 } catch { return 0 }
})

const addItemModal = ref(false)
const addForm = ref({ name: '', count: 1, slot: '', weight: '', metadataRaw: '' })
const addError = ref('')
const adding = ref(false)

const removeItemIdx = ref(null)

const editItemModal = ref(null)
const editItemForm = ref({ name: '', count: 1, slot: 1, weight: '', metadataRaw: '' })
const editItemMetaError = ref('')

const deleteTarget = ref(null)
const deleting = ref(false)

const changeOwnerModal = ref(null)
const newOwnerValue = ref('')
const newNameValue = ref('')
const changeOwnerError = ref('')
const changingOwner = ref(false)

const toast = ref({ show: false, msg: '', type: 'success' })

function ownerTypeLabel(owner) { return /^char\d+:/.test(owner || '') ? 'player' : 'stash' }
function ownerBadgeClass(owner) { return ownerTypeLabel(owner) === 'player' ? 'badge-owner-player' : 'badge-owner-stash' }
function isWeapon(name) { return (name || '').startsWith('weapon_') }
function formatItemName(name) {
  return (name || '').replace('weapon_', '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}
function hasMetadata(item) {
  return item.metadata && typeof item.metadata === 'object' && Object.keys(item.metadata).length > 0
}
function metaPreview(item) {
  const s = JSON.stringify(item.metadata)
  return s.length > 60 ? s.slice(0, 58) + '…' : s
}
function formatDate(v) {
  if (!v) return '—'
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toLocaleString()
}
function goPlayer(identifier) { if (identifier) router.push('/players/' + encodeURIComponent(identifier)) }
function setFilter(key) { typeFilter.value = key; page.value = 1; load() }

let debounceTimer = null
function debounce() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; load() }, 350)
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/inventory', { params: { page: page.value, limit: limit.value, search: search.value } })
    let list = data.inventories || []
    if (typeFilter.value === 'player') list = list.filter(i => /^char\d+:/.test(i.owner))
    else if (typeFilter.value === 'stash') list = list.filter(i => !/^char\d+:/.test(i.owner))
    inventories.value = list
    total.value = data.total || 0
  } catch (err) {
    console.error('Inventory load failed:', err)
  }
  loading.value = false
}

async function openDetail(inv) {
  detailModal.value = inv
  detailTab.value = 'items'
  detailItems.value = []
  jsonRaw.value = ''
  jsonError.value = ''
  detailLoading.value = true
  try {
    const { data } = await axios.get('/api/inventory/items', { params: { owner: inv.owner, name: inv.name } })
    detailItems.value = Array.isArray(data) ? data : []
  } catch (err) {
    showToast('Failed to load items', 'error')
  }
  detailLoading.value = false
}

function switchToJson() {
  detailTab.value = 'json'
  jsonRaw.value = JSON.stringify(detailItems.value, null, 2)
  jsonError.value = ''
}

function onJsonInput() {
  try {
    const p = JSON.parse(jsonRaw.value)
    if (!Array.isArray(p)) throw new Error('must be an array')
    jsonError.value = ''
  } catch (e) { jsonError.value = 'Invalid JSON: ' + e.message }
}

async function saveDetail() {
  if (!detailModal.value) return
  detailSaving.value = true
  try {
    await axios.put('/api/inventory/items', {
      owner: detailModal.value.owner,
      name: detailModal.value.name,
      items: detailItems.value
    })
    const inv = inventories.value.find(i => i.owner === detailModal.value.owner && i.name === detailModal.value.name)
    if (inv) inv.item_count = detailItems.value.length
    showToast('Inventory saved')
    detailModal.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to save', 'error')
  }
  detailSaving.value = false
}

async function saveJson() {
  onJsonInput()
  if (jsonError.value) return
  detailItems.value = JSON.parse(jsonRaw.value)
  await saveDetail()
}

function openAddItem() {
  addError.value = ''
  addForm.value = { name: '', count: 1, slot: '', weight: '', metadataRaw: '' }
  addItemModal.value = true
}

function doAddItem() {
  addError.value = ''
  const f = addForm.value
  if (!f.name.trim()) { addError.value = 'Item name is required'; return }
  if (!f.count || f.count < 1) { addError.value = 'Count must be at least 1'; return }
  let metadata
  if (f.metadataRaw.trim()) {
    try { metadata = JSON.parse(f.metadataRaw) }
    catch { addError.value = 'Metadata is not valid JSON'; return }
  }
  const usedSlots = detailItems.value.map(i => i.slot || 0)
  const nextSlot = f.slot !== '' ? parseInt(f.slot) : (usedSlots.length ? Math.max(...usedSlots) + 1 : 1)
  const newItem = { name: f.name.trim(), count: f.count, slot: nextSlot }
  if (f.weight !== '') newItem.weight = parseFloat(f.weight)
  if (metadata) newItem.metadata = metadata
  detailItems.value = [...detailItems.value, newItem]
  addItemModal.value = false
  showToast(`Added ${formatItemName(f.name.trim())}`)
}

function openEditItem(idx) {
  const item = detailItems.value[idx]
  editItemForm.value = {
    name: item.name || '',
    count: item.count ?? 1,
    slot: item.slot ?? idx + 1,
    weight: item.weight ?? '',
    metadataRaw: item.metadata ? JSON.stringify(item.metadata, null, 2) : '',
  }
  editItemMetaError.value = ''
  editItemModal.value = idx
}

function validateEditMeta() {
  const raw = editItemForm.value.metadataRaw.trim()
  if (!raw) { editItemMetaError.value = ''; return }
  try { JSON.parse(raw); editItemMetaError.value = '' }
  catch (e) { editItemMetaError.value = 'Invalid JSON: ' + e.message }
}

function doEditItem() {
  validateEditMeta()
  if (editItemMetaError.value) return
  const f = editItemForm.value
  const updated = { name: f.name.trim(), count: f.count, slot: f.slot }
  if (f.weight !== '' && f.weight != null) updated.weight = parseFloat(f.weight)
  if (f.metadataRaw.trim()) updated.metadata = JSON.parse(f.metadataRaw)
  detailItems.value = detailItems.value.map((item, i) => i === editItemModal.value ? updated : item)
  editItemModal.value = null
}

function confirmRemoveItem(idx) { removeItemIdx.value = idx }
function doRemoveItem() {
  detailItems.value = detailItems.value.filter((_, i) => i !== removeItemIdx.value)
  removeItemIdx.value = null
}

function openChangeOwner(inv) {
  changeOwnerModal.value = inv
  newOwnerValue.value = ''
  newNameValue.value = ''
  changeOwnerError.value = ''
}

async function doChangeOwner() {
  const newOwner = newOwnerValue.value.trim()
  const newName  = newNameValue.value.trim()
  if (!newOwner && !newName) return
  changingOwner.value = true
  changeOwnerError.value = ''
  try {
    await axios.patch('/api/inventory/owner', {
      owner: changeOwnerModal.value.owner,
      name:  changeOwnerModal.value.name,
      newOwner: newOwner || undefined,
      newName:  newName  || undefined,
    })
    const inv = inventories.value.find(i => i.owner === changeOwnerModal.value.owner && i.name === changeOwnerModal.value.name)
    if (inv) {
      if (newOwner) { inv.owner = newOwner; inv.player_name = null; inv.identifier = null }
      if (newName)  { inv.name = newName }
    }
    showToast('Inventory updated')
    changeOwnerModal.value = null
  } catch (err) {
    changeOwnerError.value = err.response?.data?.error || 'Failed to update'
  }
  changingOwner.value = false
}

function confirmDelete(inv) { deleteTarget.value = inv }

async function doDeleteInventory() {
  deleting.value = true
  try {
    await axios.delete('/api/inventory', { params: { owner: deleteTarget.value.owner, name: deleteTarget.value.name } })
    inventories.value = inventories.value.filter(i => !(i.owner === deleteTarget.value.owner && i.name === deleteTarget.value.name))
    total.value = Math.max(0, total.value - 1)
    showToast('Inventory deleted')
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
/* ── Controls row ── */
.inv-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.inv-search-wrap { position: relative; flex: 1; }
.inv-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.inv-search-input { width: 100%; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 9px 13px 9px 34px; color: var(--text-primary); font-size: 13px; font-family: inherit; outline: none; transition: border-color 0.15s; box-sizing: border-box; }
.inv-search-input:focus { border-color: var(--accent); }
.inv-search-input::placeholder { color: var(--text-muted); }

/* ── Filter chips ── */
.inv-chips { display: flex; align-items: center; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; }
.inv-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; border: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.inv-chip:hover { border-color: var(--border-light); color: var(--text-primary); background: rgba(255,255,255,0.05); }
.inv-chip.active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); font-weight: 600; }
.inv-chip-count { font-size: 11px; font-weight: 700; opacity: 0.7; }
.inv-chip-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.inv-dot-purple { background: #818cf8; }
.inv-dot-gray   { background: var(--text-muted); }
.inv-chip-purple.active { background: rgba(99,102,241,0.1); border-color: rgba(99,102,241,0.3); color: #818cf8; }
.inv-chip-gray.active   { background: rgba(255,255,255,0.08); border-color: var(--border-light); color: var(--text-primary); }

/* ── Card + table ── */
.sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }
.inv-empty { padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px; }
.col-items { width: 70px; text-align: right; padding-right: 12px !important; }
.col-actions { width: 110px; }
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

.col-num { color: var(--text-secondary); font-family: 'JetBrains Mono', monospace; font-size: 12.5px; text-align: right; padding-right: 12px !important; }
.col-date { font-size: 12px; color: var(--text-muted); }
.col-meta { max-width: 200px; }

.data-row:hover { background: var(--bg-hover); }

.owner-cell { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.owner-badge { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 10px; white-space: nowrap; flex-shrink: 0; }
.badge-owner-player { background: rgba(99,102,241,0.12); color: #818cf8; border: 1px solid rgba(99,102,241,0.25); }
.badge-owner-stash  { background: var(--bg-elevated); color: var(--text-muted); border: 1px solid var(--border); }
.owner-id { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); word-break: break-all; }
.player-link { color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 13px; }
.player-link:hover { text-decoration: underline; }
.inv-name { font-size: 12px; font-family: 'JetBrains Mono', monospace; color: var(--text-secondary); }

.item-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.item-raw { font-size: 10.5px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; margin-top: 1px; }
.item-weapon { color: var(--yellow) !important; }

.meta-preview { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-secondary); cursor: default; word-break: break-all; }
.meta-empty { color: var(--text-muted); font-size: 12px; }

.btn-danger { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 4px 9px; font-size: 13px; font-weight: 700; cursor: pointer; line-height: 1; transition: all 0.15s; }
.btn-danger:hover { background: var(--red); color: #fff; }

/* Detail modal */
.modal-detail { max-width: 800px; width: 100%; }
.detail-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; flex-wrap: wrap; }
.detail-tabs { display: flex; gap: 4px; background: var(--bg-elevated); border-radius: var(--radius); padding: 3px; border: 1px solid var(--border); flex-shrink: 0; }
.tab-btn { padding: 5px 14px; border-radius: calc(var(--radius) - 2px); border: none; background: transparent; color: var(--text-muted); font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.tab-btn:hover { color: var(--text-primary); }
.tab-btn.active { background: var(--bg-primary); color: var(--text-primary); }

.items-table-wrap { max-height: 380px; overflow-y: auto; border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 16px; }
.items-table-wrap table { width: 100%; border-collapse: collapse; }
.items-table-wrap thead th { position: sticky; top: 0; background: var(--bg-elevated); z-index: 1; }

/* JSON editor */
.json-meta { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; font-size: 12px; color: var(--text-muted); }
.json-error-label { color: var(--red); font-weight: 600; }
.json-textarea { font-family: 'JetBrains Mono', monospace !important; font-size: 12px !important; min-height: 360px; resize: vertical; line-height: 1.6; width: 100%; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); border-radius: var(--radius); padding: 10px 12px; outline: none; transition: border-color 0.15s; }
.json-textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
.json-error { border-color: var(--red) !important; }

textarea { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); border-radius: var(--radius); padding: 8px 10px; font-family: inherit; outline: none; width: 100%; transition: border-color 0.15s; }
textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }

.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }

.toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

