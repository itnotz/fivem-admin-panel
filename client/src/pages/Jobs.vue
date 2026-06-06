<template>
  <div>
    <div class="page-header">
      <h2>Jobs</h2>
      <p>Manage jobs, grades and view employees</p>
    </div>

    <div class="page-body">

      <!-- Search + Add -->
      <div class="jb-controls">
        <div class="jb-search-wrap">
          <svg class="jb-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input class="jb-search" v-model="jobSearch" placeholder="Search jobs by name or label…" />
        </div>
        <button v-if="canEdit" class="jb-add-btn" @click="openAddJob">+ Add Job</button>
      </div>

      <!-- Chip -->
      <div class="jb-chips">
        <button class="jb-chip active">
          All <span class="jb-chip-count">{{ filteredJobs.length }}</span>
        </button>
      </div>

      <!-- Table card -->
      <div class="sec-card" style="padding:0">
        <div v-if="loading" class="loading"><div class="spinner"/>Loading…</div>
        <div v-else-if="!filteredJobs.length" class="jb-empty">No jobs found.</div>
        <template v-else>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>JOB NAME</th>
                  <th>LABEL</th>
                  <th style="width:90px">GRADES</th>
                  <th style="width:100px">EMPLOYEES</th>
                  <th style="width:100px"></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="j in filteredJobs" :key="j.name" class="jb-row" @click="openDetail(j)">
                  <td>
                    <div class="jb-job-name">{{ j.label || j.name }}</div>
                    <div class="jb-job-sub">{{ j.name }}</div>
                  </td>
                  <td class="jb-label-col">{{ j.label || '—' }}</td>
                  <td>
                    <span class="badge badge-gray">{{ j.grade_count != null ? j.grade_count + ' grades' : '—' }}</span>
                  </td>
                  <td class="jb-muted">{{ j.employee_count != null ? j.employee_count : '—' }}</td>
                  <td @click.stop>
                    <div class="row-actions">
                      <button class="row-action-btn" @click="openDetail(j)" title="Edit Job">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button v-if="canEdit" class="row-action-btn row-action-danger" @click="confirmDeleteJob(j)" title="Delete Job">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </div>

    <!-- Job Detail Modal -->
    <div v-if="detailOpen && selectedJob" class="modal-overlay" @click.self="detailOpen=false">
      <div class="modal modal-job-detail">
        <div class="jd-header">
          <div style="flex:1">
            <template v-if="!editingLabel">
              <div class="jd-title">{{ selectedJob.label || selectedJob.name }}</div>
              <div class="jd-sub">{{ selectedJob.name }}</div>
            </template>
            <template v-else>
              <input v-model="editLabel" type="text" style="font-size:18px;font-weight:700;background:transparent;border:none;border-bottom:1px solid var(--border);outline:none;color:var(--text-primary);width:100%" autofocus />
            </template>
          </div>
          <div class="jd-actions">
            <template v-if="canEdit && !editingLabel">
              <button class="btn btn-ghost btn-sm" @click="startLabelEdit">Edit Label</button>
              <button class="btn-danger btn-sm" @click="confirmDeleteJob(selectedJob); detailOpen=false">Delete Job</button>
            </template>
            <template v-else-if="editingLabel">
              <button class="btn btn-ghost btn-sm" :disabled="savingLabel" @click="editingLabel=false">Cancel</button>
              <button class="btn btn-primary btn-sm" :disabled="savingLabel" @click="saveLabel">{{ savingLabel ? 'Saving…' : 'Save' }}</button>
            </template>
            <button class="jd-close" @click="detailOpen=false">×</button>
          </div>
        </div>

        <!-- Tabs -->
        <div class="jd-tabs">
          <button class="jd-tab" :class="{ active: tab==='grades' }" @click="tab='grades'">Grades ({{ grades.length }})</button>
          <button class="jd-tab" :class="{ active: tab==='employees' }" @click="tab='employees'">Employees ({{ employees.length }})</button>
        </div>

        <!-- Grades -->
        <template v-if="tab==='grades'">
          <div v-if="canEdit" class="jd-tab-toolbar">
            <span style="font-size:12px;color:var(--text-muted)">{{ grades.length }} grade{{ grades.length !== 1 ? 's' : '' }}</span>
            <button class="btn btn-ghost btn-sm" @click="openAddGrade">+ Add Grade</button>
          </div>
          <div class="jd-table-wrap">
            <table>
              <thead><tr><th style="width:50px">#</th><th>Internal Name</th><th>Display Label</th><th style="width:100px">Salary</th><th v-if="canEdit" style="width:110px"></th></tr></thead>
              <tbody>
                <tr v-if="gradesLoading"><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted)"><div class="loading" style="padding:0"><div class="spinner"/>Loading…</div></td></tr>
                <tr v-else-if="!grades.length"><td colspan="5" class="empty">No grades found</td></tr>
                <tr v-else v-for="g in grades" :key="g.grade">
                  <td><span class="badge badge-gray">{{ g.grade }}</span></td>
                  <td><span class="grade-name">{{ g.name }}</span></td>
                  <td><span style="font-weight:600">{{ g.label }}</span></td>
                  <td><span class="money">${{ Number(g.salary || 0).toLocaleString() }}</span></td>
                  <td v-if="canEdit">
                    <div class="row-actions">
                      <button class="row-action-btn" @click="openEditGrade(g)" title="Edit">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button class="row-action-btn row-action-danger" @click="confirmDeleteGrade(g)" title="Delete">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- Employees -->
        <template v-else-if="tab==='employees'">
          <div class="jd-table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Grade</th><th style="width:100px">Salary</th></tr></thead>
              <tbody>
                <tr v-if="employeesLoading"><td colspan="3" style="text-align:center;padding:24px;color:var(--text-muted)"><div class="loading" style="padding:0"><div class="spinner"/>Loading…</div></td></tr>
                <tr v-else-if="!employees.length"><td colspan="3" class="empty">No employees</td></tr>
                <tr v-else v-for="e in employees" :key="e.identifier" class="jb-row" @click="router.push('/players/'+encodeURIComponent(e.identifier))">
                  <td style="font-weight:600">{{ e.name }}</td>
                  <td><span class="badge badge-gray">{{ e.grade_label || 'Grade ' + e.job_grade }}</span></td>
                  <td class="money">${{ Number(e.salary || 0).toLocaleString() }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </div>

    <!-- Toast -->
    <transition name="toast">
      <div v-if="toast.show" class="toast" :class="'toast-' + toast.type">{{ toast.msg }}</div>
    </transition>

    <!-- Edit Grade Modal -->
    <div v-if="gradeModal" class="modal-overlay" @click.self="gradeModal=null">
      <div class="modal">
        <h3>Edit Grade — <span style="font-family:monospace;color:var(--yellow)">Grade {{ gradeModal.grade }}</span></h3>
        <div class="form-group">
          <label>Internal Name</label>
          <input type="text" v-model="gradeModal.name" placeholder="e.g. boss" autofocus />
        </div>
        <div class="form-group">
          <label>Display Label</label>
          <input type="text" v-model="gradeModal.label" placeholder="e.g. Boss" />
        </div>
        <div class="form-group">
          <label>Salary</label>
          <input type="number" v-model.number="gradeModal.salary" placeholder="0" min="0" />
        </div>
        <template v-if="gradeExtraFields(gradeModal).length">
          <div class="extra-fields-divider">Extra Fields</div>
          <div v-for="field in gradeExtraFields(gradeModal)" :key="field" class="form-group">
            <label>{{ field }}</label>
            <textarea v-model="gradeModal[field]" rows="2" style="font-family:monospace;font-size:11px;resize:vertical" :placeholder="field"></textarea>
          </div>
        </template>
        <div v-if="gradeError" class="error-msg">{{ gradeError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="savingGrade" @click="gradeModal=null">Cancel</button>
          <button class="btn btn-primary" :disabled="savingGrade" @click="saveGrade">{{ savingGrade ? 'Saving…' : 'Save Changes' }}</button>
        </div>
      </div>
    </div>

    <!-- Add Grade Modal -->
    <div v-if="addModal" class="modal-overlay" @click.self="addModal=false">
      <div class="modal">
        <h3>Add Grade — <span style="font-family:monospace;color:var(--yellow)">{{ selectedJob?.label || selectedJob?.name }}</span></h3>
        <div class="form-group">
          <label>Grade #</label>
          <input type="number" v-model.number="addForm.grade" placeholder="0" min="0" autofocus />
        </div>
        <div class="form-group">
          <label>Internal Name</label>
          <input type="text" v-model="addForm.name" placeholder="e.g. trainee" />
        </div>
        <div class="form-group">
          <label>Display Label</label>
          <input type="text" v-model="addForm.label" placeholder="e.g. Trainee" />
        </div>
        <div class="form-group">
          <label>Salary</label>
          <input type="number" v-model.number="addForm.salary" placeholder="0" min="0" />
        </div>
        <template v-if="Object.keys(addExtraForm).length">
          <div class="extra-fields-divider">Extra Fields</div>
          <div v-for="(val, field) in addExtraForm" :key="field" class="form-group">
            <label>{{ field }}</label>
            <textarea v-model="addExtraForm[field]" rows="2" style="font-family:monospace;font-size:11px;resize:vertical" :placeholder="field"></textarea>
          </div>
        </template>
        <div v-if="addError" class="error-msg">{{ addError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="adding" @click="addModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="adding" @click="doAddGrade">{{ adding ? 'Adding…' : 'Add Grade' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Grade Confirm -->
    <div v-if="deleteGradeTarget" class="modal-overlay" @click.self="deleteGradeTarget=null">
      <div class="modal" style="max-width:380px">
        <h3>Delete Grade</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 20px">
          Delete <strong>Grade {{ deleteGradeTarget.grade }}</strong> ({{ deleteGradeTarget.label }}) from <strong>{{ selectedJob?.label || selectedJob?.name }}</strong>? This cannot be undone.
        </p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteGradeTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deletingGrade" @click="doDeleteGrade">{{ deletingGrade ? 'Deleting…' : 'Yes, delete' }}</button>
        </div>
      </div>
    </div>

    <!-- Add Job Modal -->
    <div v-if="addJobModal" class="modal-overlay" @click.self="addJobModal=false">
      <div class="modal">
        <h3>Add Job</h3>
        <div class="form-group">
          <label>Internal Name <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addJobForm.name" placeholder="e.g. police" autofocus />
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px">Lowercase letters, numbers and underscores only</div>
        </div>
        <div class="form-group">
          <label>Display Label <span style="color:var(--red)">*</span></label>
          <input type="text" v-model="addJobForm.label" placeholder="e.g. Police Department" />
        </div>
        <div v-if="addJobError" class="error-msg">{{ addJobError }}</div>
        <div class="modal-footer">
          <button class="btn btn-ghost" :disabled="addingJob" @click="addJobModal=false">Cancel</button>
          <button class="btn btn-primary" :disabled="addingJob" @click="doAddJob">{{ addingJob ? 'Creating…' : 'Create Job' }}</button>
        </div>
      </div>
    </div>

    <!-- Delete Job Confirm -->
    <div v-if="deleteJobTarget" class="modal-overlay" @click.self="deleteJobTarget=null">
      <div class="modal" style="max-width:400px">
        <h3>Delete Job</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin:12px 0 4px">
          Delete <strong>{{ deleteJobTarget.label || deleteJobTarget.name }}</strong>? This will permanently remove the job and all <strong>{{ grades.length }} grade{{ grades.length !== 1 ? 's' : '' }}</strong> associated with it.
        </p>
        <p style="font-size:12px;color:var(--red);margin:0 0 20px">This cannot be undone.</p>
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="deleteJobTarget=null">Cancel</button>
          <button class="btn btn-sm" style="background:var(--red);color:#fff;border:none;padding:6px 14px;border-radius:var(--radius);font-size:12px;font-weight:600;cursor:pointer" :disabled="deletingJob" @click="doDeleteJob">{{ deletingJob ? 'Deleting…' : 'Yes, delete job' }}</button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'
import { usePerms } from '../context/usePerms.js'

const router = useRouter()
const { user } = useAuth()
const { canEdit } = usePerms()

const KNOWN_GRADE_COLS = new Set(['id', 'job_name', 'grade', 'name', 'label', 'salary'])
function gradeExtraFields(obj) {
  if (!obj) return []
  return Object.keys(obj).filter(k => !KNOWN_GRADE_COLS.has(k))
}

const jobs = ref([])
const loading = ref(true)
const jobSearch = ref('')
const selectedJob = ref(null)
const tab = ref('grades')

const grades = ref([])
const gradesLoading = ref(false)
const savingGrade = ref(false)
const gradeError = ref('')
const gradeModal = ref(null)

const addModal = ref(false)
const addForm = ref({ grade: null, name: '', label: '', salary: 0 })
const addExtraForm = ref({})
const addError = ref('')
const adding = ref(false)

const deleteGradeTarget = ref(null)
const deletingGrade = ref(false)

const employees = ref([])
const employeesLoading = ref(false)

const editingLabel = ref(false)
const editLabel = ref('')
const savingLabel = ref(false)

const toast = ref({ show: false, msg: '', type: 'success' })
const addJobModal = ref(false)
const addJobForm = ref({ name: '', label: '' })
const addJobError = ref('')
const addingJob = ref(false)
const deleteJobTarget = ref(null)
const deletingJob = ref(false)
const detailOpen = ref(false)
let toastTimer = null
function showToast(msg, type = 'success') {
  clearTimeout(toastTimer)
  toast.value = { show: true, msg, type }
  toastTimer = setTimeout(() => { toast.value.show = false }, 3000)
}

const filteredJobs = computed(() => {
  if (!jobSearch.value) return jobs.value
  const q = jobSearch.value.toLowerCase()
  return jobs.value.filter(j => j.name.includes(q) || j.label?.toLowerCase().includes(q))
})

async function selectJob(job) {
  selectedJob.value = job
  editingLabel.value = false
  gradeModal.value = null
  loadGrades()
  loadEmployees()
}

function openDetail(job) {
  selectJob(job)
  tab.value = 'grades'
  detailOpen.value = true
}

function startLabelEditFor(job) {
  selectJob(job)
  detailOpen.value = true
  startLabelEdit()
}

async function loadGrades() {
  gradesLoading.value = true
  try {
    const { data } = await axios.get(`/api/jobs/${selectedJob.value.name}/grades`)
    grades.value = data
  } catch {}
  gradesLoading.value = false
}

async function loadEmployees() {
  employeesLoading.value = true
  try {
    const { data } = await axios.get(`/api/jobs/${selectedJob.value.name}/employees`)
    employees.value = data
  } catch {}
  employeesLoading.value = false
}

function startLabelEdit() {
  editLabel.value = selectedJob.value.label || selectedJob.value.name
  editingLabel.value = true
}

async function saveLabel() {
  savingLabel.value = true
  try {
    await axios.put(`/api/jobs/${selectedJob.value.name}`, { label: editLabel.value })
    selectedJob.value = { ...selectedJob.value, label: editLabel.value }
    const idx = jobs.value.findIndex(j => j.name === selectedJob.value.name)
    if (idx !== -1) jobs.value[idx] = { ...jobs.value[idx], label: editLabel.value }
    editingLabel.value = false
    showToast('Job label updated')
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to save', 'error')
  } finally { savingLabel.value = false }
}

function openEditGrade(g) {
  gradeError.value = ''
  gradeModal.value = { ...g }
}

async function saveGrade() {
  gradeError.value = ''
  savingGrade.value = true
  try {
    // Send all fields except system/immutable ones
    const { id, job_name, grade, ...sendBody } = gradeModal.value
    await axios.put(`/api/jobs/${selectedJob.value.name}/grades/${gradeModal.value.grade}`, sendBody)
    const idx = grades.value.findIndex(x => x.grade === gradeModal.value.grade)
    if (idx !== -1) grades.value[idx] = { ...grades.value[idx], ...gradeModal.value }
    gradeModal.value = null
    showToast('Grade updated')
  } catch (err) {
    gradeError.value = err.response?.data?.error || 'Failed to save'
  } finally { savingGrade.value = false }
}

function openAddGrade() {
  addError.value = ''
  addForm.value = { grade: grades.value.length ? Math.max(...grades.value.map(g => g.grade)) + 1 : 0, name: '', label: '', salary: 0 }
  const extras = grades.value.length ? gradeExtraFields(grades.value[0]) : []
  addExtraForm.value = Object.fromEntries(extras.map(k => [k, '']))
  addModal.value = true
}

async function doAddGrade() {
  addError.value = ''
  if (addForm.value.grade === null || addForm.value.grade === undefined || addForm.value.grade === '') {
    addError.value = 'Grade number is required'; return
  }
  adding.value = true
  try {
    await axios.post(`/api/jobs/${selectedJob.value.name}/grades`, { ...addForm.value, ...addExtraForm.value })
    addModal.value = false
    await loadGrades()
    showToast('Grade added')
  } catch (err) {
    addError.value = err.response?.data?.error || 'Failed to add grade'
  } finally { adding.value = false }
}

function confirmDeleteGrade(g) { deleteGradeTarget.value = g }

async function doDeleteGrade() {
  deletingGrade.value = true
  try {
    await axios.delete(`/api/jobs/${selectedJob.value.name}/grades/${deleteGradeTarget.value.grade}`)
    grades.value = grades.value.filter(g => g.grade !== deleteGradeTarget.value.grade)
    showToast(`Grade ${deleteGradeTarget.value.grade} deleted`)
    deleteGradeTarget.value = null
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to delete', 'error')
  } finally { deletingGrade.value = false }
}

function openAddJob() { addJobError.value = ''; addJobForm.value = { name: '', label: '' }; addJobModal.value = true }

async function doAddJob() {
  addJobError.value = ''
  if (!addJobForm.value.name.trim() || !addJobForm.value.label.trim()) { addJobError.value = 'Name and label are required'; return }
  addingJob.value = true
  try {
    const { data } = await axios.post('/api/jobs', addJobForm.value)
    jobs.value = [...jobs.value, { name: data.name, label: data.label }].sort((a, b) => (a.label || a.name).localeCompare(b.label || b.name))
    addJobModal.value = false
    selectJob({ name: data.name, label: data.label })
    showToast('Job created')
  } catch (err) {
    addJobError.value = err.response?.data?.error || 'Failed to create job'
  } finally { addingJob.value = false }
}

function confirmDeleteJob(job) { deleteJobTarget.value = job }

async function doDeleteJob() {
  deletingJob.value = true
  try {
    await axios.delete(`/api/jobs/${deleteJobTarget.value.name}`)
    jobs.value = jobs.value.filter(j => j.name !== deleteJobTarget.value.name)
    showToast(`${deleteJobTarget.value.label || deleteJobTarget.value.name} deleted`)
    deleteJobTarget.value = null
    selectedJob.value = jobs.value.length ? jobs.value[0] : null
    if (selectedJob.value) selectJob(selectedJob.value)
    else { grades.value = []; employees.value = [] }
  } catch (err) {
    showToast(err.response?.data?.error || 'Failed to delete job', 'error')
  } finally { deletingJob.value = false }
}

onMounted(async () => {
  const { data } = await axios.get('/api/jobs')
  jobs.value = data
  loading.value = false
  if (data.length) selectJob(data[0])
})
</script>

<style scoped>
/* ── Controls row ── */
.jb-controls { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.jb-search-wrap { position: relative; flex: 1; min-width: 220px; }
.jb-search-icon { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--text-muted); pointer-events: none; }
.jb-search { width: 100%; background: var(--bg-elevated); border: 1px solid var(--border); border-radius: var(--radius); padding: 9px 13px 9px 34px; color: var(--text-primary); font-size: 13px; font-family: inherit; outline: none; transition: border-color 0.15s; box-sizing: border-box; }
.jb-search:focus { border-color: var(--accent); }
.jb-search::placeholder { color: var(--text-muted); }
.jb-add-btn { padding: 9px 16px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-secondary); font-size: 13px; font-weight: 600; font-family: inherit; cursor: pointer; transition: all 0.15s; white-space: nowrap; }
.jb-add-btn:hover { border-color: var(--border-light); color: var(--text-primary); }

/* ── Chips ── */
.jb-chips { display: flex; gap: 6px; margin-bottom: 14px; }
.jb-chip { display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; border: 1px solid var(--border); background: transparent; color: var(--text-secondary); cursor: default; }
.jb-chip.active { background: rgba(255,255,255,0.09); color: var(--text-primary); border-color: rgba(255,255,255,0.16); font-weight: 600; }
.jb-chip-count { font-size: 11px; font-weight: 700; opacity: 0.7; }

/* ── Table card ── */
.sec-card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: var(--radius-lg); overflow: hidden; }
.jb-empty { padding: 48px; text-align: center; color: var(--text-muted); font-size: 13px; }
.jb-row { cursor: pointer; transition: background 0.1s; }
.jb-row:hover { background: var(--bg-hover); }
.jb-job-name { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.jb-job-sub { font-size: 11px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; margin-top: 2px; }
.jb-label-col { color: var(--text-secondary); font-size: 13px; }
.jb-muted { color: var(--text-muted); font-size: 13px; }
.row-actions { display: flex; gap: 5px; align-items: center; }
.row-action-btn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); cursor: pointer; transition: all 0.15s; }
.row-action-btn:hover { background: rgba(255,255,255,0.06); color: var(--text-primary); border-color: rgba(255,255,255,0.12); }
.row-action-danger:hover { background: var(--red-dim); color: var(--red); border-color: rgba(248,113,113,0.3); }

/* ── Job detail modal ── */
.modal-job-detail { max-width: 720px; width: 100%; padding: 0; overflow: hidden; }
.jd-header { display: flex; align-items: flex-start; gap: 16px; padding: 20px 24px 16px; border-bottom: 1px solid var(--border); }
.jd-title { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; color: var(--text-primary); }
.jd-sub { font-size: 12px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; margin-top: 3px; }
.jd-actions { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
.jd-close { width: 28px; height: 28px; border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-elevated); color: var(--text-muted); font-size: 16px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.15s; }
.jd-close:hover { color: var(--text-primary); border-color: var(--border-light); }
.jd-tabs { display: flex; gap: 0; border-bottom: 1px solid var(--border); padding: 0 24px; }
.jd-tab { padding: 10px 16px; font-size: 13px; font-weight: 600; color: var(--text-muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; background: none; border-top: none; border-left: none; border-right: none; transition: all 0.15s; }
.jd-tab:hover { color: var(--text-primary); }
.jd-tab.active { color: var(--accent); border-bottom-color: var(--accent); }
.jd-tab-toolbar { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; border-bottom: 1px solid var(--border); }
.jd-table-wrap { max-height: 420px; overflow-y: auto; }
.jd-table-wrap table { width: 100%; border-collapse: collapse; font-size: 13px; }

.extra-fields-divider { font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.06em; margin: 16px 0 10px; padding-top: 14px; border-top: 1px solid var(--border); }
.grade-name { color: var(--text-primary); font-size: 12px; font-family: 'JetBrains Mono', monospace; }

.btn-danger { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.btn-danger:hover { background: var(--red); color: #fff; }

.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }

.toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--border-strong); color: var(--text-primary); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>

