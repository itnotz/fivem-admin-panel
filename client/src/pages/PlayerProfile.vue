<template>
  <div>
    <div class="page-header profile-phdr">
      <div class="back-btn" @click="router.push('/players')">← Back to Players</div>
    </div>

    <div class="page-body">
      <div v-if="loading" class="loading"><div class="spinner"/>Loading...</div>
      <template v-else-if="player">
      <div class="profile-wrap">
      <div class="profile-main">

        <!-- Flag Banner -->
        <div v-if="activeFlags.length" class="flag-banner-list">
          <div v-for="f in activeFlags" :key="f.id" class="flag-bar">
            <span :class="f.flagged === 2 ? 'flag-badge flag-softban' : 'flag-badge flag-flagged'">{{ f.flagged === 2 ? 'Soft Ban' : 'Flagged' }}</span>
            <span v-if="f.admin_only" class="flag-badge flag-admin">Admin Only</span>
            <span class="flag-bar-reason">{{ f.reason }}</span>
            <span class="flag-bar-sep">|</span>
            <span class="flag-bar-date">{{ formatFlagDate(f.timestamp) }}</span>
            <span class="flag-bar-spacer"/>
            <span class="flag-bar-added">Added by {{ f.added_by_name || f.added_by || 'unknown' }} · {{ formatFlagDate(f.timestamp) }}</span>
            <button v-if="isAdmin" class="flag-remove-btn" :disabled="removingFlag === f.id" @click="removeFlag(f.id)">{{ removingFlag === f.id ? '…' : 'Remove Flag' }}</button>
          </div>
        </div>

        <!-- Profile Header -->
        <div class="profile-header">
          <div class="profile-avatar">
            <img v-if="player.photoId" :src="player.photoId" class="avatar-photo" @error="e => e.target.style.display='none'" />
            <span v-if="!player.photoId">{{ player.firstname?.[0]?.toUpperCase() }}</span>
          </div>
          <div style="flex:1">
            <div class="profile-name">
              {{ player.firstname }} {{ player.lastname }}
              <span v-if="activeFlags.length" class="flag-emoji" :title="activeFlags.length === 1 ? activeFlags[0].reason : activeFlags.length + ' active flags'">🚩</span>
            </div>
            <div class="profile-id">{{ player.identifier }}</div>
            <div class="profile-meta-row">
              <span v-if="player.id" class="profile-meta-item">
                #{{ player.id }}
              </span>
              <span class="profile-meta-sep" v-if="player.id">·</span>
              <span class="profile-meta-item">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
                {{ jobLabel }}{{ gradeLabel ? ' · ' + gradeLabel : '' }}
              </span>
              <span class="profile-meta-sep">·</span>
              <span class="profile-meta-item profile-address">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                <template v-if="editingAddress">
                  <input v-model="addressDraft" class="address-input" @keydown.enter="saveAddress" @keydown.esc="editingAddress=false" autofocus />
                  <button class="address-btn address-save" @click="saveAddress">Save</button>
                  <button class="address-btn address-cancel" @click="editingAddress=false">Cancel</button>
                </template>
                <template v-else>
                  <span class="address-text">{{ player.address || 'No address set' }}</span>
                  <button v-if="isAdmin" class="address-edit-btn" @click="startEditAddress" title="Edit address">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                </template>
              </span>
              <span class="profile-meta-sep">·</span>
              <span class="profile-meta-item" :class="{ 'profile-meta-admin': player.group_name === 'admin' || player.group_name === 'superadmin' || player.group_name === 'management' }">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                {{ player.group_name || 'user' }}
              </span>
            </div>
            <div v-if="player.resit || player.is_dead || player.disabled" style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
              <span v-if="player.resit" class="badge badge-yellow">⚠ Pending Resit</span>
              <span v-if="player.is_dead" class="badge badge-red">☠ Dead</span>
              <span v-if="player.disabled" class="badge badge-yellow">Disabled</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;align-self:flex-start;flex-wrap:wrap;justify-content:flex-end">
            <button class="action-btn" @click="copyToClipboard(player.identifier)">Copy Identifier</button>
            <button class="action-btn" @click="openIpHistory()">IP History<span v-if="summary"> ({{ summary.ipCount }})</span></button>
            <template v-if="isAdmin">
              <button class="btn btn-ghost btn-sm" :disabled="togglingDisable" @click="toggleDisable">{{ player.disabled ? 'Enable' : 'Disable' }}</button>
              <button class="btn-danger btn-sm" @click="openDeleteCharacter">Delete Character</button>
            </template>
          </div>
        </div>

        <!-- Status Strip -->
        <div class="status-strip">
          <div class="status-strip-card">
            <span class="ss-dot" :class="activityMeta.dotClass"/>
            <div class="ss-body">
              <div class="ss-label">Status</div>
              <div class="ss-val">{{ activityMeta.label }}</div>
              <div class="ss-sub">{{ player.last_seen ? relativeTime(player.last_seen) : '—' }}</div>
            </div>
          </div>
          <div class="status-strip-card">
            <span class="ss-icon">⏱</span>
            <div class="ss-body">
              <div class="ss-label">Playtime</div>
              <div class="ss-val">{{ formatPlaytime(statusMeta.lastPlaytime) }}</div>
              <div class="ss-sub">Total Playtime</div>
            </div>
          </div>
          <div class="status-strip-card">
            <span class="ss-icon">📅</span>
            <div class="ss-body">
              <div class="ss-label">Account Age</div>
              <div class="ss-val">{{ player.created_at ? Math.floor((Date.now() - new Date(player.created_at)) / 86400000) + 'd' : '—' }}</div>
              <div class="ss-sub">Since {{ player.created_at ? new Date(player.created_at).toLocaleDateString() : '—' }}</div>
            </div>
          </div>
          <div class="status-strip-card">
            <span class="ss-icon">💰</span>
            <div class="ss-body">
              <div class="ss-label">Net Worth</div>
              <div class="ss-val">${{ Object.values(player.accounts||{}).reduce((a,b)=>a+Number(b||0),0).toLocaleString() }}</div>
              <div class="ss-sub">Cash + Bank</div>
            </div>
          </div>
          <div class="status-strip-card">
            <span class="ss-icon">🕐</span>
            <div class="ss-body">
              <div class="ss-label">Last Seen</div>
              <div class="ss-val">{{ player.last_seen ? relativeTime(player.last_seen) : '—' }}</div>
              <div class="ss-sub">{{ player.last_seen ? new Date(player.last_seen).toLocaleDateString() : 'Never' }}</div>
            </div>
          </div>
          <div class="status-strip-card">
            <span class="ss-icon">👥</span>
            <div class="ss-body">
              <div class="ss-label">Linked Chars</div>
              <div class="ss-val">{{ summary?.siblingCount ?? '…' }}</div>
              <div class="ss-sub">Same Account</div>
            </div>
          </div>
        </div>

        <!-- Tabs -->
        <div class="tabs">
          <div v-for="t in tabList" :key="t.key" class="tab" :class="{active:tab===t.key}" @click="tab=t.key">{{ t.label }}</div>
        </div>

        <!-- ── General ── -->
        <template v-if="tab==='general'">
          <div class="general-grid">

            <!-- COL 1: Character Details + Social Profiles -->
            <div class="g-col">
              <div class="sec-card">
                <div class="sec-header">
                  <span class="sec-title">Character Details</span>
                  <div v-if="isAdmin" class="sec-actions">
                    <template v-if="!editing.character"><button class="btn btn-ghost btn-sm" @click="startEdit('character')">Edit</button></template>
                    <template v-else>
                      <button class="btn btn-ghost btn-sm" :disabled="saving.character" @click="cancelEdit('character')">Cancel</button>
                      <button class="btn btn-primary btn-sm" :disabled="saving.character" @click="saveCharacter">{{ saving.character ? 'Saving…' : 'Save' }}</button>
                    </template>
                  </div>
                </div>
                <div style="padding:0">
                  <div class="econ-row">
                    <span class="econ-label">First Name</span>
                    <span v-if="!editing.character" class="econ-val econ-plain">{{ player.firstname || '—' }}</span>
                    <input v-else type="text" v-model="editChar.firstname" class="field-input econ-input" />
                  </div>
                  <div class="econ-row">
                    <span class="econ-label">Last Name</span>
                    <span v-if="!editing.character" class="econ-val econ-plain">{{ player.lastname || '—' }}</span>
                    <input v-else type="text" v-model="editChar.lastname" class="field-input econ-input" />
                  </div>
                  <div class="econ-row">
                    <span class="econ-label">Date of Birth</span>
                    <span v-if="!editing.character" class="econ-val econ-plain">{{ player.dateofbirth || '—' }}</span>
                    <input v-else type="text" v-model="editChar.dateofbirth" class="field-input econ-input" placeholder="YYYY-MM-DD" />
                  </div>
                  <div class="econ-row">
                    <span class="econ-label">Sex</span>
                    <span v-if="!editing.character" class="econ-val econ-plain">{{ player.sex === 'm' || player.sex === 0 ? 'Male' : player.sex === 'f' || player.sex === 1 ? 'Female' : '—' }}</span>
                    <select v-else v-model="editChar.sex" class="field-input econ-input"><option value="m">Male</option><option value="f">Female</option></select>
                  </div>
                  <div class="econ-row">
                    <span class="econ-label">Height</span>
                    <span v-if="!editing.character" class="econ-val econ-plain">{{ player.height ? player.height + ' cm' : '—' }}</span>
                    <input v-else type="number" v-model.number="editChar.height" class="field-input econ-input" placeholder="cm" />
                  </div>
                  <template v-if="!editing.character">
                    <div class="econ-row">
                      <span class="econ-label">{{ playerPhones.length > 1 ? 'Phone(s)' : 'Phone' }}</span>
                      <span class="econ-val" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
                        <template v-if="playerPhones.length">
                          <span v-for="(phone, i) in playerPhones" :key="phone" style="display:inline-flex;align-items:center;gap:4px">
                            <DatabaseLink :value="phone" to="/phones" :params="{ search: phone }" :copyable="true" />
                            <span v-if="i < playerPhones.length - 1" style="color:var(--text-muted)">·</span>
                          </span>
                        </template>
                        <DatabaseLink v-else :value="player.phone_number" to="/phones" :params="{ search: player.phone_number }" :copyable="true" />
                      </span>
                    </div>
                  </template>
                  <div v-if="editing.character" class="econ-row">
                    <span class="econ-label">Phone</span>
                    <input type="text" v-model="editChar.phone_number" class="field-input econ-input" />
                  </div>
                  <div class="econ-row">
                    <span class="econ-label">Last Property</span>
                    <span v-if="!editing.character" class="econ-val">
                      <DatabaseLink :value="player.last_property" to="/housing" :params="{ search: player.last_property }" />
                    </span>
                    <input v-else type="text" v-model="editChar.last_property" class="field-input econ-input" />
                  </div>
                  <template v-if="repData.length">
                    <div v-for="item in repData" :key="item.key" class="econ-row">
                      <span class="econ-label" style="text-transform:capitalize">{{ item.key }} Rep</span>
                      <span class="econ-val econ-plain">{{ item.val }}</span>
                    </div>
                  </template>
                  <div class="econ-divider"/>
                  <div class="econ-row econ-meta">
                    <span class="econ-label">Created</span>
                    <span class="econ-val econ-date">{{ player.created_at ? new Date(player.created_at).toLocaleString() : '—' }}</span>
                  </div>
                  <div class="econ-row econ-meta">
                    <span class="econ-label">Last Seen</span>
                    <span class="econ-val econ-date">{{ player.last_seen ? new Date(player.last_seen).toLocaleString() : '—' }}</span>
                  </div>
                </div>
              </div>

            </div>

            <!-- COL 2: Money & Economy + Job & Group + Known Aliases -->
            <div class="g-col">
              <div class="sec-card">
                <div class="sec-header">
                  <span class="sec-title">Money & Economy</span>
                  <div v-if="isAdmin" class="sec-actions">
                    <template v-if="!editing.money"><button class="btn btn-ghost btn-sm" @click="startEdit('money')">Edit</button></template>
                    <template v-else>
                      <button class="btn btn-ghost btn-sm" :disabled="saving.money" @click="cancelEdit('money')">Cancel</button>
                      <button class="btn btn-primary btn-sm" :disabled="saving.money" @click="saveMoney">{{ saving.money ? 'Saving…' : 'Save' }}</button>
                    </template>
                  </div>
                </div>
                <div style="padding:0">
                  <div v-for="(v, k) in player.accounts" :key="k" class="econ-row">
                    <span class="econ-label">{{ {'black_money':'Dirty Money','bank':'Bank','money':'Cash'}[k] || (k.charAt(0).toUpperCase() + k.slice(1)) }}</span>
                    <span v-if="!editing.money" class="econ-val">${{ Number(v || 0).toLocaleString() }}</span>
                    <input v-else type="number" v-model.number="editAccounts[k]" class="field-input econ-input" />
                  </div>
                  <div class="econ-divider"/>
                  <div class="econ-row econ-total">
                    <span class="econ-label">Total Networth</span>
                    <span class="econ-val">${{ Object.values(player.accounts||{}).reduce((a,b)=>a+Number(b||0),0).toLocaleString() }}</span>
                  </div>
                  <div class="econ-row">
                    <span class="econ-label">Unpaid Bills</span>
                    <span class="econ-val" :style="(summary?.billing?.unpaid ?? 0) > 0 ? 'color:var(--red)' : ''">
                      ${{ Number(summary?.billing?.total_owed || 0).toLocaleString() }}
                    </span>
                  </div>
                  <div v-if="summary?.lastMoneyUpdate" class="econ-row econ-meta">
                    <span class="econ-label">Last Money Update</span>
                    <span class="econ-val econ-date">{{ formatRcDate(summary.lastMoneyUpdate) }}</span>
                  </div>
                </div>
              </div>

              <div class="sec-card">
                <div class="sec-header">
                  <span class="sec-title">Job & Group</span>
                  <div v-if="isAdmin" class="sec-actions">
                    <template v-if="!editing.job && !editing.group">
                      <button class="btn btn-ghost btn-sm" @click="startEdit('job')">Edit Job</button>
                      <button class="btn btn-ghost btn-sm" @click="startEdit('group')">Edit Group</button>
                    </template>
                    <template v-else-if="editing.job">
                      <button class="btn btn-ghost btn-sm" :disabled="saving.job" @click="cancelEdit('job')">Cancel</button>
                      <button class="btn btn-primary btn-sm" :disabled="saving.job" @click="saveJob">{{ saving.job ? 'Saving…' : 'Save Job' }}</button>
                    </template>
                    <template v-else-if="editing.group">
                      <button class="btn btn-ghost btn-sm" :disabled="saving.group" @click="cancelEdit('group')">Cancel</button>
                      <button class="btn btn-primary btn-sm" :disabled="saving.group" @click="saveGroup">{{ saving.group ? 'Saving…' : 'Save Group' }}</button>
                    </template>
                  </div>
                </div>
                <div style="padding:0">
                  <div class="econ-row">
                    <span class="econ-label">Job</span>
                    <span v-if="!editing.job" class="econ-val">
                      <DatabaseLink :value="player.job || 'unemployed'" to="/players" :params="{ search: player.job || '' }" />
                    </span>
                    <select v-else v-model="editJob" @change="loadGrades" class="field-input econ-input">
                      <option v-for="j in jobs" :key="j.name" :value="j.name">{{ j.label }} ({{ j.name }})</option>
                    </select>
                  </div>
                  <div class="econ-row">
                    <span class="econ-label">Job Grade</span>
                    <span v-if="!editing.job" class="econ-val econ-plain">{{ player.job_grade ?? 0 }}</span>
                    <select v-else v-model="editGrade" class="field-input econ-input">
                      <option v-for="g in grades" :key="g.grade" :value="g.grade">{{ g.grade }} — {{ g.label }}</option>
                    </select>
                  </div>
                  <div class="econ-divider"/>
                  <div class="econ-row">
                    <span class="econ-label">Group</span>
                    <span v-if="!editing.group" class="econ-val econ-plain" style="text-transform:capitalize">{{ player.group_name || 'user' }}</span>
                    <select v-else v-model="editGroup" class="field-input econ-input">
                      <option value="user">user</option>
                      <option value="cat">cat</option>
                      <option value="dev">dev</option>
                      <option value="admin">admin</option>
                    </select>
                  </div>
                  <div v-if="summary?.lastJobUpdate" class="econ-row econ-meta">
                    <span class="econ-label">Last Job Update</span>
                    <span class="econ-val econ-date">{{ formatRcDate(summary.lastJobUpdate) }}</span>
                  </div>
                </div>
              </div>

            </div>

            <!-- COL 3: Identifiers (with aliases inside) + Other Affiliations -->
            <div class="g-col">
              <div class="sec-card">
                <div class="sec-header"><span class="sec-title">Identifiers</span></div>
                <div style="padding:0">
                  <div v-if="!summary?.playerIdentifiers?.length && summaryLoading" style="padding:10px 16px;color:var(--text-muted);font-size:12px">Loading…</div>
                  <div v-for="ident in (summary?.playerIdentifiers || [])" :key="ident" class="id-row">
                    <span class="id-label">{{ identifierLabel(ident)[0] }}</span>
                    <span class="id-val" :title="ident">{{ identifierLabel(ident)[1] }}</span>
                    <button v-if="!ident.startsWith('ip:')" class="id-copy-btn" @click="router.push({ path: '/players', query: { search: ident.split(':').slice(1).join(':') } })" title="Search players by this identifier">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </button>
                    <button class="id-copy-btn" @click="copyToClipboard(identifierLabel(ident)[1])" title="Copy">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    </button>
                  </div>
                  <div class="id-row" style="border-bottom:none">
                    <span class="id-label">IP Addresses</span>
                    <span class="id-val">{{ summary?.ipCount ?? '…' }} <span class="id-link" @click="openIpHistory()">View History</span></span>
                  </div>
                </div>
              </div>

              <!-- Other Affiliations compact card -->
              <div class="sec-card">
                <div class="sec-header">
                  <span class="sec-title">Saved Jobs</span>
                  <button v-if="isAdmin" class="btn btn-ghost btn-sm" @click="addJobModal=true">+ Add</button>
                </div>
                <div style="padding:0">
                  <div v-if="!userJobs.length" style="padding:8px 14px;color:var(--text-muted);font-size:12px">None</div>
                  <div v-for="j in userJobs" :key="j.job" class="ja-job-row">
                    <span class="ja-job-name">{{ j.job_label || j.job }}</span>
                    <span class="ja-job-grade">{{ j.grade }}<span v-if="j.grade_label && j.grade_label !== String(j.grade)"> · {{ j.grade_label }}</span></span>
                    <button v-if="isAdmin" class="userjob-remove" :disabled="removingJob===j.job" @click="removeUserJob(j.job)">×</button>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </template>

        <!-- ── Inventory ── -->
        <template v-else-if="tab==='inventory'">
          <div class="sec-card" style="padding:0">
          <!-- Toolbar -->
          <div class="tab-toolbar">
            <div class="tab-search-wrap">
              <svg class="tab-search-icon" viewBox="0 0 20 20" fill="none"><circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
              <input v-model="invSearch" type="text" placeholder="Search items by name or code…" class="tab-search" />
            </div>
            <select v-model="invSort" class="tab-filter-btn" style="cursor:pointer">
              <option value="slot">Sort: Slot</option>
              <option value="name">Sort: Name</option>
              <option value="count">Sort: Count</option>
              <option value="weight">Sort: Weight</option>
            </select>
            <label class="tab-filter-btn" style="display:flex;align-items:center;gap:5px;cursor:pointer">
              <div class="inv-toggle-track" :class="{ active: showMeta }" @click="showMeta = !showMeta">
                <div class="inv-toggle-thumb"/>
              </div>
              <span>Metadata</span>
            </label>
            <button v-if="isAdmin" class="btn btn-ghost btn-sm" @click="openAddItem">+ Add Item</button>
            <span class="tab-count">{{ filteredInventory.length }} items</span>
          </div>

          <div v-if="!filteredInventory.length" class="inv-empty">
            {{ invSearch ? 'No items match your search.' : 'Inventory is empty.' }}
          </div>
          <template v-else>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th class="col-slot">SLOT</th>
                    <th>ITEM</th>
                    <th class="inv-col-code">CODE NAME</th>
                    <th class="col-count">QTY</th>
                    <th class="col-weight">WEIGHT</th>
                    <th>METADATA</th>
                    <th v-if="isAdmin" class="col-actions"></th>
                  </tr>
                </thead>
                <tbody>
                  <template v-for="item in pagedInventory" :key="itemKey(item)">
                    <tr class="inv-row" :class="{ 'inv-expanded': showMeta || expandedItems.has(itemKey(item)) }" @click="toggleItem(item)">
                      <td class="inv-slot"><span class="inv-slot-chip">{{ item.slot ?? '—' }}</span></td>
                      <td>
                        <div class="inv-item-name" :class="{ 'inv-weapon': isWeapon(item) }">{{ formatItemName(item.name) }}</div>
                      </td>
                      <td class="inv-col-code"><span class="inv-item-raw">{{ item.name }}</span></td>
                      <td><span class="inv-count-pill">×{{ item.count }}</span></td>
                      <td class="inv-weight-cell">{{ calcWeight(item) }}</td>
                      <td>
                        <div class="inv-tags">
                          <span v-if="item.metadata?.ammo !== undefined" class="inv-tag tag-ammo">{{ item.metadata.ammo }} ammo</span>
                          <span v-if="item.metadata?.serial" class="inv-tag tag-serial">{{ item.metadata.serial }}</span>
                          <span v-if="item.metadata?.durability !== undefined" class="inv-tag" :class="durClass(item.metadata.durability)">{{ Math.round(item.metadata.durability) }}%</span>
                          <span v-if="item.metadata?.quality !== undefined" class="inv-tag tag-quality">{{ Math.round(item.metadata.quality) }}% quality</span>
                          <span v-if="item.metadata?.components?.length" class="inv-tag tag-comp">{{ item.metadata.components.length }} mod{{ item.metadata.components.length !== 1 ? 's' : '' }}</span>
                          <span v-if="hasExtraMeta(item)" class="inv-tag tag-meta" @click.stop="toggleItem(item)">+meta</span>
                        </div>
                      </td>
                      <td v-if="isAdmin" class="col-actions" @click.stop>
                        <div class="inv-actions">
                          <button class="inv-edit-btn" @click.stop="openEditItem(item)">Edit</button>
                          <button class="inv-remove-btn" @click.stop="confirmRemoveItem(item)">×</button>
                        </div>
                      </td>
                    </tr>
                    <tr v-if="showMeta || expandedItems.has(itemKey(item))" class="inv-detail-row">
                      <td :colspan="isAdmin ? 7 : 6">
                        <div class="inv-detail">
                          <div v-if="item.metadata?.ammo !== undefined" class="inv-detail-field">
                            <div class="inv-detail-label">Ammo</div>
                            <div class="inv-detail-val">{{ item.metadata.ammo }} rounds</div>
                          </div>
                          <div v-if="item.metadata?.serial" class="inv-detail-field">
                            <div class="inv-detail-label">Serial</div>
                            <div class="inv-detail-val inv-detail-mono">{{ item.metadata.serial }}</div>
                          </div>
                          <div v-if="item.metadata?.durability !== undefined" class="inv-detail-field">
                            <div class="inv-detail-label">Durability</div>
                            <div class="inv-detail-val">
                              <div class="dur-bar"><div class="dur-fill" :class="durClass(item.metadata.durability)" :style="{ width: item.metadata.durability + '%' }"></div></div>
                              <span class="dur-pct" :class="durClass(item.metadata.durability)">{{ item.metadata.durability.toFixed(1) }}%</span>
                            </div>
                          </div>
                          <div v-if="item.metadata?.quality !== undefined" class="inv-detail-field">
                            <div class="inv-detail-label">Quality</div>
                            <div class="inv-detail-val">{{ Number(item.metadata.quality).toFixed(1) }}%</div>
                          </div>
                          <div v-if="item.metadata?.components?.length" class="inv-detail-field inv-detail-wide">
                            <div class="inv-detail-label">Components / Attachments</div>
                            <div class="inv-components">
                              <span class="comp-tag" v-for="c in item.metadata.components" :key="c">{{ formatComponent(c) }}</span>
                            </div>
                          </div>
                          <template v-for="(val, key) in extraMeta(item)" :key="key">
                            <div class="inv-detail-field">
                              <div class="inv-detail-label">{{ key }}</div>
                              <div class="inv-detail-val">{{ val }}</div>
                            </div>
                          </template>
                          <div v-if="!item.metadata || !Object.keys(item.metadata).length" class="inv-detail-field">
                            <div class="inv-detail-val" style="color:var(--text-muted);font-size:12px">No metadata</div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </template>
                </tbody>
              </table>
            </div>
            <!-- Pagination -->
            <div class="inv-pagination">
              <span class="inv-page-info">Showing {{ filteredInventory.length === 0 ? 0 : (invPage - 1) * invPerPage + 1 }} to {{ Math.min(invPage * invPerPage, filteredInventory.length) }} of {{ filteredInventory.length }} items</span>
              <div class="inv-page-controls">
                <button class="inv-page-btn" :disabled="invPage === 1" @click="invPage--">‹</button>
                <button v-for="p in invTotalPages" :key="p" class="inv-page-btn" :class="{ active: p === invPage }" @click="invPage = p">{{ p }}</button>
                <button class="inv-page-btn" :disabled="invPage === invTotalPages" @click="invPage++">›</button>
              </div>
              <div class="inv-perpage">
                <select v-model.number="invPerPage" class="inv-sort-select" style="font-size:11px;padding:4px 6px">
                  <option :value="10">10 / page</option>
                  <option :value="25">25 / page</option>
                  <option :value="50">50 / page</option>
                  <option :value="100">100 / page</option>
                </select>
              </div>
            </div>
          </template>
          </div>
        </template>

        <!-- ── Vehicles ── -->
        <template v-else-if="tab==='vehicles'">
          <div class="sec-card" style="padding:0">
          <!-- Toolbar -->
          <div class="tab-toolbar">
            <div class="tab-search-wrap">
              <svg class="tab-search-icon" viewBox="0 0 20 20" fill="none"><circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
              <input v-model="vehSearch" type="text" placeholder="Search plate or model…" class="tab-search" />
            </div>
            <div class="tab-filters">
              <button v-for="f in vehFilters" :key="f.key" class="tab-filter-btn" :class="{ active: vehFilter === f.key }" @click="vehFilter = f.key">{{ f.label }}</button>
            </div>
            <select v-model="vehSort" class="tab-filter-btn" style="cursor:pointer">
              <option value="last_accessed">Sort: Last Accessed</option>
              <option value="mileage">Sort: Mileage</option>
              <option value="plate">Sort: Plate</option>
              <option value="model">Sort: Model</option>
            </select>
            <button v-if="isAdmin" class="btn btn-ghost btn-sm" @click="openAddVehicle">+ Add Vehicle</button>
            <span class="tab-count">{{ filteredVehicles.length }} vehicles</span>
          </div>

          <div v-if="!filteredVehicles.length" class="inv-empty">
            {{ vehicles.length ? 'No vehicles match the current filter.' : 'No vehicles owned.' }}
          </div>
          <template v-else>
            <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th class="veh-col-plate">Plate</th>
                      <th>Model</th>
                      <th class="veh-col-type">Type</th>
                      <th class="veh-col-status">Status</th>
                      <th class="veh-col-mileage">Mileage</th>
                      <th class="veh-col-accessed">Last Accessed</th>
                      <th v-if="isAdmin" class="veh-col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="v in pagedVehicles" :key="v.plate" class="inv-row">
                      <td>
                        <div class="plate-wrap">
                          <div class="plate-badge">
                            <span class="plate-num">{{ v.plate }}</span>
                          </div>
                          <button class="plate-fav-btn" :class="{ active: v.fav }" @click.stop="toggleFav(v)" title="Toggle favourite">{{ v.fav ? '★' : '☆' }}</button>
                          <button class="plate-link-btn" @click.stop="router.push({ path: '/vehicles', query: { search: v.plate } })" title="Search in Vehicles">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                          </button>
                        </div>
                      </td>
                      <td>
                        <div class="veh-model">{{ v.model ? v.model.replace(/_/g,' ').toUpperCase() : '—' }}</div>
                        <div v-if="v.nickname" class="veh-nickname">{{ v.nickname }}</div>
                        <div class="veh-meta-row">
                          <span v-if="v.job" class="veh-job-tag">{{ v.job }}</span>
                          <span v-if="formatObtained(v.obtained)" class="veh-ob-tag" :class="formatObtained(v.obtained).cls">{{ formatObtained(v.obtained).label }}</span>
                        </div>
                      </td>
                      <td><span class="badge badge-gray" style="font-size:10px;text-transform:capitalize">{{ v.type || 'car' }}</span></td>
                      <td>
                        <span v-if="v.impound"                   class="badge badge-red">Impounded</span>
                        <span v-else-if="v.stolen"               class="badge badge-yellow">Stolen</span>
                        <span v-else-if="v.stored || v.in_garage" class="badge badge-gray">Stored</span>
                        <span v-else                              class="badge badge-gray">Out</span>
                      </td>
                      <td class="veh-mileage">{{ v.mileage != null ? Number(v.mileage).toFixed(1) + ' km' : '—' }}</td>
                      <td class="veh-accessed">{{ v.last_accessed ? new Date(v.last_accessed).toLocaleString() : '—' }}</td>
                      <td v-if="isAdmin" class="veh-col-actions">
                        <div class="inv-actions">
                          <button class="inv-edit-btn" @click.stop="openVehicleEdit(v)">Edit</button>
                          <button class="inv-remove-btn" @click.stop="confirmRemoveVehicle(v)">×</button>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            <!-- Pagination -->
            <div class="inv-pagination">
              <span class="inv-page-info">Showing {{ filteredVehicles.length === 0 ? 0 : (vehPage - 1) * vehPerPage + 1 }} to {{ Math.min(vehPage * vehPerPage, filteredVehicles.length) }} of {{ filteredVehicles.length }} vehicles</span>
              <div class="inv-page-controls">
                <button class="inv-page-btn" :disabled="vehPage === 1" @click="vehPage--">‹</button>
                <button v-for="p in vehTotalPages" :key="p" class="inv-page-btn" :class="{ active: p === vehPage }" @click="vehPage = p">{{ p }}</button>
                <button class="inv-page-btn" :disabled="vehPage === vehTotalPages" @click="vehPage++">›</button>
              </div>
              <div class="inv-perpage">
                <select v-model.number="vehPerPage" class="inv-sort-select" style="font-size:11px;padding:4px 6px" @change="vehPage=1">
                  <option :value="10">10 / page</option>
                  <option :value="25">25 / page</option>
                  <option :value="50">50 / page</option>
                </select>
              </div>
            </div>
          </template>
          </div>
        </template>

        <!-- ── Phones ── -->
        <template v-else-if="tab==='phones'">
          <div class="sec-card" style="padding:0">
            <div class="tab-toolbar">
              <div class="tab-search-wrap">
                <svg class="tab-search-icon" viewBox="0 0 20 20" fill="none"><circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                <input v-model="phoneSearch" type="text" placeholder="Search number, name or social…" class="tab-search" />
              </div>
              <span class="tab-count">{{ filteredPhones.length }} / {{ phones.length }} phone{{ phones.length !== 1 ? 's' : '' }}</span>
            </div>
            <div v-if="!phones.length" class="inv-empty">No phones registered to this player.</div>
            <div v-else-if="!filteredPhones.length" class="empty" style="padding:24px">No phones match</div>
            <div v-else class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Phone Number</th>
                    <th>Name</th>
                    <th>Social Profiles</th>
                    <th>Status</th>
                    <th>Last Seen</th>
                    <th>ID</th>
                    <th v-if="isAdmin" class="veh-col-actions"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="ph in filteredPhones" :key="ph.id" class="inv-row">
                    <td>
                      <input v-if="phoneEditing?.id === ph.id" v-model="phoneEditing.phone_number" class="inline-edit mono" />
                      <span v-else class="phone-number">
                        <DatabaseLink :value="ph.phone_number" to="/phones" :params="{ search: ph.phone_number }" :copyable="true" />
                      </span>
                    </td>
                    <td>
                      <input v-if="phoneEditing?.id === ph.id" v-model="phoneEditing.name" class="inline-edit" />
                      <span v-else class="phone-name">{{ ph.name || '—' }}</span>
                    </td>
                    <td>
                      <div class="phone-social-list">
                        <span v-if="ph.twitter_username" class="phone-social-pill" title="Birdy">🐦 {{ ph.twitter_username }}<span v-if="ph.twitter_verified" class="phone-verified"> ✓</span></span>
                        <span v-if="ph.ig_username"      class="phone-social-pill" title="Instapic">📷 {{ ph.ig_username }}<span v-if="ph.ig_verified" class="phone-verified"> ✓</span></span>
                        <span v-if="ph.dc_username"      class="phone-social-pill" title="Darkchat">💬 {{ ph.dc_username }}</span>
                        <span v-if="!ph.twitter_username && !ph.ig_username && !ph.dc_username" style="color:var(--text-muted);font-size:11px">—</span>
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
                    <td><span class="phone-id">{{ ph.id }}</span></td>
                    <td v-if="isAdmin">
                      <div class="inv-actions" style="gap:4px">
                        <template v-if="phoneEditing?.id === ph.id">
                          <button class="inv-remove-btn" @click="savePhone">✓</button>
                          <button class="inv-remove-btn" @click="phoneEditing = null">✕</button>
                        </template>
                        <template v-else>
                          <button class="inv-remove-btn" @click="phoneEditing = { id: ph.id, phone_number: ph.phone_number, name: ph.name || '' }">✎</button>
                          <button class="inv-remove-btn" @click="phoneDeleteTarget = ph">×</button>
                        </template>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ── Houses ── -->
        <template v-else-if="tab==='houses'">
          <div v-if="!houses.length" class="empty" style="padding:48px">No properties owned</div>
          <div v-else class="sec-card" style="padding:0">
            <div class="tab-toolbar">
              <div class="tab-search-wrap">
                <svg class="tab-search-icon" viewBox="0 0 20 20" fill="none"><circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                <input v-model="houseSearch" type="text" placeholder="Search address or ID…" class="tab-search" />
              </div>
              <span class="tab-count">{{ filteredHouses.length }} properties</span>
            </div>
            <div v-if="!filteredHouses.length" class="empty" style="padding:24px">No properties match</div>
            <div v-else class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Address</th>
                    <th>Status</th>
                    <th>For Sale</th>
                    <th>Price</th>
                    <th>Shell</th>
                    <th>Keys</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="h in filteredHouses" :key="h.houseId" class="house-row" @click="router.push('/housing?search=' + encodeURIComponent(h.houseId))">
                    <td><span class="badge badge-gray" style="font-family:'JetBrains Mono',monospace">{{ h.houseId }}</span></td>
                    <td style="font-weight:600">{{ h.address || '—' }}</td>
                    <td><span :class="'badge ' + (h.locked ? 'badge-red' : 'badge-gray')">{{ h.locked ? 'Locked' : 'Unlocked' }}</span></td>
                    <td><span :class="'badge ' + (h.for_sale ? 'badge-gray' : 'badge-gray')">{{ h.for_sale ? 'For Sale' : 'Private' }}</span></td>
                    <td>
                      <span v-if="h.for_sale" style="color:var(--text-primary);font-weight:600;font-family:'JetBrains Mono',monospace">${{ Number(h.sale_price || 0).toLocaleString() }}</span>
                      <span v-else style="color:var(--text-muted)">—</span>
                    </td>
                    <td style="font-family:'JetBrains Mono',monospace;color:var(--text-secondary)">{{ h.shell_model || '—' }}</td>
                    <td><span class="badge badge-gray">{{ parseHouseKeys(h.houseKeys).length }} key{{ parseHouseKeys(h.houseKeys).length !== 1 ? 's' : '' }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ── Flags ── -->
        <template v-else-if="tab==='flags'">
          <div v-if="!player.flaggedRecords?.length" class="empty" style="padding:48px">No flag history</div>
          <div v-else class="card" style="padding:0">
            <div class="tab-toolbar">
              <div class="tab-search-wrap">
                <svg class="tab-search-icon" viewBox="0 0 20 20" fill="none"><circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                <input v-model="flagSearch" type="text" placeholder="Search reason or added by…" class="tab-search" />
              </div>
              <span class="tab-count">{{ filteredFlags.length }} / {{ player.flaggedRecords.length }} flag{{ player.flaggedRecords.length !== 1 ? 's' : '' }}</span>
            </div>
            <div v-if="!filteredFlags.length" class="empty" style="padding:24px">No flags match</div>
            <div v-else class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:100px">Status</th>
                  <th>Reason</th>
                  <th style="width:140px">Added By</th>
                  <th style="width:100px">Date</th>
                  <th style="width:80px;text-align:center">Admin Only</th>
                  <th v-if="isAdmin" style="width:80px"></th>
                </tr>
              </thead>
              <tbody>
                  <tr v-for="f in filteredFlags" :key="f.id" class="inv-row" :class="{ editing: flagEditing?.id === f.id }">
                    <template v-if="flagEditing?.id === f.id">
                      <td>
                        <select v-model.number="flagEditing.flagged" class="inline-edit" style="width:auto">
                          <option :value="1">Flagged</option>
                          <option :value="2">Soft Ban</option>
                          <option :value="0">Disabled</option>
                        </select>
                      </td>
                      <td><input v-model="flagEditing.reason" class="inline-edit" /></td>
                      <td></td>
                      <td></td>
                      <td>
                        <select v-model.number="flagEditing.admin_only" class="inline-edit" style="width:auto">
                          <option :value="1">Yes</option>
                          <option :value="0">No</option>
                        </select>
                      </td>
                      <td class="act-cell">
                        <button class="row-save-btn" @click="saveFlagEdit" :disabled="savingFlag">Save</button>
                        <button class="row-act-icon" @click="flagEditing = null" title="Cancel">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </td>
                    </template>
                    <template v-else>
                      <td>
                        <span v-if="f.flagged === 2" class="badge badge-yellow">Soft Ban</span>
                        <span v-else-if="f.flagged === 1" class="badge badge-red">Flagged</span>
                        <span v-else class="badge badge-gray">Disabled</span>
                      </td>
                      <td style="font-weight:500">{{ f.reason }}</td>
                      <td style="color:var(--text-secondary)">{{ f.added_by_name || f.added_by || '—' }}</td>
                      <td style="color:var(--text-muted)">{{ formatFlagDate(f.timestamp) }}</td>
                      <td style="text-align:center">
                        <span v-if="f.admin_only" class="badge" style="background:rgba(139,92,246,0.12);color:#a78bfa;border:1px solid rgba(139,92,246,0.25)">Yes</span>
                        <span v-else class="badge badge-gray">No</span>
                      </td>
                      <td v-if="isAdmin" class="act-cell">
                        <button class="row-act-icon" @click="flagEditing = { id: f.id, flagged: f.flagged, reason: f.reason, admin_only: f.admin_only ? 1 : 0, license: f.license, added_by: f.added_by, notify: f.notify }" title="Edit">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button class="row-act-icon danger" @click="flagDeleteTarget = f" title="Delete">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                        </button>
                      </td>
                    </template>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ── Transactions ── -->
        <template v-else-if="tab==='transactions'">
          <div v-if="transactionsLoading" class="loading"><div class="spinner"/>Loading transactions…</div>
          <div v-else class="sec-card" style="padding:0">
            <div class="tab-toolbar">
              <div class="tab-search-wrap">
                <svg class="tab-search-icon" viewBox="0 0 20 20" fill="none"><circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                <input v-model="txSearch" type="text" placeholder="Search description or type…" class="tab-search" />
              </div>
              <div class="tab-filters">
                <button class="tab-filter-btn" :class="{ active: txStatusFilter==='all' }"       @click="txStatusFilter='all'">All</button>
                <button class="tab-filter-btn" :class="{ active: txStatusFilter==='in' }"        @click="txStatusFilter='in'">Incoming</button>
                <button class="tab-filter-btn" :class="{ active: txStatusFilter==='out' }"       @click="txStatusFilter='out'">Outgoing</button>
                <button class="tab-filter-btn" :class="{ active: txStatusFilter==='pending' }"   @click="txStatusFilter='pending'">Pending</button>
                <button class="tab-filter-btn" :class="{ active: txStatusFilter==='completed' }" @click="txStatusFilter='completed'">Paid</button>
              </div>
              <button v-if="isAdmin" class="btn btn-ghost btn-sm" @click="openTxModal()">+ Add Invoice</button>
              <span class="tab-count">{{ filteredTransactions.length }} records</span>
            </div>
            <div v-if="!transactions.length" class="empty" style="padding:24px">No transaction history found</div>
            <div v-else-if="!filteredTransactions.length" class="empty" style="padding:24px">No transactions match</div>
            <div v-else class="table-wrap">
              <table>
                <tbody>
                  <tr v-for="tx in filteredTransactions" :key="tx.id" class="tx-row">
                    <td class="tx-type">{{ formatTxType(tx) }}</td>
                    <td class="tx-desc">{{ txDescription(tx) }}</td>
                    <td class="tx-amount" :class="Number(tx.amount) >= 0 ? 'tx-pos' : 'tx-neg'">
                      {{ Number(tx.amount) >= 0 ? '+' : '-' }}${{ Number(Math.abs(tx.amount||0)).toLocaleString() }}
                    </td>
                    <td><span :class="txStatusClass(tx.status)">{{ txStatusLabel(tx.status) }}</span></td>
                    <td>
                      <div class="tx-date-wrap">
                        <span class="tx-date-abs">{{ formatRcDate(tx.created_at) }}</span>
                        <span class="tx-date-rel">{{ relativeTime(tx.created_at) }}</span>
                      </div>
                    </td>
                    <td v-if="isAdmin" class="tx-actions" @click.stop>
                      <div class="inv-actions">
                        <button class="inv-edit-btn" @click="openTxModal(tx)">Edit</button>
                        <button class="inv-remove-btn" @click="deleteTx(tx)">×</button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ── Audit Log ── -->
        <template v-else-if="tab==='auditlog'">
          <div v-if="auditLogLoading" class="loading"><div class="spinner"/>Loading audit log…</div>
          <div v-else-if="!auditLogData.length" class="empty" style="padding:48px">No audit log entries found</div>
          <div v-else class="sec-card" style="padding:0">
            <div class="tab-toolbar">
              <div class="tab-search-wrap">
                <svg class="tab-search-icon" viewBox="0 0 20 20" fill="none"><circle cx="9" cy="9" r="5.5" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
                <input v-model="auditSearch" type="text" placeholder="Search action or staff…" class="tab-search" />
              </div>
              <span class="tab-count">{{ filteredAuditLog.length }} entries</span>
            </div>
            <div v-if="!filteredAuditLog.length" class="empty" style="padding:24px">No entries match</div>
            <div v-else class="table-wrap">
              <table>
                <tbody>
                  <tr v-for="(rc, i) in filteredAuditLog" :key="i" class="rc-table-row" :class="rcRowType(rc)">
                    <td style="font-weight:500">{{ formatRcAction(rc) }}</td>
                    <td style="color:var(--text-secondary)">{{ rc.performer_name || rc.performed_by || 'system' }}</td>
                    <td style="color:var(--text-muted)">{{ formatRcDate(rc.created_at) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ── Identifiers ── -->
        <template v-else-if="tab==='identifiers'">
          <div class="general-grid" style="grid-template-columns:1fr 1fr">

            <div class="sec-card">
              <div class="sec-header"><span class="sec-title">Linked Identifiers</span></div>
              <div style="padding:0">
                <div v-if="!summary?.playerIdentifiers?.length && summaryLoading" style="padding:10px 16px;color:var(--text-muted);font-size:12px">Loading…</div>
                <div v-for="ident in (summary?.playerIdentifiers || [])" :key="ident" class="id-row">
                  <span class="id-label">{{ identifierLabel(ident)[0] }}</span>
                  <span class="id-val" :title="identifierLabel(ident)[1]">{{ identifierLabel(ident)[1] }}</span>
                  <button class="id-copy-btn" @click="copyToClipboard(identifierLabel(ident)[1])" title="Copy">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  </button>
                </div>
              </div>
            </div>

            <div class="sec-card">
              <div class="sec-header">
                <span class="sec-title">IP Overview</span>
                <span style="font-size:10px;color:var(--text-muted)">{{ summary?.ipCount ?? '…' }} unique IPs</span>
              </div>
              <div style="padding:0">
                <div v-if="!summary?.currentIp && !ipHistory.length" style="padding:10px 16px;color:var(--text-muted);font-size:12px">
                  <span v-if="summaryLoading">Loading…</span>
                  <span v-else>No IP data</span>
                </div>
                <div v-if="summary?.currentIp" class="id-row">
                  <span class="id-label">Current IP</span>
                  <span class="id-val" style="font-family:'JetBrains Mono',monospace">{{ summary.currentIp }}</span>
                  <button class="id-copy-btn" @click="copyToClipboard(summary.currentIp)" title="Copy">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                  </button>
                </div>
                <div v-if="summary?.first_seen" class="id-row">
                  <span class="id-label">First Seen</span>
                  <span class="id-val">{{ formatRcDate(summary.first_seen) }}</span>
                </div>
                <div class="id-row" style="border-bottom:none">
                  <span class="id-label">IP History</span>
                  <span class="id-val"><span class="id-link" @click="openIpHistory()">View {{ summary?.ipCount ?? '' }} IPs</span></span>
                </div>
              </div>
            </div>

          </div>

          <!-- Known Aliases -->
          <div v-if="aliases.length" class="sec-card" style="margin-top:14px">
            <div class="sec-header"><span class="sec-title">Known Aliases</span><span style="font-size:10px;color:var(--text-muted)">{{ aliases.length }} unique names</span></div>
            <div class="alias-pills" style="padding:12px 16px">
              <span v-for="(alias, i) in aliases" :key="i" class="alias-pill">{{ alias }}</span>
            </div>
          </div>

          <!-- Full login session table -->
          <div class="sec-card" style="margin-top:14px">
            <div class="sec-header">
              <span class="sec-title">Login Sessions</span>
              <span style="font-size:10px;color:var(--text-muted)">{{ identifiers.length }} records</span>
            </div>
            <div style="padding:0">
              <div v-if="!identifiers.length" style="padding:14px 16px;color:var(--text-muted);font-size:13px">No session records</div>
              <div v-else class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style="width:140px">IP Address</th>
                      <th>CFX Name</th>
                      <th>Steam</th>
                      <th style="width:100px">Discord</th>
                      <th style="width:160px">Recorded At</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, i) in identifiers" :key="i">
                      <td style="font-family:'JetBrains Mono',monospace;font-size:11.5px">{{ row.ip || '—' }}</td>
                      <td style="font-size:12px;color:var(--text-secondary)">{{ row.cfx_name || '—' }}</td>
                      <td style="font-size:11px;color:var(--text-muted);font-family:'JetBrains Mono',monospace">{{ row.steam ? row.steam.slice(0,18) + (row.steam.length > 18 ? '…' : '') : '—' }}</td>
                      <td style="font-size:11px;color:var(--text-muted)">{{ row.discord || '—' }}</td>
                      <td style="font-size:11px;color:var(--text-muted)">{{ formatRcDate(row.recorded_at) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </template>

      </div><!-- /profile-main -->

      <!-- Sidebar -->
      <div class="profile-sidebar">
        <!-- Player Summary -->
        <div class="sec-card">
          <div class="sec-header"><span class="sec-title">Player Summary</span></div>
          <div class="sidebar-body">
            <div class="sb-row">
              <span class="sb-label">Flags Active</span>
              <span class="sb-val" :style="activeFlags.length ? 'color:var(--red)' : ''">{{ activeFlags.length }} / {{ player.flaggedRecords?.length || 0 }}</span>
            </div>
            <div class="sb-row">
              <span class="sb-label">Other Chars</span>
              <span class="sb-val">{{ summary?.siblingCount ?? '…' }}</span>
            </div>
            <div class="sb-row">
              <span class="sb-label">Unpaid Bills</span>
              <span class="sb-val" :style="(summary?.billing?.unpaid ?? 0) > 0 ? 'color:var(--red)' : ''">{{ summary?.billing?.unpaid ?? '…' }}</span>
            </div>
            <div class="sb-row">
              <span class="sb-label">Account Age</span>
              <span class="sb-val">{{ player.created_at ? Math.floor((Date.now() - new Date(player.created_at)) / 86400000) + 'd' : '—' }}</span>
            </div>
            <div class="sb-row">
              <span class="sb-label">Playtime</span>
              <span class="sb-val">{{ formatPlaytime(statusMeta.lastPlaytime) }}</span>
            </div>
            <div class="sb-row">
              <span class="sb-label">Last Seen</span>
              <span class="sb-val">{{ player.last_seen ? new Date(player.last_seen).toLocaleDateString() : '—' }}</span>
            </div>
            <div class="sb-row">
              <span class="sb-label">Properties</span>
              <span class="sb-val">{{ summary?.propertyCount ?? '…' }}</span>
            </div>
            <div class="sb-row">
              <span class="sb-label">Vehicles</span>
              <span class="sb-val">{{ summary?.vehicleCount ?? '…' }}</span>
            </div>
          </div>
        </div>

        <!-- Data Health -->
        <div class="sec-card">
          <div class="sec-header"><span class="sec-title">Data Health</span></div>
          <div class="sidebar-body">
            <div class="dh-row">
              <span :class="'dh-dot ' + (player.id ? 'dh-ok' : 'dh-err')"/>
              <span class="dh-label">User Row</span>
              <span class="dh-status">{{ player.id ? 'OK' : 'Missing' }}</span>
            </div>
            <div class="dh-row">
              <span :class="'dh-dot ' + (player.photoId ? 'dh-ok' : 'dh-warn')"/>
              <span class="dh-label">MDT Profile</span>
              <span class="dh-status">{{ player.photoId ? 'Has photo' : 'No photo' }}</span>
            </div>
            <div class="dh-row">
              <span :class="'dh-dot ' + ((summary?.inventoryCount ?? 0) > 0 ? 'dh-ok' : 'dh-neutral')"/>
              <span class="dh-label">Inventory</span>
              <span class="dh-status">{{ summary?.inventoryCount ?? '…' }} items</span>
            </div>
            <div class="dh-row">
              <span :class="'dh-dot ' + ((summary?.vehicleCount ?? 0) > 0 ? 'dh-ok' : 'dh-neutral')"/>
              <span class="dh-label">Vehicles</span>
              <span class="dh-status">{{ summary?.vehicleCount ?? '…' }} owned</span>
            </div>
            <div class="dh-row">
              <span :class="'dh-dot ' + ((summary?.playerIdentifiers?.length ?? 0) > 0 ? 'dh-ok' : 'dh-err')"/>
              <span class="dh-label">Identifiers</span>
              <span class="dh-status">{{ (summary?.playerIdentifiers?.length ?? 0) + (summary?.ipCount ?? 0) }} linked</span>
            </div>
          </div>
        </div>

        <!-- Other Characters -->
        <div class="sec-card general-siblings">
          <div class="sec-header">
            <span class="sec-title">Other Characters</span>
          </div>
          <div style="padding:0">
            <div v-if="siblingsLoading" style="padding:7px 14px;color:var(--text-muted);font-size:12px">Loading…</div>
            <div v-else-if="!siblings.length" style="padding:7px 14px;color:var(--text-muted);font-size:12px">No other characters</div>
            <div v-else>
              <div v-for="s in siblings" :key="s.identifier" class="sibling-row" @click="router.push('/players/' + encodeURIComponent(s.identifier))">
                <div class="sibling-avatar">{{ s.firstname?.[0]?.toUpperCase() }}</div>
                <div class="sibling-info">
                  <div class="sibling-name">{{ s.firstname }} {{ s.lastname }}</div>
                  <div class="sibling-meta">{{ formatSiblingJob(s.job) }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>


      </div><!-- /profile-sidebar -->

      </div><!-- /profile-wrap -->

      <!-- Full-width activity row — only shown on General tab -->
      <div v-if="tab === 'general'" class="general-bottom-grid" style="margin-top:14px">

        <!-- Recent Changes / Audit Timeline -->
        <div class="sec-card">
          <div class="sec-header">
            <span class="sec-title">Recent Changes / Audit Timeline</span>
            <button class="btn btn-ghost btn-sm" @click="tab='auditlog'">View Full Log</button>
          </div>
          <div style="padding:0">
            <div v-if="!summary?.recentChanges?.length" style="padding:14px 16px;color:var(--text-muted);font-size:13px">No recent changes recorded</div>
            <div v-else class="rct-scroll">
              <div v-for="(rc, i) in summary.recentChanges" :key="i" class="rct-row">
                <span class="rct-dot" :class="rcDotClass(rc)"/>
                <span class="rct-date">{{ formatRcDate(rc.created_at) }}</span>
                <span class="rct-action">{{ formatRcAction(rc) }}</span>
                <span class="rct-by">by {{ rc.performer_name || rc.performed_by || 'system' }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Transaction History -->
        <div class="sec-card">
          <div class="sec-header">
            <div>
              <span class="sec-title">Transaction History</span>
              <span style="font-size:11px;color:var(--text-muted);font-weight:400;margin-left:6px">(Latest 100)</span>
            </div>
            <button class="btn btn-ghost btn-sm" @click="tab='transactions'">View All Transactions</button>
          </div>
          <div style="padding:0">
            <div v-if="transactionsLoading" style="padding:14px 16px;color:var(--text-muted);font-size:13px">Loading…</div>
            <div v-else-if="!transactions.length" style="padding:14px 16px;color:var(--text-muted);font-size:13px">No transaction history</div>
            <div v-else class="table-wrap tx-table-wrap">
              <table>
                <tbody>
                  <tr v-for="tx in transactions.slice(0, 10)" :key="tx.id" class="tx-row">
                    <td class="tx-type">{{ formatTxType(tx) }}</td>
                    <td class="tx-desc">{{ txDescription(tx) }}</td>
                    <td class="tx-amount" :class="Number(tx.amount) >= 0 ? 'tx-pos' : 'tx-neg'">
                      {{ Number(tx.amount) >= 0 ? '+' : '-' }}${{ Number(Math.abs(tx.amount||0)).toLocaleString() }}
                    </td>
                    <td><span :class="txStatusClass(tx.status)">{{ txStatusLabel(tx.status) }}</span></td>
                    <td>
                      <div class="tx-date-wrap">
                        <span class="tx-date-abs">{{ formatRcDate(tx.created_at) }}</span>
                        <span class="tx-date-rel">{{ relativeTime(tx.created_at) }}</span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      </template>
      <div v-else class="empty">Player not found</div>
    </div>

    <!-- Invoice Modal (Add / Edit) -->
    <div v-if="txModal.open" class="modal-overlay" @click.self="txModal.open=false">
      <div class="modal">
        <h3>{{ txModal.id ? 'Edit Invoice' : 'Add Invoice' }}</h3>
        <div class="form-group">
          <label>Sender / Business Name</label>
          <input v-model="txModal.sender_label" type="text" placeholder="e.g. Pacifico Motors" />
        </div>
        <div class="form-group">
          <label>Recipient Label</label>
          <input v-model="txModal.recipient_label" type="text" placeholder="e.g. Player Name" />
        </div>
        <div class="form-group">
          <label>Description / Summary</label>
          <input v-model="txModal.summary" type="text" placeholder="e.g. Vehicle Purchase" />
        </div>
        <div class="form-group">
          <label>Amount ($)</label>
          <input v-model.number="txModal.amount" type="number" min="0" placeholder="0" />
        </div>
        <div class="form-group">
          <label>Status</label>
          <select v-model="txModal.status">
            <option value="pending">Pending</option>
            <option value="completed">Completed / Paid</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="txModal.open=false">Cancel</button>
          <button class="btn btn-primary" :disabled="txModal.saving" @click="saveTx">{{ txModal.saving ? 'Saving…' : (txModal.id ? 'Save Changes' : 'Add Invoice') }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Invoice Confirmation -->
    <div v-if="txDeleteConfirm.open" class="modal-overlay" @click.self="txDeleteConfirm.open=false">
      <div class="modal" style="max-width:380px">
        <h3 style="color:var(--danger,#ef4444)">Delete Invoice</h3>
        <p style="font-size:13px;color:var(--text-muted);margin:8px 0 4px">Are you sure you want to delete this invoice? This cannot be undone.</p>
        <div v-if="txDeleteConfirm.tx" style="background:var(--bg-elevated);border:1px solid var(--border);border-radius:var(--radius);padding:8px 12px;margin:12px 0;font-size:12px">
          <div style="font-weight:600;color:var(--text)">{{ txDeleteConfirm.tx.sender_label || txDeleteConfirm.tx.description || 'Invoice' }}</div>
          <div style="color:var(--text-muted);margin-top:2px">${{ Math.abs(Number(txDeleteConfirm.tx.amount||0)).toLocaleString() }}</div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="txDeleteConfirm.open=false">Cancel</button>
          <button class="btn" style="background:var(--danger,#ef4444);color:#fff;border-color:var(--danger,#ef4444)" :disabled="txDeleteConfirm.deleting" @click="confirmDeleteTx">{{ txDeleteConfirm.deleting ? 'Deleting…' : 'Delete Invoice' }}</button>
        </div>
      </div>
    </div>

    <!-- Toast -->
    <transition name="toast">
      <div v-if="toast.show" class="toast" :class="'toast-' + toast.type">{{ toast.msg }}</div>
    </transition>

    <!-- Add Item Modal -->
    <div v-if="addItemModal" class="modal-overlay" @click.self="addItemModal=false">
      <div class="modal">
        <h3>Add Item to Inventory</h3>
        <div class="form-group">
          <label>Item Name <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addItemForm.name" placeholder="e.g. weapon_pistol or bread" autofocus />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Count <span style="color:var(--red)">*</span></label>
            <input type="number" v-model.number="addItemForm.count" min="1" placeholder="1" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Slot # <span style="color:var(--text-muted);font-weight:400">(optional)</span></label>
            <input type="number" v-model="addItemForm.slot" min="1" placeholder="auto" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Ammo <span style="color:var(--text-muted);font-weight:400">(weapons)</span></label>
            <input type="number" v-model="addItemForm.ammo" min="0" placeholder="—" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Serial # <span style="color:var(--text-muted);font-weight:400">(weapons)</span></label>
            <input type="text" v-model="addItemForm.serial" placeholder="—" />
          </div>
        </div>
        <div class="form-group">
          <label>Extra Metadata <span style="color:var(--text-muted);font-weight:400">(JSON, optional)</span></label>
          <textarea v-model="addItemForm.metaRaw" rows="2" placeholder='{"quality": 100}' style="font-family:monospace;font-size:12px;resize:vertical"></textarea>
        </div>
        <div v-if="addItemError" class="error-msg">{{ addItemError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="addingItem" @click="addItemModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="addingItem" @click="doAddItem">{{ addingItem ? 'Adding…' : 'Add Item' }}</button>
        </div>
      </div>
    </div>

    <!-- Edit Item Modal -->
    <div v-if="editItemModal" class="modal-overlay" @click.self="editItemModal=false">
      <div class="modal">
        <h3>Edit Item — <span style="font-family:monospace;color:var(--yellow);font-size:14px">Slot {{ editItemForm.slot }}</span></h3>
        <div style="display:grid;grid-template-columns:1fr auto;gap:12px;align-items:end">
          <div class="form-group" style="margin:0">
            <label>Item Name <span style="color:var(--red)">*</span></label>
            <input type="text" v-model="editItemForm.name" placeholder="item_name" />
          </div>
          <div class="form-group" style="margin:0;width:90px">
            <label>Count <span style="color:var(--red)">*</span></label>
            <input type="number" v-model.number="editItemForm.count" min="1" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Ammo <span style="color:var(--text-muted);font-weight:400">(rounds)</span></label>
            <input type="number" v-model="editItemForm.ammo" min="0" placeholder="—" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Serial #</label>
            <input type="text" v-model="editItemForm.serial" placeholder="—" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Durability <span style="color:var(--text-muted);font-weight:400">(0–100)</span></label>
            <input type="number" v-model="editItemForm.durability" min="0" max="100" step="0.1" placeholder="—" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Quality <span style="color:var(--text-muted);font-weight:400">(0–100)</span></label>
            <input type="number" v-model="editItemForm.quality" min="0" max="100" step="0.1" placeholder="—" />
          </div>
        </div>
        <div class="form-group">
          <label>Extra Metadata <span style="color:var(--text-muted);font-weight:400">(JSON)</span></label>
          <textarea v-model="editItemForm.metaRaw" rows="3" placeholder="{}" style="font-family:monospace;font-size:12px;resize:vertical"></textarea>
        </div>
        <div v-if="editItemError" class="error-msg">{{ editItemError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="savingItem" @click="editItemModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="savingItem" @click="doEditItem">{{ savingItem ? 'Saving…' : 'Save Changes' }}</button>
        </div>
      </div>
    </div>

    <!-- Remove Item Confirm -->
    <div v-if="removeTarget" class="modal-overlay" @click.self="removeTarget=null">
      <div class="modal" style="max-width:380px">
        <h3>Remove Item</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Remove <strong>{{ formatItemName(removeTarget.name) }}</strong> ×{{ removeTarget.count }} from slot {{ removeTarget.slot }}? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="removeTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="removingItem" @click="doRemoveItem">{{ removingItem ? 'Removing…' : 'Yes, remove' }}</button>
        </div>
      </div>
    </div>

    <!-- Add Secondary Job Modal -->
    <div v-if="addJobModal" class="modal-overlay" @click.self="addJobModal=false">
      <div class="modal" style="max-width:400px">
        <h3>Add Job / Affiliation</h3>
        <div class="form-group">
          <label>Job <span style="color:var(--red)">*</span></label>
          <select v-model="addJobForm.job" @change="loadAddJobGrades">
            <option value="" disabled>Select a job…</option>
            <option v-for="j in jobs" :key="j.name" :value="j.name">{{ j.label }} ({{ j.name }})</option>
          </select>
        </div>
        <div class="form-group">
          <label>Grade</label>
          <select v-model.number="addJobForm.grade" :disabled="!addJobGrades.length">
            <option v-for="g in addJobGrades" :key="g.grade" :value="g.grade">{{ g.grade }} — {{ g.label }}</option>
          </select>
        </div>
        <div v-if="addJobError" class="error-msg" style="color:var(--red);font-size:12px;margin-top:8px">{{ addJobError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="addingJob" @click="addJobModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="addingJob || !addJobForm.job" @click="doAddUserJob">{{ addingJob ? 'Adding…' : 'Add' }}</button>
        </div>
      </div>
    </div>

    <!-- Add Vehicle Modal -->
    <div v-if="addVehicleModal" class="modal-overlay" @click.self="addVehicleModal=false">
      <div class="modal">
        <h3>Add Vehicle</h3>
        <div class="form-group">
          <label>Plate <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addVehicleForm.plate" placeholder="ABC1234" style="text-transform:uppercase" autofocus />
        </div>
        <div class="form-group">
          <label>Model Name <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addVehicleForm.model" placeholder="e.g. adder, police, sultan" />
        </div>
        <div class="form-group">
          <label>Type</label>
          <select v-model="addVehicleForm.type">
            <option value="car">Car</option>
            <option value="bike">Bike</option>
            <option value="boat">Boat</option>
            <option value="heli">Helicopter</option>
            <option value="plane">Plane</option>
            <option value="trailer">Trailer</option>
          </select>
        </div>
        <div class="form-group">
          <label>Status</label>
          <select v-model="addVehicleForm.stored">
            <option :value="1">Stored</option>
            <option :value="0">Out</option>
          </select>
        </div>
        <div v-if="addVehicleError" class="error-msg" style="color:var(--red);font-size:12px;margin-top:8px">{{ addVehicleError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="addingVehicle" @click="addVehicleModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="addingVehicle" @click="doAddVehicle">{{ addingVehicle ? 'Adding…' : 'Add Vehicle' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Phone Confirm -->
    <div v-if="phoneDeleteTarget" class="modal-overlay" @click.self="phoneDeleteTarget = null">
      <div class="modal" style="max-width:380px">
        <h3>Delete Phone</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete phone <strong>{{ phoneDeleteTarget.phone_number }}</strong>? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="phoneDeleteTarget = null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="phoneDeleting" @click="deletePhone(phoneDeleteTarget.id)">
            {{ phoneDeleting ? 'Deleting…' : 'Yes, delete' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Remove Vehicle Confirm -->
    <div v-if="removeVehicleTarget" class="modal-overlay" @click.self="removeVehicleTarget=null">
      <div class="modal" style="max-width:380px">
        <h3>Remove Vehicle</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Remove <strong class="plate-cell">{{ removeVehicleTarget.plate }}</strong>{{ removeVehicleTarget.model ? ' (' + removeVehicleTarget.model.toUpperCase() + ')' : '' }} from this player? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="removeVehicleTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="removingVehicle" @click="doRemoveVehicle">{{ removingVehicle ? 'Removing…' : 'Yes, remove' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Flag Confirm -->
    <div v-if="flagDeleteTarget" class="modal-overlay" @click.self="flagDeleteTarget=null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Flag</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete this flag record? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="flagDeleteTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="savingFlag" @click="confirmFlagDelete">{{ savingFlag ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Character Confirm -->
    <div v-if="deleteCharModal" class="modal-overlay" @click.self="deleteCharModal=false">
      <div class="modal" style="max-width:420px">
        <h3>Delete Character</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 8px">
          This will permanently delete <strong>{{ player?.firstname }} {{ player?.lastname }}</strong> and all their data. Type the character's full name to confirm.
        </p>
        <div class="form-group">
          <input type="text" v-model="deleteCharConfirmName" :placeholder="player?.firstname + ' ' + player?.lastname" />
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteCharModal=false">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deletingChar || deleteCharConfirmName !== player?.firstname + ' ' + player?.lastname" @click="doDeleteCharacter">{{ deletingChar ? 'Deleting…' : 'Delete Forever' }}</button>
        </div>
      </div>
    </div>

    <!-- IP History Modal -->
    <div v-if="ipModal" class="modal-overlay" @click.self="ipModal=false">
      <div class="modal" style="max-width:420px">
        <h3>IP History</h3>
        <p style="font-size:12px;color:var(--text-muted);margin:4px 0 16px">All IP addresses seen for this account identifier.</p>
        <div v-if="ipLoading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!ipHistory.length" style="color:var(--text-muted);font-size:13px;padding:8px 0">No IP history found.</div>
        <div v-else class="table-wrap" style="margin:0">
          <table>
            <thead><tr><th>IP Address</th><th style="text-align:right;width:80px">Sessions</th></tr></thead>
            <tbody>
              <tr v-for="row in ipHistory" :key="row.ip">
                <td style="font-family:'JetBrains Mono',monospace;font-size:12px">{{ row.ip }}</td>
                <td style="text-align:right;color:var(--text-muted);font-size:12px">{{ row.seen }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-footer" style="margin-top:16px">
          <button class="btn btn-primary" @click="ipModal=false">Close</button>
        </div>
      </div>
    </div>

    <!-- Edit Vehicle Modal -->
    <div v-if="modal==='vehicle'" class="modal-overlay" @click.self="modal=null">
      <div class="modal">
        <h3>Edit Vehicle — <span style="font-family:monospace;color:var(--yellow)">{{ editVehicle._oldPlate }}</span></h3>
        <div class="form-group">
          <label>Plate</label>
          <input type="text" v-model="editVehicle.newPlate" placeholder="Plate number" style="text-transform:uppercase" />
        </div>
        <div class="form-group">
          <label>Type</label>
          <select v-model="editVehicle.type">
            <option value="car">Car</option>
            <option value="boat">Boat</option>
            <option value="heli">Helicopter</option>
            <option value="plane">Plane</option>
            <option value="bike">Bike</option>
            <option value="trailer">Trailer</option>
          </select>
        </div>
        <div class="form-group">
          <label>Status</label>
          <select v-model="editVehicle.stored">
            <option :value="1">Stored</option>
            <option :value="0">Out</option>
          </select>
        </div>
        <div class="form-group">
          <label>Nickname</label>
          <input type="text" v-model="editVehicle.nickname" placeholder="Custom name (optional)" />
        </div>
        <div class="form-group">
          <label>Impounded</label>
          <select v-model="editVehicle.impound">
            <option :value="0">No</option>
            <option :value="1">Yes</option>
          </select>
        </div>
        <div class="form-group">
          <label>Transfer Owner</label>
          <input type="text" v-model="editVehicle.newOwner" placeholder="Leave blank to keep current owner" />
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px">Enter a character identifier to transfer ownership, e.g. <code style="font-family:monospace">char1:abc123</code></div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="saving.vehicle" @click="modal=null">Cancel</button>
          <button class="btn btn-primary" :disabled="saving.vehicle" @click="saveVehicle">{{ saving.vehicle ? 'Saving…' : 'Save' }}</button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import DatabaseLink from '../components/DatabaseLink.vue'
import { useAuth } from '../context/useAuth.js'
import { usePerms } from '../context/usePerms.js'

const route = useRoute(), router = useRouter()
const { user } = useAuth()
const { canEdit: isAdmin } = usePerms()
const id = computed(() => decodeURIComponent(route.params.identifier))
const activeFlags = computed(() => (player.value?.flaggedRecords || []).filter(f => f.flagged > 0))

const editingAddress = ref(false)
const addressDraft = ref('')
const savingAddress = ref(false)

function startEditAddress() {
  addressDraft.value = player.value?.address || ''
  editingAddress.value = true
}

async function saveAddress() {
  if (savingAddress.value) return
  savingAddress.value = true
  try {
    await axios.put(`/api/players/${route.params.identifier}/address`, { address: addressDraft.value })
    player.value.address = addressDraft.value
    editingAddress.value = false
  } catch (err) {
    console.error('Failed to save address', err)
  } finally {
    savingAddress.value = false
  }
}
const siblings = ref([])
const siblingsLoading = ref(true)
const phones = ref([])
const phoneEditing = ref(null)
const phoneDeleteTarget = ref(null)
const phoneDeleting = ref(false)

async function savePhone() {
  if (!phoneEditing.value) return
  try {
    await axios.put(
      `/api/players/${encodeURIComponent(player.value.identifier)}/phones/${encodeURIComponent(phoneEditing.value.id)}`,
      { phone_number: phoneEditing.value.phone_number, name: phoneEditing.value.name }
    )
    const idx = phones.value.findIndex(p => p.id === phoneEditing.value.id)
    if (idx >= 0) phones.value[idx] = { ...phones.value[idx], ...phoneEditing.value }
    phoneEditing.value = null
  } catch {}
}

async function deletePhone(phoneId) {
  phoneDeleting.value = true
  try {
    await axios.delete(`/api/players/${encodeURIComponent(player.value.identifier)}/phones/${encodeURIComponent(phoneId)}`)
    phones.value = phones.value.filter(p => p.id !== phoneId)
    phoneDeleteTarget.value = null
  } catch {}
  phoneDeleting.value = false
}

function formatFlagDate(v) {
  if (!v) return '—'
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toLocaleDateString()
}

const player = ref(null), vehicles = ref([]), houses = ref([]), identifiers = ref([]), userJobs = ref([])
const summary = ref(null), summaryLoading = ref(true)
const ipHistory = ref([]), ipModal = ref(false), ipLoading = ref(false)
const loading = ref(true), tab = ref('general'), modal = ref(null)
const editAccounts = ref({})
const editChar = ref({})
const editVehicle = ref({})
const editJob = ref(''), editGrade = ref(0), jobs = ref([]), grades = ref([])
const invSearch = ref(''), invSort = ref('slot'), invCategoryFilter = ref('all')
const txSearch = ref(''), txStatusFilter = ref('all')
const auditSearch = ref('')
const houseSearch = ref('')
const phoneSearch = ref('')
const flagSearch  = ref('')
const showMeta = ref(false)
const invPage = ref(1), invPerPage = ref(25)
const expandedItems = ref(new Set())
const addItemModal = ref(false)
const addItemForm = ref({ name: '', count: 1, slot: '', ammo: '', serial: '', metaRaw: '' })
const addItemError = ref('')
const addingItem = ref(false)
const editItemModal = ref(false)
const editItemForm = ref({ slot: null, name: '', count: 1, ammo: '', serial: '', durability: '', quality: '', metaRaw: '' })
const editItemError = ref('')
const savingItem = ref(false)
const removeTarget = ref(null)
const removingItem = ref(false)
const addJobModal = ref(false)
const addJobForm = ref({ job: '', grade: 0 })
const addJobGrades = ref([])
const addJobError = ref('')
const addingJob = ref(false)
const removingJob = ref(null)

async function loadAddJobGrades() {
  addJobForm.value.grade = 0
  addJobGrades.value = []
  if (!addJobForm.value.job) return
  try {
    const { data } = await axios.get(`/api/jobs/${addJobForm.value.job}/grades`)
    addJobGrades.value = data
    if (data.length) addJobForm.value.grade = data[0].grade
  } catch {}
}

async function doAddUserJob() {
  addJobError.value = ''
  if (!addJobForm.value.job) return
  addingJob.value = true
  try {
    const enc = encodeURIComponent(id.value)
    const { data } = await axios.post(`/api/players/${enc}/jobs`, { job: addJobForm.value.job, grade: addJobForm.value.grade })
    userJobs.value = data
    addJobModal.value = false
    addJobForm.value = { job: '', grade: 0 }
    addJobGrades.value = []
    showToast('Job added')
  } catch (err) {
    addJobError.value = err.response?.data?.error || 'Failed to add job'
  } finally { addingJob.value = false }
}

async function removeUserJob(job) {
  removingJob.value = job
  try {
    await axios.delete(`/api/players/${encodeURIComponent(id.value)}/jobs/${encodeURIComponent(job)}`)
    userJobs.value = userJobs.value.filter(j => j.job !== job)
    showToast('Job removed')
  } catch { showToast('Failed to remove job', 'error') }
  finally { removingJob.value = null }
}

const addVehicleModal = ref(false)
const addVehicleForm = ref({ plate: '', model: '', type: 'car', stored: 1 })
const addVehicleError = ref('')
const addingVehicle = ref(false)
const removeVehicleTarget = ref(null)
const removingVehicle = ref(false)

// Vehicles tab filter/search/sort/pagination
const vehSearch = ref('')
const vehFilter = ref('all')
const vehSort = ref('last_accessed')
const vehPage = ref(1)
const vehPerPage = ref(25)
const vehFilters = [
  { key: 'all',     label: 'All' },
  { key: 'stored',  label: 'Stored' },
  { key: 'out',     label: 'Out' },
  { key: 'impound', label: 'Impounded' },
  { key: 'stolen',  label: 'Stolen' },
]
const filteredVehicles = computed(() => {
  let list = vehicles.value
  if (vehSearch.value) {
    const s = vehSearch.value.toLowerCase()
    list = list.filter(v => v.plate?.toLowerCase().includes(s) || v.model?.toLowerCase().includes(s))
  }
  if (vehFilter.value === 'stored')  list = list.filter(v => (v.stored || v.in_garage) && !v.impound && !v.stolen)
  if (vehFilter.value === 'out')     list = list.filter(v => !v.stored && !v.in_garage && !v.impound && !v.stolen)
  if (vehFilter.value === 'impound') list = list.filter(v => v.impound)
  if (vehFilter.value === 'stolen')  list = list.filter(v => v.stolen)
  return [...list].sort((a, b) => {
    if (vehSort.value === 'mileage')       return (Number(b.mileage)||0) - (Number(a.mileage)||0)
    if (vehSort.value === 'plate')         return (a.plate||'').localeCompare(b.plate||'')
    if (vehSort.value === 'model')         return (a.model||'').localeCompare(b.model||'')
    return (new Date(b.last_accessed||0)) - (new Date(a.last_accessed||0))
  })
})
const vehTotalPages = computed(() => Math.max(1, Math.ceil(filteredVehicles.value.length / vehPerPage.value)))
const pagedVehicles = computed(() => {
  const s = (vehPage.value - 1) * vehPerPage.value
  return filteredVehicles.value.slice(s, s + vehPerPage.value)
})
const vehStats = computed(() => {
  const all = vehicles.value
  const stored  = all.filter(v => (v.stored || v.in_garage) && !v.impound && !v.stolen).length
  const impound = all.filter(v => v.impound).length
  const stolen  = all.filter(v => v.stolen).length
  const lastAccessed = [...all].filter(v => v.last_accessed).sort((a,b) => new Date(b.last_accessed) - new Date(a.last_accessed))[0]?.last_accessed
  const totalMileage = all.reduce((s, v) => s + (Number(v.mileage) || 0), 0)
  return { total: all.length, stored, impound, stolen, lastAccessed, totalMileage }
})
const vehByType = computed(() => {
  const map = {}
  for (const v of vehicles.value) {
    const t = v.type || 'car'
    map[t] = (map[t] || 0) + 1
  }
  return Object.fromEntries(Object.entries(map).sort((a,b) => b[1] - a[1]))
})
const vehDonutBg = computed(() => {
  const { stored, impound, stolen, total } = vehStats.value
  if (!total) return {}
  const out = Math.max(0, total - stored - impound - stolen)
  const s = stored / total * 360, i = impound / total * 360, st = stolen / total * 360
  let cur = 0, stops = []
  if (stored  > 0) { stops.push(`#22c55e ${cur}deg ${cur+s}deg`);  cur += s }
  if (impound > 0) { stops.push(`#f59e0b ${cur}deg ${cur+i}deg`);  cur += i }
  if (stolen  > 0) { stops.push(`var(--red) ${cur}deg ${cur+st}deg`); cur += st }
  if (out     > 0) { stops.push(`#374151 ${cur}deg 360deg`) }
  return { background: `conic-gradient(from -90deg, ${stops.join(',')})` }
})
watch([vehSearch, vehFilter, vehSort], () => { vehPage.value = 1 })
watch([invSearch, invCategoryFilter, invSort], () => { invPage.value = 1 })
const togglingDisable = ref(false)
const removingFlag = ref(null)
const flagEditing = ref(null)
const flagDeleteTarget = ref(null)
const savingFlag = ref(false)
const deleteCharModal = ref(false)
const deleteCharConfirmName = ref('')
const deletingChar = ref(false)
const editing = reactive({ money: false, character: false, job: false, group: false })
const saving = reactive({ money: false, character: false, job: false, vehicle: false, group: false })
const editGroup = ref('')
const toast = reactive({ show: false, msg: '', type: 'success' })

let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.msg = msg; toast.type = type; toast.show = true
  toastTimer = setTimeout(() => { toast.show = false }, 3000)
}

const inventory = computed(() => {
  const inv = player.value?.inventory
  return Array.isArray(inv) ? inv.filter(i => i?.name && i.count > 0) : []
})

const CONTRABAND_KW = ['coke','meth','weed','heroin','oxy','crack','speed','mdma','lsd','shroom','drug','illegal']
function itemCategory(name) {
  if (!name) return 'Other'
  const n = name.toLowerCase()
  if (n.startsWith('weapon_')) return 'Weapons'
  if (CONTRABAND_KW.some(k => n.includes(k))) return 'Contraband'
  if (['phone','wallet','id_card','money','bank_card'].some(k => n.includes(k))) return 'Personal'
  if (['food','drink','water','bread','burger','sandwich','apple','coffee'].some(k => n.includes(k))) return 'Food & Drink'
  return 'Other'
}

const filteredInventory = computed(() => {
  let items = inventory.value
  if (invSearch.value) items = items.filter(i => i.name.toLowerCase().includes(invSearch.value.toLowerCase()))
  if (invCategoryFilter.value !== 'all') items = items.filter(i => itemCategory(i.name) === invCategoryFilter.value)
  return [...items].sort((a, b) => {
    if (invSort.value === 'slot')   return (a.slot ?? 999) - (b.slot ?? 999)
    if (invSort.value === 'count')  return b.count - a.count
    if (invSort.value === 'weight') return ((b.weight||0)*b.count) - ((a.weight||0)*a.count)
    return a.name.localeCompare(b.name)
  })
})

const totalWeight = computed(() =>
  (inventory.value.reduce((s, i) => s + (i.weight || 0) * i.count, 0) / 1000).toFixed(2)
)

const invTotalPages = computed(() => Math.max(1, Math.ceil(filteredInventory.value.length / invPerPage.value)))
const pagedInventory = computed(() => {
  const s = (invPage.value - 1) * invPerPage.value
  return filteredInventory.value.slice(s, s + invPerPage.value)
})

const filteredTransactions = computed(() => {
  let list = transactions.value
  if (txSearch.value) {
    const q = txSearch.value.toLowerCase()
    list = list.filter(tx =>
      (tx.sender_label || '').toLowerCase().includes(q) ||
      (tx.recipient_label || '').toLowerCase().includes(q) ||
      (tx.description || '').toLowerCase().includes(q) ||
      formatTxType(tx).toLowerCase().includes(q)
    )
  }
  if (txStatusFilter.value === 'in')  list = list.filter(tx => Number(tx.amount) >= 0)
  if (txStatusFilter.value === 'out') list = list.filter(tx => Number(tx.amount) < 0)
  if (txStatusFilter.value === 'pending')   list = list.filter(tx => (tx.status||'').toLowerCase() === 'pending')
  if (txStatusFilter.value === 'completed') list = list.filter(tx => ['completed','paid'].includes((tx.status||'').toLowerCase()))
  return list
})

const filteredAuditLog = computed(() => {
  if (!auditSearch.value) return auditLogData.value
  const q = auditSearch.value.toLowerCase()
  return auditLogData.value.filter(rc =>
    formatRcAction(rc).toLowerCase().includes(q) ||
    (rc.performer_name || rc.performed_by || '').toLowerCase().includes(q)
  )
})

const filteredHouses = computed(() => {
  if (!houseSearch.value) return houses.value
  const q = houseSearch.value.toLowerCase()
  return houses.value.filter(h =>
    (h.address || '').toLowerCase().includes(q) ||
    String(h.houseId || '').toLowerCase().includes(q)
  )
})

const filteredPhones = computed(() => {
  if (!phoneSearch.value) return phones.value
  const q = phoneSearch.value.toLowerCase()
  return phones.value.filter(ph =>
    (ph.phone_number || '').toLowerCase().includes(q) ||
    (ph.name || '').toLowerCase().includes(q) ||
    (ph.twitter_username || '').toLowerCase().includes(q) ||
    (ph.ig_username || '').toLowerCase().includes(q) ||
    (ph.dc_username || '').toLowerCase().includes(q)
  )
})

const filteredFlags = computed(() => {
  if (!flagSearch.value) return player.value?.flaggedRecords || []
  const q = flagSearch.value.toLowerCase()
  return (player.value?.flaggedRecords || []).filter(f =>
    (f.reason || '').toLowerCase().includes(q) ||
    (f.added_by_name || f.added_by || '').toLowerCase().includes(q)
  )
})

const invStats = computed(() => {
  const all = inventory.value
  const total = all.reduce((s, i) => s + i.count, 0)
  const uniqueTypes = new Set(all.map(i => i.name)).size
  const weight = (all.reduce((s, i) => s + (i.weight || 0) * i.count, 0) / 1000).toFixed(2)
  const contraband = all.filter(i => CONTRABAND_KW.some(k => i.name?.toLowerCase().includes(k))).reduce((s, i) => s + i.count, 0)
  return { total, uniqueTypes, weight, contraband }
})

const INV_CAT_COLORS = { 'Weapons': '#f87171', 'Contraband': '#a78bfa', 'Personal': '#94a3b8', 'Food & Drink': '#4ade80', 'Other': '#6b7280' }
const invCategoryBreakdown = computed(() => {
  const cats = {}
  inventory.value.forEach(i => {
    const c = itemCategory(i.name)
    cats[c] = (cats[c] || 0) + i.count
  })
  const total = inventory.value.reduce((s, i) => s + i.count, 0) || 1
  return Object.entries(cats).map(([name, count]) => ({ name, count, pct: Math.round(count / total * 100), color: INV_CAT_COLORS[name] || '#94a3b8' })).sort((a, b) => b.count - a.count)
})

const invDonutSegments = computed(() => {
  const circumference = 2 * Math.PI * 14 // r=14
  const total = invCategoryBreakdown.value.reduce((s, c) => s + c.count, 0) || 1
  let offset = 0
  return invCategoryBreakdown.value.map(cat => {
    const arc = (cat.count / total) * circumference
    const seg = { color: cat.color, dash: `${arc} ${circumference - arc}`, offset: -offset }
    offset += arc
    return seg
  })
})

function itemKey(item)  { return item.slot ?? item.name }
function isWeapon(item) { return item.name?.startsWith('weapon_') }
function formatObtained(raw) {
  if (!raw) return null
  const s = raw.toLowerCase()
  if (s.startsWith('spawned')) return { label: 'Spawned', cls: 'ob-spawned' }
  if (s.includes('buyback'))  return { label: 'Buyback',  cls: 'ob-buyback' }
  if (s.includes('vehshop') || s.includes('shop') || s.includes('dealership')) return { label: 'Shop', cls: 'ob-shop' }
  if (s.includes('impound'))  return { label: 'Impound',  cls: 'ob-impound' }
  if (s.includes('reward') || s.includes('prize')) return { label: 'Reward', cls: 'ob-reward' }
  return { label: raw.length > 20 ? raw.slice(0, 18) + '…' : raw, cls: 'ob-other' }
}

function formatItemName(name) {
  return (name || '').replace('weapon_', '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}
function formatComponent(comp) {
  return comp.replace(/^COMPONENT_/, '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
}
function calcWeight(item) {
  if (!item.weight) return '—'
  return ((item.weight * item.count) / 1000).toFixed(2) + ' kg'
}
function durClass(val) {
  return val >= 70 ? 'dur-good' : val >= 30 ? 'dur-mid' : 'dur-bad'
}
const KNOWN_META = ['ammo', 'serial', 'durability', 'components', 'quality']
function hasExtraMeta(item) {
  return item.metadata ? Object.keys(item.metadata).some(k => !KNOWN_META.includes(k)) : false
}
function extraMeta(item) {
  if (!item.metadata) return {}
  return Object.fromEntries(Object.entries(item.metadata).filter(([k]) => !KNOWN_META.includes(k)))
}
function toggleItem(item) {
  const k = itemKey(item)
  const s = new Set(expandedItems.value)
  s.has(k) ? s.delete(k) : s.add(k)
  expandedItems.value = s
}

function openAddItem() {
  addItemError.value = ''
  addItemForm.value = { name: '', count: 1, slot: '', ammo: '', serial: '', metaRaw: '' }
  addItemModal.value = true
}

async function doAddItem() {
  addItemError.value = ''
  const f = addItemForm.value
  if (!f.name.trim()) { addItemError.value = 'Item name is required'; return }
  if (!f.count || f.count < 1) { addItemError.value = 'Count must be at least 1'; return }
  let metadata = {}
  if (f.ammo !== '' && f.ammo !== null) metadata.ammo = parseInt(f.ammo)
  if (f.serial.trim()) metadata.serial = f.serial.trim()
  if (f.metaRaw.trim()) {
    try { Object.assign(metadata, JSON.parse(f.metaRaw)) }
    catch { addItemError.value = 'Extra Metadata is not valid JSON'; return }
  }
  addingItem.value = true
  try {
    const { data } = await axios.post(`/api/players/${encodeURIComponent(id.value)}/inventory/item`, {
      name: f.name.trim(), count: f.count,
      slot: f.slot !== '' ? parseInt(f.slot) : undefined,
      metadata: Object.keys(metadata).length ? metadata : undefined
    })
    player.value.inventory = data.inventory
    addItemModal.value = false
    showToast(`Added ${formatItemName(f.name.trim())} ×${f.count}`)
  } catch (err) {
    addItemError.value = err.response?.data?.error || 'Failed to add item'
  } finally { addingItem.value = false }
}

function openEditItem(item) {
  const meta = item.metadata || {}
  const extra = Object.fromEntries(Object.entries(meta).filter(([k]) => !KNOWN_META.includes(k)))
  editItemForm.value = {
    slot: item.slot,
    name: item.name,
    count: item.count,
    ammo: meta.ammo !== undefined ? meta.ammo : '',
    serial: meta.serial || '',
    durability: meta.durability !== undefined ? Number(meta.durability).toFixed(1) : '',
    quality: meta.quality !== undefined ? Number(meta.quality).toFixed(1) : '',
    metaRaw: Object.keys(extra).length ? JSON.stringify(extra, null, 2) : ''
  }
  editItemError.value = ''
  editItemModal.value = true
}

async function doEditItem() {
  editItemError.value = ''
  const f = editItemForm.value
  if (!f.name.trim()) { editItemError.value = 'Item name is required'; return }
  if (!f.count || f.count < 1) { editItemError.value = 'Count must be at least 1'; return }
  const metadata = {}
  if (f.ammo !== '' && f.ammo !== null && f.ammo !== undefined) metadata.ammo = parseInt(f.ammo)
  if (f.serial.trim()) metadata.serial = f.serial.trim()
  if (f.durability !== '') metadata.durability = parseFloat(f.durability)
  if (f.quality !== '') metadata.quality = parseFloat(f.quality)
  if (f.metaRaw.trim()) {
    try { Object.assign(metadata, JSON.parse(f.metaRaw)) }
    catch { editItemError.value = 'Extra metadata is not valid JSON'; return }
  }
  savingItem.value = true
  try {
    const { data } = await axios.put(
      `/api/players/${encodeURIComponent(id.value)}/inventory/slot/${f.slot}`,
      { name: f.name.trim(), count: f.count, metadata }
    )
    player.value.inventory = data.inventory
    editItemModal.value = false
    showToast(`Updated ${formatItemName(f.name)}`)
  } catch (err) {
    editItemError.value = err.response?.data?.error || 'Failed to update item'
  } finally { savingItem.value = false }
}

function confirmRemoveItem(item) { removeTarget.value = item }

async function doRemoveItem() {
  removingItem.value = true
  try {
    const { data } = await axios.delete(`/api/players/${encodeURIComponent(id.value)}/inventory/slot/${removeTarget.value.slot}`)
    player.value.inventory = data.inventory
    showToast(`Removed ${formatItemName(removeTarget.value.name)}`)
    removeTarget.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to remove item', 'error')
  } finally { removingItem.value = false }
}

const transactions = ref([])
const transactionsLoading = ref(false)
const auditLogData = ref([])
const auditLogLoading = ref(false)
const billingData = ref([])
const billingLoading = ref(false)
const ipInfo = ref(null)

const txModal = reactive({ open: false, id: null, sender_label: '', recipient_label: '', summary: '', amount: 0, status: 'pending', saving: false })
const txDeleteConfirm = reactive({ open: false, tx: null, deleting: false })

function openTxModal(tx = null) {
  txModal.id           = tx?.id ?? null
  txModal.sender_label = tx ? (tx.sender_label || '') : ''
  txModal.recipient_label = tx ? (tx.recipient_label || '') : ''
  txModal.summary      = tx ? (tx.description || '') : ''
  txModal.amount       = tx ? Math.abs(Number(tx.amount || 0)) : 0
  txModal.status       = tx?.status || 'pending'
  txModal.saving       = false
  txModal.open         = true
}

async function saveTx() {
  txModal.saving = true
  const enc = encodeURIComponent(id.value)
  const body = { sender_label: txModal.sender_label, recipient_label: txModal.recipient_label, summary: txModal.summary, amount: txModal.amount, status: txModal.status }
  try {
    if (txModal.id) {
      await axios.put(`/api/players/${enc}/transactions/${txModal.id}`, body)
    } else {
      await axios.post(`/api/players/${enc}/transactions`, body)
    }
    txModal.open = false
    const { data } = await axios.get(`/api/players/${enc}/transactions`)
    transactions.value = data
    showToast('Invoice saved', 'success')
  } catch { showToast('Failed to save invoice', 'error') }
  txModal.saving = false
}

function deleteTx(tx) {
  txDeleteConfirm.tx = tx
  txDeleteConfirm.deleting = false
  txDeleteConfirm.open = true
}

async function confirmDeleteTx() {
  if (!txDeleteConfirm.tx) return
  txDeleteConfirm.deleting = true
  const enc = encodeURIComponent(id.value)
  try {
    await axios.delete(`/api/players/${enc}/transactions/${txDeleteConfirm.tx.id}`)
    transactions.value = transactions.value.filter(t => t.id !== txDeleteConfirm.tx.id)
    showToast('Invoice deleted', 'success')
  } catch { showToast('Failed to delete invoice', 'error') }
  txDeleteConfirm.open = false
  txDeleteConfirm.tx = null
  txDeleteConfirm.deleting = false
}

function relativeTime(date) {
  if (!date) return '—'
  const diff = Date.now() - new Date(date)
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 30) return `${days}d ago`
  return new Date(date).toLocaleDateString()
}

watch(tab, async (newTab) => {
  const enc = encodeURIComponent(id.value)
  if (newTab === 'transactions' && !transactions.value.length && !transactionsLoading.value) {
    transactionsLoading.value = true
    try { const { data } = await axios.get(`/api/players/${enc}/transactions`); transactions.value = data } catch {}
    transactionsLoading.value = false
  }
  if (newTab === 'auditlog' && !auditLogData.value.length && !auditLogLoading.value) {
    auditLogLoading.value = true
    try { const { data } = await axios.get(`/api/players/${enc}/auditlog`); auditLogData.value = data } catch {}
    auditLogLoading.value = false
  }
})

const aliases = computed(() => [...new Set(identifiers.value.map(r => r.cfx_name).filter(Boolean))])

const playerPhones = ref([])
const socialProfiles = ref([])

async function loadSocial(identifier) {
  try {
    const { data } = await axios.get(`/api/players/${encodeURIComponent(identifier)}/social`)
    playerPhones.value = data.phones || []
    const profiles = []
    for (const b of (data.birdy || [])) {
      const label = b.display_name ? `${b.display_name} (@${b.username})` : (b.username ? '@' + b.username : '—')
      profiles.push({ app: 'Birdy', handle: label, phone: b.phone_number })
    }
    for (const i of (data.instapic || [])) {
      const label = i.display_name ? `${i.display_name} (@${i.username})` : (i.username ? '@' + i.username : '—')
      profiles.push({ app: 'Instapic', handle: label, phone: i.phone_number })
    }
    for (const d of (data.darkchat || [])) {
      profiles.push({ app: 'DarkChat', handle: d.username || '—', phone: d.phone_number })
    }
    socialProfiles.value = profiles
  } catch {
    playerPhones.value = []
    socialProfiles.value = []
  }
}

const currentJobGrades = ref([])

const jobLabel = computed(() => {
  const name = player.value?.job
  if (!name) return 'Unemployed'
  const match = jobs.value.find(j => j.name === name)
  return match ? match.label : name
})

const gradeLabel = computed(() => {
  const grade = player.value?.job_grade ?? 0
  const match = currentJobGrades.value.find(g => g.grade === grade)
  return match?.label || null
})

const repData = computed(() => {
  const r = player.value?.rep
  if (!r || typeof r !== 'object') return []
  return Object.entries(r)
    .filter(([, v]) => Number(v) > 0)
    .map(([key, val]) => ({ key, val: Number(val).toFixed(1) }))
})

const tabList = computed(() => [
  { key: 'general',      label: 'General' },
  { key: 'identifiers',  label: 'Identifiers' },
  { key: 'inventory',    label: `Inventory (${inventory.value.length})` },
  { key: 'vehicles',     label: `Owned Vehicles (${vehicles.value.length})` },
  { key: 'phones',       label: `Phones (${phones.value.length})` },
  { key: 'houses',       label: `Houses (${houses.value.length})` },
  { key: 'transactions', label: 'Transactions' },
  { key: 'flags',        label: `Flags (${(player.value?.flaggedRecords||[]).length})` },
  { key: 'auditlog',     label: 'Audit Log' },
])

function formatSiblingJob(job) {
  if (!job || job === 'unemployed' || job === 'offduty') return 'Unemployed'
  return job.charAt(0).toUpperCase() + job.slice(1).replace(/_/g, ' ')
}

function formatPlaytime(secs) {
  if (!secs) return '—'
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}
function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard'))
}
function copySql() {
  const p = player.value
  if (!p) return
  const sql = `SELECT * FROM users WHERE identifier = '${p.identifier}';`
  navigator.clipboard.writeText(sql).then(() => showToast('SQL copied'))
}
async function openIpHistory() {
  ipModal.value = true
  if (ipHistory.value.length) return
  ipLoading.value = true
  try { const { data } = await axios.get(`/api/players/${encodeURIComponent(id.value)}/iphistory`); ipHistory.value = data } catch {}
  ipLoading.value = false
}
const statusMeta = computed(() => {
  try { return typeof player.value?.metadata === 'string' ? JSON.parse(player.value.metadata) : (player.value?.metadata || {}) } catch { return {} }
})

const activityMeta = computed(() => {
  const ls = player.value?.last_seen
  if (!ls) return { label: 'Unknown', dotClass: 'ss-dot-unknown' }
  const days = (Date.now() - new Date(ls)) / 86400000
  if (days < 7)  return { label: 'Active',   dotClass: 'ss-dot-active' }
  if (days < 14) return { label: 'Away',      dotClass: 'ss-dot-away' }
  if (days < 30) return { label: 'Inactive',  dotClass: 'ss-dot-inactive' }
  return               { label: 'Dormant',    dotClass: 'ss-dot-dormant' }
})
function identifierLabel(s) {
  if (s.startsWith('steam:'))   return ['Steam ID', s]
  if (s.startsWith('license:')) return ['License', s]
  if (s.startsWith('discord:')) return ['Discord ID', s.replace('discord:', '')]
  if (s.startsWith('fivem:'))   return ['FiveM ID', s]
  if (s.startsWith('live:'))    return ['Xbox Live', s.replace('live:', '')]
  if (s.startsWith('xbl:'))     return ['XBL', s.replace('xbl:', '')]
  if (s.startsWith('ip:'))      return ['IP', s.replace('ip:', '')]
  return [s.split(':')[0] || 'ID', s]
}
function formatRcDate(v) {
  if (!v) return '—'
  const d = new Date(v)
  if (isNaN(d)) return v
  return d.toLocaleDateString() + ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0')
}
const FIELD_LABELS = {
  firstname: 'First Name', lastname: 'Last Name', dateofbirth: 'Date of Birth',
  sex: 'Sex', height: 'Height', phone_number: 'Phone Number', last_property: 'Last Property',
  bank: 'Bank', money: 'Cash', black_money: 'Dirty Money',
}
function fieldLabel(k) {
  return FIELD_LABELS[k] || k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}
function formatRcAction(rc) {
  const a = rc.action
  let det = {}
  try { det = typeof rc.details === 'string' ? JSON.parse(rc.details) : (rc.details || {}) } catch {}
  const before = det.before || {}, after = det.after || {}

  if (a === 'Edited player job') {
    const bj = before.job, aj = after.job
    if (bj && aj && bj !== aj) return `Job Changed (${bj} → ${aj})`
    if (aj) return `Job Changed (→ ${aj})`
    return 'Job Changed'
  }
  if (a === 'Edited player money') {
    const bAcct = before.accounts || {}, aAcct = after.accounts || {}
    const changes = Object.entries(aAcct)
      .filter(([k, v]) => bAcct[k] !== undefined && Number(bAcct[k]) !== Number(v))
      .map(([k, v]) => `${fieldLabel(k)}: $${Number(bAcct[k]).toLocaleString()} → $${Number(v).toLocaleString()}`)
    return changes.length ? `Money Edited (${changes.join(' · ')})` : 'Money Edited'
  }
  if (a === 'Edited player group') {
    const bg = before.group || before.group_name, ag = after.group || after.group_name
    if (bg && ag && bg !== ag) return `Group Changed (${bg} → ${ag})`
    if (ag) return `Group Changed (→ ${ag})`
    return 'Group Changed'
  }
  if (a === 'Edited player character') {
    for (const f of ['firstname', 'lastname', 'dateofbirth', 'sex', 'height', 'phone_number']) {
      if (before[f] !== undefined && after[f] !== undefined && String(before[f]) !== String(after[f]))
        return `Character Edited (${fieldLabel(f)}: ${before[f]} → ${after[f]})`
    }
    return 'Character Edited'
  }
  if (a === 'Added secondary job') {
    const job = after.job
    const grade = after.grade !== undefined ? ` Grade ${after.grade}` : ''
    return job ? `Secondary Job Added (${job}${grade})` : 'Secondary Job Added'
  }
  if (a === 'Removed secondary job') {
    const job = before.job
    return job ? `Secondary Job Removed (${job})` : 'Secondary Job Removed'
  }
  if (a === 'Edited vehicle') {
    const plate = before.plate || after.newPlate || rc.target
    const changes = []
    if (after.newPlate && before.plate && after.newPlate !== before.plate) changes.push(`Plate: ${before.plate} → ${after.newPlate}`)
    if (after.type && before.type && String(after.type) !== String(before.type)) changes.push(`Type: ${before.type} → ${after.type}`)
    const bStored = Number(before.stored), aStored = Number(after.stored)
    const bImp = Number(before.impound), aImp = Number(after.impound)
    if (bStored !== aStored || bImp !== aImp) {
      const statusLabel = s => s.impound ? 'Impounded' : (s.stored ? 'Stored' : 'Out')
      changes.push(`Status: ${statusLabel({ stored: bStored, impound: bImp })} → ${statusLabel({ stored: aStored, impound: aImp })}`)
    }
    const detail = changes.length ? changes.join(' · ') : plate
    return `Vehicle Edited${detail ? ' (' + detail + ')' : ''}`
  }
  if (a === 'Added vehicle to player') {
    const parts = [after.plate, after.model ? after.model.toUpperCase() : null].filter(Boolean)
    return `Vehicle Added${parts.length ? ' (' + parts.join(' · ') + ')' : ''}`
  }
  if (a === 'Removed vehicle from player') {
    const plate = after.plate || before.plate
    return `Vehicle Removed${plate ? ' (' + plate + ')' : ''}`
  }
  if (a === 'Edited inventory item') {
    if (before.name && after.name && before.name !== after.name) return `Item Edited (${before.name} → ${after.name})`
    if (before.count !== undefined && after.count !== undefined && before.count !== after.count)
      return `Item Edited (${after.name || before.name}: ×${before.count} → ×${after.count})`
    return `Item Edited (${after.name || before.name || '?'})`
  }
  if (a === 'Added inventory item')
    return after.name ? `Item Added (${after.name}${after.count > 1 ? ' ×' + after.count : ''})` : 'Item Added'
  if (a === 'Removed inventory item')
    return before.name ? `Item Removed (${before.name})` : 'Item Removed'
  if (a === 'Toggled character disabled state') {
    if (after.disabled !== undefined) return after.disabled ? 'Character Disabled' : 'Character Enabled'
    if (before.disabled !== undefined) return before.disabled ? 'Character Enabled' : 'Character Disabled'
    return 'Character Toggled'
  }
  if (a === 'Deleted character') return 'Character Deleted'
  return a
}

function rcRowType(rc) {
  const a = rc.action || ''
  if (/Added/i.test(a)) return 'rc-added'
  if (/Removed|Deleted/i.test(a)) return 'rc-removed'
  if (/Toggled/i.test(a)) return 'rc-toggled'
  if (/Edited/i.test(a)) return 'rc-edited'
  return ''
}

function rcDotClass(rc) {
  const a = rc.action || ''
  if (/Added/i.test(a))           return 'rct-dot-green'
  if (/Removed|Deleted/i.test(a)) return 'rct-dot-red'
  if (/Toggled/i.test(a))         return 'rct-dot-yellow'
  if (/Edited/i.test(a))          return 'rct-dot-blue'
  return 'rct-dot-muted'
}

function formatTxType(tx) {
  if (tx.role === 'sender') return 'Payment Received'
  const desc = (tx.sender_label || tx.description || '').toLowerCase()
  if (desc.includes('vehicle') || desc.includes('car') || desc.includes('bike') || desc.includes('truck') || desc.includes('plane') || desc.includes('heli') || desc.includes('(gt)')) return 'Vehicle Purchase'
  if (desc.includes('weapon') || desc.includes('gun') || desc.includes('ammo') || desc.includes('license') || desc.includes('equipment')) return 'Item Purchase'
  if (desc.includes('purchase') || desc.includes('shop') || desc.includes('store') || desc.includes('item')) return 'Item Purchase'
  if (desc.includes('tax') || desc.includes('property') || desc.includes('rent') || desc.includes('utilities')) return 'Bill Payment'
  if (desc.includes('fine') || desc.includes('penalty') || desc.includes('fee')) return 'Fine'
  return 'Bill Payment'
}

function txDescription(tx) {
  if (tx.role === 'sender') return tx.recipient_label || tx.description || '—'
  return tx.sender_label || tx.description || '—'
}

function txStatusLabel(status) {
  if (!status) return 'Unknown'
  const s = status.toLowerCase()
  if (s === 'completed' || s === 'paid') return 'Paid'
  if (s === 'pending') return 'Pending'
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled'
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function txStatusClass(status) {
  const s = (status || '').toLowerCase()
  if (s === 'completed' || s === 'paid') return 'badge badge-gray'
  if (s === 'pending') return 'badge badge-yellow'
  if (s === 'cancelled' || s === 'canceled') return 'badge badge-gray'
  return 'badge badge-gray'
}

async function loadProfile(identifier) {
  loading.value = true
  siblingsLoading.value = true
  summaryLoading.value = true
  transactionsLoading.value = true
  player.value = null
  siblings.value = []
  phones.value = []
  summary.value = null
  ipHistory.value = []
  transactions.value = []
  auditLogData.value = []
  billingData.value = []
  ipInfo.value = null
  tab.value = 'general'
  const enc = encodeURIComponent(identifier)
  const [p, v, h, idents, txs] = await Promise.all([
    axios.get(`/api/players/${enc}`).then(r => r.data).catch(() => null),
    axios.get(`/api/players/${enc}/vehicles`).then(r => r.data).catch(() => []),
    axios.get(`/api/players/${enc}/houses`).then(r => r.data).catch(() => []),
    axios.get(`/api/players/${enc}/identifiers`).then(r => r.data).catch(() => []),
    axios.get(`/api/players/${enc}/transactions`).then(r => r.data).catch(() => []),
  ])
  player.value = p; vehicles.value = v; houses.value = h; identifiers.value = idents
  transactions.value = txs; userJobs.value = []
  transactionsLoading.value = false
  if (p) {
    editAccounts.value = { ...p.accounts }
    editChar.value = { firstname: p.firstname, lastname: p.lastname, dateofbirth: p.dateofbirth, sex: p.sex, height: p.height, phone_number: p.phone_number, last_property: p.last_property }
    loadSocial(p.identifier)
  }
  loading.value = false
  editGroup.value = p?.group_name || 'user'
  axios.get('/api/jobs').then(r => { jobs.value = r.data }).catch(() => {})
  if (p?.job) axios.get(`/api/jobs/${p.job}/grades`).then(r => { currentJobGrades.value = r.data }).catch(() => {})
  axios.get(`/api/players/${enc}/siblings`).then(r => { siblings.value = r.data }).catch(() => {}).finally(() => { siblingsLoading.value = false })
  axios.get(`/api/players/${enc}/phones`).then(r => { phones.value = r.data }).catch(() => {})
  axios.get(`/api/players/${enc}/jobs`).then(r => { userJobs.value = r.data }).catch(() => {})
  axios.get(`/api/players/${enc}/summary`).then(r => {
    summary.value = r.data
    if (r.data?.currentIp) {
      axios.get(`/api/players/${enc}/ipinfo?ip=${encodeURIComponent(r.data.currentIp)}`).then(ir => { ipInfo.value = ir.data }).catch(() => {})
    }
  }).catch(() => {}).finally(() => { summaryLoading.value = false })
}

const currentTime = ref(new Date())
let clockTimer = null

const formattedTime = computed(() => {
  const d = currentTime.value
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const day = days[d.getDay()]
  const date = d.getDate()
  const month = months[d.getMonth()]
  let hrs = d.getHours()
  const mins = String(d.getMinutes()).padStart(2, '0')
  const ampm = hrs >= 12 ? 'pm' : 'am'
  hrs = hrs % 12 || 12
  return `${day} ${date} ${month}  ${hrs}:${mins} ${ampm}`
})

onMounted(() => {
  loadProfile(decodeURIComponent(route.params.identifier))
  clockTimer = setInterval(() => { currentTime.value = new Date() }, 1000)
  if (route.query.tab) tab.value = route.query.tab
})
onUnmounted(() => clearInterval(clockTimer))
watch(() => route.params.identifier, (val) => { if (val) loadProfile(decodeURIComponent(val)) })

function startEdit(section) {
  editing[section] = true
  if (section === 'job') {
    editJob.value = player.value?.job || ''
    editGrade.value = player.value?.job_grade ?? 0
    loadGrades()
  }
  if (section === 'group') editGroup.value = player.value?.group_name || 'user'
}
function cancelEdit(section) {
  editing[section] = false
  if (section === 'money') editAccounts.value = { ...player.value.accounts }
  if (section === 'character') editChar.value = { firstname: player.value.firstname, lastname: player.value.lastname, dateofbirth: player.value.dateofbirth, sex: player.value.sex, height: player.value.height, phone_number: player.value.phone_number, last_property: player.value.last_property }
  if (section === 'job') { editJob.value = player.value?.job; editGrade.value = player.value?.job_grade ?? 0 }
  if (section === 'group') editGroup.value = player.value?.group_name || 'user'
}

async function saveMoney() {
  saving.money = true
  try {
    await axios.put(`/api/players/${encodeURIComponent(id.value)}/accounts`, { accounts: editAccounts.value })
    player.value.accounts = { ...editAccounts.value }
    editing.money = false
    showToast('Money updated')
  } catch (err) {
    showToast(err.response?.data?.error || `Failed to save money (${err.response?.status ?? 'network error'})`, 'error')
  } finally { saving.money = false }
}

async function saveCharacter() {
  saving.character = true
  try {
    await axios.put(`/api/players/${encodeURIComponent(id.value)}/character`, editChar.value)
    Object.assign(player.value, editChar.value)
    editing.character = false
    showToast('Character details updated')
  } catch (err) {
    const msg = err.response?.data?.error || `Failed to save character (${err.response?.status ?? 'network error'})`
    showToast(msg, 'error')
  } finally { saving.character = false }
}

function openAddVehicle() {
  addVehicleError.value = ''
  addVehicleForm.value = { plate: '', model: '', type: 'car', stored: 1 }
  addVehicleModal.value = true
}

async function doAddVehicle() {
  addVehicleError.value = ''
  if (!addVehicleForm.value.plate.trim() || !addVehicleForm.value.model.trim()) {
    addVehicleError.value = 'Plate and model are required'; return
  }
  addingVehicle.value = true
  try {
    const { data } = await axios.post(`/api/players/${encodeURIComponent(id.value)}/vehicles`, {
      ...addVehicleForm.value, plate: addVehicleForm.value.plate.trim().toUpperCase()
    })
    vehicles.value.push(data.vehicle)
    addVehicleModal.value = false
    showToast(`Vehicle ${data.vehicle.plate} added`)
  } catch (err) {
    addVehicleError.value = err.response?.data?.error || 'Failed to add vehicle'
  } finally { addingVehicle.value = false }
}

function confirmRemoveVehicle(v) { removeVehicleTarget.value = v }

async function doRemoveVehicle() {
  removingVehicle.value = true
  try {
    await axios.delete(`/api/players/${encodeURIComponent(id.value)}/vehicles/${encodeURIComponent(removeVehicleTarget.value.plate)}`)
    vehicles.value = vehicles.value.filter(v => v.plate !== removeVehicleTarget.value.plate)
    showToast(`${removeVehicleTarget.value.plate} removed`)
    removeVehicleTarget.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to remove vehicle', 'error')
  } finally { removingVehicle.value = false }
}

async function removeFlag(flagId) {
  removingFlag.value = flagId
  try {
    await axios.delete(`/api/flagged/${flagId}`)
    player.value.flaggedRecords = player.value.flaggedRecords.filter(f => f.id !== flagId)
    showToast('Flag removed')
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to remove flag', 'error')
  } finally { removingFlag.value = null }
}

async function saveFlagEdit() {
  if (!flagEditing.value) return
  savingFlag.value = true
  try {
    await axios.put(`/api/flagged/${flagEditing.value.id}`, {
      flagged:    flagEditing.value.flagged,
      reason:     flagEditing.value.reason,
      admin_only: flagEditing.value.admin_only,
      license:    flagEditing.value.license,
      added_by:   flagEditing.value.added_by,
      notify:     flagEditing.value.notify,
    })
    const idx = player.value.flaggedRecords.findIndex(f => f.id === flagEditing.value.id)
    if (idx >= 0) player.value.flaggedRecords[idx] = { ...player.value.flaggedRecords[idx], ...flagEditing.value }
    flagEditing.value = null
    showToast('Flag updated')
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to update flag', 'error')
  } finally { savingFlag.value = false }
}

async function confirmFlagDelete() {
  if (!flagDeleteTarget.value) return
  savingFlag.value = true
  try {
    await axios.delete(`/api/flagged/${flagDeleteTarget.value.id}`)
    player.value.flaggedRecords = player.value.flaggedRecords.filter(f => f.id !== flagDeleteTarget.value.id)
    showToast('Flag deleted')
    flagDeleteTarget.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to delete flag', 'error')
  } finally { savingFlag.value = false }
}

async function toggleDisable() {
  togglingDisable.value = true
  try {
    const { data } = await axios.put(`/api/players/${encodeURIComponent(id.value)}/disable`)
    player.value.disabled = data.disabled
    showToast(data.disabled ? 'Character disabled' : 'Character enabled')
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed', 'error')
  } finally { togglingDisable.value = false }
}

function openDeleteCharacter() { deleteCharConfirmName.value = ''; deleteCharModal.value = true }

async function doDeleteCharacter() {
  deletingChar.value = true
  try {
    await axios.delete(`/api/players/${encodeURIComponent(id.value)}`)
    deleteCharModal.value = false
    showToast('Character deleted')
    setTimeout(() => router.push('/players'), 1200)
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to delete', 'error')
  } finally { deletingChar.value = false }
}

async function loadGrades() {
  try {
    const { data } = await axios.get(`/api/jobs/${editJob.value}/grades`)
    grades.value = data; editGrade.value = 0
  } catch {}
}

async function saveJob() {
  saving.job = true
  try {
    await axios.put(`/api/players/${encodeURIComponent(id.value)}/job`, { job: editJob.value, job_grade: editGrade.value })
    player.value.job = editJob.value; player.value.job_grade = editGrade.value
    editing.job = false
    showToast('Job updated')
  } catch (err) {
    showToast(err.response?.data?.error || `Failed to save job (${err.response?.status ?? 'network error'})`, 'error')
  } finally { saving.job = false }
}

async function saveGroup() {
  saving.group = true
  try {
    await axios.put(`/api/players/${encodeURIComponent(id.value)}/group`, { group: editGroup.value })
    player.value.group_name = editGroup.value
    player.value.group = editGroup.value
    editing.group = false
    showToast('Group updated')
  } catch (err) {
    showToast(err.response?.data?.error || `Failed to save group (${err.response?.status ?? 'network error'})`, 'error')
  } finally { saving.group = false }
}

function parseHouseKeys(val) {
  if (!val) return []
  try {
    const parsed = typeof val === 'string' ? JSON.parse(val) : val
    return Array.isArray(parsed) ? parsed : Object.values(parsed)
  } catch { return [] }
}

function openVehicleEdit(v) {
  editVehicle.value = { _oldPlate: v.plate, newPlate: v.plate, type: v.type || 'car', stored: v.stored ? 1 : 0, impound: v.impound ? 1 : 0, nickname: v.nickname || '', newOwner: '' }
  modal.value = 'vehicle'
}

async function toggleFav(v) {
  try {
    const { data } = await axios.patch(`/api/players/${encodeURIComponent(id.value)}/vehicles/${encodeURIComponent(v.plate)}/fav`)
    const idx = vehicles.value.findIndex(x => x.plate === v.plate)
    if (idx !== -1) vehicles.value[idx] = { ...vehicles.value[idx], fav: data.fav }
  } catch { showToast('Failed to update favourite', 'error') }
}

async function saveVehicle() {
  saving.vehicle = true
  try {
    const { data } = await axios.put(`/api/players/${encodeURIComponent(id.value)}/vehicles/${encodeURIComponent(editVehicle.value._oldPlate)}`, editVehicle.value)
    const finalPlate = data.plate || editVehicle.value.newPlate
    const idx = vehicles.value.findIndex(v => v.plate === editVehicle.value._oldPlate)
    if (data.owner) {
      // ownership transferred — remove from this player's list
      if (idx !== -1) vehicles.value.splice(idx, 1)
      showToast('Vehicle transferred to new owner')
    } else {
      if (idx !== -1) vehicles.value[idx] = { ...vehicles.value[idx], plate: finalPlate, type: editVehicle.value.type, stored: Number(editVehicle.value.stored), impound: Number(editVehicle.value.impound), nickname: editVehicle.value.nickname }
      showToast('Vehicle updated')
    }
    modal.value = null
  } catch (err) {
    showToast(err.response?.data?.error || `Failed to save vehicle (${err.response?.status ?? 'network error'})`, 'error')
  } finally { saving.vehicle = false }
}
</script>

<style scoped>
/* Profile layout */
.profile-wrap { max-width: 1400px; display: flex; gap: 16px; align-items: start; margin-top: -8px; }
.profile-main { flex: 1; min-width: 0; }
.profile-sidebar { width: 260px; flex-shrink: 0; display: flex; flex-direction: column; gap: 12px; position: sticky; top: 16px; }
.inline-edit-card { margin-bottom: 14px; }

/* Polished profile page header */
.profile-phdr { padding: 8px 28px 8px !important; }
.back-btn { display: inline-block; font-size: 11.5px; font-weight: 600; color: var(--text-muted); cursor: pointer; padding: 0; border-radius: 0; transition: color 0.15s; margin-bottom: 10px; }
.back-btn:hover { color: var(--text-primary); }
.phdr-body { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.phdr-name { font-size: 22px; font-weight: 800; color: var(--text-primary); letter-spacing: -0.02em; line-height: 1.2; }
.phdr-id { font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); margin-top: 3px; }
.phdr-stats { display: flex; align-items: center; flex-shrink: 0; }
.phdr-stat { display: flex; flex-direction: column; gap: 4px; padding: 0 20px; }
.phdr-stat:first-child { padding-left: 0; }
.phdr-stat-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-muted); }
.phdr-stat-val { font-size: 13px; font-weight: 600; color: var(--text-primary); white-space: nowrap; }
.phdr-sep { width: 1px; height: 32px; background: var(--border); flex-shrink: 0; }

/* Profile header card */
.profile-header { display: flex; align-items: flex-start; gap: 16px; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 20px; margin-bottom: 12px; }
.profile-avatar { width: 56px; height: 56px; border-radius: 50%; background: var(--accent-dim); color: var(--accent); display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 700; flex-shrink: 0; overflow: hidden; }
.avatar-photo { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
.profile-name { font-size: 20px; font-weight: 700; color: var(--text-primary); }
.profile-id { font-size: 12px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); margin-top: 2px; }
.profile-meta-row { display: flex; align-items: center; gap: 5px; margin-top: 6px; flex-wrap: wrap; }
.profile-meta-item { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--text-muted); }
.profile-meta-item svg { flex-shrink: 0; opacity: 0.7; }
.profile-meta-sep { font-size: 11px; color: var(--border-light); }
.profile-meta-admin { color: var(--red) !important; }
.profile-address { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text-muted); flex-wrap: wrap; }
.address-text { color: var(--text-muted); }
.address-edit-btn { background: none; border: none; color: var(--text-muted); cursor: pointer; padding: 1px 3px; border-radius: 3px; display: flex; align-items: center; opacity: 0; transition: opacity 0.15s; }
.profile-address:hover .address-edit-btn { opacity: 1; }
.address-edit-btn:hover { color: var(--text-primary); background: rgba(255,255,255,0.07); }
.address-input { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: var(--radius); color: var(--text-primary); font-size: 12px; font-family: inherit; padding: 2px 7px; outline: none; width: 220px; }
.address-btn { font-size: 11px; font-weight: 600; font-family: inherit; border-radius: var(--radius); padding: 2px 8px; cursor: pointer; border: 1px solid var(--border); transition: all 0.15s; }
.address-save { background: rgba(255,255,255,0.07); color: var(--text-primary); border-color: rgba(255,255,255,0.14); }
.address-save:hover { background: rgba(255,255,255,0.15); }
.address-cancel { background: transparent; color: var(--text-muted); }
.address-cancel:hover { color: var(--text-primary); }

/* Action buttons (inside profile header card) */
.action-btn { padding: 5px 11px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); font-size: 11px; font-weight: 600; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.action-btn:hover { border-color: var(--border-light); color: var(--text-primary); background: var(--bg-hover); }

/* General tab — 3 equal columns */
.general-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; align-items: start; }
.g-col { display: flex; flex-direction: column; gap: 14px; }
.general-siblings { align-self: stretch; }

/* General tab bottom grid (Recent Changes | Transaction History) */
.general-bottom-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px; }

/* Section cards */
.sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); margin-bottom: 0; overflow: hidden; }
.sec-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px 10px; border-bottom: 1px solid var(--border); }
.sec-title { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-muted); }
.sec-actions { display: flex; gap: 6px; }
.sec-body { padding: 14px 16px; }
.readonly-badge { font-size: 10px; font-weight: 600; padding: 2px 8px; border-radius: 20px; background: rgba(255,255,255,0.06); color: var(--text-muted); border: 1px solid var(--border); }

/* Money (legacy grid kept for any fallback usage) */
.money-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 10px; }
.money-cell { display: flex; flex-direction: column; gap: 4px; }
.money-val { font-size: 15px; font-weight: 700; color: var(--text-primary); }

/* Character fields */
.field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
.field-row { display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; border-radius: var(--radius); }
.field-row.readonly { opacity: 0.6; }
.field-label { font-size: 10px; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.06em; }
.field-val { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.field-input { background: var(--bg-elevated); border: 1px solid var(--border-light); color: var(--text-primary); border-radius: var(--radius); padding: 5px 8px; font-size: 12px; font-family: inherit; outline: none; width: 100%; }
.field-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }


/* Inventory */
.inv-toolbar { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.inv-search-wrap { position: relative; flex: 1; min-width: 200px; max-width: 340px; }
.inv-search-icon { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); width: 14px; height: 14px; color: var(--text-muted); pointer-events: none; }
.inv-search { width: 100%; padding-left: 30px !important; }
.inv-sort-select { width: auto; font-size: 12px; padding: 5px 10px; }
.inv-meta-toggle { display: flex; align-items: center; gap: 7px; cursor: pointer; user-select: none; }
.inv-toggle-track { width: 32px; height: 18px; background: var(--border); border-radius: 9px; position: relative; transition: background 0.2s; cursor: pointer; }
.inv-toggle-track.active { background: rgba(255,255,255,0.35); }
.inv-toggle-thumb { position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; background: #fff; border-radius: 50%; transition: transform 0.2s; }
.inv-toggle-track.active .inv-toggle-thumb { transform: translateX(14px); }
.inv-toggle-label { font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.inv-slot-chip { display: inline-block; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 4px; padding: 1px 7px; font-size: 11px; font-family: 'JetBrains Mono', monospace; color: var(--text-muted); min-width: 28px; text-align: center; }
.inv-col-code { width: 160px; }
.inv-item-type-badge { display: inline-block; font-size: 10px; font-weight: 600; color: var(--text-muted); background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 3px; padding: 1px 5px; margin-top: 3px; }
.inv-pagination { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-top: 1px solid var(--border); flex-wrap: wrap; gap: 8px; }
.inv-page-info { font-size: 12px; color: var(--text-muted); }
.inv-page-controls { display: flex; gap: 3px; }
.inv-page-btn { background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-muted); border-radius: var(--radius); padding: 3px 9px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
.inv-page-btn:hover:not(:disabled) { color: var(--text-primary); border-color: var(--border-light); }
.inv-page-btn.active { background: var(--bg-active); border-color: var(--border-strong); color: var(--text-primary); }
.inv-page-btn:disabled { opacity: 0.35; cursor: default; }
.inv-perpage { display: flex; align-items: center; }
.inv-donut-wrap { display: flex; flex-direction: column; align-items: center; margin-bottom: 12px; }
.inv-donut-svg { width: 80px; height: 80px; }
.inv-donut-text { font-size: 8px; font-weight: 700; fill: var(--text-primary); }
.inv-donut-label { font-size: 11px; color: var(--text-muted); margin-top: 4px; }
.inv-cat-row { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; font-size: 12px; }
.inv-cat-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.inv-cat-name { flex: 1; color: var(--text-primary); }
.inv-cat-count { color: var(--text-muted); font-size: 11px; white-space: nowrap; }
.inv-empty { padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px; }
.col-slot { width: 40px; text-align: center; }
.col-count { width: 60px; }
.col-weight { width: 80px; }
.col-actions { width: 90px; }
.col-chevron { width: 24px; }
.inv-actions { display: flex; align-items: center; gap: 5px; justify-content: flex-end; }
.inv-edit-btn { background: transparent; border: 1px solid var(--border); color: var(--text-muted); font-size: 11px; font-weight: 600; padding: 3px 8px; border-radius: var(--radius); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.inv-edit-btn:hover { border-color: var(--border-light); color: var(--text-primary); background: var(--bg-elevated); }

.inv-row { cursor: pointer; transition: background 0.1s; }
.inv-row:hover { background: var(--bg-hover); }
.inv-row.inv-expanded { background: var(--bg-active); }
.inv-slot { color: var(--text-muted); font-size: 11px; font-family: 'JetBrains Mono', monospace; text-align: center; }
.inv-item-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.inv-item-raw { font-size: 10.5px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; margin-top: 1px; }
.inv-weapon { color: var(--yellow) !important; }
.inv-count-pill { background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 12px; padding: 2px 8px; font-size: 12px; font-weight: 700; white-space: nowrap; }
.inv-weight-cell { font-size: 12px; color: var(--text-muted); }
.inv-remove-cell { text-align: center; }
.inv-remove-btn { background: transparent; border: none; color: var(--text-muted); font-size: 16px; line-height: 1; padding: 2px 6px; border-radius: var(--radius); cursor: pointer; transition: all 0.15s; }
.inv-remove-btn:hover { background: var(--red-dim); color: var(--red); }
.inv-chevron-cell { text-align: center; }
.inv-chevron { font-size: 18px; color: var(--text-muted); display: inline-block; transition: transform 0.15s; line-height: 1; }
.inv-chevron.open { transform: rotate(90deg); }

.inv-tags { display: flex; flex-wrap: wrap; gap: 4px; }
.inv-tag { font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 10px; border: 1px solid transparent; }
.tag-ammo    { background: rgba(251,191,36,0.12);  color: #fbbf24; border-color: rgba(251,191,36,0.25); }
.tag-serial  { background: var(--bg-elevated);      color: var(--text-muted); border-color: var(--border); font-family: 'JetBrains Mono', monospace; font-size: 10px; }
.tag-comp    { background: rgba(99,102,241,0.12);   color: #818cf8; border-color: rgba(99,102,241,0.25); }
.tag-quality { background: rgba(255,255,255,0.07); color: var(--text-secondary); border-color: rgba(255,255,255,0.12); }
.tag-meta    { background: var(--bg-elevated);      color: var(--text-muted); border-color: var(--border); }
.dur-good    { background: rgba(255,255,255,0.07); color: var(--text-secondary); border-color: rgba(255,255,255,0.12) !important; }
.dur-mid     { background: rgba(251,191,36,0.12);   color: var(--yellow); border-color: rgba(251,191,36,0.2) !important; }
.dur-bad     { background: rgba(248,113,113,0.1);   color: var(--red); border-color: rgba(248,113,113,0.2) !important; }

.inv-detail-row > td { padding: 0; background: rgba(0,0,0,0.2); border-bottom: 1px solid var(--border); }
.inv-detail { display: flex; flex-wrap: wrap; gap: 20px; padding: 14px 18px; }
.inv-detail-field { display: flex; flex-direction: column; gap: 5px; min-width: 80px; }
.inv-detail-wide { flex: 1; min-width: 220px; }
.inv-detail-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); }
.inv-detail-val { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.inv-detail-mono { font-family: 'JetBrains Mono', monospace; font-size: 11.5px; }
.inv-components { display: flex; flex-wrap: wrap; gap: 6px; }
.comp-tag { background: rgba(99,102,241,0.1); color: #818cf8; border: 1px solid rgba(99,102,241,0.2); padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; }

.dur-bar { height: 4px; background: var(--border); border-radius: 2px; width: 100px; overflow: hidden; margin-bottom: 3px; }
.dur-fill { height: 100%; border-radius: 2px; }
.dur-fill.dur-good { background: #475569; }
.dur-fill.dur-mid  { background: var(--yellow); }
.dur-fill.dur-bad  { background: var(--red); }
.dur-pct { font-size: 11px; font-weight: 600; }

/* Vehicles */
.veh-stats-bar { display: flex; align-items: center; background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 0; margin-bottom: 12px; overflow: hidden; }
.veh-stat-item { display: flex; flex-direction: column; gap: 2px; padding: 10px 16px; flex: 1; }
.veh-stat-num { font-size: 15px; font-weight: 700; color: var(--text-primary); line-height: 1; }
.veh-stat-lbl { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); }
.veh-stat-div { width: 1px; background: var(--border); align-self: stretch; flex-shrink: 0; }
.veh-toolbar { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.veh-search { flex: 1; min-width: 160px; max-width: 240px; background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-primary); border-radius: var(--radius); padding: 6px 10px; font-size: 12px; outline: none; }
.veh-search:focus { border-color: rgba(59,130,246,0.5); box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }
.veh-filters { display: flex; gap: 4px; flex-wrap: wrap; }
.veh-filter-btn { background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-muted); border-radius: var(--radius); padding: 4px 10px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.veh-filter-btn:hover { color: var(--text-primary); border-color: rgba(255,255,255,0.16); }
.veh-filter-btn.active { background: rgba(255,255,255,0.09); border-color: rgba(255,255,255,0.16); color: var(--text-primary); }
.veh-toolbar-right { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.veh-sort-select { background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-primary); border-radius: var(--radius); padding: 5px 8px; font-size: 12px; cursor: pointer; outline: none; }
.veh-col-plate   { width: 110px; }
.veh-col-type    { width: 80px; }
.veh-col-status  { width: 110px; }
.veh-col-mileage { width: 90px; }
.veh-col-accessed{ width: 160px; }
.veh-col-actions { width: 90px; text-align:right; }
.veh-model  { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.veh-nickname { font-size: 11px; color: var(--text-muted); margin-top: 1px; }
.veh-job-tag { display: inline-block; font-size: 10px; background: rgba(251,191,36,0.12); color: var(--yellow); border: 1px solid rgba(251,191,36,0.25); border-radius: 4px; padding: 1px 5px; margin-top: 3px; }
.veh-mileage { font-size: 12px; color: var(--text-secondary); }
.veh-accessed { font-size: 12px; color: var(--text-muted); }
/* Phone tab */
.phone-number { font-size: 13px; font-weight: 700; color: var(--text-primary); letter-spacing: 0.03em; font-family: monospace; }
.phone-name   { font-size: 13px; color: var(--text-secondary); }
.phone-id     { font-size: 10.5px; color: var(--text-muted); font-family: monospace; word-break: break-all; }
.phone-social-list { display: flex; flex-direction: column; gap: 3px; }
.phone-social-pill { font-size: 11px; color: var(--text-secondary); white-space: nowrap; }
.phone-verified { color: var(--text-muted); font-size: 10px; }
.veh-page-btn { background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-primary); border-radius: var(--radius); width: 26px; height: 26px; cursor: pointer; font-size: 13px; display: flex; align-items: center; justify-content: center; }
.veh-page-btn:disabled { opacity: 0.35; cursor: default; }
.veh-page-num { font-size: 11px; font-weight: 600; color: var(--text-muted); white-space: nowrap; }
/* License plate badge */
.plate-wrap { display: flex; align-items: center; gap: 6px; }
.plate-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-elevated);
  border: 1px solid var(--border-light);
  border-radius: 4px;
  padding: 5px 12px;
  min-width: 90px;
}
.plate-num {
  font-family: 'JetBrains Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: 0.2em;
  text-transform: uppercase;
}
.plate-fav-btn {
  background: none;
  border: none;
  font-size: 15px;
  cursor: pointer;
  color: var(--text-muted);
  padding: 2px;
  line-height: 1;
  transition: color 0.15s, transform 0.1s;
  flex-shrink: 0;
}
.plate-fav-btn:hover { color: #fbbf24; transform: scale(1.2); }
.plate-fav-btn.active { color: #fbbf24; }
.plate-link-btn { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 3px; color: var(--text-muted); cursor: pointer; border: none; background: transparent; opacity: 0; transition: all 0.12s; padding: 0; flex-shrink: 0; }
.plate-wrap:hover .plate-link-btn { opacity: 1; }
.plate-link-btn:hover { color: var(--text-primary); background: rgba(255,255,255,0.08); }

/* Obtained / origin tags */
.veh-meta-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.veh-ob-tag { font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 3px; border: 1px solid transparent; text-transform: uppercase; letter-spacing: 0.04em; }
.ob-spawned { background: rgba(251,191,36,0.12); color: #fbbf24; border-color: rgba(251,191,36,0.25); }
.ob-buyback { background: rgba(100,116,139,0.12); color: #94A3B8; border-color: rgba(100,116,139,0.25); }
.ob-shop    { background: rgba(52,211,153,0.12); color: #34d399; border-color: rgba(52,211,153,0.25); }
.ob-impound { background: rgba(248,113,113,0.12); color: #f87171; border-color: rgba(248,113,113,0.25); }
.ob-reward  { background: rgba(167,139,250,0.12); color: #a78bfa; border-color: rgba(167,139,250,0.25); }
.ob-other   { background: var(--bg-elevated); color: var(--text-muted); border-color: var(--border); }
.house-row { cursor: pointer; }
.house-row:hover { background: var(--bg-hover); }
.btn-danger { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.btn-danger:hover { background: var(--red); color: #fff; }

/* Status Strip */
.status-strip { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 14px; }
.status-strip-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 8px 14px; display: flex; align-items: center; gap: 10px; }
.ss-label { font-size: 10px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 2px; }
.ss-main { display: flex; align-items: center; gap: 6px; }
.ss-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.ss-dot-active   { background: var(--green); }
.ss-dot-away     { background: #f59e0b;        box-shadow: 0 0 5px rgba(245,158,11,0.45); }
.ss-dot-inactive { background: #f97316;        box-shadow: 0 0 5px rgba(249,115,22,0.4); }
.ss-dot-dormant  { background: var(--red);     box-shadow: 0 0 5px rgba(248,113,113,0.4); }
.ss-dot-unknown  { background: var(--text-muted); }
.ss-icon { font-size: 13px; line-height: 1; }
.ss-val { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.ss-sub { font-size: 11px; color: var(--text-muted); }
.ss-body { display: flex; flex-direction: column; gap: 1px; }

/* Toast */
.toast {
  position: fixed; bottom: 24px; right: 24px; z-index: 2000;
  padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600;
  box-shadow: 0 8px 24px rgba(0,0,0,0.5);
  pointer-events: none;
}
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }

.flag-emoji { font-size: 16px; vertical-align: middle; margin-left: 6px; cursor: default; }

.sibling-row {
  display: flex; align-items: center; gap: 10px;
  padding: 6px 14px;
  border-bottom: 1px solid var(--border);
  cursor: pointer; transition: background 0.15s;
}
.sibling-row:last-child { border-bottom: none; }
.sibling-row:hover { background: var(--bg-hover); }
.sibling-avatar {
  width: 24px; height: 24px; border-radius: 50%; flex-shrink: 0;
  background: var(--accent-dim); color: var(--accent);
  display: flex; align-items: center; justify-content: center;
  font-size: 10px; font-weight: 700;
}
.sibling-info { min-width: 0; flex: 1; }
.sibling-name { font-size: 12px; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sibling-meta { font-size: 10.5px; color: var(--text-muted); margin-top: 1px; }

/* Flag banner — horizontal bar per flag */
.flag-banner-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
.flag-bar {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 16px;
  background: rgba(248,113,113,0.06); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius-lg);
  flex-wrap: nowrap;
}
.flag-bar-reason { font-size: 13px; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.flag-bar-sep { color: var(--border-light); font-size: 13px; flex-shrink: 0; }
.flag-bar-date { font-size: 12px; color: var(--text-muted); white-space: nowrap; flex-shrink: 0; }
.flag-bar-spacer { flex: 1; min-width: 12px; }
.flag-bar-added { font-size: 12px; color: var(--text-muted); white-space: nowrap; flex-shrink: 0; }
.flag-remove-btn {
  flex-shrink: 0; white-space: nowrap;
  padding: 5px 12px; border-radius: var(--radius);
  border: 1px solid rgba(248,113,113,0.35); background: rgba(248,113,113,0.08);
  color: #f87171; font-size: 11.5px; font-weight: 600; cursor: pointer; transition: all 0.15s;
}
.flag-remove-btn:hover { background: rgba(248,113,113,0.18); border-color: rgba(248,113,113,0.5); }
.flag-remove-btn:disabled { opacity: 0.5; cursor: default; }
.flag-badge { display: inline-block; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 10px; white-space: nowrap; flex-shrink: 0; }
.flag-flagged { background: rgba(248,113,113,0.15); color: #f87171; border: 1px solid rgba(248,113,113,0.3); }
.flag-softban { background: rgba(251,191,36,0.15); color: #fbbf24; border: 1px solid rgba(251,191,36,0.3); }
.flag-admin   { background: rgba(139,92,246,0.12); color: #a78bfa; border: 1px solid rgba(139,92,246,0.25); }

/* Identifier rows */
.id-row { display: flex; align-items: center; gap: 12px; padding: 9px 16px; border-bottom: 1px solid var(--border); }
.id-label { font-size: 12.5px; font-weight: 500; color: var(--text-muted); width: 90px; flex-shrink: 0; }
.id-val { flex: 1; font-size: 12.5px; font-weight: 500; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; font-family: 'JetBrains Mono', monospace; }
.id-copy-btn { flex-shrink: 0; width: 24px; height: 24px; border-radius: 5px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.15s; padding: 0; }
.id-copy-btn:hover { border-color: var(--border-light); color: var(--text-primary); }
.id-link { color: #94A3B8; cursor: pointer; font-weight: 600; font-size: 12px; font-family: inherit; }
.id-link:hover { text-decoration: underline; color: var(--text-primary); }

/* Known Aliases pills (legacy, kept for other uses) */
.alias-pills { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 16px; }
.alias-pill { padding: 4px 11px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 20px; font-size: 12px; font-weight: 500; color: var(--text-primary); }

/* Known Aliases inside Identifiers card */
.id-aliases-row { display: flex; align-items: flex-start; gap: 10px; padding: 7px 14px; border-top: 1px solid var(--border); }
.id-aliases-pills { display: flex; flex-wrap: wrap; gap: 3px; flex: 1; }
.id-alias-chip { padding: 1px 6px; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 20px; font-size: 10.5px; color: var(--text-secondary); }

/* Other Affiliations compact rows */
.ja-job-row { display: flex; align-items: center; gap: 8px; padding: 7px 14px; border-bottom: 1px solid var(--border); }
.ja-job-row:last-child { border-bottom: none; }
.ja-job-name { font-size: 12px; font-weight: 600; color: var(--text-primary); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ja-job-grade { font-size: 11px; color: var(--text-muted); white-space: nowrap; flex-shrink: 0; }

/* Social Profiles */
.social-list { padding: 0; }
.social-row { display: flex; align-items: center; padding: 8px 16px; border-bottom: 1px solid var(--border); }
.social-row:last-child { border-bottom: none; }
.social-app { font-size: 13px; color: var(--text-muted); width: 80px; flex-shrink: 0; }
.social-handle { font-size: 13px; color: var(--text-primary); }

/* Ownership rows */
.own-row { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-bottom: 1px solid var(--border); transition: background 0.15s; }
.own-row:last-child { border-bottom: none; }
.own-icon { font-size: 17px; width: 26px; text-align: center; }
.own-info { flex: 1; }
.own-label { font-size: 12.5px; font-weight: 600; color: var(--text-primary); }
.own-val { font-size: 11px; color: var(--text-muted); margin-top: 1px; }

/* Recent changes — 3-column row */
.rc-row { display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 10px; padding: 9px 16px; border-bottom: 1px solid var(--border); border-left: 3px solid transparent; transition: background 0.1s; }
.rc-row:last-child { border-bottom: none; }
.rc-action { font-size: 12.5px; font-weight: 600; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rc-by { font-size: 11px; color: var(--text-muted); white-space: nowrap; }
.rc-date { font-size: 11px; color: var(--text-muted); white-space: nowrap; }
.rc-added   { border-left-color: rgba(148,163,184,0.45); background: rgba(148,163,184,0.04); }
.rc-removed { border-left-color: rgba(248,113,113,0.55); background: rgba(248,113,113,0.045); }
.rc-edited  { border-left-color: rgba(148,163,184,0.55);  background: rgba(148,163,184,0.04); }
.rc-toggled { border-left-color: rgba(251,191,36,0.55);  background: rgba(251,191,36,0.045); }

/* User jobs rows */
.userjob-row { display: flex; align-items: center; gap: 10px; padding: 9px 16px; border-bottom: 1px solid var(--border); }
.userjob-row:last-child { border-bottom: none; }
.userjob-name { font-size: 13px; font-weight: 600; color: var(--text-primary); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.userjob-grade { font-size: 11.5px; color: var(--text-muted); white-space: nowrap; flex-shrink: 0; }
.userjob-remove { background: transparent; border: none; color: var(--text-muted); font-size: 15px; line-height: 1; padding: 2px 5px; border-radius: var(--radius); cursor: pointer; transition: all 0.15s; flex-shrink: 0; }
.userjob-remove:hover { background: var(--red-dim); color: var(--red); }
.userjob-remove:disabled { opacity: 0.4; cursor: default; }

/* Economy / Job rows */
.econ-row { display: flex; align-items: center; justify-content: space-between; padding: 9px 16px; border-bottom: 1px solid var(--border); }
.econ-row:last-child { border-bottom: none; }
.econ-label { font-size: 12px; color: var(--text-muted); }
.econ-val { font-size: 13px; font-weight: 700; color: var(--text-primary); }
.econ-plain { color: var(--text-primary) !important; font-weight: 600; }
.econ-date { font-size: 12px; font-weight: 500; color: var(--text-muted) !important; }
.econ-input { flex: 1; min-width: 0; margin-left: 12px; }
.econ-total .econ-val { font-size: 14px; }
.econ-meta { opacity: 0.75; }
.econ-divider { height: 1px; background: var(--border); margin: 2px 0; }
.duty-on  { font-size: 12.5px; font-weight: 700; color: var(--text-primary); }
.duty-off { font-size: 12.5px; font-weight: 700; color: var(--yellow); }

/* Status overview items */
.status-item { display: flex; align-items: center; justify-content: space-between; }
.status-label { font-size: 11px; color: var(--text-secondary); }
.status-good    { font-size: 11px; font-weight: 700; color: var(--text-secondary); }
.status-bad     { font-size: 11px; font-weight: 700; color: var(--red); }
.status-warn    { font-size: 11px; font-weight: 700; color: var(--yellow); }
.status-neutral { font-size: 11px; font-weight: 700; color: var(--text-muted); }

/* Money total highlight */
.money-total { border-top: 1px solid var(--border); padding-top: 6px; }
.econ-total { background: var(--bg-elevated); }

/* Sidebar */
.sidebar-body { padding: 4px 0; }
.sb-row { display: flex; align-items: center; justify-content: space-between; padding: 7px 14px; }
.sb-row:not(:last-child) { border-bottom: 1px solid var(--border); }
.sb-label { font-size: 11.5px; color: var(--text-muted); }
.sb-val { font-size: 12px; font-weight: 600; color: var(--text-primary); }

/* Data health */
.dh-row { display: flex; align-items: center; gap: 8px; padding: 7px 14px; }
.dh-row:not(:last-child) { border-bottom: 1px solid var(--border); }
.dh-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.dh-ok      { background: var(--green); }
.dh-warn    { background: var(--yellow); }
.dh-err     { background: var(--red); }
.dh-neutral { background: var(--text-muted); opacity: 0.5; }
.dh-label { flex: 1; font-size: 11.5px; color: var(--text-secondary); }
.dh-status { font-size: 11px; font-weight: 600; color: var(--text-muted); }

/* Top-right header bar */
.profile-phdr { display: flex; align-items: center; justify-content: space-between; padding: 10px 24px !important; }
.phdr-topright { display: flex; align-items: center; gap: 12px; }
.phdr-server-info { display: flex; align-items: center; gap: 7px; }
.phdr-online-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); flex-shrink: 0; }
.phdr-server-text { font-size: 12.5px; font-weight: 700; color: var(--text-primary); }
.phdr-server-divider { font-size: 12px; color: var(--border-light); }
.phdr-server-sub { font-size: 12px; color: var(--text-muted); }
.phdr-icon-btn { width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 6px; color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.phdr-icon-btn:hover { border-color: var(--border-light); color: var(--text-primary); background: var(--bg-hover); }
.phdr-clock { font-size: 12.5px; font-weight: 600; color: var(--text-primary); white-space: nowrap; padding-left: 10px; border-left: 1px solid var(--border); }



/* Audit Timeline rows */
.rct-scroll { max-height: 240px; overflow-y: auto; }
.rct-row { display: grid; grid-template-columns: 10px 140px 1fr auto; align-items: center; gap: 10px; padding: 6px 12px; border-bottom: 1px solid var(--border); }
.rct-row:last-child { border-bottom: none; }
.rct-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.rct-dot-green  { background: var(--green); }
.rct-dot-red    { background: var(--red); }
.rct-dot-blue   { background: #94A3B8; }
.rct-dot-yellow { background: #fbbf24;        box-shadow: 0 0 5px rgba(251,191,36,0.5); }
.rct-dot-muted  { background: var(--text-muted); }
.rct-date { font-size: 11px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; white-space: nowrap; }
.rct-action { font-size: 12px; font-weight: 600; color: var(--text-primary); }
.rct-by { font-size: 11px; color: var(--text-muted); white-space: nowrap; }

/* Transaction History table */
.tx-table-wrap { max-height: 240px; overflow-y: auto; }
.tx-row td { padding: 6px 12px; border-bottom: 1px solid var(--border); }
.tx-row:last-child td { border-bottom: none; }
.tx-type { font-size: 11.5px; color: var(--text-primary); font-weight: 500; }
.tx-desc { font-size: 11.5px; color: var(--text-secondary); }
.tx-amount { font-size: 12px; font-weight: 600; text-align: right; font-family: 'JetBrains Mono', monospace; white-space: nowrap; }
.tx-pos { color: var(--text-primary); }
.tx-neg { color: var(--red); }
.tx-date-wrap { display: flex; align-items: center; gap: 6px; }
.tx-date-abs { font-size: 11px; color: var(--text-muted); white-space: nowrap; }
.tx-date-rel { font-size: 10px; color: var(--text-muted); opacity: 0.55; white-space: nowrap; }

/* Login & IP Overview */
.ip-ov-grid { display: grid; grid-template-columns: 1fr 1fr; }
.ip-ov-cell { display: flex; align-items: center; justify-content: space-between; padding: 6px 12px; border-bottom: 1px solid var(--border); }
.ip-ov-right { border-left: 1px solid var(--border); }
.ip-ov-label { font-size: 12.5px; color: var(--text-muted); }
.ip-ov-val { font-size: 12.5px; font-weight: 600; color: var(--text-primary); }
.ip-ov-warn { color: var(--yellow, #f59e0b) !important; }

/* Tab search toolbar */
.tab-toolbar { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--border); flex-wrap: wrap; }
.tab-search-wrap { position: relative; flex: 1; min-width: 160px; }
.tab-search-icon { position: absolute; left: 8px; top: 50%; transform: translateY(-50%); width: 13px; height: 13px; color: var(--text-muted); pointer-events: none; }
.tab-search { width: 100%; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 5px 10px 5px 28px; font-size: 12px; color: var(--text-primary); outline: none; box-sizing: border-box; }
.tab-search:focus { border-color: rgba(59,130,246,0.5); box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }
.tab-filters { display: flex; gap: 4px; }
.tab-filter-btn { padding: 4px 10px; border-radius: var(--radius); font-size: 11px; font-weight: 600; border: 1px solid var(--border); background: transparent; color: var(--text-muted); cursor: pointer; transition: all 0.15s; white-space: nowrap; width: auto; }
.tab-filter-btn.active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); }
.tab-filter-btn:hover { background: rgba(255,255,255,0.06); color: var(--text-secondary); }
.tab-count { font-size: 11px; color: var(--text-muted); white-space: nowrap; margin-left: auto; }

/* Audit log table row coloring */
.rc-table-row { border-left: 3px solid transparent; }
.rc-table-row.rc-added   { border-left-color: rgba(148,163,184,0.45); background: rgba(148,163,184,0.025); }
.rc-table-row.rc-removed { border-left-color: rgba(248,113,113,0.55); background: rgba(248,113,113,0.025); }
.rc-table-row.rc-edited  { border-left-color: rgba(148,163,184,0.55);  background: rgba(148,163,184,0.025); }
.rc-table-row.rc-toggled { border-left-color: rgba(251,191,36,0.55);  background: rgba(251,191,36,0.025); }

/* Linked records */
.lr-row { display: flex; align-items: center; gap: 10px; padding: 9px 14px; border-bottom: 1px solid var(--border); transition: background 0.15s; }
.lr-row:last-child { border-bottom: none; }
.lr-icon { font-size: 15px; width: 22px; text-align: center; }
.lr-label { flex: 1; font-size: 12px; color: var(--text-secondary); }
.lr-count { font-size: 13px; font-weight: 700; color: var(--text-primary); }

</style>

