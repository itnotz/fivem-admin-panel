<template>
  <div>
    <div class="page-header">
      <h2>Birdy Accounts</h2>
      <p>Phone Twitter accounts — {{ total.toLocaleString() }} total</p>
    </div>

    <div class="page-body">
      <div class="veh-controls">
        <div class="veh-search-wrap">
          <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="veh-search" v-model="search" placeholder="Search username, display name, phone…" @input="onSearch" />
        </div>
      </div>

      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!rows.length" class="inv-empty">No accounts found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>USERNAME</th>
                  <th>DISPLAY NAME</th>
                  <th>PHONE</th>
                  <th>FOLLOWERS</th>
                  <th>FOLLOWING</th>
                  <th>VERIFIED</th>
                  <th>JOINED</th>
                  <th v-if="canEdit" class="col-actions-hd"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.username" class="inv-row" :class="{ editing: editing?.orig === row.username }">
                  <template v-if="editing?.orig === row.username">
                    <td><input v-model="editing.username"        class="inline-edit mono" placeholder="username" /></td>
                    <td><input v-model="editing.display_name"    class="inline-edit" placeholder="Display name" /></td>
                    <td><input v-model="editing.phone_number"    class="inline-edit mono" placeholder="phone" /></td>
                    <td><input v-model.number="editing.follower_count"  class="inline-edit" type="number" min="0" /></td>
                    <td><input v-model.number="editing.following_count" class="inline-edit" type="number" min="0" /></td>
                    <td>
                      <select v-model.number="editing.verified" class="inline-edit" style="width:auto">
                        <option :value="1">Yes</option>
                        <option :value="0">No</option>
                      </select>
                    </td>
                    <td></td>
                    <td class="act-cell">
                      <button class="row-save-btn" @click="saveEdit" :disabled="saving">Save</button>
                      <button class="row-act-icon" @click="editing = null" title="Cancel">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </td>
                  </template>
                  <template v-else>
                    <td class="mono soc-username">{{ row.username }}</td>
                    <td>{{ row.display_name || '—' }}</td>
                    <td>
                      <span v-if="row.phone_number" class="mono copy-phone" :class="{ copied: copiedPhone === row.username }" @click="copyPhone(row)" title="Click to copy">{{ copiedPhone === row.username ? '✓ copied' : row.phone_number }}</span>
                      <span v-else class="cell-null">—</span>
                    </td>
                    <td>{{ Number(row.follower_count).toLocaleString() }}</td>
                    <td>{{ Number(row.following_count).toLocaleString() }}</td>
                    <td><span v-if="row.verified" class="badge badge-gray" style="font-size:10px">✓ Verified</span><span v-else class="cell-null">—</span></td>
                    <td style="font-size:11px;color:var(--text-muted)">{{ row.date_joined ? new Date(row.date_joined).toLocaleDateString() : '—' }}</td>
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
            <span class="pag-info">{{ total.toLocaleString() }} account{{ total !== 1 ? 's' : '' }}</span>
            <div class="pag-btns">
              <button class="pag-btn" :disabled="page <= 1" @click="page--; load()">‹ Prev</button>
              <span class="pag-page">{{ page }} / {{ totalPages }}</span>
              <button class="pag-btn" :disabled="page >= totalPages" @click="page++; load()">Next ›</button>
            </div>
          </div>
        </template>
      </div>

      <!-- Tweets Section -->
      <div style="margin-top:24px">
        <div class="veh-controls">
          <div class="veh-search-wrap">
            <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input class="veh-search" v-model="tweetSearch" placeholder="Search username or tweet…" @input="onTweetSearch" />
          </div>
        </div>
        <div class="sec-card" style="padding:0">
          <div class="subsec-header">Tweets <span class="subsec-count">{{ tweetTotal.toLocaleString() }}</span></div>
          <div v-if="tweetLoading" class="loading"><div class="spinner"/>Loading…</div>
          <div v-else-if="!tweetRows.length" class="inv-empty">No tweets found.</div>
          <template v-else>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>USERNAME</th>
                    <th>TWEET</th>
                    <th style="width:70px">LIKES</th>
                    <th style="width:70px">REPLIES</th>
                    <th style="width:80px">RETWEETS</th>
                    <th style="width:140px">DATE</th>
                    <th v-if="canEdit" class="col-actions-hd"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in tweetRows" :key="row.id" class="inv-row" :class="{ editing: tweetEditing?.id === row.id }">
                    <template v-if="tweetEditing?.id === row.id">
                      <td class="mono soc-username">{{ row.username || '—' }}</td>
                      <td><input v-model="tweetEditing.content" class="inline-edit" placeholder="Tweet content" /></td>
                      <td><input v-model.number="tweetEditing.like_count"    class="inline-edit" type="number" min="0" style="width:64px" /></td>
                      <td><input v-model.number="tweetEditing.reply_count"   class="inline-edit" type="number" min="0" style="width:64px" /></td>
                      <td><input v-model.number="tweetEditing.retweet_count" class="inline-edit" type="number" min="0" style="width:64px" /></td>
                      <td></td>
                      <td class="act-cell">
                        <button class="row-save-btn" @click="saveTweetEdit" :disabled="tweetSaving">Save</button>
                        <button class="row-act-icon" @click="tweetEditing = null" title="Cancel">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </td>
                    </template>
                    <template v-else>
                      <td class="mono soc-username">{{ row.username || '—' }}</td>
                      <td style="font-size:13px;max-width:380px;word-break:break-word">{{ truncateTweet(row.content) }}</td>
                      <td style="font-size:12px">{{ Number(row.like_count || 0).toLocaleString() }}</td>
                      <td style="font-size:12px">{{ Number(row.reply_count || 0).toLocaleString() }}</td>
                      <td style="font-size:12px">{{ Number(row.retweet_count || 0).toLocaleString() }}</td>
                      <td style="font-size:11px;color:var(--text-muted)">{{ row.timestamp ? new Date(row.timestamp).toLocaleDateString() : '—' }}</td>
                      <td v-if="canEdit" class="act-cell">
                        <button class="row-act-icon" @click="tweetEditing = { id: row.id, content: row.content || '', like_count: row.like_count || 0, reply_count: row.reply_count || 0, retweet_count: row.retweet_count || 0 }" title="Edit">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button class="row-act-icon danger" @click="tweetDeleteTarget = row" title="Delete">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                        </button>
                      </td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="veh-pagination">
              <span class="pag-info">{{ tweetTotal.toLocaleString() }} tweet{{ tweetTotal !== 1 ? 's' : '' }}</span>
              <div class="pag-btns">
                <button class="pag-btn" :disabled="tweetPage <= 1" @click="tweetPage--; loadTweets()">‹ Prev</button>
                <span class="pag-page">{{ tweetPage }} / {{ tweetTotalPages }}</span>
                <button class="pag-btn" :disabled="tweetPage >= tweetTotalPages" @click="tweetPage++; loadTweets()">Next ›</button>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

  <!-- Tweet Toast -->
  <transition name="toast">
    <div v-if="tweetToast.show" class="toast" :class="'toast-' + tweetToast.type">{{ tweetToast.msg }}</div>
  </transition>

  <!-- Tweet Delete Modal -->
  <div v-if="tweetDeleteTarget" class="modal-overlay" @click.self="tweetDeleteTarget = null">
    <div class="modal" style="max-width:400px">
      <h3>Delete Tweet</h3>
      <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">Delete this tweet? This cannot be undone.</p>
      <div class="modal-footer">
        <button class="btn btn-ghost" @click="tweetDeleteTarget = null">Cancel</button>
        <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="tweetSaving" @click="confirmTweetDelete">{{ tweetSaving ? 'Deleting…' : 'Yes, delete' }}</button>
      </div>
    </div>
  </div>
</div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import axios from 'axios'
import { usePerms } from '../context/usePerms.js'

const route = useRoute()
const { canEdit } = usePerms()

const rows    = ref([])
const total   = ref(0)
const loading = ref(true)
const search  = ref('')
const page    = ref(1)
const limit   = 50
const saving  = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

const tweetRows       = ref([])
const tweetTotal      = ref(0)
const tweetLoading    = ref(true)
const tweetSearch     = ref('')
const tweetPage       = ref(1)
const tweetEditing    = ref(null)
const tweetDeleteTarget = ref(null)
const tweetSaving     = ref(false)
const tweetTotalPages = computed(() => Math.max(1, Math.ceil(tweetTotal.value / limit)))

const tweetToast = ref({ show: false, msg: '', type: 'success' })
let tweetToastTimer = null
function showTweetToast(msg, type = 'success') {
  clearTimeout(tweetToastTimer)
  tweetToast.value = { show: true, msg, type }
  tweetToastTimer = setTimeout(() => { tweetToast.value.show = false }, 3000)
}

function truncateTweet(v) {
  if (!v) return '—'
  return v.length > 120 ? v.slice(0, 118) + '…' : v
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/phone-twitter', {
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

const copiedPhone = ref(null)
function copyPhone(row) {
  navigator.clipboard.writeText(row.phone_number)
  copiedPhone.value = row.username
  setTimeout(() => { copiedPhone.value = null }, 1500)
}

const editing = ref(null)

function startEdit(row) {
  editing.value = {
    orig: row.username,
    username: row.username, display_name: row.display_name || '',
    phone_number: row.phone_number || '', follower_count: row.follower_count,
    following_count: row.following_count, verified: row.verified ? 1 : 0,
  }
}

async function saveEdit() {
  if (!editing.value) return
  saving.value = true
  try {
    await axios.put(`/api/phone-twitter/${encodeURIComponent(editing.value.orig)}`, editing.value)
    const idx = rows.value.findIndex(r => r.username === editing.value.orig)
    if (idx >= 0) rows.value[idx] = { ...rows.value[idx], ...editing.value, username: editing.value.username }
    editing.value = null
  } catch (e) {
    alert(e.response?.data?.error || 'Save failed')
  }
  saving.value = false
}

async function saveTweetEdit() {
  if (!tweetEditing.value) return
  tweetSaving.value = true
  try {
    const { id, content, like_count, reply_count, retweet_count } = tweetEditing.value
    await axios.put(`/api/phone-twitter/tweets/${encodeURIComponent(id)}`, { content, like_count, reply_count, retweet_count })
    const idx = tweetRows.value.findIndex(r => r.id === id)
    if (idx >= 0) tweetRows.value[idx] = { ...tweetRows.value[idx], content, like_count, reply_count, retweet_count }
    tweetEditing.value = null
    showTweetToast('Tweet updated')
  } catch (e) {
    showTweetToast(e.response?.data?.error || 'Save failed', 'error')
  }
  tweetSaving.value = false
}

async function confirmTweetDelete() {
  if (!tweetDeleteTarget.value) return
  tweetSaving.value = true
  try {
    await axios.delete(`/api/phone-twitter/tweets/${encodeURIComponent(tweetDeleteTarget.value.id)}`)
    tweetRows.value = tweetRows.value.filter(r => r.id !== tweetDeleteTarget.value.id)
    tweetTotal.value--
    showTweetToast('Tweet deleted')
    tweetDeleteTarget.value = null
  } catch (e) {
    showTweetToast(e.response?.data?.error || 'Delete failed', 'error')
  }
  tweetSaving.value = false
}

async function loadTweets() {
  tweetLoading.value = true
  try {
    const { data } = await axios.get('/api/phone-twitter/tweets', {
      params: { search: tweetSearch.value, page: tweetPage.value, limit }
    })
    tweetRows.value  = data.rows
    tweetTotal.value = data.total
  } catch {}
  tweetLoading.value = false
}

let tweetTimer = null
function onTweetSearch() {
  tweetPage.value = 1
  clearTimeout(tweetTimer)
  tweetTimer = setTimeout(loadTweets, 300)
}

onMounted(() => { load(); loadTweets() })
watch(() => route.path, (path) => {
  if (path === '/phones/twitter') { page.value = 1; tweetPage.value = 1; load(); loadTweets() }
})
</script>

<style scoped>
td { padding: 10px 14px; border-bottom: 1px solid var(--border-light); color: var(--text-secondary); vertical-align: middle; }
.inv-row:last-child td { border-bottom: none; }
.inv-row.editing td { background: var(--bg-elevated); }
.col-actions-hd { width: 60px; }
.mono { font-family: 'JetBrains Mono', monospace; }
.cell-null { color: var(--text-muted); font-style: italic; font-size: 11px; }
.soc-username { font-weight: 600; color: var(--text-primary); font-size: 13px; }
.copy-phone { font-size: 12px; color: var(--text-muted); cursor: pointer; transition: color 0.15s; }
.copy-phone:hover { color: var(--text-secondary); }
.copy-phone.copied { color: var(--text-primary); }
.subsec-header { display: flex; align-items: center; gap: 8px; padding: 12px 16px; border-bottom: 1px solid var(--border-light); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-muted); }
.subsec-count { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 10px; padding: 1px 7px; font-size: 10px; }
</style>

