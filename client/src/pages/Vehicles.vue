<template>
  <div>
    <div class="page-header">
      <h2>Vehicles</h2>
      <p>All vehicles registered in owned_vehicles</p>
    </div>

    <div class="page-body">
      <div class="search-bar" style="margin-bottom:16px">
        <input v-model="search" type="text" placeholder="Search plate, player or owner ID…" @input="debounce" style="max-width:380px" />
        <span style="font-size:12px;color:var(--text-muted)">{{ total.toLocaleString() }} vehicles</span>
        <button v-if="isAdmin" class="btn btn-primary btn-sm" style="margin-left:auto" @click="openAdd">+ Add Vehicle</button>
      </div>

      <div class="card" style="padding:0">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Plate</th>
                <th>Model</th>
                <th>Player</th>
                <th>Type</th>
                <th>Status</th>
                <th>Mileage</th>
                <th v-if="isAdmin"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading"><td :colspan="isAdmin ? 7 : 6" style="text-align:center;padding:32px;color:var(--text-muted)"><div class="loading" style="padding:0"><div class="spinner"/>Loading…</div></td></tr>
              <tr v-else-if="!vehicles.length"><td :colspan="isAdmin ? 7 : 6" class="empty">No vehicles found</td></tr>
              <tr v-else v-for="v in vehicles" :key="v.plate">
                <td class="plate-cell">{{ v.plate }}</td>
                <td>
                  <div style="font-weight:600">{{ v.model ? v.model.toUpperCase() : '—' }}</div>
                  <div v-if="v.nickname" style="font-size:11px;color:var(--text-muted)">{{ v.nickname }}</div>
                </td>
                <td>
                  <span v-if="v.player_name" class="player-link" @click="goPlayer(v.identifier)">{{ v.player_name }}</span>
                  <span v-else class="identifier" style="font-size:11px">{{ v.owner }}</span>
                </td>
                <td><span class="badge badge-gray">{{ v.type || 'car' }}</span></td>
                <td>
                  <span v-if="v.impound" class="badge badge-red">Impounded</span>
                  <span v-else-if="v.stolen" class="badge badge-yellow">Stolen</span>
                  <span v-else-if="v.stored || v.in_garage" class="badge badge-green">Stored</span>
                  <span v-else class="badge badge-yellow">Out</span>
                </td>
                <td style="color:var(--text-muted);font-size:12.5px">{{ v.mileage ? Number(v.mileage).toFixed(1) + ' km' : '—' }}</td>
                <td v-if="isAdmin">
                  <div style="display:flex;gap:6px">
                    <button class="btn btn-ghost btn-sm" @click="openInv(v)">Inventory</button>
                    <button class="btn btn-ghost btn-sm" @click="openEdit(v)">Edit</button>
                    <button class="btn-danger btn-sm" @click="confirmDelete(v)">Delete</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="pagination">
        <button :disabled="page <= 1" @click="page--; load()">← Prev</button>
        <span class="page-info">Page {{ page }} of {{ totalPages }}</span>
        <button :disabled="page >= totalPages" @click="page++; load()">Next →</button>
      </div>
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
import { useRouter } from 'vue-router'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'

const router = useRouter()
const { user } = useAuth()
const isAdmin = computed(() => user.value?.role === 'admin' || user.value?.role === 'management')

const vehicles = ref([])
const total = ref(0)
const page = ref(1)
const limit = 50
const loading = ref(true)
const search = ref('')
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

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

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
    const { data } = await axios.get('/api/vehicles', { params: { page: page.value, limit, search: search.value } })
    vehicles.value = data.vehicles
    total.value = data.total
  } catch {}
  loading.value = false
}

function goPlayer(identifier) {
  if (identifier) router.push('/players/' + encodeURIComponent(identifier))
}

function openEdit(v) {
  editV.value = { _oldPlate: v.plate, newPlate: v.plate, type: v.type || 'car', stored: v.stored ? 1 : 0, impound: v.impound ? 1 : 0, nickname: v.nickname || '' }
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
      stored: editV.value.stored, impound: editV.value.impound, nickname: editV.value.nickname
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

onMounted(load)
</script>

<style scoped>
.plate-cell { color: var(--yellow); font-weight: 700; font-family: 'JetBrains Mono', monospace; }
.btn-danger { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.btn-danger:hover { background: var(--red); color: #fff; }
.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }
.player-link { color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 13px; }
.player-link:hover { text-decoration: underline; }

/* Inventory modal */
.modal-wide { max-width: 680px; width: 100%; }

.inv-tabs { display: flex; gap: 0; margin-bottom: 16px; border-bottom: 1px solid var(--border); }
.inv-tab { padding: 8px 18px; font-size: 13px; font-weight: 600; color: var(--text-muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; transition: all 0.15s; }
.inv-tab:hover { color: var(--text-primary); }
.inv-tab.active { color: var(--text-primary); border-bottom-color: rgba(255,255,255,0.4); }
.inv-tab-count { display: inline-block; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: 10px; padding: 1px 7px; font-size: 11px; font-weight: 700; margin-left: 6px; }

.inv-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }

.inv-row { cursor: pointer; transition: background 0.1s; }
.inv-row:hover { background: rgba(255,255,255,0.04); }
.inv-row.inv-expanded { background: rgba(255,255,255,0.05); }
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
.tag-quality { background: rgba(34,197,94,0.1);     color: var(--green); border-color: rgba(34,197,94,0.2); }
.tag-meta    { background: var(--bg-elevated);      color: var(--text-muted); border-color: var(--border); }
.dur-good    { background: rgba(34,197,94,0.1);     color: var(--green); border-color: rgba(34,197,94,0.2) !important; }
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
.dur-fill.dur-good { background: var(--green); }
.dur-fill.dur-mid  { background: var(--yellow); }
.dur-fill.dur-bad  { background: var(--red); }
.dur-pct { font-size: 11px; font-weight: 600; }

.toast {
  position: fixed; bottom: 24px; right: 24px; z-index: 2000;
  padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600;
  box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none;
}
.toast-success { background: var(--bg-elevated); border: 1px solid var(--green); color: var(--green); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
