import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Briefcase } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money } from '../lib/format.js'
import {
  PageHeader, Card, SearchInput, DataTable, RowActions, IconButton, Button, Badge,
  Modal, ConfirmDialog, Tabs, Field, Input, Textarea, Loading, EmptyState,
} from '../components/ui/index.js'

export default function Jobs() {
  const qc = useQueryClient()
  const toast = useToast()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('job.edit')
  const canDelete = can('job.delete')
  const [search, setSearch] = useState('')
  const [detailJob, setDetailJob] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState({ name: '', label: '' })
  const [formErr, setFormErr] = useState('')
  const [delJob, setDelJob] = useState(null)

  const { data: jobs = [], isLoading, isError, refetch } = useQuery({ queryKey: ['jobs'], queryFn: () => api.get('/jobs').then((r) => r.data) })
  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return q ? jobs.filter((j) => j.name?.toLowerCase().includes(q) || j.label?.toLowerCase().includes(q)) : jobs
  }, [jobs, search])

  const addMut = useMutation({
    mutationFn: (f) => api.post('/jobs', f),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Job created'); setAddOpen(false) },
    onError: (e) => setFormErr(errMsg(e, 'Failed to create job')),
  })
  const delMut = useMutation({
    mutationFn: (name) => api.delete(`/jobs/${name}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Job deleted'); setDelJob(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const submitAdd = () => {
    setFormErr('')
    if (!addForm.name.trim()) return setFormErr('Internal name is required')
    if (!addForm.label.trim()) return setFormErr('Label is required')
    addMut.mutate({ name: addForm.name.trim().toLowerCase().replace(/\s+/g, '_'), label: addForm.label.trim() })
  }

  const columns = [
    { key: 'name', header: 'Job', render: (j) => (<div><div className="font-semibold text-ink">{j.label || j.name}</div><div className="text-[11px] text-ink-3 mono">{j.name}</div></div>) },
    { key: 'grades', header: 'Grades', width: 120, render: (j) => <Badge tone="neutral">{j.grade_count != null ? `${j.grade_count} grades` : '—'}</Badge> },
    { key: 'employees', header: 'Employees', width: 120, cellClass: 'text-ink-2 tnum', render: (j) => j.employee_count ?? '—' },
    {
      key: 'a', header: '', width: 84, align: 'right', render: (j) => (
        <RowActions>
          <IconButton size="sm" onClick={() => setDetailJob(j)} aria-label="Open"><Pencil className="size-4" /></IconButton>
          {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelJob(j)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
        </RowActions>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Jobs" subtitle={`${jobs.length} job${jobs.length !== 1 ? 's' : ''} configured`}
        actions={canEdit && <Button variant="primary" onClick={() => { setAddForm({ name: '', label: '' }); setFormErr(''); setAddOpen(true) }}><Plus className="size-4" /> Add Job</Button>} />
      <div className="flex items-center gap-3 mb-4"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs by name or label…" /></div>

      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={filtered} loading={isLoading} error={isError} onRetry={refetch} onRowClick={(j) => setDetailJob(j)} rowKey={(j) => j.name} emptyIcon={Briefcase} emptyTitle="No jobs found" />
      </Card>

      {detailJob && <JobDetailModal job={detailJob} canEdit={canEdit} canDelete={canDelete} onClose={() => setDetailJob(null)} onDeleteJob={(j) => { setDetailJob(null); setDelJob(j) }} qc={qc} toast={toast} />}

      <Modal open={addOpen} onOpenChange={setAddOpen} title="Add Job"
        footer={<><Button variant="ghost" onClick={() => setAddOpen(false)} disabled={addMut.isPending}>Cancel</Button><Button variant="primary" onClick={submitAdd} disabled={addMut.isPending}>{addMut.isPending ? 'Creating…' : 'Create Job'}</Button></>}>
        <Field label="Internal Name" hint="lowercase, no spaces — e.g. police"><Input className="mono" value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} placeholder="police" /></Field>
        <Field label="Display Label" className="mb-0"><Input value={addForm.label} onChange={(e) => setAddForm({ ...addForm, label: e.target.value })} placeholder="Police Department" /></Field>
        {formErr && <p className="mt-3 text-[12.5px] text-danger">{formErr}</p>}
      </Modal>

      <ConfirmDialog open={!!delJob} onOpenChange={(v) => !v && setDelJob(null)} title="Delete Job"
        message={delJob ? `Delete "${delJob.label || delJob.name}"${delJob.grade_count ? ` and its ${delJob.grade_count} grades` : ''}? This cannot be undone.` : ''}
        confirmLabel="Yes, delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delJob.name)} />
    </div>
  )
}

const CORE = ['id', 'job_name', 'grade', 'name', 'label', 'salary']

function JobDetailModal({ job, canEdit, canDelete, onClose, onDeleteJob, qc, toast }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState('grades')
  const [labelEdit, setLabelEdit] = useState(false)
  const [label, setLabel] = useState(job.label || '')
  const [gradeModal, setGradeModal] = useState(null) // { mode, data }
  const [gradeForm, setGradeForm] = useState({})
  const [delGrade, setDelGrade] = useState(null)

  const gradesQ = useQuery({ queryKey: ['job', job.name, 'grades'], queryFn: () => api.get(`/jobs/${job.name}/grades`).then((r) => r.data) })
  const empQ = useQuery({ queryKey: ['job', job.name, 'employees'], queryFn: () => api.get(`/jobs/${job.name}/employees`).then((r) => r.data), enabled: tab === 'employees' })
  const grades = gradesQ.data || []
  const inv = () => qc.invalidateQueries({ queryKey: ['job', job.name] })
  const extraKeys = useMemo(() => [...new Set(grades.flatMap((g) => Object.keys(g)))].filter((k) => !CORE.includes(k)), [grades])

  const labelMut = useMutation({ mutationFn: (l) => api.put(`/jobs/${job.name}`, { label: l }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Label updated'); setLabelEdit(false) }, onError: (e) => toast.error(errMsg(e)) })
  const gradeMut = useMutation({
    mutationFn: ({ mode, grade, body }) => mode === 'add' ? api.post(`/jobs/${job.name}/grades`, body) : api.put(`/jobs/${job.name}/grades/${grade}`, body),
    onSuccess: () => { inv(); qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Grade saved'); setGradeModal(null) },
    onError: (e) => toast.error(errMsg(e)),
  })
  const delGradeMut = useMutation({ mutationFn: (grade) => api.delete(`/jobs/${job.name}/grades/${grade}`), onSuccess: () => { inv(); qc.invalidateQueries({ queryKey: ['jobs'] }); toast.success('Grade deleted'); setDelGrade(null) }, onError: (e) => toast.error(errMsg(e)) })

  const openGrade = (mode, g) => {
    const base = { grade: g?.grade ?? '', name: g?.name || '', label: g?.label || '', salary: g?.salary ?? 0 }
    extraKeys.forEach((k) => { base[k] = g?.[k] ?? '' })
    setGradeForm(base); setGradeModal({ mode, grade: g?.grade })
  }
  const submitGrade = () => {
    const body = { ...gradeForm, grade: Number(gradeForm.grade), salary: Number(gradeForm.salary) || 0 }
    gradeMut.mutate({ mode: gradeModal.mode, grade: gradeModal.grade, body })
  }

  const gradeCols = [
    { key: 'grade', header: '#', width: 50, align: 'center', cellClass: 'mono text-ink-2', render: (g) => g.grade },
    { key: 'name', header: 'Internal Name', cellClass: 'mono text-[12px]', render: (g) => g.name || '—' },
    { key: 'label', header: 'Display Label', render: (g) => <span className="font-medium text-ink">{g.label || '—'}</span> },
    { key: 'salary', header: 'Salary', width: 110, cellClass: 'tnum text-ink-2', render: (g) => money(g.salary) },
    canEdit && { key: 'a', header: '', width: 84, align: 'right', render: (g) => <RowActions><IconButton size="sm" onClick={() => openGrade('edit', g)}><Pencil className="size-4" /></IconButton><IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelGrade(g)}><Trash2 className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)
  const empCols = [
    { key: 'name', header: 'Name', render: (e) => <span className="font-medium text-ink">{e.name}</span> },
    { key: 'grade', header: 'Grade', width: 160, render: (e) => <Badge tone="neutral">{e.grade_label || `Grade ${e.job_grade}`}</Badge> },
    { key: 'salary', header: 'Salary', width: 110, cellClass: 'tnum text-ink-2', render: (e) => e.salary != null ? money(e.salary) : '—' },
  ]

  return (
    <Modal open onOpenChange={(v) => !v && onClose()} size="xl"
      title={labelEdit
        ? <span className="flex items-center gap-2"><Input value={label} onChange={(e) => setLabel(e.target.value)} className="h-8 w-56" /><Button size="sm" variant="primary" onClick={() => labelMut.mutate(label)}>Save</Button><Button size="sm" variant="ghost" onClick={() => setLabelEdit(false)}>Cancel</Button></span>
        : <span className="flex items-center gap-2">{job.label || job.name}<span className="text-[12px] text-ink-3 font-normal mono">{job.name}</span></span>}
      aside={!labelEdit && canEdit && <Button size="sm" variant="ghost" onClick={() => { setLabel(job.label || ''); setLabelEdit(true) }}>Edit Label</Button>}
    >
      <Tabs variant="segment" tabs={[{ key: 'grades', label: 'Grades', count: grades.length }, { key: 'employees', label: 'Employees', count: job.employee_count }]} value={tab} onChange={setTab} className="mb-4" />

      {tab === 'grades' ? (
        <>
          {canEdit && <div className="flex justify-end mb-3"><Button size="sm" variant="primary" onClick={() => openGrade('add')}><Plus className="size-3.5" /> Add Grade</Button></div>}
          {gradesQ.isLoading ? <Loading /> : <div className="rounded-xl border border-line overflow-hidden"><DataTable columns={gradeCols} rows={grades} rowKey={(g) => g.grade} emptyIcon={Briefcase} emptyTitle="No grades" /></div>}
        </>
      ) : (
        empQ.isLoading ? <Loading /> : <div className="rounded-xl border border-line overflow-hidden"><DataTable columns={empCols} rows={empQ.data || []} onRowClick={(e) => e.identifier && navigate(`/players/${encodeURIComponent(e.identifier)}`)} rowKey={(e, i) => e.identifier ?? i} emptyTitle="No employees" /></div>
      )}

      {/* Grade add/edit */}
      <Modal open={!!gradeModal} onOpenChange={(v) => !v && setGradeModal(null)} title={gradeModal?.mode === 'add' ? 'Add Grade' : `Edit Grade ${gradeModal?.grade}`}
        footer={<><Button variant="ghost" onClick={() => setGradeModal(null)} disabled={gradeMut.isPending}>Cancel</Button><Button variant="primary" onClick={submitGrade} disabled={gradeMut.isPending}>{gradeMut.isPending ? 'Saving…' : (gradeModal?.mode === 'add' ? 'Add Grade' : 'Save')}</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          {gradeModal?.mode === 'add' && <Field label="Grade #"><Input type="number" min="0" value={gradeForm.grade} onChange={(e) => setGradeForm({ ...gradeForm, grade: e.target.value })} /></Field>}
          <Field label="Internal Name"><Input value={gradeForm.name || ''} onChange={(e) => setGradeForm({ ...gradeForm, name: e.target.value })} placeholder="e.g. trainee" /></Field>
          <Field label="Display Label"><Input value={gradeForm.label || ''} onChange={(e) => setGradeForm({ ...gradeForm, label: e.target.value })} placeholder="e.g. Trainee" /></Field>
          <Field label="Salary"><Input type="number" min="0" value={gradeForm.salary ?? 0} onChange={(e) => setGradeForm({ ...gradeForm, salary: e.target.value })} /></Field>
        </div>
        {extraKeys.map((k) => (
          <Field key={k} label={k} className="mb-2"><Textarea rows={2} className="mono text-[11px]" value={gradeForm[k] ?? ''} onChange={(e) => setGradeForm({ ...gradeForm, [k]: e.target.value })} placeholder={k} /></Field>
        ))}
      </Modal>

      <ConfirmDialog open={!!delGrade} onOpenChange={(v) => !v && setDelGrade(null)} title="Delete Grade" message={delGrade ? `Delete grade ${delGrade.grade} (${delGrade.label || delGrade.name})?` : ''} confirmLabel="Delete" busy={delGradeMut.isPending} onConfirm={() => delGradeMut.mutate(delGrade.grade)} />
    </Modal>
  )
}
