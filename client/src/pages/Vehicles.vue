<template>
  <div>
    <div class="page-header">
      <h2>Vehicles</h2>
      <p>All vehicles registered in owned_vehicles</p>
    </div>

    <div class="page-body">

      <!-- Search + Add -->
      <div class="veh-controls">
        <div class="veh-search-wrap">
          <svg class="veh-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="veh-search" v-model="search" placeholder="Search plate, player or owner ID…" @input="debounce" />
        </div>
        <button v-if="isAdmin" class="veh-add-btn" @click="openAdd">+ Add Vehicle</button>
      </div>

      <!-- Filter chips -->
      <div class="veh-chips">
        <button class="veh-chip" :class="{ active: statusFilter === 'all' }" @click="setStatus('all')">
          All <span class="veh-chip-count">{{ total.toLocaleString() }}</span>
        </button>
        <button class="veh-chip veh-chip-green" :class="{ active: statusFilter === 'stored' }" @click="setStatus('stored')">
          <span class="veh-chip-dot veh-dot-green" /> Stored
        </button>
        <button class="veh-chip veh-chip-gray" :class="{ active: statusFilter === 'out' }" @click="setStatus('out')">
          <span class="veh-chip-dot veh-dot-gray" /> Out
        </button>
        <button class="veh-chip veh-chip-red" :class="{ active: statusFilter === 'impounded' }" @click="setStatus('impounded')">
          <span class="veh-chip-dot veh-dot-red" /> Impounded
        </button>
        <button class="veh-chip veh-chip-yellow" :class="{ active: statusFilter === 'stolen' }" @click="setStatus('stolen')">
          <span class="veh-chip-dot veh-dot-yellow" /> Stolen
        </button>
      </div>

      <!-- Table card -->
      <div class="sec-card" style="padding:0">

        <!-- Table -->
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!vehicles.length" class="inv-empty">No vehicles found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th class="col-plate">PLATE</th>
                  <th>MODEL</th>
                  <th>PLAYER</th>
                  <th class="col-type">TYPE</th>
                  <th class="col-status">STATUS</th>
                  <th class="col-mileage">MILEAGE</th>
                  <th v-if="isAdmin" class="col-actions"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="v in vehicles" :key="v.plate" class="inv-row">
                  <td>
                    <div class="plate-badge"><span class="plate-num">{{ v.plate }}</span></div>
                  </td>
                  <td>
                    <div class="veh-model">{{ v.model ? v.model.replace(/_/g,' ').toUpperCase() : '—' }}</div>
                    <div v-if="v.nickname" class="veh-nickname">{{ v.nickname }}</div>
                  </td>
                  <td class="col-player">
                    <span v-if="v.player_name" class="player-link" @click="goPlayer(v.identifier)">{{ v.player_name }}</span>
                    <span v-else class="owner-id" :title="v.owner">{{ v.owner }}</span>
                  </td>
                  <td><span class="badge badge-gray" style="font-size:10px;text-transform:capitalize">{{ v.type || 'car' }}</span></td>
                  <td>
                    <span v-if="v.impound"                    class="badge badge-red">Impounded</span>
                    <span v-else-if="v.stolen"                class="badge badge-yellow">Stolen</span>
                    <span v-else-if="v.stored || v.in_garage" class="badge badge-gray">Stored</span>
                    <span v-else                              class="badge badge-gray">Out</span>
                  </td>
                  <td class="veh-mileage">{{ v.mileage ? Number(v.mileage).toFixed(1) + ' km' : '—' }}</td>
                  <td v-if="isAdmin">
                    <div class="row-actions">
                      <button class="row-action-btn" @click="openInv(v)" title="View Inventory">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                      </button>
                      <button class="row-action-btn" @click="openEdit(v)" title="Edit Vehicle">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="row-action-btn row-action-danger" @click="confirmDelete(v)" title="Delete Vehicle">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          <div class="inv-pagination">
            <span class="inv-page-info">Showing {{ (page - 1) * limit + 1 }} to {{ Math.min(page * limit, total) }} of {{ total }} vehicles</span>
            <div class="inv-page-controls">
              <button class="inv-page-btn" :disabled="page <= 1" @click="page--; load()">‹</button>
              <button v-for="p in visiblePages" :key="p" class="inv-page-btn" :class="{ active: p === page }" @click="page = p; load()">{{ p }}</button>
              <button class="inv-page-btn" :disabled="page >= totalPages" @click="page++; load()">›</button>
            </div>
            <div class="inv-perpage">
              <select v-model.number="limit" class="inv-sort-select" style="font-size:11px;padding:4px 6px" @change="page=1; load()">
                <option :value="25">25 / page</option>
                <option :value="50">50 / page</option>
                <option :value="100">100 / page</option>
              </select>
            </div>
          </div>
        </template>

      </div><!-- /.sec-card -->
    </div>

    <!-- Inventory Modal -->
    <div v-if="invModal" class="modal-overlay" @click.self="invModal=null">
      <div class="modal modal-wide">
        <h3>Inventory — <span style="font-family:monospace;color:var(--yellow)">{{ invModal.plate }}</span></h3>

        <div class="inv-tabs">
          <div class="inv-tab" :class="{active: invTab==='trunk'}" @click="invTab='trunk'">
            Trunk <span class="inv-tab-count">{{ invData.trunk.length }}</span>
          </div>
          <div class="inv-tab" :class="{active: invTab==='glovebox'}" @click="invTab='glovebox'">
            Glovebox <span class="inv-tab-count">{{ invData.glovebox.length }}</span>
          </div>
        </div>

        <div v-if="invLoading" style="text-align:center;padding:32px;color:var(--text-muted)">
          <div class="loading" style="padding:0"><div class="spinner"/>Loading…</div>
        </div>
        <template v-else>
          <div class="inv-toolbar">
            <input v-model="invSearch" type="text" placeholder="Search items…" style="max-width:220px" />
            <div style="display:flex;align-items:center;gap:10px;font-size:12px;color:var(--text-muted)">
              <span>{{ filteredInvItems.length }} item{{ filteredInvItems.length !== 1 ? 's' : '' }}</span>
              <button v-if="isAdmin" class="btn btn-primary btn-sm" @click="openAddInvItem">+ Add Item</button>
            </div>
          </div>

          <div v-if="!filteredInvItems.length" class="empty" style="padding:32px">
            {{ invSearch ? 'No items match' : 'Empty ' + invTab }}
          </div>
          <div v-else class="card" style="padding:0;margin-bottom:0">
            <div class="table-wrap" style="max-height:380px;overflow-y:auto">
              <table>
                <thead>
                  <tr>
                    <th style="width:40px;text-align:center">#</th>
                    <th>Item</th>
                    <th style="width:64px">Count</th>
                    <th style="width:80px">Weight</th>
                    <th>Details</th>
                    <th style="width:32px"></th>
                  </tr>
                </thead>
                <tbody>
                  <template v-for="item in filteredInvItems" :key="invItemKey(item)">
                    <tr class="inv-row" :class="{ 'inv-expanded': expandedInvItems.has(invItemKey(item)) }" @click="toggleInvItem(item)">
                      <td class="inv-slot">{{ item.slot ?? '—' }}</td>
                      <td>
                        <div class="inv-item-name" :class="{ 'inv-weapon': isWeapon(item) }">{{ formatItemName(item.name) }}</div>
                        <div class="inv-item-raw">{{ item.name }}</div>
                      </td>
                      <td><span class="inv-count-pill">×{{ item.count }}</span></td>
                      <td class="inv-weight-cell">{{ calcWeight(item) }}</td>
                      <td>
                        <div class="inv-tags">
                          <span v-if="item.metadata?.ammo !== undefined" class="inv-tag tag-ammo">{{ item.metadata.ammo }} ammo</span>
                          <span v-if="item.metadata?.serial" class="inv-tag tag-serial">{{ item.metadata.serial }}</span>
                          <span v-if="item.metadata?.durability !== undefined" class="inv-tag" :class="durClass(item.metadata.durability)">{{ Math.round(item.metadata.durability) }}%</span>
                          <span v-if="item.metadata?.quality !== undefined" class="inv-tag tag-quality">{{ Math.round(item.metadata.quality) }}% quality</span>
                          <span v-if="item.metadata?.components?.length" class="inv-tag tag-comp">{{ item.metadata.components.length }} mod{{ item.metadata.components.length !== 1 ? 's' : '' }}</span>
                          <span v-if="hasExtraMeta(item)" class="inv-tag tag-meta">+meta</span>
                        </div>
                      </td>
                      <td class="inv-remove-cell" @click.stop>
                        <button v-if="isAdmin" class="inv-remove-btn" @click.stop="confirmRemoveInvItem(item)" title="Remove item">×</button>
                      </td>
                    </tr>
                    <tr v-if="expandedInvItems.has(invItemKey(item))" class="inv-detail-row">
                      <td colspan="6">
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
                            <div class="inv-detail-label">Components</div>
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
                        </div>
                      </td>
                    </tr>
                  </template>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <div class="modal-footer" style="margin-top:16px">
          <button class="btn btn-ghost" @click="invModal=null">Close</button>
        </div>
      </div>
    </div>

    <!-- Add Inventory Item Modal -->
    <div v-if="addInvModal" class="modal-overlay" @click.self="addInvModal=false">
      <div class="modal">
        <h3>Add Item to {{ invTab === 'trunk' ? 'Trunk' : 'Glovebox' }}</h3>
        <div class="form-group">
          <label>Item Name <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addInvForm.name" placeholder="e.g. weapon_pistol or bread" autofocus />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Count <span style="color:var(--red)">*</span></label>
            <input type="number" v-model.number="addInvForm.count" min="1" placeholder="1" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Slot # <span style="color:var(--text-muted);font-weight:400">(optional)</span></label>
            <input type="number" v-model="addInvForm.slot" min="1" placeholder="auto" />
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Ammo <span style="color:var(--text-muted);font-weight:400">(weapons)</span></label>
            <input type="number" v-model="addInvForm.ammo" min="0" placeholder="—" />
          </div>
          <div class="form-group" style="margin:0">
            <label>Serial # <span style="color:var(--text-muted);font-weight:400">(weapons)</span></label>
            <input type="text" v-model="addInvForm.serial" placeholder="—" />
          </div>
        </div>
        <div class="form-group">
          <label>Extra Metadata <span style="color:var(--text-muted);font-weight:400">(JSON, optional)</span></label>
          <textarea v-model="addInvForm.metaRaw" rows="2" placeholder='{"quality": 100}' style="font-family:monospace;font-size:12px;resize:vertical"></textarea>
        </div>
        <div v-if="addInvError" class="error-msg">{{ addInvError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="addingInv" @click="addInvModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="addingInv" @click="doAddInvItem">{{ addingInv ? 'Adding…' : 'Add Item' }}</button>
        </div>
      </div>
    </div>

    <!-- Remove Inventory Item Confirm -->
    <div v-if="removeInvTarget" class="modal-overlay" @click.self="removeInvTarget=null">
      <div class="modal" style="max-width:380px">
        <h3>Remove Item</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Remove <strong>{{ formatItemName(removeInvTarget.name) }}</strong> ×{{ removeInvTarget.count }} from slot {{ removeInvTarget.slot }}? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="removeInvTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="removingInv" @click="doRemoveInvItem">{{ removingInv ? 'Removing…' : 'Yes, remove' }}</button>
        </div>
      </div>
    </div>

    <!-- Edit modal -->
    <div v-if="modal" class="modal-overlay" @click.self="modal=null">
      <div class="modal">
        <h3>Edit Vehicle — <span style="font-family:monospace;color:var(--yellow)">{{ editV._oldPlate }}</span></h3>
        <div class="form-group">
          <label>Plate</label>
          <input type="text" v-model="editV.newPlate" style="text-transform:uppercase" />
        </div>
        <div class="form-group">
          <label>Owner Identifier</label>
          <input type="text" v-model="editV.owner" placeholder="char1:abc123…" style="font-family:'JetBrains Mono',monospace;font-size:12px" />
        </div>
        <div class="form-group">
          <label>Type</label>
          <select v-model="editV.type">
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
          <select v-model="editV.stored">
            <option :value="1">Stored</option>
            <option :value="0">Out</option>
          </select>
        </div>
        <div class="form-group">
          <label>Nickname</label>
          <input type="text" v-model="editV.nickname" placeholder="Custom name (optional)" />
        </div>
        <div class="form-group">
          <label>Impounded</label>
          <select v-model="editV.impound">
            <option :value="0">No</option>
            <option :value="1">Yes</option>
          </select>
        </div>
        <div v-if="saveError" class="error-msg">{{ saveError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="saving" @click="modal=null">Cancel</button>
          <button class="btn btn-primary" :disabled="saving" @click="save">{{ saving ? 'Saving…' : 'Save' }}</button>
        </div>
      </div>
    </div>

    <!-- Add Vehicle Modal -->
    <div v-if="addModal" class="modal-overlay" @click.self="addModal=false">
      <div class="modal">
        <h3>Add Vehicle</h3>
        <div class="form-group">
          <label>Plate <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addForm.plate" placeholder="ABC1234" style="text-transform:uppercase" autofocus />
        </div>
        <div class="form-group">
          <label>Model Name <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addForm.model" placeholder="e.g. adder, sultan, police" />
        </div>
        <div class="form-group">
          <label>Owner Identifier <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addForm.owner" placeholder="e.g. char1:abc123…" style="font-family:monospace;font-size:12px" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="form-group" style="margin:0">
            <label>Type</label>
            <select v-model="addForm.type">
              <option value="car">Car</option>
              <option value="bike">Bike</option>
              <option value="boat">Boat</option>
              <option value="heli">Helicopter</option>
              <option value="plane">Plane</option>
              <option value="trailer">Trailer</option>
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label>Status</label>
            <select v-model="addForm.stored">
              <option :value="1">Stored</option>
              <option :value="0">Out</option>
            </select>
          </div>
        </div>
        <div v-if="addError" class="error-msg">{{ addError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="adding" @click="addModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="adding" @click="doAdd">{{ adding ? 'Adding…' : 'Add Vehicle' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Vehicle Confirm -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget=null">
      <div class="modal" style="max-width:380px">
        <h3>Delete Vehicle</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Permanently delete <strong class="plate-cell">{{ deleteTarget.plate }}</strong>{{ deleteTarget.model ? ' (' + deleteTarget.model.toUpperCase() + ')' : '' }}? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deleting" @click="doDelete">{{ deleting ? 'Deleting…' : 'Yes, delete' }}</button>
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
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'
import { usePerms } from '../context/usePerms.js'

const router = useRouter()
const route  = useRoute()
const { user } = useAuth()
const { canEdit: isAdmin } = usePerms()

const vehicles = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const loading = ref(true)
const search = ref('')
const statusFilter = ref('all')
const statusFilters = [
  { key: 'all',       label: 'All' },
  { key: 'stored',    label: 'Stored' },
  { key: 'out',       label: 'Out' },
  { key: 'impounded', label: 'Impounded' },
  { key: 'stolen',    label: 'Stolen' },
]
function setStatus(key) { statusFilter.value = key; page.value = 1; load() }
const modal = ref(false)
const saving = ref(false)
const saveError = ref('')
const editV = ref({})
const toast = ref({ show: false, msg: '', type: 'success' })

const addModal = ref(false)
const addForm = ref({ plate: '', model: '', owner: '', type: 'car', stored: 1 })
const addError = ref('')
const adding = ref(false)
const deleteTarget = ref(null)
const deleting = ref(false)

// Inventory modal state
const invModal = ref(null)
const invData = ref({ trunk: [], glovebox: [] })
const invLoading = ref(false)
const invTab = ref('trunk')
const invSearch = ref('')
const expandedInvItems = ref(new Set())
const addInvModal = ref(false)
const addInvForm = ref({ name: '', count: 1, slot: '', ammo: '', serial: '', metaRaw: '' })
const addInvError = ref('')
const addingInv = ref(false)
const removeInvTarget = ref(null)
const removingInv = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))
const visiblePages = computed(() => {
  const t = totalPages.value
  if (t <= 7) return Array.from({ length: t }, (_, i) => i + 1)
  const p = page.value
  const pages = new Set([1, t, p, p - 1, p + 1].filter(n => n >= 1 && n <= t))
  return [...pages].sort((a, b) => a - b)
})

const filteredInvItems = computed(() => {
  const items = invData.value[invTab.value] || []
  const q = invSearch.value.toLowerCase()
  return q ? items.filter(i => i.name?.toLowerCase().includes(q)) : items
})

let debounceTimer = null
function debounce() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; load() }, 350)
}

async function load() {
  loading.value = true
  try {
    const { data } = await axios.get('/api/vehicles', { params: { page: page.value, limit: limit.value, search: search.value, status: statusFilter.value } })
    vehicles.value = data.vehicles
    total.value = data.total
  } catch {}
  loading.value = false
}

function goPlayer(identifier) {
  if (identifier) router.push('/players/' + encodeURIComponent(identifier))
}

function openEdit(v) {
  editV.value = { _oldPlate: v.plate, newPlate: v.plate, type: v.type || 'car', stored: v.stored ? 1 : 0, impound: v.impound ? 1 : 0, nickname: v.nickname || '', owner: v.owner || '' }
  saveError.value = ''
  modal.value = true
}

let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}

async function save() {
  saving.value = true; saveError.value = ''
  try {
    const { data } = await axios.put(`/api/vehicles/${encodeURIComponent(editV.value._oldPlate)}`, editV.value)
    const finalPlate = data.plate || editV.value.newPlate
    const idx = vehicles.value.findIndex(v => v.plate === editV.value._oldPlate)
    if (idx !== -1) Object.assign(vehicles.value[idx], {
      plate: finalPlate, type: editV.value.type,
      stored: editV.value.stored, impound: editV.value.impound, nickname: editV.value.nickname,
      owner: data.owner || editV.value.owner,
    })
    modal.value = false
    showToast('Vehicle updated')
  } catch (err) {
    saveError.value = err.response?.data?.error || `Failed (${err.response?.status ?? 'network error'})`
  } finally { saving.value = false }
}

function openAdd() {
  addForm.value = { plate: '', model: '', owner: '', type: 'car', stored: 1 }
  addError.value = ''
  addModal.value = true
}

async function doAdd() {
  addError.value = ''
  if (!addForm.value.plate.trim()) { addError.value = 'Plate is required'; return }
  if (!addForm.value.model.trim()) { addError.value = 'Model is required'; return }
  if (!addForm.value.owner.trim()) { addError.value = 'Owner identifier is required'; return }
  adding.value = true
  try {
    await axios.post('/api/vehicles', { ...addForm.value, plate: addForm.value.plate.toUpperCase() })
    addModal.value = false
    showToast('Vehicle added')
    load()
  } catch (err) {
    addError.value = err.response?.data?.error || 'Failed to add vehicle'
  } finally { adding.value = false }
}

function confirmDelete(v) { deleteTarget.value = v }

async function doDelete() {
  deleting.value = true
  try {
    await axios.delete(`/api/vehicles/${encodeURIComponent(deleteTarget.value.plate)}`)
    showToast(`${deleteTarget.value.plate} deleted`)
    deleteTarget.value = null
    load()
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to delete', 'error')
  } finally { deleting.value = false }
}

// ── Inventory ──

async function openInv(v) {
  invModal.value = v
  invTab.value = 'trunk'
  invSearch.value = ''
  expandedInvItems.value = new Set()
  invData.value = { trunk: [], glovebox: [] }
  invLoading.value = true
  try {
    const { data } = await axios.get(`/api/vehicles/${encodeURIComponent(v.plate)}/inventory`)
    invData.value = data
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to load inventory', 'error')
    invModal.value = null
  } finally { invLoading.value = false }
}

function invItemKey(item) { return item.slot ?? item.name }

function toggleInvItem(item) {
  const k = invItemKey(item)
  const s = new Set(expandedInvItems.value)
  s.has(k) ? s.delete(k) : s.add(k)
  expandedInvItems.value = s
}

function confirmRemoveInvItem(item) { removeInvTarget.value = item }

async function doRemoveInvItem() {
  removingInv.value = true
  try {
    const plate = invModal.value.plate
    const { data } = await axios.delete(
      `/api/vehicles/${encodeURIComponent(plate)}/inventory/${invTab.value}/slot/${removeInvTarget.value.slot}`
    )
    invData.value[invTab.value] = data[invTab.value]
    showToast(`Removed ${formatItemName(removeInvTarget.value.name)}`)
    removeInvTarget.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to remove', 'error')
  } finally { removingInv.value = false }
}

function openAddInvItem() {
  addInvError.value = ''
  addInvForm.value = { name: '', count: 1, slot: '', ammo: '', serial: '', metaRaw: '' }
  addInvModal.value = true
}

async function doAddInvItem() {
  addInvError.value = ''
  const f = addInvForm.value
  if (!f.name.trim()) { addInvError.value = 'Item name is required'; return }
  if (!f.count || f.count < 1) { addInvError.value = 'Count must be at least 1'; return }
  let metadata = {}
  if (f.ammo !== '' && f.ammo !== null) metadata.ammo = parseInt(f.ammo)
  if (f.serial.trim()) metadata.serial = f.serial.trim()
  if (f.metaRaw.trim()) {
    try { Object.assign(metadata, JSON.parse(f.metaRaw)) }
    catch { addInvError.value = 'Extra Metadata is not valid JSON'; return }
  }
  addingInv.value = true
  try {
    const plate = invModal.value.plate
    const { data } = await axios.post(
      `/api/vehicles/${encodeURIComponent(plate)}/inventory/${invTab.value}/item`,
      {
        name: f.name.trim(), count: f.count,
        slot: f.slot !== '' ? parseInt(f.slot) : undefined,
        metadata: Object.keys(metadata).length ? metadata : undefined
      }
    )
    invData.value[invTab.value] = data[invTab.value]
    addInvModal.value = false
    showToast(`Added ${formatItemName(f.name.trim())} ×${f.count}`)
  } catch (err) {
    addInvError.value = err.response?.data?.error || 'Failed to add item'
  } finally { addingInv.value = false }
}

// ── Item display helpers (shared with PlayerProfile) ──

function isWeapon(item) { return item.name?.startsWith('weapon_') }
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

onMounted(() => {
  if (route.query.search) search.value = String(route.query.search)
  load()
})
</script>

<style scoped>
.sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }

/* ── Controls row ── */
.veh-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.veh-search-wrap { position: relative; flex: 1; min-width: 220px; }
.veh-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.veh-search { width: 100%; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 9px 13px 9px 34px; color: var(--text-primary); font-size: 13px; font-family: inherit; outline: none; transition: border-color 0.15s; box-sizing: border-box; }
.veh-search:focus { border-color: var(--accent); }
.veh-search::placeholder { color: var(--text-muted); }
.veh-add-btn { padding: 9px 16px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; font-weight: 600; font-family: inherit; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.veh-add-btn:hover { border-color: var(--border-light); color: var(--text-primary); }

/* ── Filter chips ── */
.veh-chips { display: flex; align-items: center; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; }
.veh-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; border: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.veh-chip:hover { border-color: var(--border-light); color: var(--text-primary); background: rgba(255,255,255,0.05); }
.veh-chip.active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); font-weight: 600; }
.veh-chip-count { font-size: 11px; font-weight: 700; opacity: 0.7; }
.veh-chip-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.veh-dot-green  { background: var(--green); }
.veh-dot-gray   { background: var(--text-muted); }
.veh-dot-red    { background: var(--red); }
.veh-dot-yellow { background: var(--yellow); }
.veh-chip-green.active  { background: rgba(255,255,255,0.09); border-color: rgba(255,255,255,0.16); color: var(--text-primary); }
.veh-chip-gray.active   { background: rgba(255,255,255,0.08); border-color: var(--border-light);   color: var(--text-primary); }
.veh-chip-red.active    { background: rgba(248,113,113,0.1);  border-color: rgba(248,113,113,0.3); color: var(--red); }
.veh-chip-yellow.active { background: rgba(251,191,36,0.1);   border-color: rgba(251,191,36,0.3);  color: var(--yellow); }

.inv-empty { padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px; }

/* ── Table ── */
.col-plate   { width: 120px; }
.col-player  { max-width: 260px; }
.col-type    { width: 70px; }
.col-status  { width: 110px; }
.col-mileage { width: 90px; }
.col-actions { width: 110px; }
.inv-row { transition: background 0.1s; }
.inv-row:hover { background: var(--bg-hover); }

/* ── Plate badge ── */
.plate-badge { display: inline-flex; align-items: center; background: rgba(15,23,42,0.8); border: 1px solid rgba(251,191,36,0.35); border-radius: 4px; padding: 3px 8px; }
.plate-num { color: var(--yellow); font-weight: 700; font-family: 'JetBrains Mono', monospace; font-size: 12px; letter-spacing: 0.05em; }

/* ── Vehicle cells ── */
.veh-model { font-weight: 600; font-size: 13px; color: var(--text-primary); }
.veh-nickname { font-size: 11px; color: var(--text-muted); margin-top: 1px; }
.veh-mileage { color: var(--text-muted); font-size: 12.5px; }
.owner-id { font-size: 11px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-block; vertical-align: middle; }
.player-link { color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 13px; }
.player-link:hover { text-decoration: underline; }

/* ── Action buttons ── */
.row-actions { display: flex; gap: 5px; align-items: center; }
.row-action-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.row-action-btn:hover { background: rgba(255,255,255,0.06); color: var(--text-primary); border-color: rgba(255,255,255,0.12); }
.row-action-danger:hover { background: var(--red-dim); color: var(--red); border-color: rgba(248,113,113,0.3); }

/* ── Pagination ── */
.inv-pagination { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--border); }
.inv-page-info { font-size: 11px; color: var(--text-muted); }
.inv-page-controls { display: flex; gap: 3px; margin-left: auto; }
.inv-page-btn { background: transparent; border: 1px solid var(--border); color: var(--text-muted); border-radius: var(--radius); padding: 3px 8px; font-size: 12px; cursor: pointer; transition: all 0.15s; }
.inv-page-btn:hover:not(:disabled) { background: var(--bg-hover); color: var(--text-primary); }
.inv-page-btn.active { background: var(--bg-active); color: var(--text-primary); border-color: var(--border-strong); }
.inv-page-btn:disabled { opacity: 0.3; cursor: default; }
.inv-sort-select { background: var(--bg-elevated); border: 1px solid var(--border); color: var(--text-secondary); border-radius: var(--radius); outline: none; cursor: pointer; }

/* ── Misc ── */
.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }
.btn-danger { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.btn-danger:hover { background: var(--red); color: #fff; }

/* Inventory modal */
.modal-wide { max-width: 680px; width: 100%; }

.inv-tabs { display: flex; gap: 0; margin-bottom: 16px; border-bottom: 1px solid var(--border); }
.inv-tab { padding: 8px 18px; font-size: 13px; font-weight: 600; color: var(--text-muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; transition: all 0.15s; }
.inv-tab:hover { color: var(--text-primary); }
.inv-tab.active { color: var(--accent); border-bottom-color: var(--accent); }
.inv-tab-count { display: inline-block; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 10px; padding: 1px 7px; font-size: 11px; font-weight: 700; margin-left: 6px; }

.inv-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }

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

.toast {
  position: fixed; bottom: 24px; right: 24px; z-index: 2000;
  padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600;
  box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none;
}
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

