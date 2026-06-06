<template>
  <div>
    <div class="page-header">
      <div>
        <h2>Query Runner</h2>
        <p>Run saved database checks or execute custom SQL queries.</p>
      </div>
    </div>

    <div class="page-body">
      <div class="qr-layout">

        <!-- ── Left: main content ── -->
        <div class="qr-main">

          <!-- Saved Queries -->
          <div class="sec-card">
            <div class="sec-header">
              <span class="sec-title">Saved Queries</span>
              <span class="tab-count">{{ filteredQueries.length }}</span>
            </div>
            <div class="qr-cat-bar">
              <button
                v-for="cat in CATEGORIES" :key="cat"
                class="qr-cat-chip"
                :class="{ 'qr-cat-chip--active': activeCategory === cat }"
                @click="activeCategory = cat"
              >{{ cat }}</button>
            </div>
            <div class="qr-sq-grid">
              <div v-for="q in filteredQueries" :key="q.key" class="qr-sq-card">
                <div class="qr-sq-top">
                  <span class="qr-sq-title">{{ q.title }}</span>
                  <span class="qr-risk-badge" :class="'qr-risk--' + q.riskKey">{{ q.risk }}</span>
                </div>
                <p class="qr-sq-desc">{{ q.desc }}</p>
                <div class="qr-sq-meta">
                  <span class="qr-cat-badge" :class="'qr-cat--' + q.catKey">{{ q.category }}</span>
                  <div class="qr-sq-tables">
                    <span v-for="t in q.tables" :key="t" class="qr-sq-table-chip">{{ t }}</span>
                  </div>
                </div>
                <button
                  class="qr-run-btn"
                  :disabled="runningKey !== null"
                  @click="runSaved(q)"
                >
                  <div v-if="runningKey === q.key" class="spinner" style="width:10px;height:10px;border-width:1.5px" />
                  {{ runningKey === q.key ? 'Running…' : 'Run Query' }}
                </button>
              </div>
            </div>
          </div>

          <!-- Custom SQL Runner -->
          <div class="sec-card">
            <div class="sec-header">
              <span class="sec-title">Custom SQL Runner</span>
              <span class="qr-readonly-pill">Read Only</span>
            </div>
            <div class="qr-custom-body">
              <div class="qr-editor-wrap">
                <textarea
                  ref="editorEl"
                  class="qr-sql-editor"
                  v-model="customSQL"
                  placeholder="SELECT * FROM users LIMIT 50;"
                  spellcheck="false"
                  autocomplete="off"
                  @input="onEditorInput"
                  @keydown="onEditorKeydown"
                  @blur="onEditorBlur"
                />
                <div v-if="acSuggestions.length" class="qr-ac-drop">
                  <div
                    v-for="(s, i) in acSuggestions" :key="s.label"
                    class="qr-ac-item"
                    :class="{ 'qr-ac-item--active': i === acActive }"
                    @mousedown.prevent="acceptSuggestion(s.label)"
                    @mouseover="acActive = i"
                  >
                    <span class="qr-ac-type" :class="'qr-ac-type--' + s.type">{{ AC_TYPE_LABEL[s.type] }}</span>
                    <span class="qr-ac-label">{{ s.label }}</span>
                  </div>
                  <div class="qr-ac-hint"><kbd>↑↓</kbd> navigate &nbsp;·&nbsp; <kbd>Tab</kbd> accept &nbsp;·&nbsp; <kbd>Esc</kbd> close</div>
                </div>
              </div>
              <div class="qr-custom-footer">
                <div class="qr-safety-note">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;opacity:0.6"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  Only SELECT, SHOW, EXPLAIN, and DESCRIBE queries are permitted. Use the SQL Browser for write operations.
                </div>
                <div class="qr-custom-btns">
                  <button class="btn btn-ghost btn-sm" :disabled="!customSQL" @click="customSQL = ''">Clear</button>
                  <button
                    class="btn btn-ghost btn-sm"
                    :disabled="!customSQL.trim() || runningKey !== null"
                    @click="runCustom"
                  >
                    <div v-if="runningKey === 'custom'" class="spinner" style="width:10px;height:10px;border-width:1.5px" />
                    {{ runningKey === 'custom' ? 'Running…' : 'Run Query' }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Results Panel -->
          <transition name="qr-fade">
            <div v-if="results" class="sec-card" ref="resultsRef">
              <div class="sec-header">
                <span class="sec-title">Results</span>
                <div class="qr-result-pills">
                  <span class="qr-result-pill qr-pill-name">{{ results.title }}</span>
                  <span class="qr-result-pill">{{ results.rowCount }} row{{ results.rowCount !== 1 ? 's' : '' }}</span>
                  <span class="qr-result-pill">{{ results.execMs }}ms</span>
                  <span class="qr-result-pill">{{ fmtAt(results.ranAt) }}</span>
                </div>
                <button class="btn btn-ghost btn-sm" style="margin-left:4px" @click="results = null">Dismiss</button>
              </div>

              <!-- Error -->
              <div v-if="results.error" class="qr-results-error">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                {{ results.error }}
              </div>

              <!-- Empty -->
              <div v-else-if="!results.rows?.length" class="qr-results-empty">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.25;margin-bottom:6px"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                No rows returned.
              </div>

              <!-- Table -->
              <div v-else class="qr-results-wrap">
                <table class="qr-table">
                  <thead>
                    <tr>
                      <th class="qr-th qr-th-seq">#</th>
                      <th v-for="col in resultColumns" :key="col" class="qr-th">{{ col }}</th>
                      <th class="qr-th qr-th-actions"></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, i) in results.rows" :key="i" class="qr-tr">
                      <td class="qr-td qr-td-seq">{{ i + 1 }}</td>
                      <td v-for="col in resultColumns" :key="col" class="qr-td">
                        <span class="qr-cell-val" :title="String(row[col] ?? '')">{{ formatCell(row[col]) }}</span>
                      </td>
                      <td class="qr-td qr-td-actions">
                        <button
                          v-if="row.identifier"
                          class="qr-row-action"
                          title="Open character profile"
                          @click.stop="router.push('/players/' + encodeURIComponent(row.identifier))"
                        >↗</button>
                        <button
                          v-if="row.identifier"
                          class="qr-row-action"
                          :class="{ 'qr-row-action--copied': copyFeedback === 'id:' + row.identifier }"
                          :title="copyFeedback === 'id:' + row.identifier ? 'Copied!' : 'Copy identifier'"
                          @click.stop="copy('id:' + row.identifier, row.identifier)"
                        >{{ copyFeedback === 'id:' + row.identifier ? '✓' : 'ID' }}</button>
                        <button
                          v-if="row.plate"
                          class="qr-row-action"
                          :class="{ 'qr-row-action--copied': copyFeedback === 'plt:' + row.plate }"
                          :title="copyFeedback === 'plt:' + row.plate ? 'Copied!' : 'Copy plate'"
                          @click.stop="copy('plt:' + row.plate, row.plate)"
                        >{{ copyFeedback === 'plt:' + row.plate ? '✓' : 'PLT' }}</button>
                        <button
                          class="qr-row-action"
                          :class="{ 'qr-row-action--copied': copyFeedback === 'raw:' + i }"
                          :title="copyFeedback === 'raw:' + i ? 'Copied!' : 'Copy row as JSON'"
                          @click.stop="copy('raw:' + i, JSON.stringify(row))"
                        >{ }</button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </transition>

        </div>

        <!-- ── Right: history ── -->
        <div class="qr-sidebar">
          <div class="sec-card">
            <div class="sec-header">
              <span class="sec-title">Query History</span>
              <button class="btn btn-ghost btn-sm" @click="loadHistory">Refresh</button>
            </div>
            <div v-if="historyLoading" class="qr-hist-state">
              <div class="spinner" style="width:14px;height:14px;border-width:2px" />
            </div>
            <div v-else-if="!history.length" class="qr-hist-state">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.25;margin-bottom:6px"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
              No queries run yet
            </div>
            <div v-else>
              <div v-for="(h, i) in history" :key="i" class="qr-hist-row">
                <div class="qr-hist-query">{{ h.label }}</div>
                <div class="qr-hist-meta">
                  <span class="qr-hist-staff">{{ h.staff }}</span>
                  <span v-if="h.rowCount !== null" class="qr-hist-rows">{{ h.rowCount }} row{{ h.rowCount !== 1 ? 's' : '' }}</span>
                  <span class="qr-hist-when">{{ fmtAgo(h.at) }}</span>
                </div>
              </div>
            </div>
          </div>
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

const CATEGORIES = ['All', 'Integrity', 'Characters', 'Vehicles', 'Phones', 'Housing', 'Economy', 'Audit']

const SAVED_QUERIES = [
  { key: 'duplicate_plates',       title: 'Duplicate Plates',          desc: 'Finds vehicle plates appearing on more than one vehicle record.',    category: 'Vehicles',   catKey: 'vehicles',   risk: 'Safe',   riskKey: 'safe',   tables: ['owned_vehicles'] },
  { key: 'orphaned_vehicles',      title: 'Orphaned Vehicles',         desc: 'Vehicles with no matching character in the users table.',            category: 'Vehicles',   catKey: 'vehicles',   risk: 'Safe',   riskKey: 'safe',   tables: ['owned_vehicles', 'users'] },
  { key: 'missing_names',          title: 'Missing Character Names',   desc: 'Characters with no first or last name set in the database.',         category: 'Characters', catKey: 'characters', risk: 'Safe',   riskKey: 'safe',   tables: ['users'] },
  { key: 'orphaned_phones',        title: 'Orphaned Phone Records',    desc: 'Phone records not linked to any character.',                         category: 'Phones',     catKey: 'phones',     risk: 'Safe',   riskKey: 'safe',   tables: ['phone_phones', 'users'] },
  { key: 'invalid_housing',        title: 'Invalid Housing Owners',    desc: 'Properties with missing or null owner data.',                        category: 'Housing',    catKey: 'housing',    risk: 'Safe',   riskKey: 'safe',   tables: ['housing_v3'] },
  { key: 'high_balances',          title: 'High Bank Balances',        desc: 'Characters with a bank balance exceeding $300M.',                   category: 'Economy',    catKey: 'economy',    risk: 'Review', riskKey: 'review', tables: ['users'] },
  { key: 'shared_discord',         title: 'Shared Discord IDs',        desc: 'Player accounts with more than two characters registered.',          category: 'Audit',      catKey: 'audit',      risk: 'Review', riskKey: 'review', tables: ['users'] },
  { key: 'phones_without_owners',  title: 'Phones Without Owners',     desc: 'Phone numbers with no linked character record.',                     category: 'Phones',     catKey: 'phones',     risk: 'Safe',   riskKey: 'safe',   tables: ['phone_phones', 'users'] },
  { key: 'properties_for_sale',    title: 'Properties For Sale',       desc: 'Housing properties currently listed as for sale.',                   category: 'Housing',    catKey: 'housing',    risk: 'Safe',   riskKey: 'safe',   tables: ['housing_v3'] },
  { key: 'invalid_json',           title: 'Invalid JSON Records',      desc: 'Characters with malformed accounts or metadata JSON.',               category: 'Integrity',  catKey: 'integrity',  risk: 'Safe',   riskKey: 'safe',   tables: ['users'] },
  { key: 'vehicles_by_identifier', title: 'Vehicles By Identifier',    desc: 'All vehicles grouped by owning character, sorted by count.',        category: 'Vehicles',   catKey: 'vehicles',   risk: 'Safe',   riskKey: 'safe',   tables: ['owned_vehicles', 'users'] },
]

// ── Autocomplete ──
const AC_TYPE_LABEL = { keyword: 'SQL', table: 'TBL', column: 'COL', fn: 'FN' }

const AC_ITEMS = [
  ...['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'NULL', 'IS NULL', 'IS NOT NULL',
      'IN', 'NOT IN', 'LIKE', 'NOT LIKE', 'BETWEEN', 'EXISTS', 'NOT EXISTS',
      'ORDER BY', 'GROUP BY', 'HAVING', 'LIMIT', 'OFFSET', 'DISTINCT', 'AS',
      'ON', 'JOIN', 'LEFT JOIN', 'LEFT OUTER JOIN', 'INNER JOIN', 'UNION',
      'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'ASC', 'DESC',
  ].map(k => ({ label: k, type: 'keyword' })),
  ...['COUNT(*)', 'COUNT', 'SUM', 'AVG', 'MAX', 'MIN', 'CONCAT', 'COALESCE',
      'CAST', 'IFNULL', 'NULLIF', 'IF', 'NOW()', 'CURDATE()', 'DATE',
      'INTERVAL', 'SUBSTRING', 'SUBSTRING_INDEX', 'LENGTH', 'TRIM',
      'LOWER', 'UPPER', 'REPLACE', 'GROUP_CONCAT',
      'JSON_EXTRACT', 'JSON_UNQUOTE', 'JSON_VALID', 'JSON_VALUE',
      'GREATEST', 'LEAST', 'FLOOR', 'CEIL', 'ROUND', 'ABS',
  ].map(f => ({ label: f, type: 'fn' })),
  ...['users', 'owned_vehicles', 'phone_phones', 'housing_v3',
      'staff_audit_logs', 'flagged_users',
  ].map(t => ({ label: t, type: 'table' })),
  ...['identifier', 'firstname', 'lastname', 'plate', 'model', 'owner',
      'accounts', 'job', 'group', 'last_seen', 'created_at', 'metadata',
      'phone_number', 'owner_id', 'houseId', 'houseInfo', 'ownerInfo',
      'performed_by', 'action', 'target', 'details', 'ip',
      'license', 'reason', 'flagged', 'timestamp',
  ].map(c => ({ label: c, type: 'column' })),
]

const editorEl   = ref(null)
const acToken    = ref('')
const acActive   = ref(0)

const acSuggestions = computed(() => {
  if (acToken.value.length < 2) return []
  const t = acToken.value.toLowerCase()
  return AC_ITEMS.filter(s => s.label.toLowerCase().startsWith(t)).slice(0, 8)
})

function getEditorToken() {
  if (!editorEl.value) return ''
  const pos = editorEl.value.selectionStart
  const before = customSQL.value.slice(0, pos)
  const m = before.match(/[\w.*()]+$/)
  return m ? m[0] : ''
}

function onEditorInput() {
  acToken.value = getEditorToken()
  acActive.value = 0
}

function onEditorBlur() {
  setTimeout(() => { acToken.value = '' }, 160)
}

function onEditorKeydown(e) {
  if (!acSuggestions.value.length) return
  if (e.key === 'Escape') { e.preventDefault(); acToken.value = ''; return }
  if (e.key === 'ArrowDown') { e.preventDefault(); acActive.value = Math.min(acActive.value + 1, acSuggestions.value.length - 1); return }
  if (e.key === 'ArrowUp')   { e.preventDefault(); acActive.value = Math.max(acActive.value - 1, 0); return }
  if (e.key === 'Tab') { e.preventDefault(); acceptSuggestion(acSuggestions.value[acActive.value]?.label || acSuggestions.value[0].label); return }
}

function acceptSuggestion(label) {
  if (!editorEl.value) return
  const pos   = editorEl.value.selectionStart
  const token = getEditorToken()
  const start = pos - token.length
  const after = customSQL.value.slice(pos)
  const insert = label + (after[0] === ' ' || after === '' ? ' ' : ' ')
  customSQL.value = customSQL.value.slice(0, start) + insert + after
  acToken.value = ''
  nextTick(() => {
    editorEl.value.focus()
    const cur = start + insert.length
    editorEl.value.selectionStart = editorEl.value.selectionEnd = cur
  })
}

const activeCategory = ref('All')
const customSQL      = ref('')
const runningKey     = ref(null)
const results        = ref(null)
const history        = ref([])
const historyLoading = ref(false)
const copyFeedback   = ref(null)
const resultsRef     = ref(null)

onMounted(() => loadHistory())

const filteredQueries = computed(() =>
  activeCategory.value === 'All'
    ? SAVED_QUERIES
    : SAVED_QUERIES.filter(q => q.category === activeCategory.value)
)

const resultColumns = computed(() => {
  if (!results.value?.rows?.length) return []
  return Object.keys(results.value.rows[0])
})

async function runSaved(q) {
  if (runningKey.value !== null) return
  runningKey.value = q.key
  results.value = null
  try {
    const { data } = await axios.post(`/api/query-runner/saved/${q.key}`)
    results.value = { ...data, error: null }
  } catch (err) {
    results.value = { title: q.title, rows: [], rowCount: 0, execMs: 0, ranAt: new Date().toISOString(), error: err.response?.data?.error || err.message }
  } finally {
    runningKey.value = null
    loadHistory()
    await nextTick()
    resultsRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
}

async function runCustom() {
  const sql = customSQL.value.trim()
  if (!sql || runningKey.value !== null) return
  runningKey.value = 'custom'
  results.value = null
  try {
    const { data } = await axios.post('/api/query-runner/custom', { sql })
    results.value = { ...data, error: null }
  } catch (err) {
    results.value = { title: 'Custom Query', rows: [], rowCount: 0, execMs: 0, ranAt: new Date().toISOString(), error: err.response?.data?.error || err.message }
  } finally {
    runningKey.value = null
    loadHistory()
    await nextTick()
    resultsRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
}

async function loadHistory() {
  historyLoading.value = true
  try {
    const { data } = await axios.get('/api/query-runner/history')
    history.value = data
  } catch {
    history.value = []
  } finally {
    historyLoading.value = false
  }
}

function formatCell(val) {
  if (val === null || val === undefined) return '—'
  const s = String(val)
  return s.length > 64 ? s.slice(0, 61) + '…' : s
}

function copy(key, text) {
  navigator.clipboard.writeText(String(text)).catch(() => {})
  copyFeedback.value = key
  setTimeout(() => { copyFeedback.value = null }, 1400)
}

function fmtAt(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function fmtAgo(ts) {
  if (!ts) return '—'
  const diff = Date.now() - new Date(ts).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}
</script>

<style scoped>
/* ── Layout ── */
.qr-layout  { display: grid; grid-template-columns: 1fr 272px; gap: 16px; align-items: start; }
.qr-main    { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.qr-sidebar { position: sticky; top: 0; }

/* ── Category filter bar ── */
.qr-cat-bar { display: flex; flex-wrap: wrap; gap: 5px; padding: 10px 14px; border-bottom: 1px solid var(--border); }
.qr-cat-chip {
  display: inline-flex; align-items: center; padding: 3px 10px;
  background: transparent; border: 1px solid var(--border);
  border-radius: 20px; font-size: 11px; font-weight: 500;
  color: var(--text-muted); cursor: pointer; font-family: inherit;
  transition: all 0.12s; white-space: nowrap;
}
.qr-cat-chip:hover { color: var(--text-secondary); border-color: rgba(255,255,255,0.12); }
.qr-cat-chip--active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); }

/* ── Saved query grid ── */
.qr-sq-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 14px; }
.qr-sq-card {
  background: var(--bg-elevated); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 13px 14px;
  display: flex; flex-direction: column; gap: 8px;
  transition: border-color 0.15s;
}
.qr-sq-card:hover { border-color: rgba(255,255,255,0.1); }

.qr-sq-top   { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.qr-sq-title { font-size: 12.5px; font-weight: 700; color: var(--text-primary); line-height: 1.3; }
.qr-sq-desc  { font-size: 11px; color: var(--text-muted); line-height: 1.5; flex: 1; margin: 0; }
.qr-sq-meta  { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

.qr-sq-tables    { display: flex; flex-wrap: wrap; gap: 3px; }
.qr-sq-table-chip {
  font-size: 9.5px; color: var(--text-muted); background: var(--bg-surface);
  border: 1px solid var(--border); border-radius: 3px; padding: 1px 5px;
  font-family: 'JetBrains Mono', monospace;
}

/* ── Risk badges ── */
.qr-risk-badge {
  font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
  padding: 2px 7px; border-radius: 4px; flex-shrink: 0; white-space: nowrap;
}
.qr-risk--safe      { color: var(--text-secondary); background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); }
.qr-risk--read-only { color: #94A3B8; background: rgba(100,116,139,0.08); border: 1px solid rgba(100,116,139,0.18); }
.qr-risk--review    { color: var(--yellow); background: rgba(234,179,8,0.08);  border: 1px solid rgba(234,179,8,0.18); }
.qr-risk--dangerous { color: var(--red);    background: rgba(239,68,68,0.08);  border: 1px solid rgba(239,68,68,0.18); }

/* ── Category badges ── */
.qr-cat-badge {
  font-size: 9.5px; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.04em; padding: 2px 6px; border-radius: 4px; flex-shrink: 0;
}
.qr-cat--integrity  { color: #818cf8; background: rgba(129,140,248,0.1); }
.qr-cat--characters { color: #c084fc; background: rgba(192,132,252,0.1); }
.qr-cat--vehicles   { color: #fb923c; background: rgba(251,146,60,0.1);  }
.qr-cat--phones     { color: #22d3ee; background: rgba(34,211,238,0.1);  }
.qr-cat--housing    { color: #34d399; background: rgba(52,211,153,0.1);  }
.qr-cat--economy    { color: #fbbf24; background: rgba(251,191,36,0.1);  }
.qr-cat--audit      { color: #fb7185; background: rgba(251,113,133,0.1); }

/* ── Run button ── */
.qr-run-btn {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  width: 100%; padding: 7px 10px; margin-top: 2px;
  background: transparent; border: 1px solid var(--border); border-radius: var(--radius);
  color: var(--text-secondary); font-size: 11.5px; font-weight: 600;
  cursor: pointer; font-family: inherit; transition: all 0.12s;
}
.qr-run-btn:hover:not(:disabled) { background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.14); color: var(--text-primary); }
.qr-run-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* ── Custom SQL Runner ── */
.qr-custom-body   { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
.qr-editor-wrap   { position: relative; }

/* ── Autocomplete dropdown ── */
.qr-ac-drop {
  position: absolute; top: calc(100% + 3px); left: 0; right: 0;
  background: var(--bg-surface); border: 1px solid var(--border);
  border-radius: var(--radius); box-shadow: 0 8px 28px rgba(0,0,0,0.55);
  z-index: 100; overflow: hidden;
}
.qr-ac-item {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 10px; cursor: pointer; transition: background 0.08s;
}
.qr-ac-item:hover, .qr-ac-item--active { background: rgba(255,255,255,0.05); }
.qr-ac-type {
  font-size: 9px; font-weight: 700; letter-spacing: 0.05em;
  padding: 1px 5px; border-radius: 3px; flex-shrink: 0; width: 26px; text-align: center;
}
.qr-ac-type--keyword { color: #94A3B8; background: rgba(100,116,139,0.1); }
.qr-ac-type--fn      { color: #fb923c; background: rgba(251,146,60,0.1); }
.qr-ac-type--table   { color: #34d399; background: rgba(52,211,153,0.1); }
.qr-ac-type--column  { color: var(--text-muted); background: var(--bg-elevated); }
.qr-ac-label { font-size: 12.5px; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; }
.qr-ac-hint {
  display: flex; align-items: center; padding: 5px 10px;
  font-size: 10px; color: var(--text-muted); border-top: 1px solid var(--border); gap: 4px;
}
.qr-ac-hint kbd {
  background: var(--bg-elevated); border: 1px solid var(--border);
  border-radius: 3px; padding: 1px 4px; font-size: 9.5px; font-family: inherit;
}

.qr-sql-editor {
  width: 100%; min-height: 140px; max-height: 320px;
  background: var(--bg-surface); border: 1px solid var(--border);
  border-radius: var(--radius); padding: 12px 14px;
  font-family: 'JetBrains Mono', 'Consolas', monospace; font-size: 12.5px;
  color: var(--text-primary); resize: vertical; outline: none; line-height: 1.65;
  box-sizing: border-box; transition: border-color 0.15s;
}
.qr-sql-editor:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
.qr-sql-editor::placeholder { color: var(--text-muted); }
.qr-custom-footer { display: flex; align-items: center; gap: 12px; }
.qr-safety-note   { display: flex; align-items: flex-start; gap: 6px; font-size: 11px; color: var(--text-muted); flex: 1; line-height: 1.4; }
.qr-custom-btns   { display: flex; gap: 6px; flex-shrink: 0; }
.qr-readonly-pill {
  font-size: 10px; font-weight: 700; letter-spacing: 0.04em; padding: 2px 8px;
  border-radius: 4px; color: #94A3B8; background: rgba(100,116,139,0.08); border: 1px solid rgba(100,116,139,0.18);
}

/* ── Results header pills ── */
.qr-result-pills { display: flex; gap: 5px; flex-wrap: wrap; margin-left: 6px; margin-right: auto; }
.qr-result-pill  {
  font-size: 10.5px; color: var(--text-muted); background: var(--bg-elevated);
  border: 1px solid var(--border); border-radius: 4px; padding: 2px 8px; white-space: nowrap;
}
.qr-pill-name { color: var(--text-secondary); font-weight: 600; }

/* ── Results states ── */
.qr-results-error {
  display: flex; align-items: flex-start; gap: 8px;
  padding: 13px 16px; font-size: 12px; color: var(--red);
  background: rgba(239,68,68,0.04); font-family: 'JetBrains Mono', monospace;
}
.qr-results-empty {
  display: flex; flex-direction: column; align-items: center;
  padding: 28px 16px; font-size: 12px; color: var(--text-muted);
}
.qr-results-wrap { overflow-x: auto; }

/* ── Results table ── */
.qr-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.qr-th {
  padding: 8px 12px; text-align: left; font-size: 10px; font-weight: 700;
  text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted);
  border-bottom: 1px solid var(--border); white-space: nowrap; background: var(--bg-surface);
  position: sticky; top: 0;
}
.qr-th-seq     { width: 1%; color: rgba(255,255,255,0.15); }
.qr-th-actions { width: 1%; }
.qr-tr { border-bottom: 1px solid var(--border); transition: background 0.08s; }
.qr-tr:last-child { border-bottom: none; }
.qr-tr:hover { background: var(--bg-hover); }
.qr-td { padding: 7px 12px; color: var(--text-secondary); vertical-align: middle; max-width: 240px; }
.qr-td-seq { color: rgba(255,255,255,0.15); font-size: 10.5px; font-family: 'JetBrains Mono', monospace; }
.qr-cell-val { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }
.qr-td-actions { padding: 5px 10px; white-space: nowrap; }
.qr-row-action {
  display: inline-flex; align-items: center; justify-content: center;
  padding: 2px 6px; margin-right: 3px;
  background: var(--bg-elevated); border: 1px solid var(--border);
  border-radius: 4px; font-size: 10px; font-weight: 600; color: var(--text-muted);
  cursor: pointer; font-family: inherit; transition: all 0.1s; min-width: 24px;
}
.qr-row-action:hover { color: var(--text-primary); border-color: rgba(255,255,255,0.14); }
.qr-row-action--copied { color: var(--text-primary); border-color: rgba(255,255,255,0.18); background: rgba(255,255,255,0.07); }

/* ── History sidebar ── */
.qr-hist-state { display: flex; flex-direction: column; align-items: center; padding: 18px 14px; font-size: 11px; color: var(--text-muted); }
.qr-hist-row   { padding: 9px 14px; border-bottom: 1px solid var(--border); }
.qr-hist-row:last-child { border-bottom: none; }
.qr-hist-query { font-size: 12px; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qr-hist-meta  { display: flex; align-items: center; gap: 6px; margin-top: 3px; flex-wrap: wrap; }
.qr-hist-staff { font-size: 10.5px; color: var(--text-secondary); font-weight: 600; }
.qr-hist-rows  { font-size: 10.5px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; }
.qr-hist-when  { font-size: 10.5px; color: var(--text-muted); margin-left: auto; white-space: nowrap; }

/* ── Transition ── */
.qr-fade-enter-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.qr-fade-enter-from   { opacity: 0; transform: translateY(6px); }
</style>

