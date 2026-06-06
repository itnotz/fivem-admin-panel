<template>
  <div>
    <div class="page-header">
      <h2>Content Audit</h2>
      <p>Search across all database tables for flagged words, slurs, and rule violations</p>
    </div>

    <div class="page-body">
    <div class="ca-layout">

      <!-- LEFT: Config -->
      <div class="ca-config">

        <!-- Presets -->
        <div class="sec-card">
          <div class="sec-title-row">
            <div class="sec-title">Presets</div>
            <button class="ca-link-btn" @click="addingPreset = !addingPreset">+ New Preset</button>
          </div>

          <!-- New preset form -->
          <div v-if="addingPreset" class="new-preset-form">
            <input v-model="newPresetLabel" class="ca-input ca-input-sm" placeholder="Preset name…" />
            <div class="new-preset-row">
              <button class="ca-add-btn ca-add-btn-sm" @click="createPreset" :disabled="!newPresetLabel.trim()">Create</button>
              <button class="ca-link-btn" @click="addingPreset = false; newPresetLabel = ''">Cancel</button>
            </div>
          </div>

          <div class="preset-list">
            <div v-for="p in presets" :key="p.id" class="preset-item" :class="{ editing: editingPreset === p.id }">
              <div class="preset-header">
                <div class="preset-left">
                  <span class="preset-dot" :style="{ background: p.color }" />
                  <span class="preset-label">{{ p.label }}</span>
                  <span class="preset-count">{{ p.terms.length }}</span>
                </div>
                <div class="preset-actions">
                  <button class="preset-apply-btn" @click="applyPreset(p)" title="Add all terms to search">Apply</button>
                  <button class="preset-icon-btn" @click="toggleEdit(p.id)" title="Edit words">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button class="preset-icon-btn danger" @click="deletePreset(p.id)" title="Delete preset">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                  </button>
                </div>
              </div>

              <!-- Inline word editor -->
              <div v-if="editingPreset === p.id" class="preset-editor">
                <div class="preset-words">
                  <span v-for="w in p.terms" :key="w" class="preset-word-tag">
                    {{ w }}<button class="term-remove" @click="removeFromPreset(p.id, w)">×</button>
                  </span>
                  <div v-if="!p.terms.length" class="ca-empty-hint">No words — add some below</div>
                </div>
                <div class="preset-word-add">
                  <input
                    v-model="presetWordDraft"
                    class="ca-input ca-input-sm"
                    placeholder="Add word and press Enter…"
                    @keydown.enter.prevent="addToPreset(p.id)"
                  />
                  <button class="ca-add-btn ca-add-btn-sm" @click="addToPreset(p.id)">Add</button>
                </div>
              </div>
            </div>
            <div v-if="!presets.length" class="ca-empty-hint">No presets yet. Create one above.</div>
          </div>
        </div>

        <!-- Scan History -->
        <div v-if="scanHistory.length" class="sec-card">
          <div class="sec-title-row">
            <div class="sec-title">Recent Scans</div>
            <button class="ca-link-btn" @click="clearHistory">Clear</button>
          </div>
          <div class="history-list">
            <div v-for="h in scanHistory" :key="h.id" class="history-item" @click="restoreHistory(h)" title="Load these terms">
              <div class="history-terms">
                <span v-for="t in h.terms.slice(0,3)" :key="t" class="history-term">{{ t }}</span>
                <span v-if="h.terms.length > 3" class="history-more">+{{ h.terms.length - 3 }}</span>
              </div>
              <div class="history-meta">
                <span :class="['history-count', h.totalMatches ? 'red' : '']">{{ h.totalMatches }} hit{{ h.totalMatches !== 1 ? 's' : '' }}</span>
                <span class="history-time">{{ formatDate(h.scannedAt) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Search terms -->
        <div class="sec-card">
          <div class="sec-title">Active Search Terms</div>
          <div class="term-input-row">
            <input
              v-model="termDraft"
              class="ca-input"
              placeholder="Type a word and press Enter…"
              @keydown.enter.prevent="addTerm"
            />
            <button class="ca-add-btn" @click="addTerm" :disabled="!termDraft.trim()">Add</button>
          </div>
          <div v-if="terms.length" class="term-tags">
            <span v-for="t in terms" :key="t" class="term-tag">
              {{ t }}<button class="term-remove" @click="removeTerm(t)">×</button>
            </span>
            <button class="ca-link-btn" style="font-size:11px;margin-left:4px" @click="terms = []">Clear all</button>
          </div>
          <div v-else class="ca-empty-hint">Add terms above or click Apply on a preset.</div>
        </div>

        <!-- Table selector -->
        <div class="sec-card">
          <div class="sec-title-row">
            <div class="sec-title">Tables to Search</div>
            <button class="ca-link-btn" @click="addingTablePreset = !addingTablePreset">+ New Preset</button>
          </div>

          <!-- New table preset form -->
          <div v-if="addingTablePreset" class="new-preset-form">
            <input v-model="newCatLabel" class="ca-input ca-input-sm" placeholder="Preset name…" @keydown.enter.prevent="createCat" />
            <div class="new-preset-row">
              <button class="ca-add-btn ca-add-btn-sm" @click="createCat" :disabled="!newCatLabel.trim()">Create</button>
              <button class="ca-link-btn" @click="addingTablePreset = false; newCatLabel = ''">Cancel</button>
            </div>
          </div>

          <!-- Table presets list -->
          <div class="preset-list">
            <div v-for="cat in userCats" :key="cat.id" class="preset-item" :class="{ editing: editingCats === cat.id }">
              <div class="preset-header">
                <div class="preset-left">
                  <span class="preset-count">{{ (cat.tables || []).filter(t => t in allTables).length }}</span>
                  <span class="preset-label">{{ cat.label }}</span>
                </div>
                <div class="preset-actions">
                  <button class="preset-apply-btn" @click="applyTablePreset(cat)" title="Select these tables">Apply</button>
                  <button class="preset-icon-btn" @click="toggleCatEdit(cat.id)" title="Edit tables">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button class="preset-icon-btn danger" @click="deleteCat(cat.id)" title="Delete preset">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                  </button>
                </div>
              </div>
              <!-- Inline table picker -->
              <div v-if="editingCats === cat.id" class="preset-editor">
                <input
                  :value="catTableFilter[cat.id] || ''"
                  @input="catTableFilter[cat.id] = $event.target.value"
                  class="ca-input ca-input-sm"
                  placeholder="Filter tables…"
                />
                <div class="cat-tbl-list">
                  <label v-for="t in getCatFilteredTables(cat.id)" :key="t" class="cat-tbl-row">
                    <input type="checkbox" :checked="(cat.tables || []).includes(t)" @change="toggleCatTable(cat.id, t)" />
                    <span class="cat-tbl-name">{{ t }}</span>
                  </label>
                  <div v-if="!getCatFilteredTables(cat.id).length" class="ca-empty-hint" style="font-size:11px">No tables match</div>
                </div>
                <div class="preset-editor-footer">
                  <span class="ca-empty-hint" style="font-size:11px">{{ (cat.tables || []).filter(t => t in allTables).length }} table{{ (cat.tables || []).filter(t => t in allTables).length !== 1 ? 's' : '' }} selected</span>
                  <button class="ca-link-btn" @click="editingCats = null">Done</button>
                </div>
              </div>
            </div>
            <div v-if="!userCats.length" class="ca-empty-hint">No presets yet. Create one above.</div>
          </div>

          <!-- Manual table list -->
          <div v-if="tablesLoading" class="ca-loading-hint">Loading tables…</div>
          <div v-else-if="tableError" class="ca-error-hint">{{ tableError }}</div>
          <template v-else>
            <div class="tbl-manual-header">
              <span class="tbl-manual-label">All Tables</span>
              <div class="table-ctrl-btns">
                <button class="ca-link-btn" @click="selectAll">All</button>
                <button class="ca-link-btn" @click="selectNone">None</button>
              </div>
            </div>
            <div class="table-filter-wrap">
              <input v-model="filterTable" class="ca-input ca-input-sm" placeholder="Filter tables…" />
            </div>
            <div class="table-list">
              <label v-for="t in visibleTables" :key="t" class="table-row" :class="{ checked: selectedTables.has(t) }">
                <input type="checkbox" :checked="selectedTables.has(t)" @change="toggleTable(t)" />
                <span class="table-name">{{ t }}</span>
                <span class="col-count">{{ (allTables[t] || []).length }} col</span>
              </label>
              <div v-if="!visibleTables.length && Object.keys(allTables).length" class="ca-empty-hint">No tables match filter</div>
              <div v-if="!Object.keys(allTables).length" class="ca-empty-hint">No text columns found in database</div>
            </div>
            <div class="selected-count">{{ selectedTables.size }} table{{ selectedTables.size !== 1 ? 's' : '' }} selected</div>
          </template>
        </div>

        <!-- Scan -->
        <button class="scan-btn" :disabled="!terms.length || !selectedTables.size || scanning" @click="runScan">
          <span v-if="scanning" class="scan-spinner" />
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          {{ scanning ? `Scanning ${selectedTables.size} tables…` : 'Run Scan' }}
        </button>

      </div>

      <!-- RIGHT: Results -->
      <div class="ca-results">

        <div v-if="!results && !scanning" class="ca-results-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.18"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <div>Configure your search on the left then click <strong>Run Scan</strong></div>
        </div>

        <div v-else-if="scanning" class="ca-results-empty">
          <div class="ca-scanning-spinner" />
          <div>Scanning {{ selectedTables.size }} table{{ selectedTables.size !== 1 ? 's' : '' }}…<br/><span style="font-size:12px;opacity:0.5">This may take a moment on large databases</span></div>
        </div>

        <template v-else-if="results">
          <!-- Summary -->
          <div class="results-summary">
            <div class="summary-stat">
              <span class="summary-num" :class="results.totalMatches ? 'red' : 'green'">{{ results.totalMatches.toLocaleString() }}</span>
              <span class="summary-label">total matches</span>
            </div>
            <div class="summary-stat">
              <span class="summary-num">{{ results.results.filter(r => r.count > 0).length }}</span>
              <span class="summary-label">tables with hits</span>
            </div>
            <div class="summary-stat">
              <span class="summary-num">{{ results.results.length }}</span>
              <span class="summary-label">tables scanned</span>
            </div>
            <div class="summary-terms">
              <span v-for="t in results.terms" :key="t" class="summary-term">{{ t }}</span>
            </div>
            <div class="summary-time">{{ formatTime(results.scannedAt) }}</div>
            <button v-if="results.totalMatches" class="ca-export-btn" @click="exportCSV" title="Download results as CSV">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Export CSV
            </button>
          </div>

          <div v-if="!results.totalMatches" class="ca-results-empty ca-results-clear">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            <div>No matches across {{ results.results.length }} tables</div>
          </div>

          <div v-for="r in results.results.filter(r => r.count > 0)" :key="r.table" class="result-block">
            <div class="result-block-header" @click="toggleCollapse(r.table)">
              <div class="result-block-title">
                <span class="result-table-name">{{ r.table }}</span>
                <span class="result-count red">{{ r.count }} match{{ r.count !== 1 ? 'es' : '' }}</span>
                <span v-if="r.capped" class="result-capped">capped at 500</span>
              </div>
              <div class="result-block-meta">
                <span class="result-cols">{{ r.searchedColumns.join(', ') }}</span>
                <svg class="collapse-arrow" :class="{ open: !collapsed.has(r.table) }" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
              </div>
            </div>
            <div v-if="!collapsed.has(r.table)" class="result-rows">
              <div v-if="r.error" class="result-error">Error: {{ r.error }}</div>
              <div v-else class="result-table-wrap">
                <table class="result-table">
                  <thead>
                    <tr>
                      <th v-for="col in getDisplayCols(r)" :key="col">{{ col }}</th>
                      <th class="col-actions"></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, i) in r.rows" :key="i">
                      <td
                        v-for="col in getDisplayCols(r)" :key="col"
                        :class="{ 'match-col': isMatchCol(col, row, results.terms) }"
                        v-html="renderCell(row[col], results.terms, isMatchCol(col, row, results.terms))"
                      />
                      <td class="col-actions action-cell">
                        <button v-if="getPlayerId(row)" class="row-view-btn" @click="router.push('/players/' + getPlayerId(row))" title="Open player profile">View</button>
                        <button class="row-ai-btn" @click="openEditModal(r, row)" title="Edit / delete this row">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button class="row-copy-btn" @click="copyMatchedContent(row, r)" title="Copy flagged content">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <details v-if="results.results.filter(r => !r.count && !r.error).length" class="no-hit-tables">
            <summary>{{ results.results.filter(r => !r.count && !r.error).length }} tables with no matches</summary>
            <div class="no-hit-list">
              <span v-for="r in results.results.filter(r => !r.count && !r.error)" :key="r.table" class="no-hit-tag">{{ r.table }}</span>
            </div>
          </details>
        </template>
      </div>
    </div>
    </div>

    <!-- Edit / Delete Modal -->
    <div v-if="editModal" class="modal-overlay" @click.self="editModal = null">
      <div class="ai-modal">
        <div class="ai-modal-header">
          <div class="ai-modal-title">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            Edit Flagged Content
          </div>
          <button class="ai-modal-close" @click="editModal = null">×</button>
        </div>

        <div class="ai-modal-body">
          <div class="ai-field">
            <div class="ai-field-label">Table / Column</div>
            <div class="ai-field-val mono">{{ editModal.table }}.{{ editModal.column }}</div>
          </div>
          <div class="ai-field">
            <div class="ai-field-label">Current Value</div>
            <div class="ai-field-val original">{{ editModal.value }}</div>
          </div>
          <div class="ai-field">
            <div class="ai-field-label">Replacement</div>
            <textarea v-model="editedValue" class="ai-textarea" rows="3" placeholder="Enter replacement text…" />
          </div>
          <div v-if="editError" class="ai-error">{{ editError }}</div>
        </div>

        <div class="ai-modal-footer">
          <button class="btn-danger" :disabled="editSaving" @click="applyFix(true)">
            {{ editSaving ? 'Deleting…' : 'Delete Row' }}
          </button>
          <button class="btn btn-ghost" @click="editModal = null">Cancel</button>
          <button class="btn btn-primary" :disabled="editSaving || !editedValue.trim()" @click="applyFix(false)">
            {{ editSaving ? 'Saving…' : 'Save Edit' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'

const router = useRouter()

// ── Preset management (persisted to localStorage) ──────────────────────
const STORAGE_KEY = 'ca_presets_v1'
const DEFAULT_PRESETS = [
  {
    id: 'slurs',
    label: 'Racial Slurs',
    color: '#ef4444',
    terms: ['nigger', 'nigga', 'chink', 'spic', 'kike', 'gook', 'coon', 'paki', 'wetback', 'beaner'],
  },
  {
    id: 'homophobic',
    label: 'Homophobic',
    color: '#f97316',
    terms: ['faggot', 'fag', 'dyke', 'tranny', 'shemale'],
  },
  {
    id: 'threats',
    label: 'Threats / Doxx',
    color: '#f59e0b',
    terms: ['kill yourself', 'kys', 'doxx', 'swat', 'ddos', 'find your address'],
  },
]

function loadPresets() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_PRESETS } catch { return DEFAULT_PRESETS }
}
function savePresets(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  presets.value = list
}

const presets = ref(loadPresets())
const editingPreset  = ref(null)
const presetWordDraft = ref('')
const addingPreset   = ref(false)
const newPresetLabel = ref('')

const PRESET_COLORS = ['#ef4444','#f97316','#f59e0b','#10b981','#3b82f6','#64748b','#ec4899']

function toggleEdit(id) {
  editingPreset.value = editingPreset.value === id ? null : id
  presetWordDraft.value = ''
}
function applyPreset(p) {
  p.terms.forEach(w => { if (!terms.value.includes(w)) terms.value.push(w) })
}
function addToPreset(id) {
  const word = presetWordDraft.value.trim().toLowerCase()
  if (!word) return
  const list = presets.value.map(p => p.id === id && !p.terms.includes(word) ? { ...p, terms: [...p.terms, word] } : p)
  savePresets(list)
  presetWordDraft.value = ''
}
function removeFromPreset(id, word) {
  const list = presets.value.map(p => p.id === id ? { ...p, terms: p.terms.filter(w => w !== word) } : p)
  savePresets(list)
}
function createPreset() {
  const label = newPresetLabel.value.trim()
  if (!label) return
  const id = label.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now()
  const color = PRESET_COLORS[presets.value.length % PRESET_COLORS.length]
  savePresets([...presets.value, { id, label, color, terms: [] }])
  newPresetLabel.value = ''
  addingPreset.value = false
  editingPreset.value = id
}
function deletePreset(id) {
  savePresets(presets.value.filter(p => p.id !== id))
  if (editingPreset.value === id) editingPreset.value = null
}

// ── Table discovery ────────────────────────────────────────────────────
const allTables   = ref({})
const tablesLoading = ref(true)
const tableError    = ref('')
const selectedTables = ref(new Set())
const filterTable    = ref('')

onMounted(async () => {
  try {
    const { data } = await axios.get('/api/content-audit/tables')
    allTables.value = data
    const tableNames = Object.keys(data)
    // Seed category table lists on first run (when all are still empty)
    if (userCats.value.every(c => !(c.tables || []).length)) {
      saveCats(userCats.value.map(c => ({
        ...c, tables: CAT_SEED_KEYWORDS[c.id] ? tableNames.filter(t => CAT_SEED_KEYWORDS[c.id].test(t)) : []
      })))
    }
  } catch (e) {
    tableError.value = e.response?.data?.error || 'Failed to load tables'
  }
  tablesLoading.value = false
})

// ── Category management ────────────────────────────────────────────────
const CATS_KEY = 'ca_table_presets_v1'
const DEFAULT_CATS = [
  { id: 'comms',   label: 'Comms',   tables: [] },
  { id: 'players', label: 'Players', tables: [] },
  { id: 'mdt',     label: 'MDT',     tables: [] },
  { id: 'economy', label: 'Economy', tables: [] },
]
const CAT_SEED_KEYWORDS = {
  comms:   /phone|message|chat|sms|mail|darkchat|hc_/i,
  players: /player|character|citizen|user/i,
  mdt:     /mdt|report|warrant|evidence|jail|fine/i,
  economy: /billing|invoice|bank|society|money/i,
}
function loadCats() { try { return JSON.parse(localStorage.getItem(CATS_KEY)) || DEFAULT_CATS } catch { return DEFAULT_CATS } }
function saveCats(list) { localStorage.setItem(CATS_KEY, JSON.stringify(list)); userCats.value = list }

const userCats          = ref(loadCats())
const editingCats       = ref(null)   // stores cat id currently being edited
const catTableFilter    = ref({})
const newCatLabel       = ref('')
const addingTablePreset = ref(false)

function toggleCatEdit(id) {
  editingCats.value = editingCats.value === id ? null : id
  catTableFilter.value = {}
}
function applyTablePreset(cat) {
  const s = new Set(selectedTables.value)
  ;(cat.tables || []).filter(t => t in allTables.value).forEach(t => s.add(t))
  selectedTables.value = s
}
function toggleCatTable(catId, tableName) {
  const list = userCats.value.map(c => {
    if (c.id !== catId) return c
    const tables = (c.tables || []).includes(tableName)
      ? c.tables.filter(t => t !== tableName)
      : [...(c.tables || []), tableName]
    return { ...c, tables }
  })
  saveCats(list)
}
function getCatFilteredTables(catId) {
  const filter = (catTableFilter.value[catId] || '').toLowerCase().trim()
  const tables = Object.keys(allTables.value).sort()
  return filter ? tables.filter(t => t.toLowerCase().includes(filter)) : tables
}
function createCat() {
  const label = newCatLabel.value.trim()
  if (!label) return
  const id = label.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now()
  saveCats([...userCats.value, { id, label, tables: [] }])
  newCatLabel.value = ''
  addingTablePreset.value = false
  editingCats.value = id
}
function deleteCat(id) {
  if (editingCats.value === id) editingCats.value = null
  saveCats(userCats.value.filter(c => c.id !== id))
}

const visibleTables = computed(() => {
  let names = Object.keys(allTables.value)
  if (filterTable.value.trim()) { const q = filterTable.value.toLowerCase(); names = names.filter(t => t.toLowerCase().includes(q)) }
  return names
})

function toggleTable(t) {
  const s = new Set(selectedTables.value)
  s.has(t) ? s.delete(t) : s.add(t)
  selectedTables.value = s
}
function selectAll() { selectedTables.value = new Set(visibleTables.value.length ? visibleTables.value : Object.keys(allTables.value)) }
function selectNone() { const s = new Set(selectedTables.value); visibleTables.value.forEach(t => s.delete(t)); selectedTables.value = s }

// ── Search terms ───────────────────────────────────────────────────────
const terms    = ref([])
const termDraft = ref('')
function addTerm() {
  const val = termDraft.value.trim().toLowerCase()
  if (val && !terms.value.includes(val)) terms.value.push(val)
  termDraft.value = ''
}
function removeTerm(t) { terms.value = terms.value.filter(x => x !== t) }

// ── Scan ──────────────────────────────────────────────────────────────
const scanning  = ref(false)
const results   = ref(null)
const collapsed = ref(new Set())

async function runScan() {
  if (!terms.value.length || !selectedTables.value.size) return
  scanning.value = true
  results.value  = null
  collapsed.value = new Set()
  try {
    const { data } = await axios.post('/api/content-audit/search', {
      terms: terms.value,
      selections: [...selectedTables.value].map(table => ({ table, columns: allTables.value[table] || [] })),
    })
    results.value = data
    if (data.totalMatches !== undefined) saveToHistory(data)
  } catch (e) {
    results.value = { error: e.response?.data?.error || 'Scan failed', results: [], totalMatches: 0, terms: [], scannedAt: new Date().toISOString() }
  }
  scanning.value = false
}

function toggleCollapse(table) {
  const s = new Set(collapsed.value)
  s.has(table) ? s.delete(table) : s.add(table)
  collapsed.value = s
}

// ── Result rendering ──────────────────────────────────────────────────
const ID_COLS = ['citizenid','name','identifier','license','steam','discord','charinfo','firstname','lastname','username','player_name','owner','source']

function getDisplayCols(r) {
  if (!r.rows.length) return r.searchedColumns.slice(0, 6)
  const allCols = Object.keys(r.rows[0])
  const idCols   = ID_COLS.filter(c => allCols.includes(c))
  const matchCols = r.searchedColumns.filter(c => allCols.includes(c))
  return [...new Set([...idCols, ...matchCols])].slice(0, 8)
}
function isMatchCol(col, row, searchTerms) {
  return searchTerms.some(t => String(row[col] ?? '').toLowerCase().includes(t.toLowerCase()))
}
function renderCell(val, searchTerms, isMatch) {
  if (val === null || val === undefined) return '<span class="cell-null">null</span>'
  let str = String(val)
  if (isMatch && str.length > 200) {
    const lower = str.toLowerCase()
    for (const t of searchTerms) {
      const idx = lower.indexOf(t.toLowerCase())
      if (idx !== -1) {
        const start = Math.max(0, idx - 60)
        const end   = Math.min(str.length, idx + t.length + 60)
        str = (start > 0 ? '…' : '') + str.slice(start, end) + (end < str.length ? '…' : '')
        break
      }
    }
  } else if (!isMatch && str.length > 80) {
    str = str.slice(0, 80) + '…'
  }
  str = str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
  if (isMatch && searchTerms.length) {
    const pattern = searchTerms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
    str = str.replace(new RegExp(`(${pattern})`, 'gi'), '<mark>$1</mark>')
  }
  return str
}
function formatTime(iso) { return new Date(iso).toLocaleTimeString() }
function formatDate(iso) { return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) }

// ── Scan history ──────────────────────────────────────────────────────
const HISTORY_KEY = 'ca_history_v1'
const scanHistory = ref((() => { try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [] } catch { return [] } })())

function saveToHistory(data) {
  const entry = { id: Date.now(), terms: data.terms, totalMatches: data.totalMatches, tablesWithHits: data.results.filter(r => r.count > 0).length, scannedAt: data.scannedAt }
  const list = [entry, ...scanHistory.value].slice(0, 8)
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list))
  scanHistory.value = list
}
function restoreHistory(h) { terms.value = [...h.terms] }
function clearHistory() { localStorage.removeItem(HISTORY_KEY); scanHistory.value = [] }

// ── CSV export ────────────────────────────────────────────────────────
function exportCSV() {
  if (!results.value?.results) return
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = []
  for (const r of results.value.results.filter(r => r.count > 0)) {
    const cols = getDisplayCols(r)
    lines.push(['table', ...cols, 'matched_columns', 'search_terms'].map(esc).join(','))
    for (const row of r.rows) {
      lines.push([r.table, ...cols.map(c => row[c] ?? ''), r.searchedColumns.filter(c => isMatchCol(c, row, results.value.terms)).join('|'), results.value.terms.join('|')].map(esc).join(','))
    }
    lines.push('')
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: `content-audit-${results.value.scannedAt.slice(0,10)}.csv` })
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ── Identifier linking + copy ─────────────────────────────────────────
const PLAYER_ID_COLS = ['citizenid', 'identifier', 'license', 'steam']
function getPlayerId(row) { for (const c of PLAYER_ID_COLS) { if (row[c]) return row[c] } return null }
function hasPlayerRef(r) { if (!r.rows.length) return false; const cols = Object.keys(r.rows[0]); return PLAYER_ID_COLS.some(c => cols.includes(c)) }
function copyMatchedContent(row, r) {
  const matchCols = r.searchedColumns.filter(c => isMatchCol(c, row, results.value.terms))
  const id = getPlayerId(row)
  const lines = [...(id ? [`Player: ${id}`] : []), ...matchCols.map(c => `[${c}] ${row[c] ?? ''}`)]
  navigator.clipboard.writeText(lines.join('\n')).catch(() => {})
}

// ── Edit / Delete fix ─────────────────────────────────────────────────
const editModal    = ref(null)  // { table, column, value, pkColumn, pkValue }
const editedValue  = ref('')
const editError    = ref('')
const editSaving   = ref(false)

const PK_COLS = ['id', 'identifier', 'citizenid', 'charidentifier', 'license', 'steam', 'owner']

function findPk(row) {
  for (const c of PK_COLS) {
    if (row[c] !== undefined && row[c] !== null) return { pkColumn: c, pkValue: row[c] }
  }
  const first = Object.keys(row)[0]
  return first ? { pkColumn: first, pkValue: row[first] } : null
}

function openEditModal(r, row) {
  const matchCols = r.searchedColumns.filter(c => isMatchCol(c, row, results.value.terms))
  const column = matchCols[0] ?? r.searchedColumns[0]
  if (!column) return
  const pk = findPk(row)
  if (!pk) return
  editModal.value = { table: r.table, column, value: row[column], row, ...pk }
  editedValue.value = String(row[column] ?? '')
  editError.value = ''
}

async function applyFix(isDelete) {
  if (!editModal.value) return
  editSaving.value = true
  editError.value = ''
  try {
    await axios.post('/api/content-audit/apply-fix', {
      table:    editModal.value.table,
      column:   editModal.value.column,
      newValue: isDelete ? null : editedValue.value,
      pkColumn: editModal.value.pkColumn,
      pkValue:  editModal.value.pkValue,
    })
    if (results.value) {
      const tbl = results.value.results.find(r => r.table === editModal.value.table)
      if (tbl) {
        if (isDelete) {
          tbl.rows = tbl.rows.filter(row => row[editModal.value.pkColumn] !== editModal.value.pkValue)
          tbl.count = tbl.rows.length
          results.value.totalMatches = results.value.results.reduce((s, r) => s + r.count, 0)
        } else {
          const row = tbl.rows.find(r => r[editModal.value.pkColumn] === editModal.value.pkValue)
          if (row) row[editModal.value.column] = editedValue.value
        }
      }
    }
    editModal.value = null
  } catch (e) {
    editError.value = e.response?.data?.error || 'Failed to apply fix'
  }
  editSaving.value = false
}
</script>

<style scoped>
.ca-layout {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 20px;
  align-items: start;
  min-width: 0;
}

.ca-config { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

.sec-card {
  background: var(--bg-card);
  border: 1px solid var(--border-light);
  border-radius: 12px;
  padding: 16px;
}
.sec-title { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-muted); }
.sec-title-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.sec-title-row .sec-title { margin-bottom: 0; }
.sec-card > .sec-title { margin-bottom: 12px; }

/* Presets */
.preset-list { display: flex; flex-direction: column; gap: 6px; }
.preset-item { border: 1px solid var(--border-light); border-radius: 10px; overflow: hidden; transition: border-color 0.15s; }
.preset-item.editing { border-color: var(--border-focus); }
.preset-header { display: flex; align-items: center; justify-content: space-between; padding: 9px 10px; gap: 8px; }
.preset-left { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; }
.preset-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.preset-label { font-size: 13px; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.preset-count { font-size: 10.5px; color: var(--text-muted); background: var(--bg-elevated); border-radius: 8px; padding: 1px 6px; flex-shrink: 0; }
.preset-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.preset-apply-btn {
  padding: 4px 10px; border-radius: 6px; border: 1px solid var(--border-light);
  background: none; color: var(--text-secondary); font-size: 11px; font-weight: 600;
  cursor: pointer; transition: all 0.15s; font-family: inherit;
}
.preset-apply-btn:hover { background: var(--bg-elevated); color: var(--text-primary); }
.preset-icon-btn {
  width: 26px; height: 26px; border-radius: 6px; border: 1px solid var(--border-light);
  background: none; color: var(--text-muted); cursor: pointer;
  display: flex; align-items: center; justify-content: center; transition: all 0.15s;
}
.preset-icon-btn:hover { background: var(--bg-elevated); color: var(--text-primary); }
.preset-icon-btn.danger:hover { background: rgba(239,68,68,0.1); color: #f87171; border-color: rgba(239,68,68,0.3); }

.preset-editor { border-top: 1px solid var(--border-light); padding: 10px; background: var(--bg-elevated); }
.preset-words { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; min-height: 24px; }
.preset-word-tag {
  display: flex; align-items: center; gap: 4px; padding: 3px 8px;
  border-radius: 14px; background: var(--bg-elevated); border: 1px solid var(--border-light);
  color: var(--text-secondary); font-size: 11.5px; font-weight: 600;
}
.preset-word-add { display: flex; gap: 6px; }

.new-preset-form { margin-bottom: 10px; display: flex; flex-direction: column; gap: 6px; }
.new-preset-row { display: flex; align-items: center; gap: 8px; }

/* Terms */
.term-input-row { display: flex; gap: 8px; margin-bottom: 10px; }
.ca-input {
  flex: 1; padding: 9px 12px; border-radius: 8px;
  background: var(--bg-elevated); border: 1px solid var(--border-light);
  color: var(--text-primary); font-size: 13px; font-family: inherit;
  outline: none; transition: border-color 0.15s; box-sizing: border-box;
}
.ca-input:focus { border-color: var(--accent); }
.ca-input-sm { padding: 7px 10px; font-size: 12px; width: 100%; flex: 1; }
.ca-add-btn {
  padding: 9px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.15);
  background: rgba(255,255,255,0.08); color: #fff; font-size: 12px; font-weight: 700;
  cursor: pointer; transition: background 0.15s; white-space: nowrap; font-family: inherit;
}
.ca-add-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.ca-add-btn:not(:disabled):hover { background: rgba(255,255,255,0.13); }
.ca-add-btn-sm { padding: 7px 12px; }

.term-tags { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.term-tag {
  display: flex; align-items: center; gap: 5px; padding: 4px 10px;
  border-radius: 20px; background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.25);
  color: #f87171; font-size: 12px; font-weight: 600;
}
.term-remove {
  background: none; border: none; color: inherit; cursor: pointer;
  font-size: 14px; line-height: 1; padding: 0 0 1px; opacity: 0.6; font-family: inherit;
}
.term-remove:hover { opacity: 1; }

.ca-link-btn {
  background: none; border: none; color: var(--text-secondary); font-size: 12px;
  font-weight: 600; cursor: pointer; padding: 0; font-family: inherit; white-space: nowrap;
}
.ca-link-btn:hover { color: var(--text-primary); text-decoration: underline; }

/* Table selector */
.table-ctrl-btns { display: flex; gap: 10px; }
.tbl-manual-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border-light); }
.tbl-manual-label { font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-muted); }
.table-filter-wrap { margin-bottom: 8px; }
.table-list { max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; margin-bottom: 8px; }
.table-row {
  display: flex; align-items: center; gap: 9px; padding: 6px 8px;
  border-radius: 7px; cursor: pointer; transition: background 0.1s; user-select: none;
}
.table-row:hover { background: var(--bg-elevated); }
.table-row.checked { background: rgba(255,255,255,0.05); }
.table-row input[type=checkbox] { accent-color: #fff; cursor: pointer; flex-shrink: 0; }
.table-name { flex: 1; font-size: 12.5px; color: var(--text-primary); font-family: monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.col-count { font-size: 10.5px; color: var(--text-muted); white-space: nowrap; }
.selected-count { font-size: 11px; color: var(--text-muted); text-align: right; }

.ca-empty-hint { font-size: 12px; color: var(--text-muted); padding: 4px 0; }
.ca-loading-hint { font-size: 12.5px; color: var(--text-muted); padding: 8px 0; }
.ca-error-hint { font-size: 12.5px; color: #f87171; padding: 8px 0; }

.scan-btn {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  width: 100%; padding: 13px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.18);
  background: rgba(255,255,255,0.1); color: #fff; font-size: 14px; font-weight: 700;
  cursor: pointer; transition: background 0.15s, transform 0.1s; font-family: inherit;
}
.scan-btn:not(:disabled):hover { background: rgba(255,255,255,0.15); transform: translateY(-1px); }
.scan-btn:disabled { opacity: 0.3; cursor: not-allowed; transform: none; }
.scan-spinner {
  width: 14px; height: 14px; flex-shrink: 0;
  border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff;
  border-radius: 50%; animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Results */
.ca-results { display: flex; flex-direction: column; gap: 14px; min-height: 400px; min-width: 0; overflow: hidden; }
.ca-results-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 14px; padding: 80px 20px; text-align: center;
  background: var(--bg-card); border: 1px solid var(--border-light); border-radius: 12px;
  color: var(--text-muted); font-size: 13.5px;
}
.ca-results-empty strong { color: var(--text-primary); }
.ca-results-clear { color: var(--text-secondary); }
.ca-scanning-spinner {
  width: 36px; height: 36px; border: 3px solid var(--border-light);
  border-top-color: rgba(255,255,255,0.8); border-radius: 50%; animation: spin 0.9s linear infinite;
}

.results-summary {
  display: flex; align-items: center; gap: 20px; flex-wrap: wrap;
  padding: 14px 18px; border-radius: 10px;
  background: var(--bg-card); border: 1px solid var(--border-light);
}
.summary-stat { display: flex; flex-direction: column; align-items: center; gap: 1px; }
.summary-num { font-size: 22px; font-weight: 800; color: var(--text-primary); line-height: 1; }
.summary-num.red { color: #f87171; }
.summary-num.green { color: var(--text-primary); }
.summary-label { font-size: 10px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; }
.summary-terms { display: flex; flex-wrap: wrap; gap: 5px; margin-left: auto; }
.summary-term { padding: 3px 9px; border-radius: 12px; font-size: 11px; font-weight: 600; background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.25); color: #f87171; }
.summary-time { font-size: 11px; color: var(--text-muted); white-space: nowrap; }

.result-block { background: var(--bg-card); border: 1px solid var(--border-light); border-radius: 12px; overflow: hidden; }
.result-block-header { display: flex; align-items: center; justify-content: space-between; padding: 13px 16px; cursor: pointer; transition: background 0.1s; gap: 12px; user-select: none; }
.result-block-header:hover { background: var(--bg-elevated); }
.result-block-title { display: flex; align-items: center; gap: 10px; }
.result-table-name { font-size: 13.5px; font-weight: 700; color: var(--text-primary); font-family: monospace; }
.result-count { padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 700; background: var(--bg-elevated); color: var(--text-secondary); }
.result-count.red { background: rgba(239,68,68,0.12); color: #f87171; }
.result-capped { font-size: 10.5px; color: #f59e0b; font-weight: 600; }
.result-block-meta { display: flex; align-items: center; gap: 10px; }
.result-cols { font-size: 11px; color: var(--text-muted); font-family: monospace; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.collapse-arrow { transition: transform 0.2s; color: var(--text-muted); flex-shrink: 0; }
.collapse-arrow.open { transform: rotate(180deg); }
.result-rows { border-top: 1px solid var(--border-light); }
.result-error { padding: 12px 16px; color: #f87171; font-size: 12.5px; }
.result-table-wrap { overflow-x: auto; max-height: 420px; overflow-y: auto; }
.result-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.result-table th {
  padding: 8px 12px; text-align: left; font-size: 10.5px; font-weight: 700;
  letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-muted);
  background: var(--bg-elevated); border-bottom: 1px solid var(--border-light);
  position: sticky; top: 0; z-index: 1; white-space: nowrap;
}
.result-table th.col-actions {
  position: sticky; top: 0; right: 0; z-index: 2;
  box-shadow: -4px 0 8px rgba(0,0,0,0.25);
}
.result-table td {
  padding: 8px 12px; border-bottom: 1px solid var(--border-light);
  color: var(--text-secondary); max-width: 300px; word-break: break-word; vertical-align: top; line-height: 1.45;
}
.result-table tr:last-child td { border-bottom: none; }
.result-table tr:hover td { background: var(--bg-elevated); }
.result-table td.match-col { color: var(--text-primary); }
.result-table :deep(mark) { background: rgba(239,68,68,0.25); color: #fca5a5; border-radius: 3px; padding: 0 2px; font-weight: 700; }
.cell-null { color: var(--text-muted); font-style: italic; font-size: 11px; }

.no-hit-tables { padding: 12px 16px; border-radius: 10px; background: var(--bg-card); border: 1px solid var(--border-light); font-size: 12px; color: var(--text-muted); }
.no-hit-tables summary { cursor: pointer; font-weight: 600; user-select: none; }
.no-hit-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.no-hit-tag { padding: 2px 8px; border-radius: 8px; font-size: 11px; font-family: monospace; background: var(--bg-elevated); color: var(--text-muted); }

.cat-tbl-list {
  max-height: 160px; overflow-y: auto;
  display: flex; flex-direction: column; gap: 1px;
  border: 1px solid var(--border-light); border-radius: 7px;
  background: var(--bg-card); padding: 4px;
}
.cat-tbl-row {
  display: flex; align-items: center; gap: 7px; padding: 4px 6px;
  border-radius: 5px; cursor: pointer; transition: background 0.1s; user-select: none;
}
.cat-tbl-row:hover { background: var(--bg-elevated); }
.cat-tbl-row input[type=checkbox] { accent-color: #fff; cursor: pointer; flex-shrink: 0; }
.cat-tbl-name { font-size: 11.5px; color: var(--text-secondary); font-family: monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.preset-editor-footer { display: flex; align-items: center; justify-content: space-between; padding-top: 6px; border-top: 1px solid var(--border-light); margin-top: 4px; }

/* Scan history */
.history-list { display: flex; flex-direction: column; gap: 4px; }
.history-item {
  padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border-light);
  cursor: pointer; transition: background 0.12s; user-select: none;
}
.history-item:hover { background: var(--bg-elevated); }
.history-terms { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 4px; }
.history-term { padding: 2px 7px; border-radius: 10px; font-size: 11px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-secondary); }
.history-more { font-size: 11px; color: var(--text-muted); align-self: center; }
.history-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.history-count { font-size: 11px; font-weight: 700; color: var(--text-muted); }
.history-count.red { color: #f87171; }
.history-time { font-size: 10.5px; color: var(--text-muted); }

/* Export button */
.ca-export-btn {
  display: flex; align-items: center; gap: 5px; padding: 6px 12px;
  border-radius: 7px; border: 1px solid var(--border-light);
  background: var(--bg-elevated); color: var(--text-secondary);
  font-size: 12px; font-weight: 600; cursor: pointer;
  transition: all 0.15s; white-space: nowrap; font-family: inherit;
  margin-left: auto;
}
.ca-export-btn:hover { background: var(--bg-card); color: var(--text-primary); }

/* Action column — sticky so it always stays visible over long content */
.col-actions {
  width: 80px; white-space: nowrap;
  position: sticky; right: 0;
  background: var(--bg-card);
  box-shadow: -4px 0 8px rgba(0,0,0,0.25);
}
.result-table tr:hover .col-actions { background: var(--bg-elevated); }
.action-cell { display: flex; align-items: center; gap: 4px; padding: 6px 8px; }
.row-view-btn {
  padding: 3px 8px; border-radius: 5px; border: 1px solid var(--border-light);
  background: var(--bg-elevated); color: var(--text-secondary); font-size: 11px; font-weight: 700;
  cursor: pointer; transition: all 0.12s; font-family: inherit; white-space: nowrap;
}
.row-view-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
.row-copy-btn, .row-ai-btn {
  width: 24px; height: 24px; border-radius: 5px; border: 1px solid var(--border-light);
  background: none; color: var(--text-muted); cursor: pointer;
  display: flex; align-items: center; justify-content: center; transition: all 0.12s;
}
.row-copy-btn:hover { background: var(--bg-elevated); color: var(--text-primary); }
.row-ai-btn:hover { background: var(--bg-elevated); color: var(--text-primary); }

/* AI Fix modal */
.ai-modal {
  background: var(--bg-surface); border: 1px solid var(--border-light);
  border-radius: 14px; padding: 0; width: 100%; max-width: 520px;
  box-shadow: 0 32px 80px rgba(0,0,0,0.7);
  animation: modal-in 0.2s cubic-bezier(0.22,1,0.36,1);
}
.ai-modal-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px 20px; border-bottom: 1px solid var(--border-light);
}
.ai-modal-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; color: var(--text-primary); }
.ai-modal-close { background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 20px; line-height: 1; padding: 0 2px; }
.ai-modal-close:hover { color: var(--text-primary); }
.ai-modal-body { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
.ai-modal-footer { display: flex; gap: 8px; justify-content: flex-end; padding: 14px 20px; border-top: 1px solid var(--border-light); }
.ai-field { display: flex; flex-direction: column; gap: 5px; }
.ai-field-label { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); }
.ai-field-val { font-size: 13px; color: var(--text-secondary); line-height: 1.5; }
.ai-field-val.mono { font-family: monospace; color: var(--text-primary); }
.ai-field-val.original { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 7px; padding: 8px 10px; font-size: 12.5px; color: var(--text-secondary); word-break: break-word; max-height: 100px; overflow-y: auto; }
.ai-textarea {
  width: 100%; padding: 9px 11px; border-radius: 8px; box-sizing: border-box;
  background: var(--bg-elevated); border: 1px solid var(--border-light);
  color: var(--text-primary); font-size: 13px; font-family: inherit; resize: vertical;
  outline: none; transition: border-color 0.15s; line-height: 1.5;
}
.ai-textarea:focus { border-color: var(--accent); }
.ai-error { font-size: 12.5px; color: #f87171; padding: 6px 0; }
.btn-danger { padding: 8px 16px; border-radius: 8px; border: none; background: rgba(239,68,68,0.15); color: #f87171; font-size: 13px; font-weight: 700; cursor: pointer; font-family: inherit; transition: all 0.15s; }
.btn-danger:not(:disabled):hover { background: rgba(239,68,68,0.25); }
.btn-danger:disabled { opacity: 0.4; cursor: not-allowed; }
</style>

