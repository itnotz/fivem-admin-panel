<template>
  <div class="bell-wrap" ref="wrapRef">
    <button class="topbar-btn bell-btn" :class="{ 'has-unread': unreadCount > 0 }" @click="toggle" title="Notifications">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
      <span v-if="unreadCount > 0" class="bell-badge">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
    </button>

    <Transition name="dropdown">
      <div v-if="open" class="notif-dropdown">
        <div class="dropdown-header">
          <span>Notifications</span>
          <button v-if="unreadCount > 0" class="mark-all-btn" @click="markAllRead">Mark all read</button>
        </div>

        <div v-if="loading" class="dropdown-empty">
          <div class="spinner spinner-sm" />
        </div>
        <div v-else-if="!visible.length" class="dropdown-empty">
          <p>No notifications</p>
        </div>
        <div v-else class="dropdown-list">
          <div
            v-for="n in visible" :key="n.id"
            class="dropdown-item"
            :class="{ unread: !n.is_read, ['prio-' + n.priority]: true }"
            @click="markRead(n)"
          >
            <div class="item-prio-bar" />
            <div class="item-body">
              <div class="item-top">
                <span class="item-title">{{ n.title }}</span>
                <span class="prio-dot" :class="'dot-' + n.priority" />
              </div>
              <p class="item-msg">{{ n.message }}</p>
              <span class="item-time">{{ timeAgo(n.created_at) }}</span>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import axios from 'axios'

const open = ref(false)
const loading = ref(false)
const notifications = ref([])
const wrapRef = ref(null)

const visible = computed(() => notifications.value)
const unreadCount = computed(() => notifications.value.filter(n => !n.is_read).length)

async function fetch() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/notifications')
    notifications.value = data
  } catch {}
  loading.value = false
}

function toggle() {
  open.value = !open.value
  if (open.value) fetch()
}

async function markRead(n) {
  if (n.is_read) return
  try {
    await axios.patch(`/api/notifications/${n.id}/read`)
    n.is_read = true
  } catch {}
}

async function markAllRead() {
  try {
    await axios.patch('/api/notifications/read-all')
    notifications.value.forEach(n => { n.is_read = true })
  } catch {}
}

function timeAgo(ts) {
  if (!ts) return ''
  const diff = Date.now() - new Date(ts).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)  return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function onOutsideClick(e) {
  if (wrapRef.value && !wrapRef.value.contains(e.target)) open.value = false
}

let pollTimer = null
onMounted(() => {
  fetch()
  pollTimer = setInterval(fetch, 30000)
  document.addEventListener('click', onOutsideClick)
})
onUnmounted(() => {
  clearInterval(pollTimer)
  document.removeEventListener('click', onOutsideClick)
})
</script>

<style scoped>
.bell-wrap { position: relative; }

.bell-btn { position: relative; }
.bell-btn.has-unread { color: #ffffff; }
.bell-btn.has-unread svg { filter: drop-shadow(0 0 4px rgba(255,255,255,0.4)); }

.bell-badge {
  position: absolute; top: -3px; right: -3px;
  background: #ef4444; color: #fff;
  font-size: 9px; font-weight: 800;
  min-width: 15px; height: 15px; border-radius: 8px;
  display: flex; align-items: center; justify-content: center;
  padding: 0 3px; line-height: 1;
  border: 1.5px solid var(--bg-panel);
  pointer-events: none;
}

.notif-dropdown {
  position: absolute; top: calc(100% + 10px); right: 0;
  width: 340px; max-height: 420px;
  background: #13151f; border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px; box-shadow: 0 24px 64px rgba(0,0,0,0.8), 0 0 0 1px rgba(0,0,0,0.4);
  z-index: 9999; overflow: hidden;
  display: flex; flex-direction: column;
}

.dropdown-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; border-bottom: 1px solid var(--border-light);
  font-size: 13px; font-weight: 700; color: var(--text-primary);
  flex-shrink: 0;
}
.mark-all-btn {
  background: none; border: none; color: var(--text-muted); font-size: 11.5px;
  cursor: pointer; padding: 0; transition: color 0.15s;
}
.mark-all-btn:hover { color: var(--text-primary); }

.dropdown-empty {
  display: flex; align-items: center; justify-content: center;
  padding: 32px 16px; color: var(--text-muted); font-size: 13px;
}

.dropdown-list { overflow-y: auto; flex: 1; }
.dropdown-list::-webkit-scrollbar { width: 4px; }
.dropdown-list::-webkit-scrollbar-track { background: transparent; }
.dropdown-list::-webkit-scrollbar-thumb { background: var(--border-light); border-radius: 2px; }

.dropdown-item {
  display: flex; align-items: stretch; gap: 0;
  border-bottom: 1px solid var(--border-light);
  cursor: pointer; transition: background 0.12s;
}
.dropdown-item:last-child { border-bottom: none; }
.dropdown-item:hover { background: var(--bg-hover); }
.dropdown-item.unread { background: var(--bg-elevated); }

.item-prio-bar { width: 3px; flex-shrink: 0; margin: 12px 0 12px 12px; border-radius: 2px; }
.prio-info    .item-prio-bar { background: #64748b; }
.prio-warning .item-prio-bar { background: #f59e0b; }
.prio-urgent  .item-prio-bar { background: #ef4444; }

.item-body { flex: 1; padding: 12px 14px; min-width: 0; }
.item-top { display: flex; align-items: center; gap: 8px; margin-bottom: 3px; }
.item-title { font-size: 13px; font-weight: 600; color: var(--text-primary); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.prio-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.dot-info    { background: #64748b; }
.dot-warning { background: #f59e0b; }
.dot-urgent  { background: #ef4444; box-shadow: 0 0 0 2px rgba(239,68,68,0.2); }

.item-msg { font-size: 12px; color: var(--text-muted); margin: 0 0 5px; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.item-time { font-size: 11px; color: rgba(255,255,255,0.25); }

.dropdown-enter-active { animation: drop-in 0.18s cubic-bezier(0.16,1,0.3,1); }
.dropdown-leave-active { animation: drop-in 0.14s cubic-bezier(0.16,1,0.3,1) reverse; }
@keyframes drop-in {
  from { opacity: 0; transform: translateY(-6px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0)    scale(1); }
}

.spinner-sm { width: 18px; height: 18px; border-width: 2px; }
</style>
