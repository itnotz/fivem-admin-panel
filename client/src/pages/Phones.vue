<template>
  <div>
    <div class="page-header">
      <h2>Phones</h2>
      <p>All registered phones — {{ total.toLocaleString() }} total</p>
    </div>

    <div class="page-body">

      <!-- Controls -->
      <div class="veh-controls">
        <div class="veh-search-wrap">
          <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="veh-search" v-model="search" placeholder="Search number, name, owner…" @input="onSearch" />
        </div>
      </div>

      <!-- Table -->
      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!rows.length" class="inv-empty">No phones found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PHONE NUMBER</th>
                  <th>NAME</th>
                  <th>OWNER</th>
                  <th>SOCIAL PROFILES</th>
                  <th>STATUS</th>
                  <th>LAST SEEN</th>
                  <th>ID</th>
                  <th v-if="canEdit" class="col-actions-hd"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="ph in rows" :key="ph.id" class="inv-row" :class="{ editing: editing?.id === ph.id }">
                  <template v-if="editing?.id === ph.id">
                    <td><input v-model="editing.phone_number" class="inline-edit mono" placeholder="555-0100" /></td>
                    <td><input v-model="editing.name" class="inline-edit" placeholder="Name" /></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td class="act-cell">
                      <button class="row-save-btn" @click="saveEdit" :disabled="saving">Save</button>
                      <button class="row-act-icon" @click="editing = null" title="Cancel">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </td>
                  </template>
                  <template v-else>
                    <td><span class="phone-num">{{ ph.phone_number }}</span></td>
                    <td>{{ ph.name || '—' }}</td>
                    <td>
                      <span v-if="ph.owner_id" class="player-link" @click="router.push(`/players/${encodeURIComponent(ph.owner_id)}`)">
                        {{ ph.owner_name || ph.owner_id }}
                      </span>
                      <span v-else class="cell-null">—</span>
                    </td>
                    <td>
                      <div class="social-list">
                        <span v-if="ph.twitter_username" class="social-pill social-tw" title="Birdy">🐦 {{ ph.twitter_username }}<span v-if="ph.twitter_verified" class="verified-dot"> ✓</span></span>
                        <span v-if="ph.ig_username"      class="social-pill social-ig" title="Instapic">📷 {{ ph.ig_username }}<span v-if="ph.ig_verified" class="verified-dot"> ✓</span></span>
                        <span v-if="ph.dc_username"      class="social-pill social-dc" title="Darkchat">💬 {{ ph.dc_username }}</span>
                        <span v-if="!ph.twitter_username && !ph.ig_username && !ph.dc_username" class="cell-null">—</span>
                      </div>
                    </td>
                    <td>
                      <div style="display:flex;gap:4px;flex-wrap:wrap">
                        <span v-if="ph.is_setup"  class="badge badge-gray" style="font-size:10px">Setup</span>
                        <span v-else              class="badge badge-gray"  style="font-size:10px">Not Setup</span>
                        <span v-if="ph.assigned"  class="badge badge-gray" style="font-size:10px">Assigned</span>
                      </div>
                    </td>
                    <td class="veh-accessed">{{ ph.last_seen ? new Date(ph.last_seen).toLocaleString() : '—' }}</td>
                    <td class="mono" style="font-size:11px;color:var(--text-muted)">{{ ph.id }}</td>
                    <td v-if="canEdit" class="act-cell">
                      <button class="row-act-icon" @click="startEdit(ph)" title="Edit">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="row-act-icon danger" @click="deleteTarget = ph" title="Delete">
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
            <span class="pag-info">{{ total.toLocaleString() }} phone{{ total !== 1 ? 's' : '' }}</span>
            <div class="pag-btns">
              <button class="pag-btn" :disabled="page <= 1" @click="page--; load()">‹ Prev</button>
              <span class="pag-page">{{ page }} / {{ totalPages }}</span>
              <button class="pag-btn" :disabled="page >= totalPages" @click="page++; load()">Next ›</button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Delete Confirm Modal -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Phone</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete phone <strong>{{ deleteTarget.phone_number }}</strong><span v-if="deleteTarget.owner_name"> ({{ deleteTarget.owner_name }})</span>? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="saving" @click="confirmDelete">{{ saving ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'
import { usePerms } from '../context/usePerms.js'

const router = useRouter()
const route  = useRoute()

const { canEdit } = usePerms()

const rows    = ref([])
const total   = ref(0)
const loading = ref(true)
const search  = ref('')
const page    = ref(1)
const limit   = 50
const saving  = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/phones', {
      params: { search: search.value, page: page.value, limit }
    })
    rows.value  = data.rows
    total.value = data.total
  } catch {}
  loading.value = false
}

let searchTimer = null
function onSearch() {
  page.value = 1
  clearTimeout(searchTimer)
  searchTimer = setTimeout(load, 300)
}

// ── Edit ──────────────────────────────────────────────────────────────
const editing = ref(null)

function startEdit(ph) {
  editing.value = { id: ph.id, phone_number: ph.phone_number, name: ph.name || '' }
}

async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  try {
    await axios.put(`/api/phones/${editing.value.id}`, {
      phone_number: editing.value.phone_number,
      name: editing.value.name
    })
    const idx = rows.value.findIndex(r => r.id === editing.value.id)
    if (idx >= 0) rows.value[idx] = { ...rows.value[idx], ...editing.value }
    editing.value = null
  } catch {}
  saving.value = false
}

// ── Delete ────────────────────────────────────────────────────────────
const deleteTarget = ref(null)

async function confirmDelete() {
  if (!deleteTarget.value) return
  saving.value = true
  try {
    await axios.delete(`/api/phones/${deleteTarget.value.id}`)
    rows.value = rows.value.filter(r => r.id !== deleteTarget.value.id)
    total.value--
    deleteTarget.value = null
  } catch {}
  saving.value = false
}

onMounted(() => {
  if (route.query.search) search.value = String(route.query.search)
  load()
})
</script>

<style scoped>
/* Page-specific only — shared classes now live in style.css */
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.inv-row.editing td { background: var(--bg-elevated); }
.col-actions-hd { width: 80px; }
.phone-num { font-family: 'JetBrains Mono', monospace; font-weight: 600; color: var(--text-primary); }
.mono { font-family: 'JetBrains Mono', monospace; }
.cell-null { color: var(--text-muted); font-style: italic; font-size: 11px; }
.social-list { display: flex; flex-direction: column; gap: 3px; }
.social-pill { font-size: 11px; color: var(--text-secondary); white-space: nowrap; }
.verified-dot { color: var(--text-muted); font-size: 10px; }
</style>

