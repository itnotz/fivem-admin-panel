<template>
  <div>
    <div class="page-header">
      <h2>Platinum Dealership</h2>
      <p>{{ total.toLocaleString() }} vehicle{{ total !== 1 ? 's' : '' }} · {{ categories.length }} categories</p>
    </div>

    <div class="page-body">

      <!-- Tabs -->
      <div class="tabs">
        <button class="tab" :class="{ active: tab === 'vehicles' }" @click="tab = 'vehicles'">
          Vehicles <span class="tab-count">{{ total }}</span>
        </button>
        <button class="tab" :class="{ active: tab === 'categories' }" @click="tab = 'categories'">
          Categories <span class="tab-count">{{ categories.length }}</span>
        </button>
      </div>

      <!-- ── VEHICLES TAB ── -->
      <template v-if="tab === 'vehicles'">
        <div class="veh-controls">
          <div class="veh-search-wrap">
            <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input class="veh-search" v-model="search" placeholder="Search name or model…" @input="onSearch" />
          </div>
          <select class="veh-filter-select" v-model="catFilter" @change="onCatFilter">
            <option value="">All Categories</option>
            <option v-for="c in categories" :key="c.name" :value="c.name">{{ c.label }}</option>
          </select>
          <button v-if="canEdit" class="veh-add-btn" @click="openAdd">+ Add Vehicle</button>
        </div>

        <div class="sec-card" style="padding:0">
          <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
          <div v-else-if="!rows.length" class="inv-empty">No vehicles found.</div>
          <template v-else>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>NAME</th>
                    <th>MODEL</th>
                    <th style="width:120px">PRICE</th>
                    <th style="width:160px">CATEGORY</th>
                    <th v-if="canEdit" class="col-actions-hd"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.model" class="inv-row" :class="{ editing: editing?.origModel === row.model }">
                    <template v-if="editing?.origModel === row.model">
                      <td><input v-model="editing.name"  class="inline-edit" placeholder="Display name" /></td>
                      <td><input v-model="editing.model" class="inline-edit mono" placeholder="model_name" /></td>
                      <td><input v-model.number="editing.price" class="inline-edit" type="number" min="0" /></td>
                      <td>
                        <select v-model="editing.category" class="inline-edit" style="width:100%">
                          <option value="">— None —</option>
                          <option v-for="c in categories" :key="c.name" :value="c.name">{{ c.label }}</option>
                        </select>
                      </td>
                      <td class="act-cell">
                        <button class="row-save-btn" @click="saveEdit" :disabled="saving">Save</button>
                        <button class="row-act-icon" @click="editing = null" title="Cancel">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </td>
                    </template>
                    <template v-else>
                      <td class="dl-name">{{ row.name }}</td>
                      <td class="mono dl-model">{{ row.model }}</td>
                      <td class="dl-price">${{ Number(row.price).toLocaleString() }}</td>
                      <td>
                        <span v-if="row.category_label" class="vcat-cat-badge">{{ row.category_label }}</span>
                        <span v-else class="cell-null">—</span>
                      </td>
                      <td v-if="canEdit" class="act-cell">
                        <button class="row-act-icon" @click="startEdit(row)" title="Edit">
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
              <span class="pag-info">{{ total.toLocaleString() }} vehicle{{ total !== 1 ? 's' : '' }}</span>
              <div class="pag-btns">
                <button class="pag-btn" :disabled="page <= 1" @click="page--; load()">‹ Prev</button>
                <span class="pag-page">{{ page }} / {{ totalPages }}</span>
                <button class="pag-btn" :disabled="page >= totalPages" @click="page++; load()">Next ›</button>
              </div>
            </div>
          </template>
        </div>
      </template>

      <!-- ── CATEGORIES TAB ── -->
      <template v-if="tab === 'categories'">
        <div class="veh-controls">
          <div style="flex:1"></div>
          <button v-if="canEdit" class="veh-add-btn" @click="openAddCat">+ Add Category</button>
        </div>

        <div class="sec-card" style="padding:0">
          <div v-if="catLoading" class="loading"><div class="spinner"/>Loading…</div>
          <div v-else-if="!categories.length" class="inv-empty">No categories found.</div>
          <template v-else>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style="width:200px">KEY (name)</th>
                    <th>LABEL</th>
                    <th v-if="canEdit" class="col-actions-hd"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cat in categories" :key="cat.name" class="inv-row" :class="{ editing: catEditing?.orig === cat.name }">
                    <template v-if="catEditing?.orig === cat.name">
                      <td><input v-model="catEditing.name"  class="inline-edit mono" placeholder="key_name" /></td>
                      <td><input v-model="catEditing.label" class="inline-edit" placeholder="Display Label" /></td>
                      <td class="act-cell">
                        <button class="row-save-btn" @click="saveCatEdit" :disabled="catSaving">Save</button>
                        <button class="row-act-icon" @click="catEditing = null" title="Cancel">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </td>
                    </template>
                    <template v-else>
                      <td class="mono dl-model">{{ cat.name }}</td>
                      <td class="dl-name">{{ cat.label }}</td>
                      <td v-if="canEdit" class="act-cell">
                        <button class="row-act-icon" @click="catEditing = { orig: cat.name, name: cat.name, label: cat.label }" title="Edit">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button class="row-act-icon danger" @click="catDeleteTarget = cat" title="Delete">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                        </button>
                      </td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>
      </template>

    </div>

    <!-- Toast -->
    <transition name="toast">
      <div v-if="toast.show" class="toast" :class="'toast-' + toast.type">{{ toast.msg }}</div>
    </transition>

    <!-- Add Vehicle Modal -->
    <div v-if="addModal" class="modal-overlay" @click.self="addModal = false">
      <div class="modal">
        <h3>Add Vehicle — Platinum Dealership</h3>
        <div class="form-group"><label>Display Name</label><input v-model="addForm.name" placeholder="e.g. Adder" /></div>
        <div class="form-group"><label>Model Name</label><input v-model="addForm.model" placeholder="e.g. adder" style="font-family:'JetBrains Mono',monospace;font-size:13px" /></div>
        <div class="form-group"><label>Price ($)</label><input v-model.number="addForm.price" type="number" min="0" placeholder="0" /></div>
        <div class="form-group">
          <label>Category</label>
          <select v-model="addForm.category">
            <option value="">— None —</option>
            <option v-for="c in categories" :key="c.name" :value="c.name">{{ c.label }}</option>
          </select>
        </div>
        <div v-if="addError" class="error-msg">{{ addError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="addModal = false">Cancel</button>
          <button class="btn btn-primary" @click="submitAdd" :disabled="saving || !addForm.name.trim() || !addForm.model.trim()">Add Vehicle</button>
        </div>
      </div>
    </div>

    <!-- Delete Vehicle Modal -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Vehicle</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">Remove <strong>{{ deleteTarget.name }}</strong> from Platinum Dealership? This cannot be undone.</p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="saving" @click="confirmDelete">{{ saving ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>

    <!-- Add Category Modal -->
    <div v-if="addCatModal" class="modal-overlay" @click.self="addCatModal = false">
      <div class="modal" style="max-width:420px">
        <h3>Add Category</h3>
        <div class="form-group"><label>Key (name)</label><input v-model="addCatForm.name" placeholder="e.g. sports" style="font-family:'JetBrains Mono',monospace;font-size:13px" /></div>
        <div class="form-group"><label>Display Label</label><input v-model="addCatForm.label" placeholder="e.g. Sports Cars" /></div>
        <div v-if="addCatError" class="error-msg">{{ addCatError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="addCatModal = false">Cancel</button>
          <button class="btn btn-primary" @click="submitAddCat" :disabled="catSaving || !addCatForm.name.trim() || !addCatForm.label.trim()">Add Category</button>
        </div>
      </div>
    </div>

    <!-- Delete Category Modal -->
    <div v-if="catDeleteTarget" class="modal-overlay" @click.self="catDeleteTarget = null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Category</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">Remove category <strong>{{ catDeleteTarget.label }}</strong>? Vehicles using this category will lose their category assignment.</p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="catDeleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="catSaving" @click="confirmDeleteCat">{{ catSaving ? 'Deleting…' : 'Yes, delete' }}</button>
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

const tab = ref('vehicles')

// Vehicles
const rows      = ref([])
const total     = ref(0)
const loading   = ref(true)
const search    = ref('')
const catFilter = ref('')
const page      = ref(1)
const limit     = 50
const saving    = ref(false)
const editing   = ref(null)
const deleteTarget = ref(null)
const addModal  = ref(false)
const addForm   = ref({ name: '', model: '', price: 0, category: '' })
const addError  = ref('')
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

// Categories
const categories      = ref([])
const catLoading      = ref(false)
const catEditing      = ref(null)
const catSaving       = ref(false)
const catDeleteTarget = ref(null)
const addCatModal     = ref(false)
const addCatForm      = ref({ name: '', label: '' })
const addCatError     = ref('')

const toast = ref({ show: false, msg: '', type: 'success' })
let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}

async function loadCategories() {
  catLoading.value = true
  try {
    const { data } = await axios.get('/api/platinum-dealership/categories')
    categories.value = data
  } catch {}
  catLoading.value = false
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/platinum-dealership', {
      params: { search: search.value, category: catFilter.value, page: page.value, limit }
    })
    rows.value  = data.rows
    total.value = data.total
  } catch {}
  loading.value = false
}

let searchTimer = null
function onSearch() { page.value = 1; clearTimeout(searchTimer); searchTimer = setTimeout(load, 300) }
function onCatFilter() { page.value = 1; load() }

// Vehicle edit
function startEdit(row) {
  editing.value = { origModel: row.model, name: row.name, model: row.model, price: row.price, category: row.category || '' }
}
async function saveEdit() {
  saving.value = true
  try {
    await axios.put(`/api/platinum-dealership/${encodeURIComponent(editing.value.origModel)}`, editing.value)
    const idx = rows.value.findIndex(r => r.model === editing.value.origModel)
    if (idx >= 0) {
      const cat = categories.value.find(c => c.name === editing.value.category)
      rows.value[idx] = { ...rows.value[idx], ...editing.value, category_label: cat?.label || editing.value.category }
    }
    editing.value = null
    showToast('Vehicle updated')
  } catch (e) { showToast(e.response?.data?.error || 'Save failed', 'error') }
  saving.value = false
}

// Vehicle add
function openAdd() { addForm.value = { name: '', model: '', price: 0, category: '' }; addError.value = ''; addModal.value = true }
async function submitAdd() {
  addError.value = ''; saving.value = true
  try {
    await axios.post('/api/platinum-dealership', addForm.value)
    addModal.value = false; showToast('Vehicle added'); await load()
  } catch (e) { addError.value = e.response?.data?.error || 'Failed to add' }
  saving.value = false
}

// Vehicle delete
async function confirmDelete() {
  saving.value = true
  try {
    await axios.delete(`/api/platinum-dealership/${encodeURIComponent(deleteTarget.value.model)}`)
    rows.value = rows.value.filter(r => r.model !== deleteTarget.value.model)
    total.value--
    showToast(`${deleteTarget.value.name} removed`)
    deleteTarget.value = null
  } catch (e) { showToast(e.response?.data?.error || 'Delete failed', 'error') }
  saving.value = false
}

// Category edit
async function saveCatEdit() {
  catSaving.value = true
  try {
    await axios.put(`/api/platinum-dealership/categories/${encodeURIComponent(catEditing.value.orig)}`, catEditing.value)
    const idx = categories.value.findIndex(c => c.name === catEditing.value.orig)
    if (idx >= 0) categories.value[idx] = { name: catEditing.value.name, label: catEditing.value.label }
    catEditing.value = null
    showToast('Category updated')
  } catch (e) { showToast(e.response?.data?.error || 'Save failed', 'error') }
  catSaving.value = false
}

// Category add
function openAddCat() { addCatForm.value = { name: '', label: '' }; addCatError.value = ''; addCatModal.value = true }
async function submitAddCat() {
  addCatError.value = ''; catSaving.value = true
  try {
    await axios.post('/api/platinum-dealership/categories', addCatForm.value)
    addCatModal.value = false
    showToast('Category added')
    await loadCategories()
  } catch (e) { addCatError.value = e.response?.data?.error || 'Failed to add' }
  catSaving.value = false
}

// Category delete
async function confirmDeleteCat() {
  catSaving.value = true
  try {
    await axios.delete(`/api/platinum-dealership/categories/${encodeURIComponent(catDeleteTarget.value.name)}`)
    categories.value = categories.value.filter(c => c.name !== catDeleteTarget.value.name)
    showToast(`${catDeleteTarget.value.label} removed`)
    catDeleteTarget.value = null
  } catch (e) { showToast(e.response?.data?.error || 'Delete failed', 'error') }
  catSaving.value = false
}

onMounted(() => { loadCategories(); load() })
</script>

<style scoped>
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.inv-row.editing td { background: var(--bg-elevated); }
.col-actions-hd { width: 80px; }
.mono { font-family: 'JetBrains Mono', monospace; }
.cell-null { color: var(--text-muted); font-style: italic; font-size: 11px; }
.dl-name  { font-weight: 600; color: var(--text-primary); }
.dl-model { font-size: 12px; color: var(--text-muted); }
.dl-price { font-weight: 600; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 13px; }
.vcat-cat-badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-secondary); text-transform: capitalize; }
.toast { position: fixed; bottom: 24px; right: 24px; padding: 10px 16px; border-radius: var(--radius); font-size: 13px; font-weight: 500; z-index: 9999; pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

