<template>
  <div>
    <div class="page-header">
      <h2>Access Control</h2>
      <p>Staff accounts, roles, permissions, sessions, and access logs</p>
    </div>

    <div class="page-body">
      <!-- Tab bar -->
      <div class="ac-tabs">
        <button v-for="t in TABS" :key="t.key" class="ac-tab" :class="{ active: tab === t.key }" @click="tab = t.key">
          {{ t.label }}
        </button>
      </div>

      <!-- ══════════════════ OVERVIEW ══════════════════ -->
      <div v-if="tab === 'overview'" class="ac-overview">
        <div class="ov-cards">
          <div v-for="c in ovCards" :key="c.label" class="ov-card">
            <div class="ov-card-icon" v-html="c.icon" />
            <div class="ov-card-body">
              <div class="ov-card-val">{{ c.value }}</div>
              <div class="ov-card-label">{{ c.label }}</div>
              <div class="ov-card-hint">{{ c.hint }}</div>
            </div>
          </div>
        </div>

        <div class="ov-bottom">
          <!-- Recent Access Events -->
          <div class="sec-card ov-events-card">
            <div class="sec-header">
              <span class="sec-title">Recent Access Events</span>
              <span class="tab-count">{{ accessEvents.length }}</span>
            </div>
            <div v-if="eventsLoading" class="inv-empty" style="padding:20px;font-size:12px">Loading…</div>
            <div v-else-if="!accessEvents.length" class="inv-empty" style="padding:24px;font-size:12px">No access events recorded yet</div>
            <div v-else class="ov-event-list">
              <div v-for="ev in accessEvents" :key="ev.created_at + ev.action" class="ov-event-row">
                <div class="ov-event-icon-wrap" :class="'ev-' + ev._type" v-html="ev._icon" />
                <div class="ov-event-body">
                  <div class="ov-event-title">{{ ev.action }}</div>
                  <div class="ov-event-desc">{{ [ev.performed_by, ev.target].filter(Boolean).join(' → ') || ev.performed_by }}</div>
                </div>
                <div class="ov-event-right">
                  <span class="sev-badge" :class="'sev-' + ev._sev">{{ ev._sev }}</span>
                  <span class="ov-event-time">{{ timeAgo(ev.created_at) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Right sidebar -->
          <div class="ov-right">
            <!-- Role distribution -->
            <div class="sec-card">
              <div class="sec-header">
                <span class="sec-title">Role Distribution</span>
                <span class="tab-count">{{ staff.length }} account{{ staff.length !== 1 ? 's' : '' }}</span>
              </div>
              <div class="ov-role-dist">
                <div v-for="r in roles" :key="r.key" class="ov-rd-row">
                  <span class="ov-rd-dot" :style="{ background: r.color }" />
                  <span class="ov-rd-name">{{ r.label }}</span>
                  <span class="ov-rd-count">{{ staff.filter(s => s.role === r.key).length }}</span>
                  <div class="ov-rd-bar-wrap">
                    <div class="ov-rd-bar" :style="{ width: staff.length ? (staff.filter(s => s.role === r.key).length / staff.length * 100) + '%' : '0%', background: r.color }" />
                  </div>
                </div>
                <div v-if="!roles.length" class="inv-empty" style="padding:12px 16px;font-size:12px">Loading…</div>
              </div>
            </div>

            <!-- Pending Invites -->
            <div class="sec-card">
              <div class="sec-header">
                <span class="sec-title">Pending Invites</span>
                <span class="tab-count">{{ pendingInvites.length }}</span>
              </div>
              <div v-if="!pendingInvites.length" class="inv-empty" style="padding:14px 16px;font-size:12px">No pending invites</div>
              <div v-else class="ov-invite-list">
                <div v-for="inv in pendingInvites" :key="inv.id" class="ov-invite-row">
                  <div class="ov-invite-info">
                    <div class="ov-invite-name">{{ inv.username }}</div>
                    <div class="ov-invite-meta">{{ inv.role }} · invited by {{ inv.invitedBy }}</div>
                  </div>
                  <button class="ac-ghost-btn ac-sm-btn" @click="cancelInvite(inv)">Cancel</button>
                </div>
              </div>
              <div class="ov-invite-footer">
                <button class="ac-ghost-btn ac-sm-btn" @click="inviteModal = true">+ New Invite</button>
              </div>
            </div>

            <!-- Security Notices -->
            <div class="sec-card">
              <div class="sec-header"><span class="sec-title">Security Notices</span></div>
              <div class="ov-notices">
                <div v-for="n in securityNotices" :key="n.text" class="ov-notice" :class="'notice-' + n.level">
                  <span class="ov-notice-dot" />
                  <span class="ov-notice-text">{{ n.text }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ══════════════════ STAFF ACCOUNTS ══════════════════ -->
      <div v-if="tab === 'accounts'">
        <div class="ac-controls">
          <input v-model="acSearch" class="ac-filter-input" placeholder="Search staff…" />
          <select v-model="acFilterRole" class="ac-filter-select">
            <option value="">All roles</option>
            <option v-for="r in roles" :key="r.key" :value="r.key">{{ r.label }}</option>
          </select>
          <select v-model="acFilterStatus" class="ac-filter-select">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
            <option value="locked">Locked</option>
          </select>
          <select v-model="acFilterDiscord" class="ac-filter-select">
            <option value="">Discord: All</option>
            <option value="linked">Linked</option>
            <option value="unlinked">Not linked</option>
          </select>
          <span style="flex:1" />
          <span class="ac-count-label">{{ filteredStaff.length }} account{{ filteredStaff.length !== 1 ? 's' : '' }}</span>
          <button class="btn btn-primary btn-sm" @click="openCreate">+ Add Account</button>
        </div>

        <div class="sec-card" style="overflow:hidden">
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Role</th>
                  <th>Discord</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th>Created</th>
                  <th v-if="isAdmin" style="width:1px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!filteredStaff.length"><td colspan="7" class="inv-empty">No accounts found</td></tr>
                <tr
                  v-else v-for="s in filteredStaff" :key="s.id"
                  class="inv-row ac-staff-row"
                  :class="{ 'row-disabled': s.disabled, 'row-selected': drawerAccount?.id === s.id }"
                  @click="openDrawer(s)"
                >
                  <td>
                    <div class="ac-user-cell">
                      <div class="ac-avatar">{{ s.username?.[0]?.toUpperCase() }}</div>
                      <div>
                        <div class="ac-uname">{{ s.username }}</div>
                        <div v-if="s.activeSessions" class="ac-sessions-note">{{ s.activeSessions }} active session{{ s.activeSessions !== 1 ? 's' : '' }}</div>
                      </div>
                    </div>
                  </td>
                  <td><span class="ac-role-pill" :style="rolePillStyle(s.role)">{{ roleLabel(s.role) }}</span></td>
                  <td>
                    <span v-if="s.discordUsername" class="ac-discord"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>{{ s.discordUsername }}</span>
                    <span v-else class="ac-not-linked">Not linked</span>
                  </td>
                  <td><span class="ac-status-pill" :class="statusClass(s)">{{ statusLabel(s) }}</span></td>
                  <td class="ac-muted">{{ s.lastLogin ? fmtDate(s.lastLogin) : 'Never' }}</td>
                  <td class="ac-muted">{{ fmtDate(s.createdAt) }}</td>
                  <td v-if="isAdmin" @click.stop>
                    <div class="ac-row-acts">
                      <button class="ac-row-btn" @click="startRoleEdit(s)">Role</button>
                      <button class="ac-row-btn" @click="openDiscord(s)">Discord</button>
                      <button class="ac-row-btn ac-row-warn" @click="doToggleDisable(s)" :disabled="toggling === s.id">{{ s.disabled ? 'Enable' : 'Disable' }}</button>
                      <button class="ac-row-btn ac-row-danger" @click="confirmDelete(s)">Delete</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- ══════════════════ ROLES & PERMISSIONS ══════════════════ -->
      <div v-if="tab === 'roles'">
        <div class="ac-controls" style="margin-bottom:12px">
          <span class="ac-count-label">{{ roles.length }} role{{ roles.length !== 1 ? 's' : '' }} configured</span>
          <span style="flex:1" />
          <button class="ac-ghost-btn" @click="newGroupOpen = true">+ New Group</button>
          <button class="pm-save-btn" :disabled="saving || !pendingChanges.length" @click="save">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
        </div>

        <!-- Role chips -->
        <div class="pm-chips" v-if="perms">
          <div v-for="r in roles" :key="r.key" class="pm-chip-wrap">
            <button
              class="pm-chip"
              :class="{ active: selectedRole === r.key, locked: r.locked }"
              :style="selectedRole === r.key ? { color: r.color, borderColor: r.color + '50' } : {}"
              @click="selectRole(r.key)"
            >
              <span class="pm-chip-dot" :style="{ background: r.color }" />
              <span class="pm-chip-count">{{ staff.filter(s => s.role === r.key).length }}</span>
              {{ r.label }}
              <span v-if="r.locked" class="pm-lock" v-html="lockSvg" />
            </button>
            <button v-if="!r.locked" class="pm-chip-del" :class="{ visible: selectedRole === r.key }" @click.stop="deleteGroup(r.key)">×</button>
          </div>
        </div>
        <div v-else class="ac-muted" style="margin-bottom:12px;font-size:13px">Loading roles…</div>

        <!-- Locked role -->
        <div v-if="selectedRoleDef?.locked" class="sec-card pm-locked-card">
          <div class="pm-lock-lg" v-html="lockSvg" />
          <div>
            <div class="pm-locked-title">{{ selectedRoleDef.label }} — Locked System Role</div>
            <div class="pm-locked-sub">Always has full access to all pages and capabilities. Cannot be edited.</div>
            <div class="pm-locked-pages">
              <span v-for="p in ALL_PAGES_LIST" :key="p.key" class="pm-page-badge-on">{{ p.label }}</span>
            </div>
          </div>
        </div>

        <!-- Editable role -->
        <div v-else-if="draft" class="pm-edit-grid">
          <!-- Left column -->
          <div class="pm-col">
            <!-- Role config -->
            <div class="sec-card pm-section">
              <div class="sec-header">
                <span class="sec-title">Role Configuration</span>
                <span class="tab-count">{{ selectedRoleDef?.label }}</span>
              </div>
              <div class="pm-cfg">
                <div class="pm-cfg-row">
                  <label class="pm-cfg-label">Group Name</label>
                  <input v-model="draft.label" class="pm-input" type="text" placeholder="e.g. Moderator" />
                </div>
                <div class="pm-cfg-row">
                  <label class="pm-cfg-label">Role Color</label>
                  <div class="pm-color-wrap">
                    <input type="color" :value="draft.color || defaultColor(selectedRole)" @input="draft.color = $event.target.value" class="pm-color-input" />
                    <span class="pm-color-hex">{{ draft.color || defaultColor(selectedRole) }}</span>
                    <span class="pm-color-preview" :style="{ background: (draft.color || defaultColor(selectedRole)) + '22', color: draft.color || defaultColor(selectedRole), border: '1px solid ' + (draft.color || defaultColor(selectedRole)) + '44' }">{{ draft.label }}</span>
                  </div>
                </div>
                <div class="pm-cfg-row">
                  <label class="pm-cfg-label">Display Order</label>
                  <input type="number" :value="draft.order ?? 10" @input="draft.order = Number($event.target.value)" class="pm-input" style="width:72px;text-align:center" min="0" max="999" />
                </div>
              </div>
            </div>

            <!-- Page Access -->
            <div class="sec-card pm-section">
              <div class="sec-header">
                <span class="sec-title">Page Access</span>
                <span class="tab-count">{{ draft.pages.length }} / {{ ALL_PAGES_LIST.length }} enabled</span>
              </div>
              <div class="pm-presets-row">
                <span class="pm-presets-lbl">Presets:</span>
                <button class="pm-preset-btn" @click="applyPreset('full')">Full Access</button>
                <button class="pm-preset-btn" @click="applyPreset('dbonly')">DB Only</button>
                <button class="pm-preset-btn pm-preset-danger" @click="applyPreset('none')">None</button>
              </div>
              <div v-for="grp in PAGE_GROUPS" :key="grp.label" class="pm-page-group">
                <div class="pm-page-group-label">{{ grp.label }}</div>
                <div
                  v-for="p in grp.pages" :key="p.key"
                  class="pm-page-row"
                  :class="{ 'pm-page-on': draft.pages.includes(p.key) }"
                  @click="togglePage(p.key)"
                >
                  <div class="pm-page-info">
                    <span class="pm-page-name">{{ p.label }}</span>
                    <span class="pm-page-path">/{{ p.key }}</span>
                  </div>
                  <div class="pm-toggle" :class="{ on: draft.pages.includes(p.key) }"><div class="pm-toggle-knob" /></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Right column -->
          <div class="pm-col">
            <!-- Capabilities -->
            <div class="sec-card pm-section">
              <div class="sec-header">
                <span class="sec-title">Capabilities</span>
                <span class="tab-count">{{ enabledCapsCount }} enabled</span>
              </div>
              <div v-for="grp in CAP_GROUPS" :key="grp.label" class="pm-cap-group">
                <div class="pm-cap-group-label">{{ grp.label }}</div>
                <div
                  v-for="cap in grp.caps" :key="cap.key"
                  class="pm-cap-row"
                  :class="{ 'cap-no-click': cap.ownerOnly }"
                  @click="cap.ownerOnly ? null : toggleCap(cap.key)"
                >
                  <div class="pm-cap-info">
                    <div class="pm-cap-name">
                      {{ cap.label }}
                      <span v-if="cap.risk" class="pm-risk-badge" :class="'risk-' + cap.riskLevel">{{ cap.risk }}</span>
                    </div>
                    <div class="pm-cap-desc">{{ cap.desc }}</div>
                  </div>
                  <div class="pm-toggle" :class="{ on: draft[cap.key], 'toggle-dim': cap.ownerOnly }"><div class="pm-toggle-knob" /></div>
                </div>
              </div>
            </div>

            <!-- Pending changes -->
            <transition name="fade">
              <div v-if="pendingChanges.length" class="sec-card pm-pending">
                <div class="sec-header">
                  <span class="sec-title">Pending Changes</span>
                  <span class="tab-count">{{ pendingChanges.length }}</span>
                </div>
                <div class="pm-pending-body">
                  <div class="pm-pending-role">{{ selectedRoleDef?.label }} role will be updated:</div>
                  <div v-for="(ch, i) in pendingChanges" :key="i" class="pm-pending-row" :class="'pch-' + ch.type">
                    <span class="pm-pending-sym">{{ ch.type === 'add' ? '+' : '−' }}</span>
                    <span class="pm-pending-text">{{ ch.desc }}</span>
                    <span v-if="ch.risk" class="pm-risk-badge risk-high" style="margin-left:auto;flex-shrink:0">{{ ch.risk }}</span>
                  </div>
                </div>
                <div class="pm-pending-footer">
                  <button class="ac-ghost-btn ac-sm-btn" @click="discardChanges">Discard</button>
                  <button class="pm-save-btn" :disabled="saving" @click="save">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
                </div>
              </div>
            </transition>

            <div v-if="saveMsg" class="pm-save-msg" :class="{ 'pm-save-err': saveErr }">{{ saveMsg }}</div>
          </div>
        </div>
      </div>

      <!-- ══════════════════ SESSIONS ══════════════════ -->
      <div v-if="tab === 'sessions'">
        <div class="ov-cards" style="margin-bottom:16px">
          <div v-for="c in sessionCards" :key="c.label" class="ov-card">
            <div class="ov-card-icon" v-html="c.icon" />
            <div class="ov-card-body">
              <div class="ov-card-val">{{ c.value }}</div>
              <div class="ov-card-label">{{ c.label }}</div>
              <div class="ov-card-hint">{{ c.hint }}</div>
            </div>
          </div>
        </div>
        <div class="sec-card" style="overflow:hidden">
          <div class="sec-header">
            <span class="sec-title">Active Sessions</span>
            <span class="tab-count">{{ sessions.filter(s => s.status === 'active').length }} active</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Staff Member</th><th>Role</th><th>IP Address</th><th>Last Login</th><th>Last Active</th><th>Status</th><th style="width:1px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="sessionsLoading"><td colspan="8" class="inv-empty">Loading…</td></tr>
                <tr v-else-if="!sessions.length"><td colspan="8" class="inv-empty">No session history found</td></tr>
                <tr v-else v-for="s in sessions" :key="s.id" class="inv-row">
                  <td style="font-weight:600;font-size:13px">{{ s.username }}</td>
                  <td><span class="ac-role-pill" :style="rolePillStyle(s.role)">{{ roleLabel(s.role) }}</span></td>
                  <td class="ac-muted ac-mono">{{ s.ip }}</td>
                  <td class="ac-muted">{{ s.started ? fmtDate(s.started) : '—' }}</td>
                  <td class="ac-muted">{{ s.lastActive ? timeAgo(s.lastActive) : '—' }}</td>
                  <td><span class="ac-status-pill" :class="s.status === 'active' ? 'status-active' : 'status-revoked'">{{ s.status === 'active' ? 'Active' : 'Revoked' }}</span></td>
                  <td><button v-if="s.status === 'active'" class="ac-row-btn ac-row-warn" @click="confirmRevoke(s)">Revoke</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- ══════════════════ ACCESS LOGS ══════════════════ -->
      <div v-if="tab === 'logs'">
        <div class="ac-controls" style="margin-bottom:12px">
          <input v-model="logSearch" class="ac-filter-input" placeholder="Search logs by user, IP, event…" />
          <select v-model="logFilterType" class="ac-filter-select">
            <option value="">All event types</option>
            <option v-for="t in LOG_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
          <select v-model="logFilterSev" class="ac-filter-select">
            <option value="">All severities</option>
            <option value="info">Info</option>
            <option value="warn">Warning</option>
            <option value="critical">Critical</option>
          </select>
          <span style="flex:1" />
          <span class="ac-count-label">{{ filteredLogs.length }} events</span>
        </div>
        <div class="sec-card" style="overflow:hidden">
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Event</th><th>Account</th><th>Actor</th><th>Description</th><th>IP</th><th>Time</th><th>Severity</th></tr>
              </thead>
              <tbody>
                <tr v-if="!filteredLogs.length"><td colspan="7" class="inv-empty">No log entries found</td></tr>
                <tr v-else v-for="log in filteredLogs" :key="log.id" class="inv-row">
                  <td><span class="log-type-badge" :class="'log-type-' + log.type">{{ logTypeLabel(log.type) }}</span></td>
                  <td style="font-weight:600;font-size:12.5px">{{ log.account || '—' }}</td>
                  <td class="ac-muted">{{ log.actor || '—' }}</td>
                  <td style="font-size:12.5px;max-width:240px;white-space:normal">{{ log.desc }}</td>
                  <td class="ac-muted ac-mono">{{ log.ip || '—' }}</td>
                  <td class="ac-muted" style="white-space:nowrap">{{ log.time ? timeAgo(log.time) : '—' }}</td>
                  <td><span class="sev-badge" :class="'sev-' + log.sev">{{ log.sev }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>

    <!-- ══════════════════ MODALS ══════════════════ -->

    <!-- Create account -->
    <div v-if="createModal" class="modal-overlay" @click.self="createModal = false">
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
          <button class="btn btn-ghost" @click="createModal = false">Cancel</button>
          <button class="btn btn-primary" :disabled="creating" @click="createStaff">{{ creating ? 'Creating…' : 'Create Account' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal" style="max-width:380px">
        <h3>Delete Account</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">Delete <strong>{{ deleteTarget.username }}</strong>? This cannot be undone.</p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none" :disabled="deleting" @click="doDelete">{{ deleting ? '…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>

    <!-- Role edit -->
    <div v-if="editingRole" class="modal-overlay" @click.self="editingRole = null">
      <div class="modal" style="max-width:340px">
        <h3>Change Role</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:8px 0 16px">Changing role for <strong>{{ editingRole.username }}</strong></p>
        <div class="form-group">
          <label>New Role</label>
          <select v-model="editRoleVal">
            <option v-for="r in roles" :key="r.key" :value="r.key">{{ r.label }}</option>
          </select>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="editingRole = null">Cancel</button>
          <button class="btn btn-primary" :disabled="savingRole" @click="saveRole">{{ savingRole ? '…' : 'Save' }}</button>
        </div>
      </div>
    </div>

    <!-- Discord link -->
    <div v-if="discordTarget" class="modal-overlay" @click.self="discordTarget = null">
      <div class="modal" style="max-width:420px">
        <h3>{{ discordTarget.discordId ? 'Manage Discord Link' : 'Link Discord Account' }}</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:8px 0 16px">Enter the staff member's Discord User ID. Right-click → Copy User ID (requires Developer Mode).</p>
        <div class="form-group"><label>Discord User ID</label><input v-model="discordId" type="text" placeholder="e.g. 123456789012345678" /></div>
        <div class="form-group">
          <label>Discord Username <span style="color:var(--text-muted);font-weight:400">(display)</span></label>
          <input v-model="discordUsername" type="text" placeholder="e.g. username" />
        </div>
        <div v-if="discordError" class="error-msg">{{ discordError }}</div>
        <div class="modal-footer">
          <button v-if="discordTarget.discordId" class="btn btn-sm" style="background:rgba(248,113,113,.1);color:var(--red);border:1px solid rgba(248,113,113,.25);margin-right:auto" :disabled="discordSaving" @click="doUnlinkDiscord">Unlink</button>
          <button class="btn btn-ghost" @click="discordTarget = null">Cancel</button>
          <button class="btn btn-primary" :disabled="discordSaving || !discordId" @click="doLinkDiscord">{{ discordSaving ? '…' : 'Save' }}</button>
        </div>
      </div>
    </div>

    <!-- Revoke session -->
    <div v-if="revokeTarget" class="modal-overlay" @click.self="revokeTarget = null">
      <div class="modal" style="max-width:380px">
        <h3>Revoke Session</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">Revoke the active session for <strong>{{ revokeTarget.username }}</strong>? They will be signed out immediately.</p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="revokeTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:rgba(251,146,60,.12);color:var(--orange);border:1px solid rgba(251,146,60,.25)" @click="doRevoke">Revoke Session</button>
        </div>
      </div>
    </div>

    <!-- Invite staff -->
    <div v-if="inviteModal" class="modal-overlay" @click.self="inviteModal = false">
      <div class="modal" style="max-width:380px">
        <h3>New Staff Invite</h3>
        <div class="form-group"><label>Username</label><input v-model="inviteForm.username" type="text" placeholder="username" autofocus /></div>
        <div class="form-group">
          <label>Role</label>
          <select v-model="inviteForm.role">
            <option v-for="r in roles" :key="r.key" :value="r.key">{{ r.label }}</option>
          </select>
        </div>
        <div v-if="inviteError" class="error-msg">{{ inviteError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="inviteModal = false">Cancel</button>
          <button class="btn btn-primary" :disabled="inviteSaving" @click="createInvite">{{ inviteSaving ? 'Saving…' : 'Create Invite' }}</button>
        </div>
      </div>
    </div>

    <!-- New group -->
    <div v-if="newGroupOpen" class="modal-overlay" @click.self="newGroupOpen = false">
      <div class="modal" style="max-width:420px">
        <div class="modal-header"><h3>New Role Group</h3><button class="modal-close" @click="newGroupOpen = false">×</button></div>
        <div class="modal-body">
          <div class="form-group">
            <label>Group Name</label>
            <input v-model="newGroupLabel" type="text" placeholder="e.g. Moderator" ref="newGroupInput" @keydown.enter="createGroup" />
          </div>
          <div class="form-group">
            <label>Key <span style="font-size:11px;color:var(--text-muted);font-weight:400">(auto-generated)</span></label>
            <input :value="newGroupKey" type="text" readonly style="opacity:.6;font-family:monospace;font-size:12px" />
          </div>
          <div class="form-group">
            <label>Role Color</label>
            <div class="pm-color-wrap"><input type="color" v-model="newGroupColor" class="pm-color-input" /><span class="pm-color-hex">{{ newGroupColor }}</span></div>
          </div>
          <div class="form-group">
            <label>Display Order <span style="font-size:11px;color:var(--text-muted);font-weight:400">(lower = first)</span></label>
            <input type="number" v-model.number="newGroupOrder" min="0" max="999" style="width:100%" />
          </div>
          <div v-if="newGroupError" style="color:#ef4444;font-size:12.5px;margin-bottom:10px">{{ newGroupError }}</div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px">Start with preset:</div>
          <div style="display:flex;gap:8px">
            <button v-for="p in NEW_PRESETS" :key="p.key" class="pm-new-preset" :class="{ active: newGroupPreset === p.key }" @click="newGroupPreset = p.key">{{ p.label }}</button>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="newGroupOpen = false">Cancel</button>
          <button class="btn btn-primary" :disabled="!newGroupKey" @click="createGroup">Create Group</button>
        </div>
      </div>
    </div>

    <!-- Account drawer (fixed overlay) -->
    <transition name="drawer">
      <div v-if="drawerAccount" class="ac-drawer-overlay" @click.self="drawerAccount = null">
        <div class="ac-drawer">
          <div class="ac-drawer-head">
            <div class="ac-drawer-avatar">{{ drawerAccount.username?.[0]?.toUpperCase() }}</div>
            <div class="ac-drawer-id">
              <div class="ac-drawer-name">{{ drawerAccount.username }}</div>
              <span class="ac-role-pill" :style="rolePillStyle(drawerAccount.role)">{{ roleLabel(drawerAccount.role) }}</span>
            </div>
            <button class="ac-drawer-close" @click="drawerAccount = null">×</button>
          </div>
          <div class="ac-drawer-body">
            <div class="ac-detail-section">
              <div class="ac-detail-row"><span>Status</span><span class="ac-status-pill" :class="statusClass(drawerAccount)">{{ statusLabel(drawerAccount) }}</span></div>
              <div class="ac-detail-row">
                <span>Discord</span>
                <span v-if="drawerAccount.discordUsername" class="ac-discord"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>{{ drawerAccount.discordUsername }}</span>
                <span v-else class="ac-not-linked">Not linked</span>
              </div>
              <div class="ac-detail-row"><span>Last Login</span><span>{{ drawerAccount.lastLogin ? fmtDate(drawerAccount.lastLogin) : 'Never' }}</span></div>
              <div class="ac-detail-row"><span>Last IP</span><span class="ac-mono">{{ drawerAccount.lastIp || '—' }}</span></div>
              <div class="ac-detail-row"><span>Created</span><span>{{ fmtDate(drawerAccount.createdAt) }}</span></div>
            </div>
            <div v-if="isAdmin" class="ac-drawer-actions">
              <button class="ac-drawer-act" @click="startRoleEdit(drawerAccount)">Change Role</button>
              <button class="ac-drawer-act" @click="openDiscord(drawerAccount)">{{ drawerAccount.discordId ? 'Manage Discord' : 'Link Discord' }}</button>
              <button v-if="isLocked(drawerAccount)" class="ac-drawer-act" @click="doUnlock(drawerAccount)">Unlock Account</button>
              <button class="ac-drawer-act ac-drawer-warn" @click="doToggleDisable(drawerAccount)">{{ drawerAccount.disabled ? 'Enable Account' : 'Disable Account' }}</button>
              <button class="ac-drawer-act ac-drawer-danger" @click="confirmDelete(drawerAccount); drawerAccount = null">Delete Account</button>
            </div>
          </div>
        </div>
      </div>
    </transition>

    <!-- Toast -->
    <transition name="toast">
      <div v-if="toast.show" class="toast" :class="'toast-' + toast.type">{{ toast.msg }}</div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'

const { user } = useAuth()

// ── Tabs ────────────────────────────────────────────────────
const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'accounts', label: 'Staff Accounts' },
  { key: 'roles',    label: 'Roles & Permissions' },
  { key: 'sessions', label: 'Sessions' },
  { key: 'logs',     label: 'Access Logs' },
]
const tab = ref('overview')

// ── Toast ────────────────────────────────────────────────────
const toast = ref({ show: false, msg: '', type: 'success' })
let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}

// ── Permissions / roles ─────────────────────────────────────
const perms = ref(null)
const saving = ref(false)
const saveMsg = ref('')
const saveErr = ref(false)
const selectedRole = ref('owner')
const _snapshot = ref({})

const newGroupOpen   = ref(false)
const newGroupLabel  = ref('')
const newGroupColor  = ref('#8b5cf6')
const newGroupOrder  = ref(10)
const newGroupPreset = ref('dbonly')
const newGroupError  = ref('')
const newGroupInput  = ref(null)

watch(newGroupOpen, v => {
  if (v) { newGroupLabel.value = ''; newGroupError.value = ''; newGroupColor.value = '#8b5cf6'; newGroupOrder.value = 10; nextTick(() => newGroupInput.value?.focus()) }
})

const ALL_PAGES_LIST = [
  { key: 'players',        label: 'Characters',      cat: 'db' },
  { key: 'flagged',        label: 'Flagged Players', cat: 'db' },
  { key: 'vehicles',       label: 'Owned Vehicles',  cat: 'db' },
  { key: 'vehicle-catalog',label: 'Vehicles',        cat: 'db' },
  { key: 'phones',         label: 'Phones',          cat: 'db' },
  { key: 'inventory',      label: 'Inventory',       cat: 'db' },
  { key: 'jobs',           label: 'Jobs',            cat: 'db' },
  { key: 'housing',        label: 'Housing',         cat: 'db' },
  { key: 'billing',        label: 'Billing',         cat: 'db' },
  { key: 'content-audit',  label: 'Content Audit',   cat: 'db' },
  { key: 'access-control', label: 'Access Control',  cat: 'mgmt' },
  { key: 'notifications',  label: 'Notifications',   cat: 'mgmt' },
  { key: 'logs',           label: 'Audit Logs',      cat: 'mgmt' },
  { key: 'sql-browser',    label: 'SQL Browser',     cat: 'tools' },
  { key: 'query-runner',   label: 'Query Runner',    cat: 'tools' },
]
const PAGE_GROUPS = [
  { label: 'Database',   pages: ALL_PAGES_LIST.filter(p => p.cat === 'db') },
  { label: 'Management', pages: ALL_PAGES_LIST.filter(p => p.cat === 'mgmt') },
  { label: 'Tools',      pages: ALL_PAGES_LIST.filter(p => p.cat === 'tools') },
]
const DB_PAGES      = ALL_PAGES_LIST.filter(p => p.cat === 'db').map(p => p.key)
const ALL_PAGE_KEYS = ALL_PAGES_LIST.map(p => p.key)
const PRESETS       = { full: ALL_PAGE_KEYS, dbonly: DB_PAGES, none: [] }
const NEW_PRESETS   = [{ key: 'full', label: 'Full Access' }, { key: 'dbonly', label: 'DB Only' }, { key: 'none', label: 'No Access' }]
const BUILTIN_ORDER = { owner: 0, management: 1, admin: 2 }

const CAP_GROUPS = [
  { label: 'Records', caps: [
    { key: 'canEdit',   label: 'Edit records',   desc: 'Modify player data, vehicles, inventory, jobs, billing, housing' },
    { key: 'canDelete', label: 'Delete records',  desc: 'Delete vehicles, inventory, billing records, flagged players', risk: 'High Risk', riskLevel: 'high' },
    { key: 'canExport', label: 'Export data',     desc: 'Download records and data exports' },
  ]},
  { label: 'SQL & Data', caps: [
    { key: 'canRunSavedQueries', label: 'Run saved queries',          desc: 'Execute pre-built read-only diagnostic queries from Query Runner' },
    { key: 'canRunCustomSQL',    label: 'Run custom SELECT queries',  desc: 'Write and run custom SELECT queries via Query Runner' },
    { key: 'canRunWriteSQL',     label: 'Run write/update queries',   desc: 'Execute INSERT, UPDATE, DELETE via SQL Browser', risk: 'High Risk', riskLevel: 'high' },
  ]},
  { label: 'Staff & Admin', caps: [
    { key: 'canManageStaff', label: 'Manage staff accounts',    desc: 'Create, disable, and delete staff accounts' },
    { key: 'canInviteStaff', label: 'Invite staff',             desc: 'Send invites to new staff members' },
    { key: 'canChangeRoles', label: 'Change staff roles',       desc: 'Modify the assigned role of other staff members' },
    { key: 'canManagePerms', label: 'Manage role permissions',  desc: 'Edit role page access and capabilities', risk: 'Owner Only', riskLevel: 'owner', ownerOnly: true },
  ]},
  { label: 'Audit & Safety', caps: [
    { key: 'canViewAuditLogs', label: 'View audit logs',              desc: 'Access the full audit log for all panel activity' },
    { key: 'canViewIPs',       label: 'View IP addresses',            desc: 'See staff and player IP addresses in logs', risk: 'Sensitive', riskLevel: 'sensitive' },
    { key: 'canViewSensitive', label: 'View sensitive identifiers',   desc: 'Access Discord IDs, license hashes, and raw identifiers', risk: 'Sensitive', riskLevel: 'sensitive' },
  ]},
]

const roles = computed(() => {
  if (!perms.value) return []
  return Object.entries(perms.value)
    .map(([key, val]) => ({
      key, label: val.label || key, locked: !!val.locked,
      color: val.color || defaultColor(key),
      order: val.order ?? (BUILTIN_ORDER[key] ?? 99),
    }))
    .sort((a, b) => {
      if (a.locked !== b.locked) return b.locked - a.locked
      if (a.order !== b.order) return a.order - b.order
      return a.label.localeCompare(b.label)
    })
})

const selectedRoleDef = computed(() => roles.value.find(r => r.key === selectedRole.value))
const isAdmin = computed(() => {
  const r = perms.value?.[user.value?.role]
  return !!(r?.locked || r?.pages?.includes('access-control'))
})

const draft = computed(() => {
  if (!perms.value || selectedRoleDef.value?.locked) return null
  return perms.value[selectedRole.value]
})

const enabledCapsCount = computed(() =>
  CAP_GROUPS.flatMap(g => g.caps).filter(c => draft.value?.[c.key]).length
)

function takeSnapshot(key) {
  if (!perms.value?.[key]) return
  _snapshot.value = { ..._snapshot.value, [key]: JSON.parse(JSON.stringify(perms.value[key])) }
}

function selectRole(key) { selectedRole.value = key; nextTick(() => takeSnapshot(key)) }
watch(selectedRole, key => nextTick(() => takeSnapshot(key)))
watch(perms, () => { if (perms.value) takeSnapshot(selectedRole.value) }, { once: true })

const pendingChanges = computed(() => {
  if (!draft.value || !_snapshot.value[selectedRole.value]) return []
  const orig = _snapshot.value[selectedRole.value]
  const d = draft.value
  const changes = []
  const origPages = new Set(orig.pages || [])
  const newPages  = new Set(d.pages || [])
  for (const p of newPages) if (!origPages.has(p)) { const pg = ALL_PAGES_LIST.find(x => x.key === p); changes.push({ type: 'add',    desc: `Page access: ${pg?.label || p}` }) }
  for (const p of origPages) if (!newPages.has(p)) { const pg = ALL_PAGES_LIST.find(x => x.key === p); changes.push({ type: 'remove', desc: `Page access: ${pg?.label || p}` }) }
  for (const grp of CAP_GROUPS) for (const cap of grp.caps) {
    if (!!d[cap.key] !== !!orig[cap.key]) changes.push({ type: d[cap.key] ? 'add' : 'remove', desc: cap.label, risk: cap.risk && d[cap.key] ? cap.risk : null })
  }
  if (d.label !== orig.label) changes.push({ type: 'add', desc: `Renamed to "${d.label}"` })
  return changes
})

function togglePage(p) { const pages = draft.value.pages; const i = pages.indexOf(p); i === -1 ? pages.push(p) : pages.splice(i, 1) }
function toggleCap(key) { if (draft.value) draft.value[key] = !draft.value[key] }
function applyPreset(key) { draft.value.pages = [...(PRESETS[key] || [])] }
function discardChanges() {
  if (!_snapshot.value[selectedRole.value] || !perms.value) return
  perms.value[selectedRole.value] = JSON.parse(JSON.stringify(_snapshot.value[selectedRole.value]))
}

const newGroupKey = computed(() =>
  newGroupLabel.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
)

function createGroup() {
  const key = newGroupKey.value; newGroupError.value = ''
  if (!key) { newGroupError.value = 'Enter a group name.'; return }
  if (perms.value[key]) { newGroupError.value = `A group with key "${key}" already exists.`; return }
  perms.value[key] = { label: newGroupLabel.value.trim(), locked: false, pages: [...(PRESETS[newGroupPreset.value] || DB_PAGES)], canEdit: newGroupPreset.value === 'full', canDelete: false, color: newGroupColor.value, order: newGroupOrder.value }
  selectedRole.value = key; newGroupOpen.value = false
}

function deleteGroup(key) {
  const role = perms.value[key]
  if (!role || role.locked) return
  if (!confirm(`Delete the "${role.label || key}" group? Staff assigned to this role will lose access.`)) return
  if (selectedRole.value === key) selectedRole.value = roles.value.find(r => r.key !== key)?.key || 'owner'
  delete perms.value[key]
}

async function loadPerms() {
  try { const { data } = await axios.get('/api/permissions'); perms.value = data } catch {}
}

async function save() {
  saving.value = true; saveMsg.value = ''; saveErr.value = false
  try {
    await axios.put('/api/permissions', perms.value)
    takeSnapshot(selectedRole.value)
    showToast('Permissions saved')
  } catch (e) {
    saveErr.value = true; saveMsg.value = e.response?.data?.error || e.message
    showToast('Save failed', 'error')
  } finally {
    saving.value = false
    setTimeout(() => { saveMsg.value = '' }, 3000)
  }
}

// ── Staff accounts ───────────────────────────────────────────
const staff       = ref([])
const createModal = ref(false)
const creating    = ref(false)
const createError = ref('')
const form        = ref({ username: '', password: '', role: '' })
const editingRole = ref(null)
const editRoleVal = ref('')
const savingRole  = ref(false)
const deleteTarget = ref(null)
const deleting    = ref(false)
const toggling    = ref(null)
const unlocking   = ref(null)
const discordTarget   = ref(null)
const discordId       = ref('')
const discordUsername = ref('')
const discordError    = ref('')
const discordSaving   = ref(false)
const drawerAccount   = ref(null)

const acSearch       = ref('')
const acFilterRole   = ref('')
const acFilterStatus = ref('')
const acFilterDiscord = ref('')

function isLocked(s) { return !s.disabled && s.lockedUntil && new Date(s.lockedUntil) > new Date() }
function statusClass(s) { return s.disabled ? 'status-disabled' : isLocked(s) ? 'status-locked' : 'status-active' }
function statusLabel(s) { return s.disabled ? 'Disabled' : isLocked(s) ? 'Locked' : 'Active' }

const filteredStaff = computed(() => {
  let list = staff.value
  if (acSearch.value) { const q = acSearch.value.toLowerCase(); list = list.filter(s => s.username?.toLowerCase().includes(q) || s.discordUsername?.toLowerCase().includes(q)) }
  if (acFilterRole.value)   list = list.filter(s => s.role === acFilterRole.value)
  if (acFilterStatus.value === 'active')   list = list.filter(s => !s.disabled && !isLocked(s))
  else if (acFilterStatus.value === 'disabled') list = list.filter(s => s.disabled)
  else if (acFilterStatus.value === 'locked')   list = list.filter(s => isLocked(s))
  if (acFilterDiscord.value === 'linked')   list = list.filter(s => s.discordId)
  else if (acFilterDiscord.value === 'unlinked') list = list.filter(s => !s.discordId)
  return list
})

function openDrawer(s) { drawerAccount.value = s }

async function loadStaff() {
  try {
    const [{ data: users }, { data: stats }] = await Promise.all([
      axios.get('/api/auth/staff'),
      axios.get('/api/access-control/login-stats').catch(() => ({ data: {} })),
    ])
    staff.value = users.map(u => ({ ...u, ...(stats[u.username] || {}) }))
  } catch {}
}

function openCreate() {
  const defaultRole = roles.value.find(r => !r.locked)?.key || ''
  form.value = { username: '', password: '', role: defaultRole }
  createError.value = ''; createModal.value = true
}

async function createStaff() {
  createError.value = ''; creating.value = true
  try { await axios.post('/api/auth/staff', form.value); createModal.value = false; await loadStaff(); showToast(`Account created for ${form.value.username}`) }
  catch (err) { createError.value = err.response?.data?.error || 'Failed' }
  finally { creating.value = false }
}

function startRoleEdit(s) { editingRole.value = s; editRoleVal.value = s.role }

async function saveRole() {
  savingRole.value = true
  try {
    await axios.put(`/api/auth/staff/${editingRole.value.id}`, { role: editRoleVal.value })
    const idx = staff.value.findIndex(x => x.id === editingRole.value.id)
    if (idx !== -1) staff.value[idx] = { ...staff.value[idx], role: editRoleVal.value }
    if (drawerAccount.value?.id === editingRole.value.id) drawerAccount.value = { ...drawerAccount.value, role: editRoleVal.value }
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
    if (drawerAccount.value?.id === s.id) drawerAccount.value = { ...drawerAccount.value, ...data }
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
    if (drawerAccount.value?.id === s.id) drawerAccount.value = { ...drawerAccount.value, ...data }
    showToast(`${s.username} unlocked`)
  } catch (err) { showToast(err.response?.data?.error || 'Failed', 'error') }
  finally { unlocking.value = null }
}

function openDiscord(s) { discordTarget.value = s; discordId.value = s.discordId || ''; discordUsername.value = s.discordUsername || ''; discordError.value = '' }

async function doLinkDiscord() {
  discordError.value = ''; discordSaving.value = true
  try {
    const { data } = await axios.post(`/api/auth/staff/${discordTarget.value.id}/discord`, { discordId: discordId.value, discordUsername: discordUsername.value })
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
    if (drawerAccount.value?.id === deleteTarget.value.id) drawerAccount.value = null
    showToast(`${deleteTarget.value.username} deleted`); deleteTarget.value = null
  } catch (err) { showToast(err.response?.data?.error || 'Failed', 'error') }
  finally { deleting.value = false }
}

// ── Pending invites (file-backed via /api/access-control/invites) ──
const pendingInvites = ref([])
const inviteModal  = ref(false)
const inviteForm   = ref({ username: '', role: '' })
const inviteError  = ref('')
const inviteSaving = ref(false)

async function loadInvites() {
  try { const { data } = await axios.get('/api/access-control/invites'); if (Array.isArray(data)) pendingInvites.value = data } catch {}
}

async function createInvite() {
  inviteError.value = ''; inviteSaving.value = true
  try {
    const { data } = await axios.post('/api/access-control/invites', inviteForm.value)
    pendingInvites.value.push(data)
    inviteModal.value = false
    inviteForm.value = { username: '', role: roles.value.find(r => !r.locked)?.key || '' }
    showToast(`Invite created for ${data.username}`)
  } catch (err) { inviteError.value = err.response?.data?.error || 'Failed' }
  finally { inviteSaving.value = false }
}

async function cancelInvite(inv) {
  try { await axios.delete(`/api/access-control/invites/${inv.id}`) } catch {}
  pendingInvites.value = pendingInvites.value.filter(i => i.id !== inv.id)
  showToast('Invite cancelled')
}

// ── Sessions (real data) ─────────────────────────────────────
const sessions = ref([])
const sessionsLoading = ref(false)
const revokeTarget = ref(null)

async function loadSessions() {
  sessionsLoading.value = true
  try {
    const { data } = await axios.get('/api/access-control/sessions')
    sessions.value = data
  } catch { sessions.value = [] }
  finally { sessionsLoading.value = false }
}

function confirmRevoke(s) { revokeTarget.value = s }
async function doRevoke() {
  try {
    await axios.post(`/api/access-control/sessions/${revokeTarget.value.id}/revoke`)
    const idx = sessions.value.findIndex(s => s.id === revokeTarget.value.id)
    if (idx !== -1) sessions.value[idx] = { ...sessions.value[idx], status: 'revoked' }
    showToast(`Session revoked for ${revokeTarget.value.username}`)
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to revoke session')
  } finally {
    revokeTarget.value = null
  }
}

const sessionCards = computed(() => {
  const todayStr = new Date().toISOString().slice(0, 10)
  return [
    { label: 'Active Sessions',   value: sessions.value.filter(s => s.status === 'active').length,                                                             hint: 'Have logged in at least once', icon: monitorIcon },
    { label: 'Logins Today',      value: sessions.value.filter(s => s.started && s.started.slice(0, 10) === todayStr).length,                                  hint: 'Latest login today',            icon: clockIcon },
    { label: 'Revoked',           value: sessions.value.filter(s => s.status === 'revoked').length,                                                            hint: 'Manually revoked sessions',     icon: shieldIcon },
    { label: 'Unique IPs',        value: new Set(sessions.value.map(s => s.ip).filter(i => i && i !== '—')).size,                                              hint: 'Distinct addresses seen',       icon: globeIcon },
  ]
})

// ── Access logs (real data from accessEvents) ────────────────
const LOG_TYPES = [
  { value: 'login',   label: 'Login' },
  { value: 'discord', label: 'Discord' },
  { value: 'fail',    label: 'Failed Login' },
  { value: 'account', label: 'Account Change' },
  { value: 'other',   label: 'Other' },
]
const logSearch     = ref('')
const logFilterType = ref('')
const logFilterSev  = ref('')

const mappedLogs = computed(() => accessEvents.value.map((ev, i) => {
  const isLoginType = ev.type === 'login' || ev.type === 'discord'
  const isFailType  = ev.type === 'fail'
  return {
    id: i,
    type: ev.type,
    account: (isLoginType || isFailType) ? ev.performed_by : (ev.target || null),
    actor:   (isLoginType || isFailType) ? null : ev.performed_by,
    desc:    ev.action,
    ip:      ev.ip || null,
    time:    ev.created_at,
    sev:     ev.sev,
  }
}))

const filteredLogs = computed(() => {
  let list = mappedLogs.value
  if (logSearch.value) {
    const q = logSearch.value.toLowerCase()
    list = list.filter(l => l.account?.toLowerCase().includes(q) || l.actor?.toLowerCase().includes(q) || l.desc?.toLowerCase().includes(q) || l.ip?.includes(q))
  }
  if (logFilterType.value) list = list.filter(l => l.type === logFilterType.value)
  if (logFilterSev.value)  list = list.filter(l => l.sev === logFilterSev.value)
  return list
})
function logTypeLabel(type) { return LOG_TYPES.find(t => t.value === type)?.label || type }

// ── Access events (real data) ─────────────────────────────────
const accessEvents  = ref([])
const eventsLoading = ref(false)

function classifyEvent(action) {
  if (action.startsWith('Staff login via Discord')) return { type: 'discord', sev: 'info',     icon: discordEvIcon }
  if (action.startsWith('Staff login'))             return { type: 'login',   sev: 'info',     icon: loginIcon }
  if (action.includes('locked'))                    return { type: 'fail',    sev: 'critical', icon: alertIcon }
  if (action.startsWith('Failed login'))            return { type: 'fail',    sev: 'warn',     icon: alertIcon }
  if (action.startsWith('Disabled'))                return { type: 'account', sev: 'warn',     icon: xIcon }
  if (action.startsWith('Enabled'))                 return { type: 'account', sev: 'info',     icon: usersIcon }
  if (action.startsWith('Linked Discord'))          return { type: 'discord', sev: 'info',     icon: discordEvIcon }
  if (action.startsWith('Unlinked Discord'))        return { type: 'discord', sev: 'warn',     icon: discordEvIcon }
  if (action.startsWith('Unlocked'))                return { type: 'account', sev: 'info',     icon: usersIcon }
  return { type: 'other', sev: 'info', icon: editIcon }
}

function timeAgo(ts) {
  const secs = Math.floor((Date.now() - new Date(ts)) / 1000)
  if (secs < 60)    return 'just now'
  if (secs < 3600)  return `${Math.floor(secs / 60)}m ago`
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`
  if (secs < 604800)return `${Math.floor(secs / 86400)}d ago`
  return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

async function loadEvents() {
  eventsLoading.value = true
  try {
    const { data } = await axios.get('/api/access-control/events')
    accessEvents.value = data.map(ev => ({ ...ev, ...classifyEvent(ev.action) }))
  } catch { accessEvents.value = [] }
  finally { eventsLoading.value = false }
}

// ── Overview ─────────────────────────────────────────────────
const ovCards = computed(() => [
  { label: 'Staff Accounts',   value: staff.value.length,                           hint: `${staff.value.filter(s => !s.disabled).length} active`,         icon: usersIcon },
  { label: 'Roles Configured', value: roles.value.length,                           hint: `${roles.value.filter(r => r.locked).length} locked system role${roles.value.filter(r => r.locked).length !== 1 ? 's' : ''}`, icon: shieldIcon },
  { label: 'Discord Linked',   value: staff.value.filter(s => s.discordId).length,  hint: `${staff.value.filter(s => !s.discordId && !s.disabled).length} active without link`, icon: discordEvIcon },
  { label: 'Pending Invites',  value: pendingInvites.value.length,                  hint: pendingInvites.value.length ? 'Awaiting acceptance' : 'None pending', icon: mailIcon },
])

const securityNotices = computed(() => {
  const notices = []
  const noDiscord = staff.value.filter(s => !s.discordId && !s.disabled).length
  if (noDiscord > 0) notices.push({ level: 'warn', text: `${noDiscord} active account${noDiscord !== 1 ? 's have' : ' has'} no Discord linked` })
  const emptyRoles = roles.value.filter(r => !r.locked && (r.pages?.length ?? 0) === 0)
  if (emptyRoles.length > 0) notices.push({ level: 'warn', text: `${emptyRoles.length} role${emptyRoles.length !== 1 ? 's have' : ' has'} no page access configured` })
  const disabled = staff.value.filter(s => s.disabled).length
  if (disabled > 0) notices.push({ level: 'info', text: `${disabled} account${disabled !== 1 ? 's are' : ' is'} currently disabled` })
  if (pendingInvites.value.length > 0) notices.push({ level: 'info', text: `${pendingInvites.value.length} pending invite${pendingInvites.value.length !== 1 ? 's' : ''} awaiting acceptance` })
  if (notices.length === 0) notices.push({ level: 'info', text: 'No security concerns detected' })
  return notices
})

// ── Helpers ──────────────────────────────────────────────────
function defaultColor(key) {
  const MAP = { owner: '#2596be', management: '#dc2626', admin: '#ec4899', viewer: '#9ca3af' }
  return MAP[key] || '#8b5cf6'
}
function roleLabel(r) { return roles.value.find(x => x.key === r)?.label || r }
function rolePillStyle(key) {
  const color = roles.value.find(x => x.key === key)?.color || defaultColor(key)
  return { background: color + '22', color, border: `1px solid ${color}33` }
}
function fmtDate(ts) { return ts ? new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—' }

// ── SVG icons ─────────────────────────────────────────────────
const usersIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
const monitorIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`
const shieldIcon   = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
const mailIcon     = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`
const alertIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
const editIcon     = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`
const clockIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
const globeIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`
const loginIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>`
const discordEvIcon= `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>`
const xIcon        = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`
const lockSvg      = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`

onMounted(() => Promise.all([loadStaff(), loadPerms(), loadEvents(), loadInvites(), loadSessions()]))
</script>

<style scoped>
/* ── Tabs ─────────────────────────────────────────────────── */
.ac-tabs { display: flex; gap: 2px; margin-bottom: 18px; border-bottom: 1px solid var(--border); padding-bottom: 0; }
.ac-tab { padding: 8px 16px; border: none; background: none; color: var(--text-muted); font-size: 13px; font-weight: 600; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; transition: all .15s; font-family: inherit; }
.ac-tab:hover { color: var(--text-secondary); }
.ac-tab.active { color: #fff; border-bottom-color: var(--accent); }

/* ── Controls bar ─────────────────────────────────────────── */
.ac-controls { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.ac-filter-input { background: var(--bg-elevated); border: 1px solid var(--border-light); color: #fff; padding: 6px 10px; border-radius: var(--radius); font-size: 12.5px; outline: none; width: 180px; font-family: inherit; }
.ac-filter-input::placeholder { color: var(--text-muted); }
.ac-filter-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
.ac-filter-select { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-secondary); padding: 6px 10px; border-radius: var(--radius); font-size: 12.5px; outline: none; cursor: pointer; font-family: inherit; }
.ac-count-label { font-size: 12px; color: var(--text-muted); white-space: nowrap; }

/* ── Shared pills / badges ────────────────────────────────── */
.ac-role-pill   { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 20px; font-size: 11.5px; font-weight: 700; }
.ac-status-pill { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 20px; font-size: 11px; font-weight: 600; }
.status-active   { background: rgba(255,255,255,.07); color: var(--text-secondary); }
.status-disabled { background: rgba(248,113,113,.1); color: var(--red); }
.status-locked   { background: rgba(251,146,60,.1);  color: var(--orange); }
.status-revoked  { background: rgba(248,113,113,.1); color: var(--red); }
.ac-discord  { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: #5865F2; }
.ac-not-linked { font-size: 12px; color: var(--text-muted); }
.ac-2fa { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 20px; }
.twofa-on  { background: rgba(255,255,255,.07); color: var(--text-secondary); }
.twofa-off { background: rgba(255,255,255,.06); color: var(--text-muted); }
.ac-muted { font-size: 12px; color: var(--text-muted); }
.ac-mono  { font-family: monospace; font-size: 11.5px; }

/* ── Staff row ────────────────────────────────────────────── */
.ac-staff-row { cursor: pointer; }
.ac-staff-row.row-selected td { background: rgba(255,255,255,.04); }
.row-disabled td { opacity: .5; }
.ac-user-cell { display: flex; align-items: center; gap: 10px; }
.ac-avatar { width: 28px; height: 28px; border-radius: 50%; background: rgba(255,255,255,.1); border: 1px solid var(--border-light); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; flex-shrink: 0; }
.ac-uname { font-weight: 600; font-size: 13.5px; }
.ac-sessions-note { font-size: 11px; color: var(--text-muted); margin-top: 1px; }
.ac-row-acts { display: flex; gap: 4px; flex-wrap: nowrap; }
.ac-row-btn { padding: 4px 9px; border-radius: 5px; font-size: 11.5px; font-weight: 600; cursor: pointer; border: 1px solid var(--border-light); background: rgba(255,255,255,.05); color: var(--text-secondary); transition: all .12s; font-family: inherit; white-space: nowrap; }
.ac-row-btn:hover { background: rgba(255,255,255,.1); color: #fff; }
.ac-row-warn   { color: var(--orange); border-color: rgba(251,146,60,.25); background: rgba(251,146,60,.06); }
.ac-row-warn:hover { background: rgba(251,146,60,.14); }
.ac-row-danger { color: var(--red); border-color: rgba(248,113,113,.25); background: rgba(248,113,113,.06); }
.ac-row-danger:hover { background: rgba(248,113,113,.15); }

/* ── Account drawer ───────────────────────────────────────── */
.ac-drawer-overlay { position: fixed; inset: 0; background: rgba(0,0,0,.4); z-index: 900; display: flex; justify-content: flex-end; }
.ac-drawer { width: 340px; height: 100%; background: var(--bg-surface); border-left: 1px solid var(--border); display: flex; flex-direction: column; overflow: hidden; }
.ac-drawer-head { display: flex; align-items: center; gap: 12px; padding: 18px 16px; border-bottom: 1px solid var(--border); }
.ac-drawer-avatar { width: 40px; height: 40px; border-radius: 50%; background: rgba(255,255,255,.1); border: 1px solid var(--border-light); display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; flex-shrink: 0; }
.ac-drawer-id { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.ac-drawer-name { font-size: 15px; font-weight: 700; color: #fff; }
.ac-drawer-close { background: none; border: none; color: var(--text-muted); font-size: 22px; cursor: pointer; padding: 0 4px; line-height: 1; margin-left: auto; transition: color .15s; }
.ac-drawer-close:hover { color: #fff; }
.ac-drawer-body { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.ac-detail-section { display: flex; flex-direction: column; gap: 0; background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: var(--radius-lg); overflow: hidden; }
.ac-detail-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; font-size: 12.5px; border-bottom: 1px solid var(--border); }
.ac-detail-row:last-child { border-bottom: none; }
.ac-detail-row > span:first-child { color: var(--text-muted); }
.ac-detail-row > span:last-child  { color: var(--text-secondary); font-weight: 500; }
.ac-drawer-actions { display: flex; flex-direction: column; gap: 6px; }
.ac-drawer-act { padding: 9px 14px; border-radius: var(--radius); font-size: 13px; font-weight: 600; cursor: pointer; border: 1px solid var(--border-light); background: rgba(255,255,255,.05); color: var(--text-secondary); transition: all .12s; font-family: inherit; text-align: left; }
.ac-drawer-act:hover { background: rgba(255,255,255,.1); color: #fff; }
.ac-drawer-warn   { color: var(--orange); border-color: rgba(251,146,60,.25); background: rgba(251,146,60,.06); }
.ac-drawer-warn:hover { background: rgba(251,146,60,.14); }
.ac-drawer-danger { color: var(--red); border-color: rgba(248,113,113,.2); background: rgba(248,113,113,.05); }
.ac-drawer-danger:hover { background: rgba(248,113,113,.14); }
.drawer-enter-active, .drawer-leave-active { transition: opacity .2s; }
.drawer-enter-active .ac-drawer, .drawer-leave-active .ac-drawer { transition: transform .22s cubic-bezier(.4,0,.2,1); }
.drawer-enter-from, .drawer-leave-to { opacity: 0; }
.drawer-enter-from .ac-drawer, .drawer-leave-to .ac-drawer { transform: translateX(100%); }

/* ── Overview ─────────────────────────────────────────────── */
.ov-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
@media (max-width: 900px) { .ov-cards { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 500px) { .ov-cards { grid-template-columns: 1fr; } }
.ov-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 14px; display: flex; align-items: flex-start; gap: 10px; transition: transform .15s, border-color .15s; cursor: default; }
.ov-card:hover { transform: translateY(-1px); border-color: rgba(255,255,255,.15); }
.ov-card-icon { width: 30px; height: 30px; border-radius: 7px; background: rgba(255,255,255,.07); display: flex; align-items: center; justify-content: center; color: var(--text-muted); flex-shrink: 0; }
.ov-card-val   { font-size: 20px; font-weight: 700; color: #fff; line-height: 1; margin-bottom: 3px; }
.ov-card-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--text-muted); margin-bottom: 2px; }
.ov-card-hint  { font-size: 11px; color: var(--text-muted); opacity: .7; }

.ov-bottom { display: grid; grid-template-columns: 1fr 272px; gap: 14px; }
@media (max-width: 960px) { .ov-bottom { grid-template-columns: 1fr; } }

.ov-events-card { overflow: hidden; }
.ov-event-list { display: flex; flex-direction: column; }
.ov-event-row { display: flex; align-items: center; gap: 12px; padding: 11px 16px; border-bottom: 1px solid var(--border); transition: background .1s; }
.ov-event-row:last-child { border-bottom: none; }
.ov-event-row:hover { background: rgba(255,255,255,.02); }
.ov-event-icon-wrap { width: 28px; height: 28px; border-radius: 7px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.ev-login   { background: rgba(100,116,139,.15); color: #94A3B8; }
.ev-discord { background: rgba(88,101,242,.15); color: #818cf8; }
.ev-account { background: rgba(251,146,60,.1);  color: var(--orange); }
.ev-fail    { background: rgba(248,113,113,.14);color: var(--red); }
.ev-other   { background: rgba(255,255,255,.06); color: var(--text-muted); }
.ov-event-body { flex: 1; min-width: 0; }
.ov-event-title { font-size: 13px; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ov-event-desc  { font-size: 11.5px; color: var(--text-muted); margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ov-event-right { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex-shrink: 0; }
.ov-event-time  { font-size: 11px; color: var(--text-muted); white-space: nowrap; }

.sev-badge { font-size: 10.5px; font-weight: 700; padding: 1px 7px; border-radius: 20px; text-transform: uppercase; letter-spacing: .04em; }
.sev-info     { background: rgba(255,255,255,.07); color: var(--text-secondary); }
.sev-warn     { background: rgba(251,146,60,.12); color: var(--orange); }
.sev-critical { background: rgba(248,113,113,.12);color: var(--red); }

.ov-right { display: flex; flex-direction: column; gap: 12px; }
.ov-role-dist { display: flex; flex-direction: column; }
.ov-rd-row { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--border); }
.ov-rd-row:last-child { border-bottom: none; }
.ov-rd-dot  { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.ov-rd-name { font-size: 12.5px; color: var(--text-secondary); flex: 1; }
.ov-rd-count { font-size: 13px; font-weight: 700; color: #fff; min-width: 20px; text-align: right; }
.ov-rd-bar-wrap { width: 60px; height: 3px; background: rgba(255,255,255,.08); border-radius: 2px; flex-shrink: 0; overflow: hidden; }
.ov-rd-bar { height: 100%; border-radius: 2px; transition: width .4s ease; opacity: .7; }

.ov-invite-list { display: flex; flex-direction: column; }
.ov-invite-row { display: flex; align-items: center; gap: 10px; padding: 9px 14px; border-bottom: 1px solid var(--border); }
.ov-invite-row:last-child { border-bottom: none; }
.ov-invite-info { flex: 1; min-width: 0; }
.ov-invite-name { font-size: 13px; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ov-invite-meta { font-size: 11px; color: var(--text-muted); margin-top: 1px; }
.ov-invite-footer { padding: 10px 14px; border-top: 1px solid var(--border); }

.ov-notices { display: flex; flex-direction: column; }
.ov-notice  { display: flex; align-items: flex-start; gap: 8px; padding: 9px 14px; border-bottom: 1px solid var(--border); }
.ov-notice:last-child { border-bottom: none; }
.ov-notice-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; margin-top: 4px; }
.notice-info .ov-notice-dot     { background: #64748b; }
.notice-warn .ov-notice-dot     { background: var(--orange); }
.notice-critical .ov-notice-dot { background: var(--red); }
.ov-notice-text { font-size: 12px; color: var(--text-secondary); line-height: 1.4; }

/* ── Roles & Permissions ──────────────────────────────────── */
.pm-chips { display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; align-items: center; }
.pm-chip-wrap { display: flex; align-items: center; position: relative; }
.pm-chip { display: flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 20px; font-size: 12.5px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; transition: all .15s; font-family: inherit; }
.pm-chip.active { background: rgba(255,255,255,.12); color: #fff; border-color: var(--accent); }
.pm-chip.locked { cursor: default; }
.pm-chip-dot   { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.pm-chip-count { font-size: 11px; background: rgba(255,255,255,.1); padding: 1px 6px; border-radius: 10px; font-weight: 700; }
.pm-lock       { display: flex; align-items: center; opacity: .6; }
.pm-chip-del   { width: 18px; height: 18px; border-radius: 50%; border: none; cursor: pointer; background: rgba(239,68,68,.15); color: #ef4444; font-size: 13px; line-height: 1; display: flex; align-items: center; justify-content: center; margin-left: -8px; opacity: 0; transition: opacity .15s; position: relative; z-index: 1; font-family: inherit; }
.pm-chip-wrap:hover .pm-chip-del, .pm-chip-del.visible { opacity: 1; }
.pm-chip-del:hover { background: rgba(239,68,68,.3); }

.pm-locked-card   { display: flex; align-items: flex-start; gap: 16px; padding: 20px; }
.pm-lock-lg       { opacity: .35; flex-shrink: 0; margin-top: 2px; }
.pm-locked-title  { font-weight: 700; font-size: 14px; color: #fff; margin-bottom: 4px; }
.pm-locked-sub    { font-size: 12.5px; color: var(--text-muted); margin-bottom: 14px; }
.pm-locked-pages  { display: flex; flex-wrap: wrap; gap: 6px; }
.pm-page-badge-on { font-size: 11px; padding: 2px 8px; border-radius: 10px; background: rgba(59,130,246,0.12); color: #60A5FA; }

.pm-edit-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: start; }
@media (max-width: 960px) { .pm-edit-grid { grid-template-columns: 1fr; } }
.pm-col { display: flex; flex-direction: column; gap: 14px; }
.pm-section { overflow: hidden; }
.pm-cfg { display: flex; flex-direction: column; gap: 0; }
.pm-cfg-row { display: flex; align-items: center; justify-content: space-between; padding: 11px 16px; border-bottom: 1px solid var(--border); gap: 12px; }
.pm-cfg-row:last-child { border-bottom: none; }
.pm-cfg-label { font-size: 13px; color: var(--text-secondary); font-weight: 500; }
.pm-input { background: var(--bg-base); border: 1px solid var(--border-light); color: #fff; padding: 6px 10px; border-radius: 6px; font-size: 13px; font-family: inherit; outline: none; width: 180px; }
.pm-input:focus { border-color: rgba(255,255,255,.3); }
.pm-color-wrap  { display: flex; align-items: center; gap: 8px; }
.pm-color-input { width: 36px; height: 28px; border: 1px solid var(--border-light); border-radius: 6px; padding: 2px; background: var(--bg-base); cursor: pointer; }
.pm-color-hex   { font-size: 12px; color: var(--text-muted); font-family: monospace; }
.pm-color-preview { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 10px; }

.pm-presets-row { display: flex; align-items: center; gap: 6px; padding: 10px 16px; border-bottom: 1px solid var(--border); }
.pm-presets-lbl { font-size: 11.5px; color: var(--text-muted); }
.pm-preset-btn  { padding: 3px 10px; border-radius: 5px; font-size: 11.5px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; transition: all .12s; font-family: inherit; }
.pm-preset-btn:hover { background: var(--bg-hover); color: #fff; }
.pm-preset-danger { color: rgba(239,68,68,.8); }
.pm-preset-danger:hover { background: rgba(239,68,68,.1); border-color: rgba(239,68,68,.3); color: #ef4444; }

.pm-page-group { }
.pm-page-group-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); padding: 8px 16px 4px; background: rgba(255,255,255,.02); border-bottom: 1px solid var(--border); }
.pm-page-row  { display: flex; align-items: center; justify-content: space-between; padding: 9px 16px; cursor: pointer; border-bottom: 1px solid var(--border); transition: background .1s; }
.pm-page-row:last-child { border-bottom: none; }
.pm-page-row:hover { background: var(--bg-hover); }
.pm-page-on   { background: rgba(59,130,246,0.05); }
.pm-page-on:hover { background: rgba(59,130,246,0.09); }
.pm-page-info { display: flex; align-items: center; gap: 10px; }
.pm-page-name { font-size: 13px; color: #fff; font-weight: 500; }
.pm-page-path { font-size: 11px; color: var(--text-muted); font-family: monospace; }

.pm-toggle      { width: 38px; height: 21px; border-radius: 11px; background: rgba(255,255,255,.12); position: relative; transition: background .2s; flex-shrink: 0; }
.pm-toggle.on   { background: #3B82F6; }
.pm-toggle.toggle-dim { opacity: .35; }
.pm-toggle-knob { position: absolute; top: 3px; left: 3px; width: 15px; height: 15px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 1px 3px rgba(0,0,0,.3); }
.pm-toggle.on .pm-toggle-knob { transform: translateX(17px); }

.pm-cap-group       { }
.pm-cap-group-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); padding: 8px 16px 4px; background: rgba(255,255,255,.02); border-bottom: 1px solid var(--border); }
.pm-cap-row         { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; cursor: pointer; border-bottom: 1px solid var(--border); transition: background .1s; }
.pm-cap-row:last-child { border-bottom: none; }
.pm-cap-row:hover   { background: var(--bg-hover); }
.cap-no-click       { cursor: default; }
.cap-no-click:hover { background: none; }
.pm-cap-info  { flex: 1; }
.pm-cap-name  { font-size: 13px; color: #fff; font-weight: 500; display: flex; align-items: center; gap: 6px; margin-bottom: 2px; }
.pm-cap-desc  { font-size: 11.5px; color: var(--text-muted); }
.pm-risk-badge { font-size: 9.5px; font-weight: 800; padding: 1px 6px; border-radius: 4px; text-transform: uppercase; letter-spacing: .04em; flex-shrink: 0; }
.risk-high      { background: rgba(248,113,113,.15); color: #f87171; }
.risk-owner     { background: rgba(251,146,60,.12);  color: var(--orange); }
.risk-sensitive { background: rgba(139,92,246,.15);  color: #a78bfa; }

.pm-pending      { overflow: hidden; }
.pm-pending-body { padding: 12px 16px; display: flex; flex-direction: column; gap: 6px; }
.pm-pending-role { font-size: 12px; color: var(--text-muted); margin-bottom: 4px; }
.pm-pending-row  { display: flex; align-items: center; gap: 8px; font-size: 12.5px; padding: 3px 0; }
.pm-pending-sym  { font-weight: 800; font-size: 14px; width: 14px; flex-shrink: 0; }
.pm-pending-text { flex: 1; }
.pch-add    .pm-pending-sym { color: var(--text-primary); }
.pch-add    .pm-pending-text { color: var(--text-secondary); }
.pch-remove .pm-pending-sym { color: var(--red); }
.pch-remove .pm-pending-text { color: var(--text-muted); text-decoration: line-through; }
.pm-pending-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 16px; border-top: 1px solid var(--border); }
.pm-save-btn { padding: 7px 18px; border-radius: 8px; font-size: 13px; font-weight: 600; background: var(--accent); color: #fff; border: none; cursor: pointer; transition: opacity .15s; font-family: inherit; }
.pm-save-btn:disabled { opacity: .4; cursor: default; }
.pm-save-msg  { margin-top: 10px; padding: 10px 14px; border-radius: 8px; font-size: 13px; background: var(--bg-elevated); color: var(--text-secondary); border: 1px solid var(--border); }
.pm-save-err  { background: rgba(239,68,68,.08); color: #ef4444; border-color: rgba(239,68,68,.2); }
.pm-new-preset { padding: 6px 14px; border-radius: 8px; font-size: 12.5px; font-weight: 600; background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; transition: all .12s; font-family: inherit; }
.pm-new-preset:hover { background: var(--bg-hover); color: #fff; }
.pm-new-preset.active { background: var(--bg-active); color: #fff; border-color: var(--border-strong); }

/* ── Access logs ──────────────────────────────────────────── */
.log-type-badge { font-size: 10.5px; font-weight: 700; padding: 2px 7px; border-radius: 5px; white-space: nowrap; }
.log-type-login   { background: rgba(100,116,139,.15); color: #94A3B8; }
.log-type-discord { background: rgba(88,101,242,.15); color: #818cf8; }
.log-type-fail    { background: rgba(248,113,113,.12);color: var(--red); }
.log-type-account { background: rgba(251,146,60,.12); color: var(--orange); }
.log-type-other   { background: rgba(255,255,255,.06); color: var(--text-muted); }

/* ── Shared ghost/small buttons ───────────────────────────── */
.ac-ghost-btn { display: flex; align-items: center; padding: 7px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; background: rgba(255,255,255,.07); border: 1px solid var(--border-light); color: var(--text-muted); cursor: pointer; transition: all .15s; font-family: inherit; }
.ac-ghost-btn:hover { background: rgba(255,255,255,.13); color: #fff; }
.ac-sm-btn { padding: 4px 10px; font-size: 12px; }

/* ── Transitions ──────────────────────────────────────────── */
.fade-enter-active, .fade-leave-active { transition: opacity .2s; }
.fade-enter-from,   .fade-leave-to     { opacity: 0; }
.toast { position: fixed; bottom: 24px; right: 24px; z-index: 9000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all .2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

