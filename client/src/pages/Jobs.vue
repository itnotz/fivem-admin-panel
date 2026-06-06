<template>
  <div>
    <div class="page-header">
      <h2>Jobs</h2>
      <p>Manage jobs, grades and view employees</p>
    </div>

    <div class="page-body">
      <div class="jobs-layout">

        <!-- Job list -->
        <div class="job-list card" style="padding:0">
          <div class="job-list-search">
            <input v-model="jobSearch" type="text" placeholder="Filter jobs…" />
          </div>
          <div class="job-list-scroll">
            <div v-if="loading" class="loading" style="padding:24px"><div class="spinner"/>Loading…</div>
            <div
              v-else
              v-for="j in filteredJobs"
              :key="j.name"
              class="job-item"
              :class="{ active: selectedJob?.name === j.name }"
              @click="selectJob(j)"
            >
              <div class="job-item-label">{{ j.label || j.name }}</div>
              <div class="job-item-name">{{ j.name }}</div>
            </div>
          </div>
          <div v-if="canEdit" class="job-list-footer">
            <button class="btn btn-primary btn-sm" style="width:100%" @click="openAddJob">+ Add Job</button>
          </div>
        </div>

        <!-- Right panel -->
        <div v-if="selectedJob" class="job-detail">

          <!-- Header -->
          <div class="job-detail-header card">
            <div style="flex:1">
              <template v-if="!editingLabel">
                <div class="job-detail-title">{{ selectedJob.label || selectedJob.name }}</div>
                <div class="job-detail-sub">{{ selectedJob.name }}</div>
              </template>
              <template v-else>
                <input v-model="editLabel" type="text" style="font-size:18px;font-weight:700;max-width:300px" />
              </template>
            </div>
            <div v-if="canEdit" class="sec-actions">
              <template v-if="!editingLabel">
                <button class="btn btn-ghost btn-sm" @click="startLabelEdit">Edit Label</button>
                <button class="btn-danger btn-sm" @click="confirmDeleteJob(selectedJob)">Delete Job</button>
              </template>
              <template v-else>
                <button class="btn btn-ghost btn-sm" :disabled="savingLabel" @click="editingLabel=false">Cancel</button>
                <button class="btn btn-primary btn-sm" :disabled="savingLabel" @click="saveLabel">{{ savingLabel ? 'Saving…' : 'Save' }}</button>
              </template>
            </div>
          </div>

          <!-- Tabs -->
          <div class="tabs">
            <div class="tab" :class="{ active: tab==='grades' }" @click="tab='grades'">Grades ({{ grades.length }})</div>
            <div class="tab" :class="{ active: tab==='employees' }" @click="tab='employees'">Employees ({{ employees.length }})</div>
          </div>

          <!-- Grades tab -->
          <template v-if="tab==='grades'">
            <div class="card" style="padding:0">
              <div v-if="canEdit" class="grades-toolbar">
                <span style="font-size:12px;color:var(--text-muted)">{{ grades.length }} grade{{ grades.length !== 1 ? 's' : '' }}</span>
                <button class="btn btn-primary btn-sm" @click="openAddGrade">+ Add Grade</button>
              </div>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr><th>#</th><th>Internal Name</th><th>Display Label</th><th>Salary</th><th v-if="canEdit"></th></tr>
                  </thead>
                  <tbody>
                    <tr v-if="gradesLoading"><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted)"><div class="loading" style="padding:0"><div class="spinner"/>Loading…</div></td></tr>
                    <tr v-else-if="!grades.length"><td colspan="5" class="empty">No grades found</td></tr>
                    <tr v-else v-for="g in grades" :key="g.grade">
                      <td><span class="badge badge-gray">{{ g.grade }}</span></td>
                      <td><span class="grade-name">{{ g.name }}</span></td>
                      <td><span style="font-weight:600">{{ g.label }}</span></td>
                      <td><span class="money">${{ Number(g.salary || 0).toLocaleString() }}</span></td>
                      <td v-if="canEdit">
                        <div style="display:flex;gap:6px">
                          <button class="btn btn-ghost btn-sm" @click="openEditGrade(g)">Edit</button>
                          <button class="btn-danger btn-sm" @click="confirmDeleteGrade(g)">Delete</button>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>

          <!-- Employees tab -->
          <template v-else-if="tab==='employees'">
            <div class="card" style="padding:0">
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Name</th><th>Grade</th><th>Salary</th></tr></thead>
                  <tbody>
                    <tr v-if="employeesLoading"><td colspan="3" style="text-align:center;padding:24px;color:var(--text-muted)"><div class="loading" style="padding:0"><div class="spinner"/>Loading…</div></td></tr>
                    <tr v-else-if="!employees.length"><td colspan="3" class="empty">No employees</td></tr>
                    <tr v-else v-for="e in employees" :key="e.identifier" @click="router.push('/players/'+encodeURIComponent(e.identifier))" style="cursor:pointer">
                      <td style="font-weight:600">{{ e.name }}</td>
                      <td><span class="badge badge-gray">{{ e.grade_label || 'Grade ' + e.job_grade }}</span></td>
                      <td class="money">${{ Number(e.salary || 0).toLocaleString() }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>

        </div>

        <!-- No job selected -->
        <div v-else class="empty" style="flex:1">Select a job to manage it</div>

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

const router = useRouter()
const { user } = useAuth()
const canEdit = computed(() => user.value?.role === 'admin' || user.value?.role === 'management')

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
.jobs-layout { display: grid; grid-template-columns: 240px 1fr; gap: 20px; align-items: start; }

.job-list { max-height: calc(100vh - 180px); display: flex; flex-direction: column; }
.job-list-search { padding: 10px 12px; border-bottom: 1px solid var(--border); flex-shrink: 0; }
.job-list-search input { margin: 0; }
.job-list-scroll { flex: 1; overflow-y: auto; }

.job-item { padding: 10px 16px; cursor: pointer; border-bottom: 1px solid var(--border); transition: background 0.1s; }
.job-item:last-child { border-bottom: none; }
.job-item:hover { background: rgba(255,255,255,0.04); }
.job-item.active { background: rgba(255,255,255,0.07); }
.job-item-label { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.job-item-name  { font-size: 11px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; margin-top: 2px; }

.job-detail { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.job-detail-header { display: flex; align-items: center; gap: 16px; }
.job-detail-title { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
.job-detail-sub { font-size: 12px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; margin-top: 3px; }
.sec-actions { display: flex; gap: 6px; flex-shrink: 0; }

.job-list-footer { padding: 10px 12px; border-top: 1px solid var(--border); flex-shrink: 0; }
.extra-fields-divider { font-size: 11px; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.06em; margin: 16px 0 10px; padding-top: 14px; border-top: 1px solid var(--border); }
.grades-toolbar { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; border-bottom: 1px solid var(--border); }
.grade-name { color: var(--text-primary); font-size: 12px; font-family: 'JetBrains Mono', monospace; }

.btn-danger { background: var(--red-dim); color: var(--red); border: 1px solid rgba(248,113,113,0.25); border-radius: var(--radius); padding: 5px 11px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.15s; }
.btn-danger:hover { background: var(--red); color: #fff; }

.error-msg { color: var(--red); font-size: 12px; margin-top: 8px; padding: 8px 12px; background: var(--red-dim); border-radius: var(--radius); border: 1px solid rgba(248,113,113,0.2); }

.toast { position: fixed; bottom: 24px; right: 24px; z-index: 2000; padding: 12px 20px; border-radius: var(--radius); font-size: 13px; font-weight: 600; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; }
.toast-success { background: var(--bg-elevated); border: 1px solid var(--green); color: var(--green); }
.toast-error   { background: var(--bg-elevated); border: 1px solid var(--red);   color: var(--red); }
.toast-enter-active, .toast-leave-active { transition: all 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
