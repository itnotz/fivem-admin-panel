<template>
  <div>
    <div class="page-header">
      <h2>Addon Account Data</h2>
      <p>Job addon accounts — {{ total.toLocaleString() }} total</p>
    </div>

    <div class="page-body">

      <div class="veh-controls">
        <div class="veh-search-wrap">
          <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="veh-search" v-model="search" placeholder="Search account, owner…" @input="onSearch" />
        </div>
      </div>

      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!rows.length" class="inv-empty">No records found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ACCOUNT</th>
                  <th>OWNER</th>
                  <th>BALANCE</th>
                  <th>ID</th>
                  <th v-if="canEdit" class="col-actions-hd"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.id" class="inv-row" :class="{ editing: editing?.id === row.id }">
                  <template v-if="editing?.id === row.id">
                    <td><input v-model="editing.account_name" class="inline-edit mono" placeholder="account_name" /></td>
                    <td><input v-model="editing.owner" class="inline-edit mono" placeholder="owner identifier" /></td>
                    <td><input v-model.number="editing.money" class="inline-edit" type="number" min="0" placeholder="0" /></td>
                    <td></td>
                    <td class="act-cell">
                      <button class="row-save-btn" @click="saveEdit" :disabled="saving">Save</button>
                      <button class="row-act-icon" @click="editing = null" title="Cancel">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </td>
                  </template>
                  <template v-else>
                    <td class="mono addon-account">{{ row.account_name }}</td>
                    <td>
                      <span v-if="row.owner" class="player-link" @click="router.push(`/players/${encodeURIComponent(row.owner)}`)">
                        {{ row.owner_name || row.owner }}
                      </span>
                      <span v-else class="cell-null">—</span>
                    </td>
                    <td class="addon-balance">${{ Number(row.money).toLocaleString() }}</td>
                    <td class="mono" style="font-size:11px;color:var(--text-muted)">{{ row.id }}</td>
                    <td v-if="canEdit" class="act-cell">
                      <button class="row-act-icon" @click="startEdit(row)" title="Edit">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                    </td>
                  </template>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="veh-pagination">
            <span class="pag-info">{{ total.toLocaleString() }} record{{ total !== 1 ? 's' : '' }}</span>
            <div class="pag-btns">
              <button class="pag-btn" :disabled="page <= 1" @click="page--; load()">‹ Prev</button>
              <span class="pag-page">{{ page }} / {{ totalPages }}</span>
              <button class="pag-btn" :disabled="page >= totalPages" @click="page++; load()">Next ›</button>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
import { usePerms } from '../context/usePerms.js'

const router = useRouter()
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
    const { data } = await axios.get('/api/addon-accounts', {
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

const editing = ref(null)

function startEdit(row) {
  editing.value = { id: row.id, account_name: row.account_name, money: row.money, owner: row.owner || '' }
}

async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  try {
    await axios.put(`/api/addon-accounts/${editing.value.id}`, {
      account_name: editing.value.account_name,
      money:        editing.value.money,
      owner:        editing.value.owner,
    })
    const idx = rows.value.findIndex(r => r.id === editing.value.id)
    if (idx >= 0) rows.value[idx] = { ...rows.value[idx], ...editing.value }
    editing.value = null
  } catch (e) {
    alert(e.response?.data?.error || 'Save failed')
  }
  saving.value = false
}

onMounted(load)
</script>

<style scoped>
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.inv-row.editing td { background: var(--bg-elevated); }
.col-actions-hd { width: 60px; }
.mono { font-family: 'JetBrains Mono', monospace; }
.cell-null { color: var(--text-muted); font-style: italic; font-size: 11px; }
.addon-account { font-weight: 600; color: var(--text-primary); font-size: 12.5px; }
.addon-balance { font-weight: 600; color: var(--text-primary); }
</style>

