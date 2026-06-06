<template>
  <div>
    <div class="page-header">
      <h2>SQL Browser</h2>
      <p>View and safely edit database tables</p>
    </div>

    <div class="page-body sql-layout">

      <!-- Left: table list -->
      <div class="sql-sidebar">
        <div class="sql-sidebar-search-wrap">
          <span class="sql-sidebar-icon" v-html="searchIcon" />
          <input v-model="tableSearch" class="sql-sidebar-search" type="text" placeholder="Filter tables…" />
        </div>
        <div class="sql-table-list">
          <div v-if="tablesLoading" class="sql-table-item sql-table-loading">Loading…</div>
          <div v-else-if="!filteredTables.length" class="sql-table-item sql-table-loading">No tables found</div>
          <div
            v-else
            v-for="t in filteredTables" :key="t.name"
            class="sql-table-item"
            :class="{ active: selectedTable === t.name }"
            @click="selectTable(t.name)"
          >
            <span class="sql-table-name">{{ t.name }}</span>
            <span class="sql-table-count">{{ fmtCount(t.row_count) }}</span>
          </div>
        </div>
      </div>

      <!-- Right: table data -->
      <div class="sql-content">
        <div v-if="!selectedTable" class="sql-empty-state">
          <div class="sql-empty-icon" v-html="dbIcon" />
          <div class="sql-empty-text">Select a table to browse its data</div>
        </div>

        <template v-else>
          <!-- Content header -->
          <div class="sql-content-header">
            <div class="sql-content-title">
              <span class="sql-table-title">{{ selectedTable }}</span>
              <span class="sql-row-count">{{ tableData.total?.toLocaleString() }} rows</span>
            </div>
            <div class="sql-content-actions">
              <!-- Column picker -->
              <select v-model="searchCol" class="sql-col-select">
                <option value="">Filter column…</option>
                <option v-for="c in columns" :key="c.Field" :value="c.Field">{{ c.Field }}</option>
              </select>
              <div class="sql-search-wrap">
                <span class="sql-search-icon" v-html="searchIcon" />
                <input v-model="rowSearch" class="sql-search" type="text" placeholder="Search…" @input="debounceLoad" :disabled="!searchCol" />
              </div>
              <button class="sql-refresh-btn" @click="loadTable" v-html="refreshIcon" title="Refresh" />
            </div>
          </div>

          <!-- Table -->
          <div v-if="tableLoading && !rows.length" class="sql-table-loading-msg">Loading…</div>
          <div v-else-if="tableError" class="sql-table-error">{{ tableError }}</div>
          <div v-else-if="!rows.length" class="sql-table-empty">No rows found.</div>
          <div v-else class="sql-data-wrap">
            <div class="table-wrap sql-data-table-wrap">
              <table class="sql-data-table">
                <thead>
                  <tr>
                    <th v-for="c in columns" :key="c.Field" class="sql-th">{{ c.Field }}</th>
                    <th class="sql-th sql-th-actions"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, ri) in rows" :key="ri" class="sql-row">
                    <td v-for="c in columns" :key="c.Field" class="sql-td" @dblclick="startEdit(ri, c.Field, row[c.Field])">
                      <!-- Edit mode -->
                      <template v-if="editingCell && editingCell.row === ri && editingCell.col === c.Field">
                        <input
                          ref="editInput"
                          v-model="editingCell.value"
                          class="sql-edit-input"
                          @keydown.enter="commitEdit(row)"
                          @keydown.escape="editingCell = null"
                          @blur="commitEdit(row)"
                        />
                      </template>
                      <!-- Display mode -->
                      <template v-else>
                        <span v-if="isNull(row[c.Field])" class="sql-null">NULL</span>
                        <span v-else-if="isJson(row[c.Field])" class="sql-json-cell" @click="toggleJson(ri, c.Field)">
                          <span v-if="expandedJson.has(ri+':'+c.Field)" class="sql-json-expanded">{{ row[c.Field] }}</span>
                          <span v-else class="sql-json-preview">{ … }</span>
                        </span>
                        <a v-else-if="isIdentifier(row[c.Field])" class="sql-relation-link" :href="'/players/' + row[c.Field]" @click.prevent="goPlayer(row[c.Field])">
                          <span v-html="linkIcon" />&nbsp;{{ row[c.Field] }}
                        </a>
                        <span v-else class="sql-cell-val">{{ truncate(row[c.Field]) }}</span>
                      </template>
                    </td>
                    <td class="sql-td sql-td-actions">
                      <button class="row-action-btn" title="Edit row" v-html="editIcon" @click="openRowEdit(ri, row)" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Pagination -->
            <div class="inv-pagination">
              <div class="inv-pag-left">
                <span>Rows per page:</span>
                <select v-model.number="rowLimit" @change="loadTable">
                  <option>25</option><option>50</option><option>100</option>
                </select>
                <span>{{ tableData.total?.toLocaleString() }} total</span>
              </div>
              <div class="inv-pag-right">
                <button class="inv-pag-btn" :disabled="rowPage <= 1" @click="goPage(rowPage - 1)">‹</button>
                <button
                  v-for="p in visiblePages" :key="p"
                  class="inv-pag-btn"
                  :class="{ active: p === rowPage, ellipsis: p === '…' }"
                  :disabled="p === '…'"
                  @click="p !== '…' && goPage(p)"
                >{{ p }}</button>
                <button class="inv-pag-btn" :disabled="rowPage >= totalPages" @click="goPage(rowPage + 1)">›</button>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Row edit modal -->
    <div v-if="editRow" class="modal-overlay" @click.self="editRow = null">
      <div class="modal" style="max-width:560px">
        <div class="modal-header">
          <h3>Edit Row — {{ selectedTable }}</h3>
          <button class="modal-close" @click="editRow = null">×</button>
        </div>
        <div class="modal-body">
          <div v-if="!pkField" class="sql-no-pk">Cannot determine primary key — inline editing unavailable.</div>
          <div v-else>
            <div v-for="c in columns" :key="c.Field" class="form-group">
              <label>{{ c.Field }}<span v-if="c.Field === pkField" class="sql-pk-badge">PK</span></label>
              <input
                v-model="editRow.fields[c.Field]"
                type="text"
                :placeholder="c.Type"
              />
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="editRow = null">Cancel</button>
          <button class="btn btn-primary" :disabled="!pkField || saving" @click="saveRowEdit">
            {{ saving ? 'Saving…' : 'Save Changes' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'

const router = useRouter()

const tables       = ref([])
const tablesLoading = ref(false)
const tableSearch  = ref('')

const selectedTable = ref('')
const columns    = ref([])
const rows       = ref([])
const tableData  = ref({})
const tableLoading = ref(false)
const tableError = ref('')
const rowPage    = ref(1)
const rowLimit   = ref(50)
const rowSearch  = ref('')
const searchCol  = ref('')

const editingCell  = ref(null)
const editInput    = ref(null)
const expandedJson = ref(new Set())
const editRow      = ref(null)
const saving       = ref(false)

const filteredTables = computed(() =>
  tables.value.filter(t => t.name.toLowerCase().includes(tableSearch.value.toLowerCase()))
)

const totalPages = computed(() => Math.max(1, Math.ceil((tableData.value.total || 0) / rowLimit.value)))
const visiblePages = computed(() => {
  const t = totalPages.value; const c = rowPage.value; const ps = []
  const add = n => { if (n >= 1 && n <= t && !ps.includes(n)) ps.push(n) }
  add(1); add(c - 1); add(c); add(c + 1); add(t)
  ps.sort((a, b) => a - b)
  const out = []
  for (let i = 0; i < ps.length; i++) {
    if (i > 0 && ps[i] - ps[i - 1] > 1) out.push('…')
    out.push(ps[i])
  }
  return out
})

const pkField = computed(() => {
  const pk = columns.value.find(c => c.Key === 'PRI')
  return pk?.Field || ''
})

async function loadTables() {
  tablesLoading.value = true
  try {
    const { data } = await axios.get('/api/sql-browser/tables')
    tables.value = data
  } catch {}
  tablesLoading.value = false
}

function selectTable(name) {
  selectedTable.value = name
  rowPage.value = 1
  rowSearch.value = ''
  searchCol.value = ''
  loadTable()
}

let debTimer = null
function debounceLoad() {
  clearTimeout(debTimer)
  debTimer = setTimeout(() => { rowPage.value = 1; loadTable() }, 350)
}

async function loadTable() {
  if (!selectedTable.value) return
  tableLoading.value = true; tableError.value = ''
  try {
    const { data } = await axios.get(`/api/sql-browser/table/${selectedTable.value}`, {
      params: { page: rowPage.value, limit: rowLimit.value, search: rowSearch.value, col: searchCol.value }
    })
    columns.value   = data.columns || []
    rows.value      = data.rows || []
    tableData.value = data
  } catch (e) {
    tableError.value = e.response?.data?.error || e.message
  } finally {
    tableLoading.value = false
  }
}

function goPage(p) { rowPage.value = p; loadTable() }

function isNull(v) { return v === null || v === undefined }
function isJson(v) {
  if (typeof v !== 'string') return false
  const s = v.trim()
  return (s.startsWith('{') || s.startsWith('[')) && s.length > 2
}
function isIdentifier(v) {
  if (typeof v !== 'string') return false
  return /^(steam:|license:|discord:|char:|fivem:)/.test(v)
}
function truncate(v) {
  if (v === null || v === undefined) return ''
  const s = String(v)
  return s.length > 80 ? s.slice(0, 78) + '…' : s
}
function fmtCount(n) {
  const num = parseInt(n)
  if (isNaN(num)) return '?'
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M'
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K'
  return num.toString()
}

function toggleJson(ri, col) {
  const key = ri + ':' + col
  const s = new Set(expandedJson.value)
  s.has(key) ? s.delete(key) : s.add(key)
  expandedJson.value = s
}

function goPlayer(identifier) { router.push('/players/' + identifier) }

function startEdit(ri, col, val) {
  editingCell.value = { row: ri, col, value: val === null ? '' : String(val) }
  nextTick(() => editInput.value?.[0]?.focus?.() || editInput.value?.focus?.())
}

async function commitEdit(row) {
  if (!editingCell.value) return
  const { row: ri, col, value } = editingCell.value
  const pk = pkField.value
  if (!pk) { editingCell.value = null; return }
  editingCell.value = null
  try {
    await axios.put(`/api/sql-browser/table/${selectedTable.value}/row`, { pk, pkVal: row[pk], field: col, value })
    rows.value[ri][col] = value
  } catch {}
}

function openRowEdit(ri, row) {
  editRow.value = { ri, fields: { ...row } }
}

async function saveRowEdit() {
  if (!editRow.value || !pkField.value) return
  saving.value = true
  const { fields } = editRow.value
  const pk = pkField.value
  const originalPkVal = rows.value[editRow.value.ri][pk]
  const newPkVal = fields[pk]
  const pkChanged = String(originalPkVal ?? '') !== String(newPkVal ?? '')

  if (pkChanged) {
    await axios.put(`/api/sql-browser/table/${selectedTable.value}/row`, { pk, pkVal: originalPkVal, field: pk, value: newPkVal })
  }

  const currentPkVal = pkChanged ? newPkVal : originalPkVal
  const promises = []
  for (const [field, value] of Object.entries(fields)) {
    if (field === pk) continue
    const original = rows.value[editRow.value.ri][field]
    if (String(original ?? '') === String(value ?? '')) continue
    promises.push(
      axios.put(`/api/sql-browser/table/${selectedTable.value}/row`, { pk, pkVal: currentPkVal, field, value })
    )
  }
  await Promise.all(promises)
  await loadTable()
  saving.value = false
  editRow.value = null
}

const searchIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`
const refreshIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`
const editIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`
const linkIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`
const dbIcon      = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`

onMounted(loadTables)
</script>

<style scoped>
/* Two-panel layout */
.sql-layout { display: flex; gap: 16px; align-items: flex-start; }

/* Sidebar */
.sql-sidebar {
  width: 220px; flex-shrink: 0;
  background: var(--bg-elevated); border: 1px solid var(--border-light);
  border-radius: 12px; overflow: hidden; position: sticky; top: 0;
}
.sql-sidebar-search-wrap { position: relative; padding: 10px; border-bottom: 1px solid var(--border-light); }
.sql-sidebar-icon { position: absolute; left: 20px; top: 50%; transform: translateY(-50%); color: var(--text-muted); display: flex; }
.sql-sidebar-search { width: 100%; padding: 7px 8px 7px 28px; border-radius: 8px; background: var(--bg-base); border: 1px solid var(--border-light); color: #fff; font-size: 12.5px; box-sizing: border-box; outline: none; transition: border-color 0.15s; }
.sql-sidebar-search:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
.sql-sidebar-search::placeholder { color: var(--text-muted); }

.sql-table-list { max-height: calc(100vh - 180px); overflow-y: auto; }
.sql-table-item { display: flex; align-items: center; justify-content: space-between; padding: 8px 14px; cursor: pointer; transition: background .1s; border-bottom: 1px solid var(--border-light); }
.sql-table-item:last-child { border-bottom: none; }
.sql-table-item:hover { background: rgba(255,255,255,.05); }
.sql-table-item.active { background: var(--accent-dim); }
.sql-table-name { font-size: 12.5px; color: #fff; font-weight: 500; }
.sql-table-loading { color: var(--text-muted); font-size: 12px; justify-content: center; cursor: default; }
.sql-table-count { font-size: 10.5px; color: var(--text-muted); }

/* Right content */
.sql-content { flex: 1; min-width: 0; }
.sql-empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 80px 0; gap: 12px; color: var(--text-muted); }
.sql-empty-icon { opacity: .3; }
.sql-empty-text { font-size: 13.5px; }

.sql-content-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; gap: 12px; flex-wrap: wrap; }
.sql-content-title { display: flex; align-items: center; gap: 10px; }
.sql-table-title { font-size: 16px; font-weight: 800; color: #fff; }
.sql-row-count { font-size: 12px; color: var(--text-muted); }
.sql-content-actions { display: flex; align-items: center; gap: 8px; }
.sql-col-select { background: var(--bg-elevated); border: 1px solid var(--border-light); color: #fff; padding: 7px 10px; border-radius: 8px; font-size: 12.5px; }
.sql-search-wrap { position: relative; }
.sql-search-icon { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--text-muted); display: flex; }
.sql-search { padding: 7px 10px 7px 30px; border-radius: 8px; background: var(--bg-elevated); border: 1px solid var(--border-light); color: #fff; font-size: 12.5px; width: 180px; }
.sql-search::placeholder { color: var(--text-muted); }
.sql-search:disabled { opacity: .5; }
.sql-refresh-btn { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 8px; padding: 7px; color: var(--text-muted); cursor: pointer; display: flex; align-items: center; }
.sql-refresh-btn:hover { color: #fff; }

.sql-table-loading-msg, .sql-table-empty { font-size: 13px; color: var(--text-muted); padding: 32px; text-align: center; }
.sql-table-error { color: #ef4444; font-size: 13px; padding: 20px; }

/* Data table */
.sql-data-wrap { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 12px; overflow: hidden; }
.sql-data-table-wrap { overflow-x: auto; }
.sql-data-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.sql-th { padding: 9px 12px; text-align: left; font-size: 11px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: .04em; background: var(--bg-base); border-bottom: 1px solid var(--border-light); white-space: nowrap; }
.sql-th-actions { width: 40px; }
.sql-td { padding: 8px 12px; border-bottom: 1px solid var(--border-light); vertical-align: middle; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sql-row:last-child .sql-td { border-bottom: none; }
.sql-row:hover .sql-td { background: rgba(255,255,255,.03); }
.sql-td-actions { width: 40px; padding: 4px 8px; }

.sql-null { color: rgba(255,255,255,.25); font-style: italic; font-size: 11px; }
.sql-json-cell { cursor: pointer; }
.sql-json-preview { color: #94A3B8; font-family: monospace; font-size: 11px; }
.sql-json-expanded { font-family: monospace; font-size: 10.5px; color: #a3e635; word-break: break-all; white-space: pre-wrap; }
.sql-relation-link { color: var(--accent-hover); font-size: 11.5px; cursor: pointer; display: inline-flex; align-items: center; gap: 3px; text-decoration: none; }
.sql-relation-link:hover { text-decoration: underline; }
.sql-cell-val { font-size: 12px; color: #e2e8f0; }

.sql-edit-input { width: 100%; padding: 3px 6px; border-radius: 4px; background: var(--bg-base); border: 1px solid var(--accent); color: #fff; font-size: 12px; }

.row-action-btn { background: none; border: none; cursor: pointer; padding: 4px; border-radius: 6px; color: var(--text-muted); display: flex; align-items: center; transition: all .12s; }
.row-action-btn:hover { background: rgba(255,255,255,.08); color: #fff; }

/* Row edit modal */
.sql-no-pk { font-size: 13px; color: var(--text-muted); padding: 12px 0; }
.sql-pk-badge { font-size: 10px; padding: 1px 6px; border-radius: 6px; background: rgba(255,165,0,.15); color: orange; margin-left: 6px; font-weight: 700; }
.sql-pk-input { opacity: .5; }

/* Pagination reuse */
.inv-pagination { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-top: 1px solid var(--border-light); gap: 12px; flex-wrap: wrap; }
.inv-pag-left { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--text-muted); }
.inv-pag-left select { background: var(--bg-elevated); border: 1px solid var(--border-light); color: #fff; padding: 3px 6px; border-radius: 6px; font-size: 12px; }
.inv-pag-right { display: flex; gap: 4px; }
.inv-pag-btn { padding: 4px 9px; border-radius: 6px; font-size: 12px; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; }
.inv-pag-btn.active { background: var(--bg-active); color: var(--text-primary); border-color: var(--border-strong); }
.inv-pag-btn:disabled { opacity: .35; cursor: default; }
.inv-pag-btn.ellipsis { cursor: default; border: none; background: none; }
</style>

