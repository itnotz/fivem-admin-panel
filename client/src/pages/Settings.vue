<template>
  <div>
    <div class="page-header">
      <h2>Settings</h2>
      <p>Manage your panel preferences, security, sessions, and display options.</p>
    </div>

    <div class="page-body">
      <!-- Tab bar -->
      <div class="st-tabs">
        <button v-for="t in TABS" :key="t.key" class="st-tab" :class="{ active: tab === t.key }" @click="tab = t.key">
          <span class="st-tab-icon" v-html="t.icon" />
          {{ t.label }}
        </button>
      </div>

      <!-- Unsaved changes bar -->
      <transition name="st-bar">
        <div v-if="hasChanges" class="st-unsaved-bar">
          <div class="st-unsaved-dot" />
          <span class="st-unsaved-text">Unsaved changes</span>
          <span style="flex:1" />
          <button class="btn btn-ghost btn-sm" @click="discard">Discard</button>
          <button class="btn btn-primary btn-sm" :disabled="saving" @click="save">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
        </div>
      </transition>

      <!-- ══ PROFILE ══ -->
      <div v-if="tab === 'profile'" class="st-body">
        <!-- Account identity card -->
        <div class="sec-card st-card">
          <div class="sec-header">
            <span class="sec-title">Account</span>
          </div>
          <div class="st-account-wrap">
            <div class="st-account-avatar">{{ user?.username?.[0]?.toUpperCase() }}</div>
            <div class="st-account-info">
              <div class="st-account-name">{{ user?.username }}</div>
              <span class="st-role-pill" :style="rolePillStyle">{{ roleLabel }}</span>
            </div>
          </div>
          <div class="st-detail-grid">
            <div class="st-detail-row"><span class="st-dl">Username</span><span class="st-dv">{{ user?.username }}</span></div>
            <div class="st-detail-row"><span class="st-dl">Role</span><span class="st-dv">{{ roleLabel }}</span></div>
            <div class="st-detail-row">
              <span class="st-dl">Discord</span>
              <span v-if="user?.discordUsername" class="st-dv st-discord">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
                {{ user.discordUsername }}
              </span>
              <span v-else class="st-dv st-muted">Not linked — manage in Access Control</span>
            </div>
            <div class="st-detail-row"><span class="st-dl">Member Since</span><span class="st-dv">{{ user?.createdAt ? fmtDate(user.createdAt) : '—' }}</span></div>
            <div class="st-detail-row"><span class="st-dl">Last Login</span><span class="st-dv">{{ lastLogin || '—' }}</span></div>
          </div>
        </div>

        <!-- Preferences card -->
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Preferences</span></div>
          <div class="st-pref-grid">
            <div class="form-group" style="margin:0">
              <label>Timezone</label>
              <select v-model="settings.timezone">
                <option v-for="tz in TIMEZONES" :key="tz.value" :value="tz.value">{{ tz.label }}</option>
              </select>
            </div>
            <div class="form-group" style="margin:0">
              <label>Date Format</label>
              <select v-model="settings.dateFormat">
                <option value="DD MMM YYYY">DD MMM YYYY (08 May 2025)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (05/08/2025)</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD (2025-05-08)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (08/05/2025)</option>
              </select>
            </div>
            <div class="form-group" style="margin:0">
              <label>Time Format</label>
              <select v-model="settings.timeFormat">
                <option value="12h">12-hour (3:45 PM)</option>
                <option value="24h">24-hour (15:45)</option>
              </select>
            </div>
            <div class="form-group" style="margin:0">
              <label>Default Landing Page</label>
              <select v-model="settings.defaultPage">
                <option value="/dashboard">Dashboard</option>
                <option value="/players">Characters</option>
                <option value="/flagged">Flagged Players</option>
                <option value="/vehicles">Owned Vehicles</option>
                <option value="/inventory">Inventory</option>
                <option value="/billing">Billing</option>
                <option value="/logs">Audit Logs</option>
              </select>
            </div>
          </div>
          <div class="st-helper-note">Changes take effect on your next session.</div>
        </div>
      </div>

      <!-- ══ APPEARANCE ══ -->
      <div v-if="tab === 'appearance'" class="st-body">
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Theme</span></div>
          <div class="st-theme-row">
            <div class="st-theme-opt" :class="{ active: settings.theme === 'dark' }" @click="changeTheme('dark')">
              <div class="st-theme-preview st-theme-dark">
                <div class="st-tp-sidebar" /><div class="st-tp-main"><div class="st-tp-bar" /><div class="st-tp-card" /></div>
              </div>
              <div class="st-theme-label">Dark <span v-if="settings.theme === 'dark'" class="st-active-tag">Active</span></div>
            </div>
            <div class="st-theme-opt" :class="{ active: settings.theme === 'light' }" @click="changeTheme('light')">
              <div class="st-theme-preview st-theme-light">
                <div class="st-tp-sidebar st-tp-ls" /><div class="st-tp-main"><div class="st-tp-bar st-tp-lb" /><div class="st-tp-card st-tp-lc" /></div>
              </div>
              <div class="st-theme-label">Light <span v-if="settings.theme === 'light'" class="st-active-tag">Active</span></div>
            </div>
            <div class="st-theme-opt" :class="{ active: settings.theme === 'system' }" @click="changeTheme('system')">
              <div class="st-theme-preview st-theme-dark">
                <div class="st-tp-sidebar" /><div class="st-tp-main"><div class="st-tp-bar" /><div class="st-tp-card" /></div>
              </div>
              <div class="st-theme-label">System <span v-if="settings.theme === 'system'" class="st-active-tag">Active</span></div>
            </div>
          </div>
        </div>

        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Display</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">UI Density</div>
                <div class="st-row-desc">Controls table row height and spacing throughout the panel.</div>
              </div>
              <div class="st-seg-ctrl">
                <button class="st-seg-btn" :class="{ active: settings.uiDensity === 'compact' }" @click="settings.uiDensity = 'compact'">Compact</button>
                <button class="st-seg-btn" :class="{ active: settings.uiDensity === 'comfortable' }" @click="settings.uiDensity = 'comfortable'">Comfortable</button>
              </div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Sidebar Default</div>
                <div class="st-row-desc">Whether the sidebar is expanded on load.</div>
              </div>
              <div class="st-seg-ctrl">
                <button class="st-seg-btn" :class="{ active: settings.sidebarDefault === 'expanded' }" @click="settings.sidebarDefault = 'expanded'">Expanded</button>
                <button class="st-seg-btn" :class="{ active: settings.sidebarDefault === 'collapsed' }" @click="settings.sidebarDefault = 'collapsed'">Collapsed</button>
              </div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Reduce Motion</div>
                <div class="st-row-desc">Minimises animations and transitions across the panel.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.reduceMotion }" @click="settings.reduceMotion = !settings.reduceMotion"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Show Helper Text</div>
                <div class="st-row-desc">Displays descriptive hints below form fields and settings.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.showHelperText }" @click="settings.showHelperText = !settings.showHelperText"><div class="st-toggle-knob" /></div>
            </div>
          </div>
        </div>

        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Accent Color</span></div>
          <div class="st-accent-row">
            <div
              v-for="c in ACCENT_OPTIONS"
              :key="c.key"
              class="st-accent-swatch"
              :class="{ 'st-accent-active': settings.accentColor === c.key }"
              :style="{ background: c.color }"
              :title="c.label"
              @click="changeAccent(c.key)"
            />
          </div>
        </div>
      </div>

      <!-- ══ SEARCH ══ -->
      <div v-if="tab === 'search'" class="st-body">
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Search Scope</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Default Search Scope</div>
                <div class="st-row-desc">Which data types are included when you search from the global search bar.</div>
              </div>
              <select v-model="settings.searchScope" class="st-select">
                <option value="all">All</option>
                <option value="players">Characters</option>
                <option value="vehicles">Vehicles</option>
                <option value="phones">Phones</option>
                <option value="housing">Housing</option>
                <option value="inventory">Inventory</option>
                <option value="logs">Audit Logs</option>
              </select>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Default Result Limit</div>
                <div class="st-row-desc">Maximum number of results shown per search.</div>
              </div>
              <select v-model="settings.defaultResultLimit" class="st-select">
                <option :value="10">10</option>
                <option :value="25">25</option>
                <option :value="50">50</option>
                <option :value="100">100</option>
              </select>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Open Results In</div>
                <div class="st-row-desc">How search results are displayed when clicked.</div>
              </div>
              <div class="st-seg-ctrl">
                <button class="st-seg-btn" :class="{ active: settings.searchResultsIn === 'full' }" @click="settings.searchResultsIn = 'full'">Full Page</button>
                <button class="st-seg-btn" :class="{ active: settings.searchResultsIn === 'drawer' }" @click="settings.searchResultsIn = 'drawer'">Side Drawer</button>
              </div>
            </div>
          </div>
        </div>

        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Search Behaviour</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Exact Match by Default</div>
                <div class="st-row-desc">Uses exact string matching instead of fuzzy/partial matching.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.exactMatchDefault }" @click="settings.exactMatchDefault = !settings.exactMatchDefault"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Include JSON Fields</div>
                <div class="st-row-desc">Searches inside JSON columns (metadata, details) — may be slower.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.includeJsonInSearch }" @click="settings.includeJsonInSearch = !settings.includeJsonInSearch"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Include Audit Logs</div>
                <div class="st-row-desc">Includes the staff audit log in global search results.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.includeAuditInSearch }" @click="settings.includeAuditInSearch = !settings.includeAuditInSearch"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Save Recent Searches</div>
                <div class="st-row-desc">Stores your recent search terms for quick access.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.saveRecentSearches }" @click="settings.saveRecentSearches = !settings.saveRecentSearches"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Show Suggestions</div>
                <div class="st-row-desc">Shows autocomplete suggestions as you type in the search bar.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.showSuggestions }" @click="settings.showSuggestions = !settings.showSuggestions"><div class="st-toggle-knob" /></div>
            </div>
          </div>
        </div>
      </div>

      <!-- ══ NOTIFICATIONS ══ -->
      <div v-if="tab === 'notifications'" class="st-body">
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Toast Notifications</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Enable Notifications</div>
                <div class="st-row-desc">Show pop-up toasts for actions like saves, errors, and alerts.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.toastsEnabled }" @click="settings.toastsEnabled = !settings.toastsEnabled"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Notification Position</div>
                <div class="st-row-desc">Where toast notifications appear on screen.</div>
              </div>
              <select v-model="settings.toastPosition" class="st-select">
                <option value="bottom-right">Bottom right</option>
                <option value="bottom-left">Bottom left</option>
                <option value="top-right">Top right</option>
                <option value="top-left">Top left</option>
              </select>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Sound Alerts</div>
                <div class="st-row-desc">Play a sound when a notification appears.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.soundAlerts }" @click="settings.soundAlerts = !settings.soundAlerts"><div class="st-toggle-knob" /></div>
            </div>
          </div>
        </div>

        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Notify When</span></div>
          <div class="st-rows">
            <div v-for="n in NOTIFY_EVENTS" :key="n.key" class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">{{ n.label }}</div>
                <div class="st-row-desc">{{ n.desc }}</div>
              </div>
              <div class="st-toggle" :class="{ on: settings[n.key] }" @click="settings[n.key] = !settings[n.key]"><div class="st-toggle-knob" /></div>
            </div>
          </div>
          <div class="st-helper-note">Discord and email notifications require additional configuration.</div>
        </div>
      </div>

      <!-- ══ SECURITY ══ -->
      <div v-if="tab === 'security'" class="st-body">
        <!-- Status cards -->
        <div class="st-sec-cards">
          <div class="st-sec-card st-sec-warn">
            <div class="st-sec-card-icon" v-html="secLockIcon" />
            <div class="st-sec-card-body">
              <div class="st-sec-card-title">2FA Authentication</div>
              <div class="st-sec-card-val">Disabled</div>
            </div>
            <span class="st-pill st-pill-warn">Not configured</span>
          </div>
          <div class="st-sec-card">
            <div class="st-sec-card-icon" v-html="secClockIcon" />
            <div class="st-sec-card-body">
              <div class="st-sec-card-title">Last Login</div>
              <div class="st-sec-card-val">{{ lastLogin || '—' }}</div>
            </div>
          </div>
          <div class="st-sec-card">
            <div class="st-sec-card-icon" v-html="secMonitorIcon" />
            <div class="st-sec-card-body">
              <div class="st-sec-card-title">Last IP</div>
              <div class="st-sec-card-val st-mono">{{ lastIp || '—' }}</div>
            </div>
          </div>
          <div class="st-sec-card">
            <div class="st-sec-card-icon" v-html="secKeyIcon" />
            <div class="st-sec-card-body">
              <div class="st-sec-card-title">Session Token</div>
              <div class="st-sec-card-val">{{ tokenExp || 'Unknown' }}</div>
            </div>
          </div>
        </div>

        <!-- Change password -->
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Change Password</span></div>
          <div class="st-pw-form">
            <div class="form-group" style="margin-bottom:12px">
              <label>Current Password</label>
              <input v-model="pwForm.current" type="password" placeholder="••••••••" autocomplete="current-password" />
            </div>
            <div class="form-group" style="margin-bottom:12px">
              <label>New Password</label>
              <input v-model="pwForm.newPw" type="password" placeholder="Min. 8 characters" autocomplete="new-password" />
            </div>
            <div class="form-group" style="margin-bottom:16px">
              <label>Confirm New Password</label>
              <input v-model="pwForm.confirm" type="password" placeholder="••••••••" autocomplete="new-password" />
            </div>
            <div v-if="pwError" class="error-msg" style="margin-bottom:12px">{{ pwError }}</div>
            <div v-if="pwSuccess" class="st-pw-success">Password changed successfully.</div>
            <button class="btn btn-primary btn-sm" :disabled="pwSaving || !pwForm.current || !pwForm.newPw || !pwForm.confirm" @click="doChangePassword">
              {{ pwSaving ? 'Saving…' : 'Update Password' }}
            </button>
          </div>
        </div>

        <!-- 2FA -->
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Two-Factor Authentication <span class="st-soon-tag" style="margin-left:6px">Soon</span></span></div>
          <div class="st-2fa-placeholder">
            <div class="st-2fa-icon" v-html="secLockIcon" />
            <div class="st-2fa-text">
              <div class="st-2fa-title">2FA is not yet configured</div>
              <div class="st-2fa-desc">Two-factor authentication adds an extra layer of security to your account. Setup will be available in a future update.</div>
            </div>
            <button class="btn btn-ghost btn-sm" disabled>Enable 2FA</button>
          </div>
        </div>

        <!-- Security preferences -->
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Security Preferences</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Login Alerts</div>
                <div class="st-row-desc">Show a notification when your account is signed into from a new session.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.loginAlerts }" @click="settings.loginAlerts = !settings.loginAlerts"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Mask Sensitive Identifiers</div>
                <div class="st-row-desc">Blur license hashes, Discord IDs, and IP addresses by default — reveal on click.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.maskSensitive }" @click="settings.maskSensitive = !settings.maskSensitive"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Hide IP Addresses</div>
                <div class="st-row-desc">Hides IP addresses throughout the panel unless explicitly revealed.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.hideIPs }" @click="settings.hideIPs = !settings.hideIPs"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Clipboard Warning</div>
                <div class="st-row-desc">Shows a brief warning when a sensitive value like a license or Discord ID is copied.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.clipboardWarning }" @click="settings.clipboardWarning = !settings.clipboardWarning"><div class="st-toggle-knob" /></div>
            </div>
          </div>
        </div>
      </div>

      <!-- ══ SESSIONS ══ -->
      <div v-if="tab === 'sessions'" class="st-body">
        <!-- Current session -->
        <div class="sec-card st-card">
          <div class="sec-header">
            <span class="sec-title">Current Session</span>
            <span class="st-pill st-pill-green">Active</span>
          </div>
          <div class="st-detail-grid" style="border-top:none">
            <div class="st-detail-row"><span class="st-dl">Account</span><span class="st-dv">{{ user?.username }}</span></div>
            <div class="st-detail-row"><span class="st-dl">Role</span><span class="st-dv">{{ roleLabel }}</span></div>
            <div class="st-detail-row"><span class="st-dl">Session Started</span><span class="st-dv">{{ tokenIat || '—' }}</span></div>
            <div class="st-detail-row"><span class="st-dl">Expires</span><span class="st-dv">{{ tokenExp || '—' }}</span></div>
            <div class="st-detail-row"><span class="st-dl">Last Login</span><span class="st-dv">{{ lastLogin || '—' }}</span></div>
            <div class="st-detail-row"><span class="st-dl">Last Login IP</span><span class="st-dv st-mono">{{ lastIp || '—' }}</span></div>
          </div>
        </div>

        <!-- Other sessions -->
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Other Sessions</span></div>
          <div class="st-sessions-note">
            <div class="st-sessions-note-icon" v-html="infoIcon" />
            <div>
              <div style="font-size:13px;font-weight:600;color:#fff;margin-bottom:4px">No other sessions detected</div>
              <div style="font-size:12px;color:var(--text-muted)">Session tracking across devices is not yet implemented. Admin-wide session management is available in <strong style="color:var(--text-secondary)">Access Control → Sessions</strong>.</div>
            </div>
          </div>
          <div class="st-sessions-footer">
            <button class="btn btn-ghost btn-sm" disabled>Sign Out Other Sessions</button>
            <button class="btn btn-sm st-btn-danger" disabled>Sign Out All Devices</button>
          </div>
        </div>
      </div>

      <!-- ══ DATA & DISPLAY ══ -->
      <div v-if="tab === 'data'" class="st-body">
        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Table Display</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Rows per Page</div>
                <div class="st-row-desc">Default number of records shown in tables before pagination.</div>
              </div>
              <select v-model="settings.rowsPerPage" class="st-select">
                <option :value="10">10</option>
                <option :value="25">25</option>
                <option :value="50">50</option>
                <option :value="100">100</option>
              </select>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Default Sort Order</div>
                <div class="st-row-desc">How records are sorted when no explicit sort is applied.</div>
              </div>
              <div class="st-seg-ctrl">
                <button class="st-seg-btn" :class="{ active: settings.defaultSortOrder === 'desc' }" @click="settings.defaultSortOrder = 'desc'">Newest First</button>
                <button class="st-seg-btn" :class="{ active: settings.defaultSortOrder === 'asc' }" @click="settings.defaultSortOrder = 'asc'">Oldest First</button>
              </div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Show Record IDs</div>
                <div class="st-row-desc">Displays internal database IDs in table rows.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.showRecordIds }" @click="settings.showRecordIds = !settings.showRecordIds"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Show Advanced Fields</div>
                <div class="st-row-desc">Shows additional low-level database fields not shown by default.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.showAdvancedFields }" @click="settings.showAdvancedFields = !settings.showAdvancedFields"><div class="st-toggle-knob" /></div>
            </div>
          </div>
        </div>

        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">Data Masking & Identifiers</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Mask Discord & License Identifiers</div>
                <div class="st-row-desc">Blurs Discord IDs, license hashes, and similar raw identifiers by default.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.maskDiscordLicense }" @click="settings.maskDiscordLicense = !settings.maskDiscordLicense"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Show Raw Identifiers</div>
                <div class="st-row-desc">Always shows full unmasked identifier strings in record views.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.showRawIdentifiers }" @click="settings.showRawIdentifiers = !settings.showRawIdentifiers"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Copy Values with Prefix</div>
                <div class="st-row-desc">Copies identifiers with their type prefix (e.g. <code>discord:123456</code> instead of just <code>123456</code>).</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.copyWithPrefix }" @click="settings.copyWithPrefix = !settings.copyWithPrefix"><div class="st-toggle-knob" /></div>
            </div>
          </div>
        </div>

        <div class="sec-card st-card">
          <div class="sec-header"><span class="sec-title">JSON Viewer</span></div>
          <div class="st-rows">
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Auto-Expand JSON</div>
                <div class="st-row-desc">Automatically expands JSON fields in record views.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.autoExpandJson }" @click="settings.autoExpandJson = !settings.autoExpandJson"><div class="st-toggle-knob" /></div>
            </div>
            <div class="st-row">
              <div class="st-row-info">
                <div class="st-row-label">Prettify JSON</div>
                <div class="st-row-desc">Formats JSON with indentation for easier reading.</div>
              </div>
              <div class="st-toggle" :class="{ on: settings.prettifyJson }" @click="settings.prettifyJson = !settings.prettifyJson"><div class="st-toggle-knob" /></div>
            </div>
          </div>
        </div>
      </div>

      <!-- ══ SYSTEM ══ -->
      <div v-if="tab === 'system'" class="st-body">
        <div v-if="!isAdmin" class="sec-card st-card">
          <div class="st-restricted">
            <div class="st-restricted-icon" v-html="secLockIcon" />
            <div class="st-restricted-title">Restricted</div>
            <div class="st-restricted-desc">You do not have permission to view system settings.</div>
          </div>
        </div>

        <template v-else>
          <!-- App info -->
          <div class="st-sys-cards">
            <div class="st-sys-card" v-for="c in sysInfoCards" :key="c.label">
              <div class="st-sys-card-label">{{ c.label }}</div>
              <div class="st-sys-card-val" :class="{ 'st-mono': c.mono }">{{ c.value }}</div>
            </div>
          </div>

          <!-- Service status -->
          <div class="sec-card st-card">
            <div class="sec-header">
              <span class="sec-title">Service Status</span>
              <button class="btn btn-ghost btn-sm" :disabled="statusLoading" @click="checkStatus">{{ statusLoading ? 'Checking…' : 'Refresh' }}</button>
            </div>
            <div class="st-rows">
              <div v-for="s in serviceStatus" :key="s.label" class="st-row">
                <div class="st-row-info">
                  <div class="st-row-label">{{ s.label }}</div>
                  <div class="st-row-desc">{{ s.desc }}</div>
                </div>
                <span class="st-pill" :class="s.status === 'ok' ? 'st-pill-green' : s.status === 'unknown' ? 'st-pill-muted' : 'st-pill-warn'">
                  {{ s.status === 'ok' ? 'Online' : s.status === 'unknown' ? 'Unknown' : 'Error' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Audit & logging -->
          <div class="sec-card st-card">
            <div class="sec-header"><span class="sec-title">Audit & Logging</span></div>
            <div class="st-rows">
              <div class="st-row">
                <div class="st-row-info">
                  <div class="st-row-label">Audit Logging</div>
                  <div class="st-row-desc">All staff actions are recorded in the staff_audit_logs table.</div>
                </div>
                <span class="st-pill st-pill-green">Active</span>
              </div>
              <div class="st-row">
                <div class="st-row-info">
                  <div class="st-row-label">Query Runner</div>
                  <div class="st-row-desc">Saved and custom SQL query execution.</div>
                </div>
                <span class="st-pill st-pill-green">Active</span>
              </div>
              <div class="st-row">
                <div class="st-row-info">
                  <div class="st-row-label">Backup System</div>
                  <div class="st-row-desc">Automated database backup scheduling.</div>
                </div>
                <span class="st-pill st-pill-muted">Not configured</span>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Toast -->
    <transition name="toast">
      <div v-if="toast.show" class="st-toast" :class="'st-toast-' + toast.type">{{ toast.msg }}</div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'
import { applyTheme, applyAccent, ACCENT_OPTIONS } from '../composables/useTheme.js'

const { user } = useAuth()

// ── Tabs ──────────────────────────────────────────────────────
const TABS = [
  { key: 'profile',       label: 'Profile',        icon: userIcon },
  { key: 'appearance',    label: 'Appearance',      icon: eyeIcon },
  { key: 'search',        label: 'Search',          icon: searchIcon },
  { key: 'notifications', label: 'Notifications',   icon: bellIcon },
  { key: 'security',      label: 'Security',        icon: shieldIcon },
  { key: 'sessions',      label: 'Sessions',        icon: monitorIcon },
  { key: 'data',          label: 'Data & Display',  icon: tableIcon },
  { key: 'system',        label: 'System',          icon: serverIcon },
]
const tab = ref('profile')

// ── Icons (defined up top so TABS can reference them) ─────────
const userIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
const eyeIcon     = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`
const searchIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`
const bellIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`
const shieldIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
const monitorIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`
const tableIcon   = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="9" x2="9" y2="21"/></svg>`
const serverIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>`
const secLockIcon   = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`
const secClockIcon  = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
const secMonitorIcon= `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`
const secKeyIcon    = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/></svg>`
const infoIcon      = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`

// ── Permissions ───────────────────────────────────────────────
const perms = ref({})
onMounted(async () => {
  try { const { data } = await axios.get('/api/permissions'); perms.value = data } catch {}
  loadSettings()
  loadLoginStats()
  if (tab.value === 'system') checkStatus()
})

const userRoleDef = computed(() => perms.value[user.value?.role])
const isAdmin = computed(() => {
  const r = userRoleDef.value
  return !!(r?.locked || r?.pages?.includes('access-control'))
})
const roleLabel = computed(() => userRoleDef.value?.label || user.value?.role || '—')
const rolePillStyle = computed(() => {
  const color = userRoleDef.value?.color || '#8b5cf6'
  return { background: color + '22', color, border: `1px solid ${color}33` }
})

// ── Settings state ────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  theme: 'dark',
  accentColor: 'blue',
  timezone: 'UTC',
  dateFormat: 'DD MMM YYYY',
  timeFormat: '24h',
  defaultPage: '/dashboard',
  uiDensity: 'compact',
  sidebarDefault: 'expanded',
  reduceMotion: false,
  showHelperText: true,
  searchScope: 'all',
  defaultResultLimit: 25,
  searchResultsIn: 'full',
  exactMatchDefault: false,
  includeJsonInSearch: false,
  includeAuditInSearch: false,
  saveRecentSearches: true,
  showSuggestions: true,
  toastsEnabled: true,
  toastPosition: 'bottom-right',
  soundAlerts: false,
  notifyIntegrity: true,
  notifyRecordUpdate: false,
  notifyQueryDone: true,
  notifyAccessChange: true,
  notifyBackupDone: false,
  loginAlerts: true,
  maskSensitive: true,
  hideIPs: false,
  clipboardWarning: true,
  rowsPerPage: 25,
  defaultSortOrder: 'desc',
  showRecordIds: false,
  showAdvancedFields: false,
  maskDiscordLicense: true,
  showRawIdentifiers: false,
  copyWithPrefix: false,
  autoExpandJson: false,
  prettifyJson: true,
}

const settings = ref({ ...DEFAULT_SETTINGS })
const saved    = ref({ ...DEFAULT_SETTINGS })
const saving   = ref(false)
const hasChanges = computed(() => JSON.stringify(settings.value) !== JSON.stringify(saved.value))

function loadSettings() {
  try {
    const stored = JSON.parse(localStorage.getItem('apollo_settings') || '{}')
    settings.value = { ...DEFAULT_SETTINGS, ...stored }
    saved.value = { ...settings.value }
  } catch {
    saved.value = { ...settings.value }
  }
}

function save() {
  saving.value = true
  try {
    localStorage.setItem('apollo_settings', JSON.stringify(settings.value))
    saved.value = { ...settings.value }
    showToast('Settings saved')
  } finally {
    saving.value = false
  }
}

function discard() {
  settings.value = { ...saved.value }
}

// ── Notification events list ──────────────────────────────────
const NOTIFY_EVENTS = [
  { key: 'notifyIntegrity',    label: 'Integrity Issues Found',    desc: 'Alert when the Integrity Centre detects anomalies.' },
  { key: 'notifyRecordUpdate', label: 'Record Updated',            desc: 'Notify when a character, vehicle, or billing record is changed.' },
  { key: 'notifyQueryDone',    label: 'Query Finished',            desc: 'Show a toast when a SQL or Query Runner query completes.' },
  { key: 'notifyAccessChange', label: 'Access Control Change',     desc: 'Alert when a staff account, role, or permission is modified.' },
  { key: 'notifyBackupDone',   label: 'Backup Completed',          desc: 'Notify when an automated or manual backup finishes.' },
]

// ── Theme & accent ────────────────────────────────────────────
function changeTheme(theme) {
  settings.value.theme = theme
  applyTheme(theme)
  save()
}

function changeAccent(key) {
  settings.value.accentColor = key
  applyAccent(key)
  save()
}

const TIMEZONES = [
  { value: 'UTC',                 label: 'UTC' },
  { value: 'Australia/Sydney',    label: 'Australia/Sydney (AEST)' },
  { value: 'Australia/Melbourne', label: 'Australia/Melbourne (AEST)' },
  { value: 'Australia/Brisbane',  label: 'Australia/Brisbane (AEST)' },
  { value: 'Australia/Perth',     label: 'Australia/Perth (AWST)' },
  { value: 'America/New_York',    label: 'America/New York (ET)' },
  { value: 'America/Chicago',     label: 'America/Chicago (CT)' },
  { value: 'America/Los_Angeles', label: 'America/Los Angeles (PT)' },
  { value: 'Europe/London',       label: 'Europe/London (GMT/BST)' },
  { value: 'Europe/Berlin',       label: 'Europe/Berlin (CET)' },
  { value: 'Asia/Tokyo',          label: 'Asia/Tokyo (JST)' },
]

// ── Password change ───────────────────────────────────────────
const pwForm    = ref({ current: '', newPw: '', confirm: '' })
const pwError   = ref('')
const pwSuccess = ref(false)
const pwSaving  = ref(false)

async function doChangePassword() {
  pwError.value = ''; pwSuccess.value = false
  if (pwForm.value.newPw !== pwForm.value.confirm) { pwError.value = 'New passwords do not match'; return }
  if (pwForm.value.newPw.length < 8) { pwError.value = 'New password must be at least 8 characters'; return }
  pwSaving.value = true
  try {
    await axios.put('/api/auth/password', { currentPassword: pwForm.value.current, newPassword: pwForm.value.newPw })
    pwSuccess.value = true
    pwForm.value = { current: '', newPw: '', confirm: '' }
  } catch (e) { pwError.value = e.response?.data?.error || 'Failed to change password' }
  finally { pwSaving.value = false }
}

// ── Login stats (for profile + security tab) ──────────────────
const lastLogin = ref('')
const lastIp    = ref('')

async function loadLoginStats() {
  try {
    const { data } = await axios.get('/api/access-control/login-stats')
    const mine = data[user.value?.username]
    if (mine) {
      lastLogin.value = mine.lastLogin ? fmtDate(mine.lastLogin) : ''
      lastIp.value    = mine.lastIp || ''
    }
  } catch {}
}

// ── JWT decode for sessions tab ───────────────────────────────
function decodeJwt() {
  try {
    const token = localStorage.getItem('admin_token')
    if (!token) return null
    return JSON.parse(atob(token.split('.')[1]))
  } catch { return null }
}

const tokenIat = computed(() => {
  const p = decodeJwt(); return p ? fmtDate(new Date(p.iat * 1000).toISOString()) : null
})
const tokenExp = computed(() => {
  const p = decodeJwt(); return p ? fmtDate(new Date(p.exp * 1000).toISOString()) : null
})

// ── System status ─────────────────────────────────────────────
const statusLoading = ref(false)
const dbStatus      = ref('unknown')

const sysInfoCards = computed(() => [
  { label: 'Version',     value: '1.0.0' },
  { label: 'Build',       value: 'v1.0.0' },
  { label: 'Environment', value: (import.meta.env.MODE || 'production').toUpperCase() },
  { label: 'Stack',       value: 'Vue 3 + Node.js + MySQL' },
])

const serviceStatus = computed(() => [
  { label: 'Database',       desc: 'MySQL connection via mysql2/promise.',              status: dbStatus.value },
  { label: 'REST API',       desc: 'Express server on configured port.',                status: dbStatus.value },
  { label: 'Audit Logging',  desc: 'staff_audit_logs table — action recording active.', status: 'ok' },
  { label: 'Query Runner',   desc: 'Saved and custom SQL query execution.',              status: 'ok' },
  { label: 'Backups',        desc: 'Automated database backup scheduling.',              status: 'unknown' },
])

async function checkStatus() {
  statusLoading.value = true
  try {
    await axios.get('/api/dashboard')
    dbStatus.value = 'ok'
  } catch { dbStatus.value = 'error' }
  finally { statusLoading.value = false }
}

// ── Helpers ───────────────────────────────────────────────────
function fmtDate(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// ── Toast ─────────────────────────────────────────────────────
const toast = ref({ show: false, msg: '', type: 'success' })
let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}
</script>

<style scoped>
/* ── Tabs ─────────────────────────────────────────────────── */
.st-tabs { display: flex; gap: 2px; margin-bottom: 16px; border-bottom: 1px solid var(--border); overflow-x: auto; padding-bottom: 0; scrollbar-width: none; }
.st-tabs::-webkit-scrollbar { display: none; }
.st-tab { display: flex; align-items: center; gap: 6px; padding: 8px 14px; border: none; background: none; color: var(--text-muted); font-size: 12.5px; font-weight: 600; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; transition: all .15s; font-family: inherit; white-space: nowrap; }
.st-tab:hover { color: var(--text-secondary); }
.st-tab.active { color: #fff; border-bottom-color: var(--accent); }
.st-tab-icon { display: flex; align-items: center; opacity: .7; }
.st-tab.active .st-tab-icon { opacity: 1; }

/* ── Unsaved bar ──────────────────────────────────────────── */
.st-unsaved-bar { display: flex; align-items: center; gap: 10px; background: rgba(124,58,237,.12); border: 1px solid rgba(124,58,237,.3); border-radius: var(--radius); padding: 8px 14px; margin-bottom: 16px; }
.st-unsaved-dot { width: 7px; height: 7px; border-radius: 50%; background: #7c3aed; flex-shrink: 0; }
.st-unsaved-text { font-size: 12.5px; font-weight: 600; color: #a78bfa; }
.st-bar-enter-active, .st-bar-leave-active { transition: all .2s; }
.st-bar-enter-from, .st-bar-leave-to { opacity: 0; transform: translateY(-6px); }

/* ── Body layout ─────────────────────────────────────────── */
.st-body { display: flex; flex-direction: column; gap: 14px; }
.st-card { margin: 0; }

/* ── Settings rows (toggles/selects) ─────────────────────── */
.st-rows { display: flex; flex-direction: column; }
.st-row { display: flex; align-items: center; gap: 16px; padding: 13px 16px; border-bottom: 1px solid var(--border); }
.st-row:last-child { border-bottom: none; }
.st-row-info { flex: 1; min-width: 0; }
.st-row-label { font-size: 13px; font-weight: 500; color: #fff; margin-bottom: 2px; }
.st-row-desc  { font-size: 12px; color: var(--text-muted); line-height: 1.45; }
.st-row-desc code { font-family: 'JetBrains Mono', monospace; font-size: 11px; background: rgba(255,255,255,.07); padding: 1px 5px; border-radius: 4px; }

/* ── Toggle ──────────────────────────────────────────────── */
.st-toggle { width: 36px; height: 20px; border-radius: 20px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.1); cursor: pointer; display: flex; align-items: center; padding: 2px; transition: all .2s; flex-shrink: 0; }
.st-toggle.on { background: rgba(255,255,255,.18); border-color: rgba(255,255,255,.22); }
.st-toggle-knob { width: 14px; height: 14px; border-radius: 50%; background: rgba(255,255,255,.4); transition: transform .2s, background .2s; }
.st-toggle.on .st-toggle-knob { transform: translateX(16px); background: #F8FAFC; }

/* ── Select ──────────────────────────────────────────────── */
.st-select { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); padding: 6px 10px; border-radius: var(--radius); font-size: 12.5px; font-family: inherit; outline: none; cursor: pointer; flex-shrink: 0; max-width: 200px; }
.st-select:focus { border-color: var(--accent); }
.st-select option { background: var(--bg-elevated); }

/* ── Segmented control ───────────────────────────────────── */
.st-seg-ctrl { display: flex; background: rgba(255,255,255,.06); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; flex-shrink: 0; }
.st-seg-btn { padding: 5px 12px; font-size: 12px; font-weight: 500; border: none; background: none; color: var(--text-muted); cursor: pointer; font-family: inherit; transition: all .15s; white-space: nowrap; }
.st-seg-btn.active { background: rgba(255,255,255,.12); color: #fff; font-weight: 600; }
.st-seg-btn:hover:not(.active) { color: var(--text-secondary); }

/* ── Helper note ─────────────────────────────────────────── */
.st-helper-note { font-size: 11.5px; color: var(--text-muted); padding: 10px 16px; border-top: 1px solid var(--border); }

/* ── Status pills ────────────────────────────────────────── */
.st-pill { font-size: 11px; font-weight: 700; padding: 2px 9px; border-radius: 20px; text-transform: uppercase; letter-spacing: .04em; white-space: nowrap; flex-shrink: 0; }
.st-pill-green { background: rgba(255,255,255,.07); color: var(--text-secondary); }
.st-pill-warn  { background: rgba(251,146,60,.12);  color: var(--orange); }
.st-pill-muted { background: rgba(255,255,255,.06); color: var(--text-muted); }
.st-soon-tag   { font-size: 9.5px; font-weight: 700; padding: 1px 6px; border-radius: 20px; background: rgba(255,255,255,.07); color: var(--text-muted); text-transform: uppercase; letter-spacing: .06em; vertical-align: middle; }
.st-active-tag { font-size: 9.5px; font-weight: 700; padding: 1px 6px; border-radius: 20px; background: rgba(255,255,255,.08); color: var(--text-secondary); text-transform: uppercase; letter-spacing: .06em; vertical-align: middle; }

/* ── Profile tab ─────────────────────────────────────────── */
.st-account-wrap { display: flex; align-items: center; gap: 14px; padding: 16px 16px 12px; border-bottom: 1px solid var(--border); }
.st-account-avatar { width: 44px; height: 44px; border-radius: 50%; background: var(--brand-gradient); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700; flex-shrink: 0; }
.st-account-name { font-size: 15px; font-weight: 700; color: #fff; margin-bottom: 5px; }
.st-role-pill { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 20px; font-size: 11.5px; font-weight: 700; }
.st-detail-grid { display: flex; flex-direction: column; }
.st-detail-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; border-bottom: 1px solid var(--border); font-size: 12.5px; gap: 12px; }
.st-detail-row:last-child { border-bottom: none; }
.st-dl { color: var(--text-muted); flex-shrink: 0; }
.st-dv { color: var(--text-secondary); font-weight: 500; text-align: right; }
.st-muted { color: var(--text-muted); }
.st-mono  { font-family: 'JetBrains Mono', monospace; font-size: 11.5px; }
.st-discord { display: inline-flex; align-items: center; gap: 4px; color: #5865F2; font-weight: 600; }
.st-pref-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px; }
@media (max-width: 700px) { .st-pref-grid { grid-template-columns: 1fr; } }

/* ── Appearance tab ──────────────────────────────────────── */
.st-theme-row { display: flex; gap: 12px; padding: 16px; }
.st-theme-opt { cursor: pointer; display: flex; flex-direction: column; gap: 8px; }
.st-theme-opt.active .st-theme-preview { border-color: rgba(255,255,255,.35); box-shadow: 0 0 0 2px rgba(255,255,255,.15); }
.st-theme-preview { width: 110px; height: 72px; border-radius: 8px; border: 2px solid var(--border); overflow: hidden; display: flex; }
.st-theme-dark { background: #0c0e15; }
.st-theme-light { background: #f1f5f9; }
.st-tp-sidebar { width: 30px; background: rgba(255,255,255,.05); }
.st-tp-ls      { background: rgba(0,0,0,.1); }
.st-tp-main    { flex: 1; padding: 6px 5px; display: flex; flex-direction: column; gap: 4px; }
.st-tp-bar  { height: 8px; background: rgba(255,255,255,.06); border-radius: 3px; }
.st-tp-lb   { background: rgba(0,0,0,.08); }
.st-tp-card { flex: 1; background: rgba(255,255,255,.04); border-radius: 3px; border: 1px solid rgba(255,255,255,.06); }
.st-tp-lc   { background: #fff; border-color: rgba(0,0,0,.08); }
.st-theme-label { font-size: 12px; font-weight: 600; color: var(--text-secondary); display: flex; align-items: center; gap: 6px; }
.st-accent-row { display: flex; gap: 10px; padding: 16px; }
.st-accent-swatch { width: 28px; height: 28px; border-radius: 50%; cursor: pointer; border: 2px solid transparent; transition: transform .15s, box-shadow .15s; }
.st-accent-swatch:hover { transform: scale(1.15); }
.st-accent-active { box-shadow: 0 0 0 3px rgba(255,255,255,.85); border-color: transparent; }

/* ── Security tab ────────────────────────────────────────── */
.st-sec-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
@media (max-width: 900px) { .st-sec-cards { grid-template-columns: repeat(2, 1fr); } }
.st-sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 14px; display: flex; align-items: center; gap: 12px; }
.st-sec-card.st-sec-warn { border-color: rgba(251,146,60,.25); background: rgba(251,146,60,.04); }
.st-sec-card-icon { width: 36px; height: 36px; border-radius: 9px; background: rgba(255,255,255,.06); display: flex; align-items: center; justify-content: center; color: var(--text-muted); flex-shrink: 0; }
.st-sec-warn .st-sec-card-icon { background: rgba(251,146,60,.1); color: var(--orange); }
.st-sec-card-body { flex: 1; min-width: 0; }
.st-sec-card-title { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--text-muted); margin-bottom: 3px; }
.st-sec-card-val   { font-size: 13px; font-weight: 600; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.st-pw-form { padding: 16px; }
.st-pw-success { font-size: 12.5px; color: var(--text-primary); background: rgba(255,255,255,.06); border: 1px solid var(--border-strong); border-radius: var(--radius); padding: 10px 12px; margin-bottom: 12px; }
.st-2fa-placeholder { display: flex; align-items: center; gap: 16px; padding: 20px; }
.st-2fa-icon { width: 44px; height: 44px; border-radius: 10px; background: rgba(251,146,60,.1); display: flex; align-items: center; justify-content: center; color: var(--orange); flex-shrink: 0; }
.st-2fa-text { flex: 1; min-width: 0; }
.st-2fa-title { font-size: 13.5px; font-weight: 600; color: #fff; margin-bottom: 4px; }
.st-2fa-desc  { font-size: 12px; color: var(--text-muted); line-height: 1.45; }

/* ── Sessions tab ────────────────────────────────────────── */
.st-sessions-note { display: flex; align-items: flex-start; gap: 12px; padding: 16px; color: var(--text-muted); }
.st-sessions-note-icon { width: 32px; height: 32px; border-radius: 8px; background: rgba(255,255,255,.06); display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 2px; }
.st-sessions-footer { display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--border); }
.st-btn-danger { background: rgba(248,113,113,.08); color: var(--red); border: 1px solid rgba(248,113,113,.2); }
.st-btn-danger:hover:not(:disabled) { background: rgba(248,113,113,.14); }

/* ── System tab ──────────────────────────────────────────── */
.st-restricted { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 48px 24px; text-align: center; }
.st-restricted-icon { width: 48px; height: 48px; border-radius: 12px; background: rgba(255,255,255,.06); display: flex; align-items: center; justify-content: center; color: var(--text-muted); }
.st-restricted-title { font-size: 14px; font-weight: 600; color: #fff; }
.st-restricted-desc  { font-size: 12.5px; color: var(--text-muted); }
.st-sys-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
@media (max-width: 900px) { .st-sys-cards { grid-template-columns: repeat(2, 1fr); } }
.st-sys-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 14px 16px; }
.st-sys-card-label { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--text-muted); margin-bottom: 6px; }
.st-sys-card-val   { font-size: 14px; font-weight: 700; color: #fff; }
.st-mono { font-family: 'JetBrains Mono', monospace; font-size: 12px; }

/* ── Toast ───────────────────────────────────────────────── */
.st-toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 10px 16px; border-radius: var(--radius); font-size: 13px; font-weight: 600; pointer-events: none; box-shadow: 0 8px 32px rgba(0,0,0,.5); }
.st-toast-success { background: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-strong); }
.st-toast-error   { background: rgba(248,113,113,.15); color: var(--red);   border: 1px solid rgba(248,113,113,.3); }
.toast-enter-active, .toast-leave-active { transition: all .25s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

