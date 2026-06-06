<template>
  <div>
    <div class="page-header">
      <h2>Account Management</h2>
      <p>Manage staff accounts and their permission levels</p>
    </div>

    <div class="page-body">
      <div class="am-layout">

        <!-- Accounts table -->
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
            <span style="font-size:12px;color:var(--text-muted)">{{ staff.length }} account{{ staff.length !== 1 ? 's' : '' }}</span>
            <button class="btn btn-primary btn-sm" @click="openCreate">+ Add Account</button>
          </div>

          <div class="card" style="padding:0">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Discord</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th v-if="isAdmin"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="!staff.length"><td colspan="6" class="empty">No accounts found</td></tr>
                  <tr v-else v-for="s in staff" :key="s.id" :class="{ 'row-disabled': s.disabled }">
                    <td style="font-weight:600;font-size:13.5px">{{ s.username }}</td>

                    <!-- Role -->
                    <td>
                      <template v-if="isAdmin && editingRole === s.id">
                        <div style="display:flex;gap:6px;align-items:center">
                          <select v-model="editRoleVal" style="width:auto">
                            <option v-for="r in roles" :key="r.key" :value="r.key">{{ r.label }}</option>
                          </select>
                          <button class="btn btn-primary btn-sm" :disabled="savingRole" @click="saveRole(s)">{{ savingRole ? '…' : 'Save' }}</button>
                          <button class="btn btn-ghost btn-sm" @click="editingRole=null">Cancel</button>
                        </div>
                      </template>
                      <span v-else class="role-badge" :style="roleBadgeStyle(s.role)">{{ roleLabel(s.role) }}</span>
                    </td>

                    <!-- Discord -->
                    <td>
                      <div v-if="s.discordUsername" class="discord-linked">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
                        {{ s.discordUsername }}
                      </div>
                      <span v-else class="not-linked">Not linked</span>
                    </td>

                    <!-- Status -->
                    <td>
                      <span v-if="s.disabled" class="status-badge status-disabled">Disabled</span>
                      <span v-else-if="isLocked(s)" class="status-badge status-locked">Locked</span>
                      <span v-else class="status-badge status-active">Active</span>
                    </td>

                    <td style="color:var(--text-muted);font-size:12px">{{ fmtDate(s.createdAt) }}</td>

                    <!-- Actions -->
                    <td v-if="isAdmin">
                      <div style="display:flex;gap:5px;flex-wrap:wrap">
                        <button class="btn btn-ghost btn-sm" @click="startRoleEdit(s)">Role</button>
                        <button class="btn btn-ghost btn-sm" @click="openDiscord(s)">
                          {{ s.discordId ? 'Discord ✓' : 'Link Discord' }}
                        </button>
                        <button v-if="isLocked(s)" class="btn btn-ghost btn-sm" :disabled="unlocking === s.id" @click="doUnlock(s)">
                          {{ unlocking === s.id ? '…' : 'Unlock' }}
                        </button>
                        <button class="btn btn-sm" :class="s.disabled ? 'btn-enable' : 'btn-disable'" :disabled="toggling === s.id" @click="doToggleDisable(s)">
                          {{ toggling === s.id ? '…' : s.disabled ? 'Enable' : 'Disable' }}
                        </button>
                        <button class="btn btn-sm btn-danger" @click="confirmDelete(s)">Delete</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Permissions card -->
        <div class="perm-card">
          <div class="perm-title">Role Permissions</div>
          <div v-for="r in roles" :key="r.key" class="perm-role">
            <div class="perm-role-header">
              <span class="role-badge" :style="roleBadgeStyle(r.key)">{{ r.label }}</span>
            </div>
            <ul class="perm-list">
              <li v-if="r.locked">Full access — all pages &amp; actions</li>
              <template v-else>
                <li>{{ r.pages.length }} page{{ r.pages.length !== 1 ? 's' : '' }} accessible</li>
                <li :class="{ 'perm-no': !r.canEdit }">{{ r.canEdit ? 'Can edit records' : 'Read-only access' }}</li>
                <li :class="{ 'perm-no': !r.canDelete }">{{ r.canDelete ? 'Can delete records' : 'Cannot delete records' }}</li>
              </template>
            </ul>
          </div>
          <div v-if="!roles.length" style="font-size:12px;color:var(--text-muted)">Loading…</div>
        </div>

      </div>
    </div>

    <!-- Create modal -->
    <div v-if="createModal" class="modal-overlay" @click.self="createModal=false">
      <div class="modal">
        <h3>Add Staff Account</h3>
        <div class="form-group"><label>Username</label><input v-model="form.username" type="text" placeholder="username" autofocus /></div>
        <div class="form-group"><label>Password</label><input v-model="form.password" type="password" placeholder="••••••••" /></div>
        <div class="form-group">
          <label>Role</label>
          <select v-model="form.role">
            <option v-for="r in roles" :key="r.key" :value="r.key">{{ r.label }}</option>
          </select>
        </div>
        <div v-if="createError" class="error-msg">{{ createError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="createModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="creating" @click="createStaff">{{ creating ? 'Creating…' : 'Create Account' }}</button>
        </div>
      </div>
    </div>

    <!-- Discord link modal -->
    <div v-if="discordTarget" class="modal-overlay" @click.self="discordTarget=null">
      <div class="modal" style="max-width:420px">
        <h3>{{ discordTarget.discordId ? 'Manage Discord Link' : 'Link Discord Account' }}</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:8px 0 16px">
          Enter the staff member's Discord User ID. Right-click them in Discord → Copy User ID (requires Developer Mode on).
        </p>
        <div class="form-group">
          <label>Discord User ID</label>
          <input v-model="discordId" type="text" placeholder="e.g. 123456789012345678" />
        </div>
        <div class="form-group">
          <label>Discord Username <span style="color:var(--text-muted);font-weight:400">(for display)</span></label>
          <input v-model="discordUsername" type="text" placeholder="e.g. username#0000 or username" />
        </div>
        <div v-if="discordError" class="error-msg">{{ discordError }}</div>
        <div class="modal-footer">
          <button v-if="discordTarget.discordId" class="btn btn-sm btn-danger" style="margin-right:auto" :disabled="discordSaving" @click="doUnlinkDiscord">Unlink</button>
          <button class="btn btn-ghost" @click="discordTarget=null">Cancel</button>
          <button class="btn btn-primary" :disabled="discordSaving || !discordId" @click="doLinkDiscord">{{ discordSaving ? 'Saving…' : 'Save' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget=null">
      <div class="modal" style="max-width:380px">
        <h3>Delete Account</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete <strong>{{ deleteTarget.username }}</strong>? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none" :disabled="deleting" @click="doDelete">{{ deleting ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>

    <transition name="toast">
      <div v-if="toast.show" class="toast" :class="'toast-' + toast.type">{{ toast.msg }}</div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'

const { user } = useAuth()
const isAdmin = computed(() => ['owner', 'management'].includes(user.value?.role))

const staff = ref([])
const roles = ref([])
const createModal = ref(false)
const creating = ref(false)
const createError = ref('')
const form = ref({ username: '', password: '', role: '' })
const editingRole = ref(null)
const editRoleVal = ref('')
const savingRole = ref(false)
const deleteTarget = ref(null)
const deleting = ref(false)
const toggling = ref(null)
const unlocking = ref(null)
const discordTarget = ref(null)
const discordId = ref('')
const discordUsername = ref('')
const discordError = ref('')
const discordSaving = ref(false)
const toast = ref({ show: false, msg: '', type: 'success' })

let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}

function isLocked(s) {
  return !s.disabled && s.lockedUntil && new Date(s.lockedUntil) > new Date()
}

async function load() {
  const { data } = await axios.get('/api/auth/staff')
  staff.value = data
}

function defaultRoleColor(key) {
  if (key === 'management') return '#dc2626'
  if (key === 'admin')      return '#ec4899'
  if (key === 'viewer')     return '#9ca3af'
  return '#8b5cf6'
}

async function loadRoles() {
  try {
    const { data } = await axios.get('/api/permissions')
    const BUILTIN_ORDER = { management: 0, admin: 1, viewer: 2 }
    roles.value = Object.entries(data)
      .map(([key, val]) => ({
        key,
        label: val.label || key,
        locked: !!val.locked,
        pages: val.pages || [],
        canEdit: !!val.canEdit,
        canDelete: !!val.canDelete,
        color: val.color || defaultRoleColor(key),
        order: val.order ?? (BUILTIN_ORDER[key] ?? 99),
      }))
      .sort((a, b) => {
        if (a.locked !== b.locked) return b.locked - a.locked
        if (a.order !== b.order) return a.order - b.order
        return a.label.localeCompare(b.label)
      })
  } catch {}
}

function roleLabel(r) { return roles.value.find(x => x.key === r)?.label || r }

function roleBadgeStyle(key) {
  const color = roles.value.find(x => x.key === key)?.color || defaultRoleColor(key)
  return { background: color + '1f', color }
}
function fmtDate(ts) { return ts ? new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—' }

function openCreate() {
  const defaultRole = roles.value.find(r => !r.locked)?.key || ''
  form.value = { username: '', password: '', role: defaultRole }
  createError.value = ''; createModal.value = true
}

async function createStaff() {
  createError.value = ''; creating.value = true
  try {
    await axios.post('/api/auth/staff', form.value)
    createModal.value = false; await load()
    showToast(`Account created for ${form.value.username}`)
  } catch (err) { createError.value = err.response?.data?.error || 'Failed' }
  finally { creating.value = false }
}

function startRoleEdit(s) { editingRole.value = s.id; editRoleVal.value = s.role }

async function saveRole(s) {
  savingRole.value = true
  try {
    await axios.put(`/api/auth/staff/${s.id}`, { role: editRoleVal.value })
    const idx = staff.value.findIndex(x => x.id === s.id)
    if (idx !== -1) staff.value[idx] = { ...staff.value[idx], role: editRoleVal.value }
    editingRole.value = null; showToast('Role updated')
  } catch (err) { showToast(err.response?.data?.error || 'Failed', 'error') }
  finally { savingRole.value = false }
}

async function doToggleDisable(s) {
  toggling.value = s.id
  try {
    const { data } = await axios.patch(`/api/auth/staff/${s.id}/disable`)
    const idx = staff.value.findIndex(x => x.id === s.id)
    if (idx !== -1) staff.value[idx] = { ...staff.value[idx], ...data }
    showToast(`${s.username} ${data.disabled ? 'disabled' : 'enabled'}`)
  } catch (err) { showToast(err.response?.data?.error || 'Failed', 'error') }
  finally { toggling.value = null }
}

async function doUnlock(s) {
  unlocking.value = s.id
  try {
    const { data } = await axios.patch(`/api/auth/staff/${s.id}/unlock`)
    const idx = staff.value.findIndex(x => x.id === s.id)
    if (idx !== -1) staff.value[idx] = { ...staff.value[idx], ...data }
    showToast(`${s.username} unlocked`)
  } catch (err) { showToast(err.response?.data?.error || 'Failed', 'error') }
  finally { unlocking.value = null }
}

function openDiscord(s) {
  discordTarget.value = s
  discordId.value = s.discordId || ''
  discordUsername.value = s.discordUsername || ''
  discordError.value = ''
}

async function doLinkDiscord() {
  discordError.value = ''; discordSaving.value = true
  try {
    const { data } = await axios.post(`/api/auth/staff/${discordTarget.value.id}/discord`, {
      discordId: discordId.value,
      discordUsername: discordUsername.value,
    })
    const idx = staff.value.findIndex(x => x.id === discordTarget.value.id)
    if (idx !== -1) staff.value[idx] = { ...staff.value[idx], ...data }
    discordTarget.value = null; showToast('Discord linked')
  } catch (err) { discordError.value = err.response?.data?.error || 'Failed' }
  finally { discordSaving.value = false }
}

async function doUnlinkDiscord() {
  discordSaving.value = true
  try {
    const { data } = await axios.delete(`/api/auth/staff/${discordTarget.value.id}/discord`)
    const idx = staff.value.findIndex(x => x.id === discordTarget.value.id)
    if (idx !== -1) staff.value[idx] = { ...staff.value[idx], ...data }
    discordTarget.value = null; showToast('Discord unlinked')
  } catch (err) { showToast(err.response?.data?.error || 'Failed', 'error') }
  finally { discordSaving.value = false }
}

function confirmDelete(s) { deleteTarget.value = s }

async function doDelete() {
  deleting.value = true
  try {
    await axios.delete(`/api/auth/staff/${deleteTarget.value.id}`)
    staff.value = staff.value.filter(s => s.id !== deleteTarget.value.id)
    showToast(`${deleteTarget.value.username} deleted`); deleteTarget.value = null
  } catch (err) { showToast(err.response?.data?.error || 'Failed', 'error') }
  finally { deleting.value = false }
}

onMounted(() => { load(); loadRoles() })
</script>

<style scoped>
.am-layout { display: flex; gap: 24px; align-items: flex-start; }

.role-badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11.5px; font-weight: 700; }

.status-badge { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 20px; font-size: 11px; font-weight: 600; }
.status-active   { background: rgba(255,255,255,0.07); color: var(--text-secondary); }
.status-disabled { background: rgba(248,113,113,0.1); color: var(--red); }
.status-locked   { background: rgba(251,146,60,0.1);  color: var(--orange); }

.discord-linked { display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: #5865F2; }
.not-linked { font-size: 12px; color: var(--text-muted); }

.row-disabled td { opacity: 0.5; }

.btn-danger  { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; font-family: inherit; }
.btn-danger:hover { background: var(--red); color: #fff; }
.btn-disable { background: rgba(248,113,113,0.1); color: var(--red); border: 1px solid rgba(248,113,113,0.2); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; font-family: inherit; }
.btn-disable:hover { background: var(--red-dim); }
.btn-enable  { background: rgba(255,255,255,0.07); color: var(--text-secondary); border: 1px solid rgba(255,255,255,0.12); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; font-family: inherit; }
.btn-enable:hover { background: rgba(255,255,255,0.12); }

.perm-card { width: 240px; flex-shrink: 0; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 18px; }
.perm-title { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-muted); margin-bottom: 16px; }
.perm-role { margin-bottom: 18px; }
.perm-role:last-child { margin-bottom: 0; }
.perm-role-header { margin-bottom: 8px; }
.perm-list { list-style: none; display: flex; flex-direction: column; gap: 5px; }
.perm-list li { font-size: 12px; color: var(--text-secondary); padding-left: 16px; position: relative; }
.perm-list li::before { content: '✓'; position: absolute; left: 0; color: var(--text-muted); font-size: 11px; }
.perm-list li.perm-no { color: var(--text-muted); }
.perm-list li.perm-no::before { content: '✕'; color: var(--red); opacity: 0.5; }

.toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

