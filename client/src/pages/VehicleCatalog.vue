<template>
  <div>
    <div class="page-header">
      <h2>Vehicles</h2>
      <p>Server vehicle list — manage spawnable vehicles, prices and categories</p>
    </div>

    <div class="page-body">

      <!-- Controls -->
      <div class="veh-controls">
        <div class="veh-search-wrap">
          <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="veh-search" v-model="search" placeholder="Search name or model…" @input="onSearch" />
        </div>
        <button v-if="canEdit" class="veh-add-btn" @click="openAdd">+ Add Vehicle</button>
      </div>

      <!-- Category chips -->
      <div v-if="categories.length" class="veh-chips">
        <button class="veh-chip" :class="{ active: catFilter === '' }" @click="setCat('')">
          All <span class="veh-chip-count">{{ total }}</span>
        </button>
        <button v-for="c in categories" :key="c" class="veh-chip" :class="{ active: catFilter === c }" @click="setCat(c)">
          {{ c }}
        </button>
      </div>

      <!-- Table -->
      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!vehicles.length" class="inv-empty">No vehicles found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>NAME</th>
                  <th>MODEL</th>
                  <th>PRICE</th>
                  <th>CATEGORY</th>
                  <th v-if="canEdit" class="col-actions-hd"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="v in vehicles" :key="v.model" class="inv-row" :class="{ editing: editingModel === v.model }">
                  <template v-if="editingModel === v.model">
                    <td><input v-model="editRow.name"     class="inline-edit" placeholder="Display name" /></td>
                    <td><input v-model="editRow.model"    class="inline-edit mono" placeholder="model_name" /></td>
                    <td><input v-model.number="editRow.price" class="inline-edit" type="number" min="0" placeholder="0" /></td>
                    <td>
                      <input v-model="editRow.category" class="inline-edit" placeholder="category" list="edit-cat-list" />
                      <datalist id="edit-cat-list">
                        <option v-for="c in categories" :key="c" :value="c" />
                      </datalist>
                    </td>
                    <td class="act-cell">
                      <button class="row-save-btn" @click="saveEdit(v.model)" :disabled="saving">Save</button>
                      <button class="row-act-icon" @click="editingModel = null" title="Cancel">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </td>
                  </template>
                  <template v-else>
                    <td class="vcat-name">{{ v.name }}</td>
                    <td class="mono vcat-model">{{ v.model }}</td>
                    <td class="vcat-price">${{ Number(v.price).toLocaleString() }}</td>
                    <td><span v-if="v.category" class="vcat-cat-badge">{{ v.category }}</span><span v-else class="cell-null">—</span></td>
                    <td v-if="canEdit" class="act-cell">
                      <button class="row-act-icon" @click="startEdit(v)" title="Edit">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="row-act-icon danger" @click="deleteTarget = v" title="Delete">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                      </button>
                    </td>
                  </template>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="veh-pagination">
            <span class="pag-info">{{ total.toLocaleString() }} vehicle{{ total !== 1 ? 's' : '' }}</span>
            <div class="pag-btns">
              <button class="pag-btn" :disabled="page <= 1" @click="page--">‹ Prev</button>
              <span class="pag-page">{{ page }} / {{ totalPages }}</span>
              <button class="pag-btn" :disabled="page >= totalPages" @click="page++">Next ›</button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Add Vehicle Modal -->
    <div v-if="addModal" class="modal-overlay" @click.self="addModal = false">
      <div class="modal">
        <h3>Add Vehicle</h3>
        <div class="form-group">
          <label>Display Name</label>
          <input v-model="addRow.name" placeholder="e.g. Adder" />
        </div>
        <div class="form-group">
          <label>Model Name</label>
          <input v-model="addRow.model" placeholder="e.g. adder" style="font-family:'JetBrains Mono',monospace;font-size:13px" />
        </div>
        <div class="form-group">
          <label>Price ($)</label>
          <input v-model.number="addRow.price" type="number" min="0" placeholder="0" />
        </div>
        <div class="form-group">
          <label>Category</label>
          <input v-model="addRow.category" placeholder="e.g. super" list="add-cat-list" />
          <datalist id="add-cat-list">
            <option v-for="c in categories" :key="c" :value="c" />
          </datalist>
        </div>
        <div v-if="addError" class="error-msg">{{ addError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="addModal = false">Cancel</button>
          <button class="btn btn-primary" @click="submitAdd" :disabled="saving || !addRow.name.trim() || !addRow.model.trim()">Add Vehicle</button>
        </div>
      </div>
    </div>

    <!-- Delete Confirm Modal -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Vehicle</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Remove <strong>{{ deleteTarget.name }}</strong>
          <span style="font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--text-muted)"> ({{ deleteTarget.model }})</span>
          from the catalog? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="saving" @click="doDelete">{{ saving ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import axios from 'axios'
import { usePerms } from '../context/usePerms.js'

const { canEdit } = usePerms()

// ── Data ──────────────────────────────────────────────────────────────
const vehicles   = ref([])
const total      = ref(0)
const categories = ref([])
const loading    = ref(true)
const search     = ref('')
const catFilter  = ref('')
const page       = ref(1)
const limit      = 50

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/vehicle-catalog', {
      params: { search: search.value, category: catFilter.value, page: page.value, limit }
    })
    vehicles.value   = data.vehicles
    total.value      = data.total
    categories.value = data.categories
  } catch {}
  loading.value = false
}

onMounted(load)
watch(page, load)

let searchTimer = null
function onSearch() {
  page.value = 1
  clearTimeout(searchTimer)
  searchTimer = setTimeout(load, 300)
}
function setCat(c) { catFilter.value = c; page.value = 1; load() }

// ── Edit inline ────────────────────────────────────────────────────────
const editingModel = ref(null)
const editRow      = ref({})
const saving       = ref(false)

function startEdit(v) {
  editingModel.value = v.model
  editRow.value = { name: v.name, model: v.model, price: v.price, category: v.category || '' }
}

async function saveEdit(originalModel) {
  saving.value = true
  try {
    await axios.put(`/api/vehicle-catalog/${encodeURIComponent(originalModel)}`, editRow.value)
    editingModel.value = null
    await load()
  } catch (e) {
    alert(e.response?.data?.error || 'Save failed')
  }
  saving.value = false
}

// ── Add modal ──────────────────────────────────────────────────────────
const addModal = ref(false)
const addRow   = ref({ name: '', model: '', price: 0, category: '' })
const addError = ref('')

function openAdd() {
  addRow.value = { name: '', model: '', price: 0, category: '' }
  addError.value = ''
  addModal.value = true
}

async function submitAdd() {
  addError.value = ''
  saving.value = true
  try {
    await axios.post('/api/vehicle-catalog', addRow.value)
    addModal.value = false
    await load()
  } catch (e) {
    addError.value = e.response?.data?.error || 'Failed to add vehicle'
  }
  saving.value = false
}

// ── Delete ─────────────────────────────────────────────────────────────
const deleteTarget = ref(null)

async function doDelete() {
  saving.value = true
  try {
    await axios.delete(`/api/vehicle-catalog/${encodeURIComponent(deleteTarget.value.model)}`)
    deleteTarget.value = null
    await load()
  } catch (e) {
    alert(e.response?.data?.error || 'Delete failed')
  }
  saving.value = false
}
</script>

<style scoped>
/* Reuse veh-* classes from global — only add what's new */
table { width: 100%; border-collapse: collapse; font-size: 13px; }
thead tr { background: var(--bg-elevated); }
th {
  padding: 9px 14px; text-align: left; font-size: 10.5px; font-weight: 700;
  letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-muted);
  border-bottom: 1px solid var(--border-light); white-space: nowrap;
}
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.inv-row:hover td { background: var(--bg-elevated); }
.inv-row.editing td { background: var(--bg-elevated); }

.col-actions-hd { width: 80px; }
.act-cell { white-space: nowrap; padding: 6px 10px; }

.vcat-name  { font-weight: 600; color: var(--text-primary); }
.vcat-model { font-size: 12px; color: var(--text-muted); }
.vcat-price { font-weight: 600; color: var(--text-primary); }
.vcat-cat-badge {
  display: inline-block; padding: 2px 8px; border-radius: 10px;
  font-size: 11px; font-weight: 600; background: var(--bg-elevated);
  border: 1px solid var(--border-light); color: var(--text-secondary);
  text-transform: capitalize;
}
.cell-null { color: var(--text-muted); font-style: italic; font-size: 11px; }
.mono { font-family: monospace; }

/* Inline editing */
.inline-edit {
  width: 100%; padding: 5px 8px; border-radius: 6px;
  background: var(--bg-elevated); border: 1px solid var(--border-light);
  color: var(--text-primary); font-size: 12.5px; font-family: inherit;
  outline: none; box-sizing: border-box;
}
.inline-edit:focus { border-color: var(--accent); }
.inline-edit.mono  { font-family: monospace; }

.row-save-btn {
  padding: 4px 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.18);
  background: rgba(255,255,255,0.1); color: #fff; font-size: 11.5px; font-weight: 700;
  cursor: pointer; font-family: inherit; transition: background 0.15s; margin-right: 4px;
}
.row-save-btn:hover:not(:disabled) { background: rgba(255,255,255,0.16); }
.row-save-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.row-act-icon {
  width: 26px; height: 26px; border-radius: 6px; border: 1px solid var(--border-light);
  background: none; color: var(--text-muted); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; transition: all 0.12s;
  margin-left: 3px;
}
.row-act-icon:hover        { background: var(--bg-elevated); color: var(--text-primary); }
.row-act-icon.danger:hover { background: rgba(239,68,68,0.1); color: #f87171; border-color: rgba(239,68,68,0.3); }

/* Pagination — shared classes now in style.css */
</style>

