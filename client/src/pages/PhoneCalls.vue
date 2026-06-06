<template>
  <div>
    <div class="page-header">
      <h2>Phone Calls</h2>
      <p>Phone call history — {{ total.toLocaleString() }} total</p>
    </div>

    <div class="page-body">
      <div class="veh-controls">
        <div class="veh-search-wrap">
          <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="veh-search" v-model="search" placeholder="Search caller or callee number…" @input="onSearch" />
        </div>
      </div>

      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!rows.length" class="inv-empty">No calls found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:220px">CALLER</th>
                  <th style="width:32px"></th>
                  <th style="width:220px">CALLEE</th>
                  <th style="width:90px">DURATION</th>
                  <th style="width:100px">STATUS</th>
                  <th style="width:150px">TIMESTAMP</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.id" class="inv-row">
                  <td>
                    <div class="call-party">
                      <span v-if="row.caller_name" class="call-name">{{ row.caller_name }}</span>
                      <span class="mono call-num" :class="{ 'call-num-only': !row.caller_name }">
                        {{ row.hide_caller_id ? '🔒 Hidden' : (row.caller || '—') }}
                      </span>
                    </div>
                  </td>
                  <td class="call-arrow-cell">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" :class="row.answered ? 'arrow-answered' : 'arrow-missed'">
                      <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                    </svg>
                  </td>
                  <td>
                    <div class="call-party">
                      <span v-if="row.callee_name" class="call-name">{{ row.callee_name }}</span>
                      <span class="mono call-num" :class="{ 'call-num-only': !row.callee_name }">{{ row.callee || '—' }}</span>
                    </div>
                  </td>
                  <td class="mono call-duration">{{ formatDuration(row.duration) }}</td>
                  <td>
                    <span v-if="row.answered" class="badge badge-gray" style="font-size:10px">Answered</span>
                    <span v-else class="badge badge-gray" style="font-size:10px">Missed</span>
                  </td>
                  <td class="call-ts">{{ row.timestamp ? new Date(row.timestamp).toLocaleString() : '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="veh-pagination">
            <span class="pag-info">{{ total.toLocaleString() }} call{{ total !== 1 ? 's' : '' }}</span>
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
import axios from 'axios'

const rows    = ref([])
const total   = ref(0)
const loading = ref(true)
const search  = ref('')
const page    = ref(1)
const limit   = 50

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return '—'
  const s = parseInt(seconds) || 0
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/phone-calls', {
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

onMounted(load)
</script>

<style scoped>
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.mono { font-family: 'JetBrains Mono', monospace; }

.call-party { display: flex; flex-direction: column; gap: 2px; }
.call-name  { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.call-num   { font-size: 11px; color: var(--text-muted); }
.call-num-only { font-size: 13px; color: var(--text-secondary); }

.call-arrow-cell { padding: 0 4px; text-align: center; }
.arrow-answered { color: var(--text-secondary); }
.arrow-missed   { color: var(--text-muted); opacity: 0.4; }

.call-duration { font-size: 12px; color: var(--text-secondary); }
.call-ts { font-size: 11px; color: var(--text-muted); }
</style>

