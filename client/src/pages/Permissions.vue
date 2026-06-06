<template>
  <div>
    <div class="page-header">
      <h2>Permissions &amp; Roles</h2>
      <p>Configure page access and capabilities per role. Owner and Management are locked top-level roles.</p>
    </div>

    <div class="page-body">
      <div v-if="loadError" class="pm-error">{{ loadError }}</div>

      <template v-else-if="perms">
        <!-- Controls -->
        <div class="pm-controls">
          <span class="pm-hint">{{ roles.length }} role{{ roles.length !== 1 ? 's' : '' }} configured</span>
          <div style="display:flex;gap:8px">
            <button class="pm-new-btn" @click="newGroupOpen = true" v-html="plusIcon + ' New Group'" />
            <button class="pm-save-btn" :disabled="saving" @click="save">
              {{ saving ? 'Saving…' : 'Save Changes' }}
            </button>
          </div>
        </div>

        <!-- Role chips -->
        <div class="pm-chips">
          <div v-for="r in roles" :key="r.key" class="pm-chip-wrap">
            <button
              class="pm-chip"
              :class="{ active: selectedRole === r.key, locked: r.locked }"
              :style="selectedRole === r.key ? { color: r.color, borderColor: r.color + '50' } : {}"
              @click="selectedRole = r.key"
            >
              <span class="pm-chip-dot" :style="{ background: r.color }" />
              <span v-if="r.locked" class="pm-lock-icon" v-html="lockIcon" />
              {{ r.label }}
            </button>
            <button
              v-if="!r.locked"
              class="pm-chip-del"
              :class="{ visible: selectedRole === r.key }"
              title="Delete group"
              @click.stop="deleteGroup(r.key)"
            >×</button>
          </div>
        </div>

        <!-- Locked notice -->
        <div v-if="selectedRoleDef?.locked" class="sec-card pm-admin-notice">
          <span class="pm-lock-icon pm-lock-lg" v-html="lockIcon" />
          <div style="flex:1">
            <div class="pm-admin-title">{{ selectedRoleDef.label }} is locked</div>
            <div class="pm-admin-sub">This is a locked system role — always has full access to all pages and all actions.</div>
            <div class="pm-admin-badges">
              <span v-for="p in ALL_PAGES" :key="p" class="pm-page-badge active">{{ pageLabel(p) }}</span>
            </div>
          </div>
        </div>

        <!-- Editable role config -->
        <div v-else-if="draft" class="pm-edit-layout">
          <!-- Page access -->
          <div class="sec-card pm-section">
            <div class="pm-section-header">
              <span class="pm-section-title">Page Access</span>
              <span class="pm-section-sub">{{ draft.pages.length }} / {{ ALL_PAGES.length }} pages enabled</span>
            </div>
            <div class="pm-page-grid">
              <div
                v-for="p in ALL_PAGES" :key="p"
                class="pm-page-row"
                :class="{ 'pm-page-on': draft.pages.includes(p) }"
                @click="togglePage(p)"
              >
                <div class="pm-page-info">
                  <span class="pm-page-name">{{ pageLabel(p) }}</span>
                  <span class="pm-page-path">/{{ p }}</span>
                </div>
                <div class="pm-toggle" :class="{ on: draft.pages.includes(p) }">
                  <div class="pm-toggle-knob" />
                </div>
              </div>
            </div>
            <div class="pm-presets">
              <span class="pm-presets-label">Presets:</span>
              <button class="pm-preset-btn" @click="applyPreset('full')">Full Access</button>
              <button class="pm-preset-btn" @click="applyPreset('dbonly')">DB Only</button>
              <button class="pm-preset-btn pm-preset-danger" @click="applyPreset('none')">None</button>
            </div>
          </div>

          <!-- Capabilities & Name -->
          <div class="sec-card pm-section">
            <div class="pm-section-header">
              <span class="pm-section-title">Capabilities</span>
              <span class="pm-section-sub">What {{ selectedRoleLabel }} users can do</span>
            </div>
            <div class="pm-caps-list">
              <!-- Group name (all non-locked roles) -->
              <div class="pm-cap-row pm-name-row">
                <div class="pm-cap-info">
                  <div class="pm-cap-name">Group Name</div>
                  <div class="pm-cap-desc">Display name shown across the panel</div>
                </div>
                <input v-model="draft.label" class="pm-name-input" type="text" placeholder="e.g. Moderator" />
              </div>
              <!-- Role color -->
              <div class="pm-cap-row pm-name-row">
                <div class="pm-cap-info">
                  <div class="pm-cap-name">Role Color</div>
                  <div class="pm-cap-desc">Badge color used across the panel</div>
                </div>
                <div class="pm-color-wrap">
                  <input
                    type="color"
                    :value="draft.color || defaultColor(selectedRole)"
                    @input="draft.color = $event.target.value"
                    class="pm-color-input"
                  />
                  <span class="pm-color-hex">{{ draft.color || defaultColor(selectedRole) }}</span>
                </div>
              </div>
              <!-- Display order -->
              <div class="pm-cap-row pm-name-row">
                <div class="pm-cap-info">
                  <div class="pm-cap-name">Display Order</div>
                  <div class="pm-cap-desc">Sort position in role lists — lower numbers appear first</div>
                </div>
                <input
                  type="number"
                  :value="draft.order ?? 10"
                  @input="draft.order = Number($event.target.value)"
                  class="pm-name-input"
                  style="width:80px;text-align:center"
                  min="0" max="999"
                />
              </div>
              <div class="pm-cap-row" @click="draft.canEdit = !draft.canEdit">
                <div class="pm-cap-info">
                  <div class="pm-cap-name">Can Edit Records</div>
                  <div class="pm-cap-desc">Modify player data, vehicles, inventory, jobs, billing, housing</div>
                </div>
                <div class="pm-toggle" :class="{ on: draft.canEdit }"><div class="pm-toggle-knob" /></div>
              </div>
              <div class="pm-cap-row" @click="draft.canDelete = !draft.canDelete">
                <div class="pm-cap-info">
                  <div class="pm-cap-name">Can Delete Records</div>
                  <div class="pm-cap-desc">Delete vehicles, inventory items, billing records, flagged players</div>
                </div>
                <div class="pm-toggle" :class="{ on: draft.canDelete }"><div class="pm-toggle-knob" /></div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="saveMsg" class="pm-save-msg" :class="{ 'pm-save-err': saveErr }">{{ saveMsg }}</div>
      </template>

      <div v-else class="pm-loading">Loading permissions…</div>
    </div>

    <!-- Create Group modal -->
    <div v-if="newGroupOpen" class="modal-overlay" @click.self="newGroupOpen = false">
      <div class="modal" style="max-width:420px">
        <div class="modal-header">
          <h3>New Group</h3>
          <button class="modal-close" @click="newGroupOpen = false">×</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>Group Name</label>
            <input
              v-model="newGroupLabel"
              type="text"
              placeholder="e.g. Moderator"
              ref="newGroupInput"
              @keydown.enter="createGroup"
            />
          </div>
          <div class="form-group">
            <label>Key <span class="pm-key-hint">(auto-generated, used internally)</span></label>
            <input :value="newGroupKey" type="text" class="pm-key-preview" readonly />
          </div>
          <div class="form-group">
            <label>Role Color</label>
            <div class="pm-color-wrap">
              <input type="color" v-model="newGroupColor" class="pm-color-input" />
              <span class="pm-color-hex">{{ newGroupColor }}</span>
            </div>
          </div>
          <div class="form-group">
            <label>Display Order <span class="pm-key-hint">(lower = appears first in lists)</span></label>
            <input type="number" v-model.number="newGroupOrder" min="0" max="999" style="width:100%" />
          </div>
          <div v-if="newGroupError" class="pm-new-error">{{ newGroupError }}</div>
          <div class="pm-new-presets-label">Start with preset:</div>
          <div class="pm-new-presets">
            <button
              v-for="p in NEW_PRESETS" :key="p.key"
              class="pm-new-preset"
              :class="{ active: newGroupPreset === p.key }"
              @click="newGroupPreset = p.key"
            >{{ p.label }}</button>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="newGroupOpen = false">Cancel</button>
          <button class="btn btn-primary" :disabled="!newGroupKey" @click="createGroup">Create Group</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import axios from 'axios'

const perms     = ref(null)
const loading   = ref(false)
const loadError = ref('')
const saving    = ref(false)
const saveMsg   = ref('')
const saveErr   = ref(false)
const selectedRole = ref('owner')

const newGroupOpen   = ref(false)
const newGroupLabel  = ref('')
const newGroupColor  = ref('#8b5cf6')
const newGroupOrder  = ref(10)
const newGroupPreset = ref('dbonly')
const newGroupError  = ref('')
const newGroupInput  = ref(null)

watch(newGroupOpen, v => {
  if (v) {
    newGroupLabel.value = ''; newGroupError.value = ''
    newGroupColor.value = '#8b5cf6'; newGroupOrder.value = 10
    nextTick(() => newGroupInput.value?.focus())
  }
})

const ALL_PAGES = [
  'players','flagged','vehicles','vehicle-catalog','phones','inventory','jobs','housing','billing',
  'content-audit','staff','permissions','notifications','logs','sql-browser',
]
const DB_PAGES = ['players','flagged','vehicles','vehicle-catalog','phones','inventory','jobs','housing','billing']
const PAGE_LABELS = {
  players: 'Players', flagged: 'Flagged Players', vehicles: 'Owned Vehicles',
  'vehicle-catalog': 'Vehicles', phones: 'Phones',
  inventory: 'Inventory', jobs: 'Jobs', housing: 'Housing', billing: 'Billing',
  'content-audit': 'Content Audit',
  staff: 'Account Management', permissions: 'Permissions',
  notifications: 'Notifications', logs: 'Audit Logs', 'sql-browser': 'SQL Browser',
}
const PRESETS = { full: ALL_PAGES, dbonly: DB_PAGES, none: [] }
const NEW_PRESETS = [
  { key: 'full',   label: 'Full Access' },
  { key: 'dbonly', label: 'DB Only' },
  { key: 'none',   label: 'No Access' },
]
const BUILTIN_KEYS = ['owner']
const BUILTIN_ORDER = { owner: 0, management: 1, admin: 2 }

function pageLabel(p) { return PAGE_LABELS[p] || p }

function defaultColor(key) {
  if (key === 'owner')      return '#2596be'
  if (key === 'management') return '#dc2626'
  if (key === 'admin')      return '#ec4899'
  if (key === 'viewer')     return '#9ca3af'
  return '#8b5cf6'
}

// Sorted by locked-first, then numeric order field, then label
const roles = computed(() => {
  if (!perms.value) return []
  return Object.entries(perms.value)
    .map(([key, val]) => ({
      key,
      label: val.label || key,
      locked: !!val.locked,
      color: val.color || defaultColor(key),
      order: val.order ?? (BUILTIN_ORDER[key] ?? 99),
    }))
    .sort((a, b) => {
      if (a.locked !== b.locked) return b.locked - a.locked
      if (a.order !== b.order) return a.order - b.order
      return a.label.localeCompare(b.label)
    })
})

const selectedRoleDef   = computed(() => roles.value.find(r => r.key === selectedRole.value))
const selectedRoleLabel = computed(() => selectedRoleDef.value?.label || selectedRole.value)

const draft = computed(() => {
  if (!perms.value || selectedRoleDef.value?.locked) return null
  return perms.value[selectedRole.value]
})

function togglePage(p) {
  const pages = draft.value.pages
  const i = pages.indexOf(p)
  if (i === -1) pages.push(p)
  else pages.splice(i, 1)
}

function applyPreset(key) {
  draft.value.pages = [...(PRESETS[key] || [])]
}

// Computed key from label
const newGroupKey = computed(() =>
  newGroupLabel.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
)

function createGroup() {
  const key = newGroupKey.value
  newGroupError.value = ''
  if (!key) { newGroupError.value = 'Enter a group name.'; return }
  if (perms.value[key]) { newGroupError.value = `A group with key "${key}" already exists.`; return }
  const pages = [...(PRESETS[newGroupPreset.value] || DB_PAGES)]
  perms.value[key] = {
    label: newGroupLabel.value.trim(),
    locked: false,
    pages,
    canEdit: newGroupPreset.value === 'full',
    canDelete: false,
    color: newGroupColor.value,
    order: newGroupOrder.value,
  }
  selectedRole.value = key
  newGroupOpen.value = false
}

function deleteGroup(key) {
  const role = perms.value[key]
  if (!role || role.locked) return
  const name = role.label || key
  if (!confirm(`Delete the "${name}" group? Staff assigned to this role will lose their access.`)) return
  if (selectedRole.value === key) {
    selectedRole.value = roles.value.find(r => r.key !== key)?.key || 'owner'
  }
  delete perms.value[key]
}

async function load() {
  loading.value = true; loadError.value = ''
  try {
    const { data } = await axios.get('/api/permissions')
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Unexpected response — the server may need to be restarted.')
    }
    perms.value = data
  } catch (e) {
    loadError.value = e.response?.data?.error || e.message
  } finally {
    loading.value = false
  }
}

async function save() {
  saving.value = true; saveMsg.value = ''; saveErr.value = false
  try {
    await axios.put('/api/permissions', perms.value)
    saveMsg.value = 'Permissions saved.'
  } catch (e) {
    saveErr.value = true
    saveMsg.value = e.response?.data?.error || e.message
  } finally {
    saving.value = false
    setTimeout(() => { saveMsg.value = '' }, 3000)
  }
}

const lockIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`
const plusIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`

onMounted(load)
</script>

<style scoped>
.pm-error { color: var(--red); background: rgba(239,68,68,.08); border: 1px solid rgba(239,68,68,.2); border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; font-size: 13px; }
.pm-loading { color: var(--text-muted); font-size: 13px; padding: 24px 0; }

.pm-controls { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; gap: 12px; flex-wrap: wrap; }
.pm-hint { font-size: 12px; color: var(--text-muted); }

.pm-save-btn {
  padding: 7px 18px; border-radius: 8px; font-size: 13px; font-weight: 600;
  background: var(--accent); color: #fff; border: none; cursor: pointer; transition: opacity .15s;
}
.pm-save-btn:disabled { opacity: .5; cursor: default; }
.pm-new-btn {
  display: flex; align-items: center;
  padding: 7px 14px; border-radius: 8px; font-size: 13px; font-weight: 600;
  background: rgba(255,255,255,.08); border: 1px solid var(--border-light);
  color: var(--text-muted); cursor: pointer; transition: all .15s;
}
.pm-new-btn:hover { background: rgba(255,255,255,.13); color: #fff; }

/* Chips row */
.pm-chips { display: flex; gap: 6px; margin-bottom: 16px; flex-wrap: wrap; align-items: center; }
.pm-chip-wrap { display: flex; align-items: center; position: relative; }
.pm-chip {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 14px; border-radius: 20px; font-size: 12.5px; font-weight: 600;
  background: var(--bg-elevated); border: 1px solid var(--border-light);
  color: var(--text-muted); cursor: pointer; transition: all .15s;
}
.pm-chip.active { background: rgba(255,255,255,.12); color: #fff; border-color: var(--accent); }
.pm-chip.locked { cursor: default; }
.pm-chip-del {
  width: 18px; height: 18px; border-radius: 50%; border: none; cursor: pointer;
  background: rgba(239,68,68,.15); color: #ef4444; font-size: 13px; line-height: 1;
  display: flex; align-items: center; justify-content: center;
  margin-left: -8px; opacity: 0; transition: opacity .15s;
  position: relative; z-index: 1;
}
.pm-chip-wrap:hover .pm-chip-del,
.pm-chip-del.visible { opacity: 1; }
.pm-chip-del:hover { background: rgba(239,68,68,.3); }

.pm-chip-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.pm-color-wrap { display: flex; align-items: center; gap: 8px; }
.pm-color-input { width: 38px; height: 30px; border: 1px solid var(--border-light); border-radius: 6px; padding: 2px; background: var(--bg-base); cursor: pointer; }
.pm-color-hex { font-size: 12px; color: var(--text-muted); font-family: monospace; }
.pm-lock-icon { display: flex; align-items: center; opacity: .6; }
.pm-lock-lg { opacity: .4; flex-shrink: 0; }
.pm-lock-lg svg { width: 22px; height: 22px; }

/* Locked notice */
.sec-card { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 12px; }
.pm-admin-notice { display: flex; align-items: flex-start; gap: 16px; padding: 20px; }
.pm-admin-title { font-weight: 700; font-size: 14px; color: #fff; margin-bottom: 4px; }
.pm-admin-sub { font-size: 12.5px; color: var(--text-muted); }
.pm-admin-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.pm-page-badge { font-size: 11px; padding: 2px 8px; border-radius: 10px; background: var(--bg-elevated); color: var(--text-muted); }
.pm-page-badge.active { background: rgba(59,130,246,0.12); color: #60A5FA; }

/* Edit layout */
.pm-edit-layout { display: flex; flex-direction: column; gap: 16px; }
.pm-section { padding: 20px; }
.pm-section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.pm-section-title { font-size: 14px; font-weight: 700; color: #fff; }
.pm-section-sub { font-size: 12px; color: var(--text-muted); }

.pm-page-grid { display: flex; flex-direction: column; gap: 2px; }
.pm-page-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 12px; border-radius: 8px; cursor: pointer;
  border: 1px solid transparent; transition: background .12s;
}
.pm-page-row:hover { background: var(--bg-hover); }
.pm-page-on { background: rgba(59,130,246,0.06); border-color: rgba(59,130,246,0.18) !important; }
.pm-page-info { display: flex; align-items: center; gap: 10px; }
.pm-page-name { font-size: 13.5px; color: #fff; font-weight: 500; }
.pm-page-path { font-size: 11px; color: var(--text-muted); font-family: monospace; }

.pm-toggle { width: 40px; height: 22px; border-radius: 11px; background: rgba(255,255,255,.12); position: relative; transition: background .2s; flex-shrink: 0; }
.pm-toggle.on { background: #3B82F6; }
.pm-toggle-knob { position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 1px 3px rgba(0,0,0,.3); }
.pm-toggle.on .pm-toggle-knob { transform: translateX(18px); }

.pm-presets { display: flex; align-items: center; gap: 8px; margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--border-light); }
.pm-presets-label { font-size: 11.5px; color: var(--text-muted); margin-right: 4px; }
.pm-preset-btn { padding: 4px 12px; border-radius: 6px; font-size: 11.5px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; transition: all .12s; }
.pm-preset-btn:hover { background: var(--bg-hover); color: #fff; }
.pm-preset-danger { color: rgba(239,68,68,.8); }
.pm-preset-danger:hover { background: rgba(239,68,68,.1); border-color: rgba(239,68,68,.3); color: #ef4444; }

.pm-caps-list { display: flex; flex-direction: column; gap: 2px; }
.pm-cap-row { display: flex; align-items: center; justify-content: space-between; padding: 12px; border-radius: 8px; cursor: pointer; }
.pm-cap-row:hover { background: var(--bg-hover); }
.pm-name-row { cursor: default; }
.pm-name-row:hover { background: none; }
.pm-cap-name { font-size: 13.5px; color: #fff; font-weight: 500; margin-bottom: 2px; }
.pm-cap-desc { font-size: 12px; color: var(--text-muted); }
.pm-name-input { background: var(--bg-base); border: 1px solid var(--border-light); color: #fff; padding: 6px 10px; border-radius: 8px; font-size: 13px; width: 180px; }
.pm-name-input:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }

.pm-save-msg { margin-top: 12px; padding: 10px 16px; border-radius: 8px; font-size: 13px; background: var(--bg-elevated); color: var(--text-secondary); border: 1px solid var(--border); }
.pm-save-err { background: rgba(239,68,68,.08); color: #ef4444; border-color: rgba(239,68,68,.2); }

/* New group modal extras */
.pm-key-hint { font-size: 11px; color: var(--text-muted); font-weight: 400; margin-left: 4px; }
.pm-key-preview { font-family: monospace; font-size: 12.5px; background: var(--bg-base); opacity: .7; }
.pm-new-error { color: #ef4444; font-size: 12.5px; margin-top: -4px; margin-bottom: 8px; }
.pm-new-presets-label { font-size: 11.5px; color: var(--text-muted); margin-bottom: 8px; }
.pm-new-presets { display: flex; gap: 8px; }
.pm-new-preset { padding: 6px 14px; border-radius: 8px; font-size: 12.5px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; transition: all .12s; }
.pm-new-preset:hover { background: var(--bg-hover); color: #fff; }
.pm-new-preset.active { background: var(--bg-active); color: #fff; border-color: var(--border-strong); }
</style>

