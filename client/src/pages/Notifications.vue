<template>
  <div>
    <div class="page-header">
      <h2>Notifications</h2>
      <p>Compose and broadcast messages to staff members</p>
    </div>

    <div class="page-body">
      <div class="notif-layout">

        <!-- Left: Compose -->
        <div class="compose-panel">
          <div class="panel-heading">
            <span class="panel-icon" v-html="bellSvg" />
            <span>Compose</span>
          </div>

          <div class="field-group">
            <label class="field-label">Title</label>
            <input type="text" v-model="form.title" placeholder="e.g. Scheduled maintenance tonight" maxlength="255" />
          </div>

          <div class="field-group">
            <label class="field-label">Message</label>
            <textarea v-model="form.message" placeholder="Write your message…" maxlength="1000" rows="5" />
            <span class="char-hint">{{ form.message.length }}/1000</span>
          </div>

          <div class="field-row">
            <div class="field-group">
              <label class="field-label">Priority</label>
              <select v-model="form.priority">
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div class="field-group">
              <label class="field-label">Target</label>
              <select v-model="form.target_type" @change="form.target_value = ''">
                <option value="all">All Staff</option>
                <option value="role">By Role</option>
                <option value="user">By Username</option>
              </select>
            </div>
          </div>

          <div v-if="form.target_type !== 'all'" class="field-group">
            <label class="field-label">{{ form.target_type === 'role' ? 'Role Key' : 'Username' }}</label>
            <input type="text" v-model="form.target_value"
              :placeholder="form.target_type === 'role' ? 'e.g. admin' : 'e.g. notz'" />
          </div>

          <button class="btn btn-primary send-btn" :disabled="sending || !form.title.trim() || !form.message.trim()" @click="send">
            {{ sending ? 'Sending…' : 'Send Notification' }}
          </button>

          <div v-if="sendError"   class="feedback-msg err">{{ sendError }}</div>
          <div v-if="sendSuccess" class="feedback-msg ok">Notification sent successfully.</div>
        </div>

        <!-- Right: Sent history -->
        <div class="history-panel">
          <div class="panel-heading">
            <span class="panel-icon" v-html="listSvg" />
            <span>Sent</span>
            <span class="count-chip">{{ notifications.length }}</span>
          </div>

          <div v-if="loading" class="hist-empty"><div class="spinner" /></div>
          <div v-else-if="!notifications.length" class="hist-empty">
            <span class="hist-empty-icon" v-html="bellSvg" />
            <p>No notifications yet</p>
          </div>
          <div v-else class="hist-list">
            <div v-for="n in notifications" :key="n.id" class="hist-row" :class="'p-' + n.priority">
              <div class="hist-stripe" />
              <div class="hist-body">
                <div class="hist-top">
                  <span class="hist-title">{{ n.title }}</span>
                  <span class="prio-badge" :class="'badge-' + n.priority">{{ n.priority }}</span>
                </div>
                <p class="hist-msg">{{ n.message }}</p>
                <div class="hist-meta">
                  <span>{{ n.created_by }}</span>
                  <span class="meta-dot">·</span>
                  <span class="hist-target">
                    <template v-if="n.target_type === 'all'">All Staff</template>
                    <template v-else-if="n.target_type === 'role'">Role: {{ n.target_value }}</template>
                    <template v-else>@{{ n.target_value }}</template>
                  </span>
                  <span class="meta-dot">·</span>
                  <span>{{ fmtDate(n.created_at) }}</span>
                </div>
              </div>
              <button class="del-btn" title="Delete" @click="deleteNotif(n.id)">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import axios from 'axios'

const loading = ref(true)
const notifications = ref([])
const sending = ref(false)
const sendError = ref('')
const sendSuccess = ref(false)

const form = reactive({ title: '', message: '', priority: 'info', target_type: 'all', target_value: '' })

async function fetchAll() {
  loading.value = true
  try { const { data } = await axios.get('/api/notifications'); notifications.value = data } catch {}
  loading.value = false
}

async function send() {
  sendError.value = ''
  sendSuccess.value = false
  if (!form.title.trim() || !form.message.trim()) return
  sending.value = true
  try {
    await axios.post('/api/notifications', {
      title: form.title.trim(), message: form.message.trim(),
      priority: form.priority, target_type: form.target_type,
      target_value: form.target_type === 'all' ? null : form.target_value.trim() || null,
    })
    sendSuccess.value = true
    Object.assign(form, { title: '', message: '', priority: 'info', target_type: 'all', target_value: '' })
    setTimeout(() => { sendSuccess.value = false }, 3000)
    await fetchAll()
  } catch (e) {
    sendError.value = e.response?.data?.error || 'Failed to send'
  }
  sending.value = false
}

async function deleteNotif(id) {
  try { await axios.delete(`/api/notifications/${id}`); notifications.value = notifications.value.filter(n => n.id !== id) } catch {}
}

function fmtDate(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

onMounted(fetchAll)

const bellSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`
const listSvg  = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`
</script>

<style scoped>
.notif-layout {
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 20px;
  align-items: start;
}

/* ── Shared panel chrome ── */
.compose-panel,
.history-panel {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.panel-heading {
  display: flex; align-items: center; gap: 8px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border);
  font-size: 13px; font-weight: 700; color: var(--text-primary);
}
.panel-icon { display: flex; align-items: center; color: var(--text-muted); }
.count-chip {
  margin-left: auto; font-size: 11px; font-weight: 700;
  background: var(--bg-elevated); color: var(--text-muted);
  border: 1px solid var(--border-light); border-radius: 10px; padding: 1px 8px;
}

/* ── Compose form ── */
.compose-panel { display: flex; flex-direction: column; gap: 14px; padding: 18px; padding-top: 0; }
.compose-panel .panel-heading { margin: 0 -18px 0; padding-left: 18px; padding-right: 18px; }

.field-group { display: flex; flex-direction: column; gap: 6px; position: relative; }
.field-label {
  font-size: 10.5px; font-weight: 600; color: var(--text-muted);
  text-transform: uppercase; letter-spacing: 0.06em;
}
.field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

.char-hint { position: absolute; right: 0; top: 0; font-size: 10.5px; color: var(--text-muted); }

.send-btn { width: 100%; justify-content: center; }

.feedback-msg { font-size: 12.5px; border-radius: var(--radius); padding: 9px 12px; }
.feedback-msg.err { color: var(--red);   background: var(--red-dim);   border: 1px solid rgba(248,113,113,0.2); }
.feedback-msg.ok  { color: var(--text-primary); background: rgba(255,255,255,0.05); border: 1px solid var(--border-strong); }

/* ── History list ── */
.hist-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 10px; padding: 48px 20px; color: var(--text-muted); font-size: 13px;
}
.hist-empty-icon { opacity: 0.3; }

.hist-list { display: flex; flex-direction: column; }
.hist-row {
  display: flex; align-items: stretch;
  border-bottom: 1px solid var(--border);
  transition: background 0.12s;
}
.hist-row:last-child { border-bottom: none; }
.hist-row:hover { background: rgba(255,255,255,0.025); }

.hist-stripe { width: 3px; flex-shrink: 0; margin: 14px 0 14px 14px; border-radius: 2px; }
.p-info    .hist-stripe { background: #64748b; }
.p-warning .hist-stripe { background: #f59e0b; }
.p-urgent  .hist-stripe { background: #ef4444; }

.hist-body { flex: 1; padding: 13px 12px; min-width: 0; }
.hist-top { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
.hist-title { font-size: 13.5px; font-weight: 600; color: var(--text-primary); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.prio-badge { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; padding: 2px 7px; border-radius: 20px; flex-shrink: 0; }
.badge-info    { background: rgba(100,116,139,0.14);  color: #94A3B8; border: 1px solid rgba(100,116,139,0.22); }
.badge-warning { background: rgba(245,158,11,0.14);  color: #fbbf24; border: 1px solid rgba(245,158,11,0.22); }
.badge-urgent  { background: rgba(239,68,68,0.14);   color: #f87171; border: 1px solid rgba(239,68,68,0.22); }

.hist-msg { font-size: 12.5px; color: var(--text-secondary); margin-bottom: 6px; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.hist-meta { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--text-muted); }
.meta-dot { opacity: 0.4; }
.hist-target { color: var(--text-secondary); }

.del-btn {
  flex-shrink: 0; padding: 0 14px; background: none; border: none;
  color: var(--text-muted); cursor: pointer; opacity: 0; transition: opacity 0.15s, color 0.15s;
}
.hist-row:hover .del-btn { opacity: 1; }
.del-btn:hover { color: var(--red); }
</style>

