<template>
  <div class="gs-wrap" ref="wrapRef">
    <div class="gs-field" :class="{ focused: open }">
      <svg class="gs-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input
        ref="inputRef"
        v-model="query"
        class="gs-input"
        placeholder="Search characters, vehicles, phones, housing…"
        autocomplete="off"
        spellcheck="false"
        @focus="onFocus"
        @keydown="onKeydown"
      />
      <kbd class="gs-kbd" v-if="!open">Ctrl K</kbd>
      <button v-else-if="query" class="gs-clear" @mousedown.prevent="clearQuery">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>

    <div v-if="open && (hasResults || loading || query.length >= 2)" class="gs-dropdown">
      <div v-if="loading" class="gs-state">Searching…</div>
      <div v-else-if="query.length < 2" class="gs-state">Type at least 2 characters</div>
      <div v-else-if="!hasResults" class="gs-state">No results for "{{ query }}"</div>
      <template v-else>
        <div v-if="results.players?.length" class="gs-section">
          <div class="gs-section-label">Characters</div>
          <button
            v-for="(p, i) in results.players"
            :key="'p'+i"
            class="gs-row"
            :class="{ active: cursor === flatIndex('players', i) }"
            @mouseenter="cursor = flatIndex('players', i)"
            @mousedown.prevent="go('players', p)"
          >
            <svg class="gs-row-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            <span class="gs-row-main">{{ p.name }}</span>
            <span class="gs-row-sub">{{ p.job || '—' }}</span>
            <span class="gs-row-id">{{ p.identifier }}</span>
          </button>
        </div>

        <div v-if="results.vehicles?.length" class="gs-section">
          <div class="gs-section-label">Vehicles</div>
          <button
            v-for="(v, i) in results.vehicles"
            :key="'v'+i"
            class="gs-row"
            :class="{ active: cursor === flatIndex('vehicles', i) }"
            @mouseenter="cursor = flatIndex('vehicles', i)"
            @mousedown.prevent="go('vehicles', v)"
          >
            <svg class="gs-row-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
            <span class="gs-row-main">{{ v.plate }}</span>
            <span class="gs-row-sub">{{ v.model }}</span>
            <span class="gs-row-id">{{ v.player_name || '—' }}</span>
          </button>
        </div>

        <div v-if="results.phones?.length" class="gs-section">
          <div class="gs-section-label">Phones</div>
          <button
            v-for="(ph, i) in results.phones"
            :key="'ph'+i"
            class="gs-row"
            :class="{ active: cursor === flatIndex('phones', i) }"
            @mouseenter="cursor = flatIndex('phones', i)"
            @mousedown.prevent="go('phones', ph)"
          >
            <svg class="gs-row-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
            <span class="gs-row-main">{{ ph.phone_number }}</span>
            <span class="gs-row-sub">{{ ph.player_name || '—' }}</span>
          </button>
        </div>

        <div v-if="results.houses?.length" class="gs-section">
          <div class="gs-section-label">Housing</div>
          <button
            v-for="(h, i) in results.houses"
            :key="'h'+i"
            class="gs-row"
            :class="{ active: cursor === flatIndex('houses', i) }"
            @mouseenter="cursor = flatIndex('houses', i)"
            @mousedown.prevent="go('houses', h)"
          >
            <svg class="gs-row-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            <span class="gs-row-main">{{ h.address || h.houseId }}</span>
            <span class="gs-row-sub">{{ h.owner_name || '—' }}</span>
            <span class="gs-row-id">{{ h.houseId }}</span>
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'

const router = useRouter()

const wrapRef  = ref(null)
const inputRef = ref(null)
const query    = ref('')
const open     = ref(false)
const loading  = ref(false)
const results  = ref({ players: [], vehicles: [], phones: [], houses: [] })
const cursor   = ref(-1)

let debounceTimer = null

const hasResults = computed(() =>
  (results.value.players?.length || 0) +
  (results.value.vehicles?.length || 0) +
  (results.value.phones?.length || 0) +
  (results.value.houses?.length || 0) > 0
)

// Build a flat ordered list for keyboard navigation
const flatItems = computed(() => {
  const items = []
  for (const p of results.value.players || []) items.push({ kind: 'players', data: p })
  for (const v of results.value.vehicles || []) items.push({ kind: 'vehicles', data: v })
  for (const ph of results.value.phones || []) items.push({ kind: 'phones', data: ph })
  for (const h of results.value.houses || []) items.push({ kind: 'houses', data: h })
  return items
})

function flatIndex(kind, i) {
  let offset = 0
  const order = ['players', 'vehicles', 'phones', 'houses']
  for (const k of order) {
    if (k === kind) return offset + i
    offset += results.value[k]?.length || 0
  }
  return -1
}

watch(query, (val) => {
  cursor.value = -1
  clearTimeout(debounceTimer)
  if (val.trim().length < 2) {
    results.value = { players: [], vehicles: [], phones: [], houses: [] }
    loading.value = false
    return
  }
  loading.value = true
  debounceTimer = setTimeout(() => search(val.trim()), 300)
})

async function search(q) {
  try {
    const { data } = await axios.get('/api/dashboard/search', { params: { q } })
    results.value = data
  } catch {
    results.value = { players: [], vehicles: [], phones: [], houses: [] }
  } finally {
    loading.value = false
  }
}

function onFocus() {
  open.value = true
}

function clearQuery() {
  query.value = ''
  inputRef.value?.focus()
}

function close() {
  open.value = false
  cursor.value = -1
}

function go(kind, item) {
  close()
  query.value = ''
  if (kind === 'players') router.push(`/players/${item.identifier}`)
  else if (kind === 'vehicles') router.push({ path: '/vehicles', query: { search: item.plate } })
  else if (kind === 'phones') router.push({ path: '/phones', query: { search: item.phone_number } })
  else if (kind === 'houses') router.push({ path: '/housing', query: { search: item.houseId } })
}

function onKeydown(e) {
  if (e.key === 'Escape') { close(); inputRef.value?.blur(); return }
  if (!open.value) { open.value = true; return }

  const total = flatItems.value.length
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    cursor.value = cursor.value < total - 1 ? cursor.value + 1 : 0
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    cursor.value = cursor.value > 0 ? cursor.value - 1 : total - 1
  } else if (e.key === 'Enter' && cursor.value >= 0) {
    e.preventDefault()
    const item = flatItems.value[cursor.value]
    if (item) go(item.kind, item.data)
  }
}

function onDocClick(e) {
  if (wrapRef.value && !wrapRef.value.contains(e.target)) close()
}

function onGlobalKeydown(e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault()
    inputRef.value?.focus()
    open.value = true
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onDocClick)
  document.addEventListener('keydown', onGlobalKeydown)
})
onUnmounted(() => {
  document.removeEventListener('mousedown', onDocClick)
  document.removeEventListener('keydown', onGlobalKeydown)
  clearTimeout(debounceTimer)
})
</script>

<style scoped>
.gs-wrap {
  position: relative;
  width: 100%;
  max-width: 520px;
}

/* ── Search field ── */
.gs-field {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 10px;
  background: #151D30;
  border: 1px solid #263248;
  border-radius: 8px;
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
  cursor: text;
}
.gs-field.focused {
  background: #1B2740;
  border-color: rgba(59,130,246,0.5);
  box-shadow: 0 0 0 3px rgba(59,130,246,0.1);
}

.gs-icon { color: var(--text-muted); flex-shrink: 0; }

.gs-input {
  flex: 1;
  background: none;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 12.5px;
  font-family: inherit;
  min-width: 0;
}
.gs-input::placeholder { color: var(--text-muted); }

.gs-kbd {
  flex-shrink: 0;
  font-size: 10px;
  font-family: inherit;
  color: var(--text-muted);
  background: rgba(255,255,255,0.05);
  border: 1px solid #263248;
  border-radius: 4px;
  padding: 2px 5px;
  pointer-events: none;
  letter-spacing: 0.02em;
}

.gs-clear {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: none;
  background: rgba(255,255,255,0.07);
  border-radius: 50%;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0;
  transition: background 0.15s, color 0.15s;
}
.gs-clear:hover { background: rgba(255,255,255,0.13); color: var(--text-primary); }

/* ── Dropdown ── */
.gs-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  background: #101526;
  border: 1px solid #2D3B54;
  border-radius: 10px;
  box-shadow: 0 20px 48px rgba(0,0,0,0.55), 0 4px 12px rgba(0,0,0,0.3);
  z-index: 9999;
  overflow: hidden;
  max-height: 420px;
  overflow-y: auto;
}

.gs-state {
  padding: 16px 14px;
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
}

.gs-section { padding: 6px 0; }
.gs-section + .gs-section { border-top: 1px solid #263248; }

.gs-section-label {
  padding: 8px 14px 4px;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.gs-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 14px;
  background: none;
  border: none;
  cursor: pointer;
  text-align: left;
  transition: background 0.1s;
  min-width: 0;
}
.gs-row:hover, .gs-row.active { background: #1B2740; }

.gs-row-icon { color: var(--text-muted); flex-shrink: 0; }
.gs-row-main { font-size: 12.5px; font-weight: 500; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-shrink: 0; }
.gs-row-sub  { font-size: 11.5px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
.gs-row-id   { font-size: 10.5px; color: var(--text-muted); opacity: 0.55; white-space: nowrap; flex-shrink: 0; font-family: 'JetBrains Mono', monospace; }
</style>
