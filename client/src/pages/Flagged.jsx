import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Flag, ShieldAlert } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateTime } from '../lib/format.js'
import {
  PageHeader, Card, SearchInput, FilterChips, DataTable, RowActions, IconButton,
  Button, Badge, Pagination, Modal, ConfirmDialog, Field, Input, Select, Toggle,
} from '../components/ui/index.js'

const STATUS = {
  1: { label: 'Flagged', tone: 'danger' },
  2: { label: 'Soft Ban', tone: 'warning' },
  0: { label: 'Disabled', tone: 'neutral' },
}
const reasonMain = (r) => (r ? r.split('|')[0].trim() : '—')
const reasonSub = (r) => { const p = (r || '').split('|'); return p.length > 1 ? p.slice(1).join('|').trim() : '' }

export default function Flagged() {
  const qc = useQueryClient()
  const toast = useToast()
  // Write access to the watchlist is per-page: a role can be read-only on
  // characters while still managing flags, which global canEdit cannot express.
  const { canWritePage, canDelete } = usePermissions()
  const canEdit = canWritePage('flagged')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 350)
  useEffect(() => { setPage(1) }, [debSearch, filter, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['flagged', { search: debSearch, filter, page, limit }],
    queryFn: () => api.get('/flagged', { params: { search: debSearch, filter, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const records = data?.records || []
  const total = data?.total || 0

  const [editTarget, setEditTarget] = useState(null) // record | {_new:true} | null
  const [form, setForm] = useState({})
  const [formErr, setFormErr] = useState('')
  const [delTarget, setDelTarget] = useState(null)

  const openAdd = () => {
    setForm({ license: '', reason: '', added_by: '', notifyRaw: '[]', flagged: 1, admin_only: false })
    setFormErr(''); setEditTarget({ _new: true })
  }
  const openEdit = (r) => {
    let notifyRaw = '[]'
    try { notifyRaw = JSON.stringify(typeof r.notify === 'string' ? JSON.parse(r.notify) : (r.notify || [])) } catch { /* keep [] */ }
    setForm({
      license: r.license || '', reason: r.reason || '', added_by: r.added_by || '', notifyRaw,
      flagged: typeof r.flagged === 'number' ? r.flagged : (r.flagged ? 1 : 0), admin_only: !!r.admin_only,
    })
    setFormErr(''); setEditTarget(r)
  }

  const saveMut = useMutation({
    mutationFn: ({ isNew, id, payload }) => (isNew ? api.post('/flagged', payload) : api.put(`/flagged/${id}`, payload)),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['flagged'] })
      toast.success(vars.isNew ? 'Flag added' : 'Flag updated')
      setEditTarget(null)
    },
    onError: (e) => setFormErr(errMsg(e, 'Failed to save')),
  })
  const delMut = useMutation({
    mutationFn: (id) => api.delete(`/flagged/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['flagged'] }); toast.success('Flag removed'); setDelTarget(null) },
    onError: (e) => toast.error(errMsg(e, 'Failed to remove')),
  })

  const submit = () => {
    setFormErr('')
    if (!form.license?.trim()) return setFormErr('License is required')
    if (!form.reason?.trim()) return setFormErr('Reason is required')
    let notify = []
    try { notify = JSON.parse(form.notifyRaw || '[]') } catch { return setFormErr('Notify must be a valid JSON array') }
    const payload = {
      license: form.license.trim(), reason: form.reason.trim(),
      added_by: form.added_by?.trim() || null, notify, flagged: Number(form.flagged), admin_only: form.admin_only,
    }
    saveMut.mutate({ isNew: !!editTarget._new, id: editTarget.id, payload })
  }

  const chips = [
    { key: 'all', label: 'All', count: total },
    { key: 'active', label: 'Active', dot: 'bg-danger' },
    { key: 'admin', label: 'Admin Only', icon: ShieldAlert },
  ]

  const columns = [
    { key: 'id', header: 'ID', width: 56, align: 'center', cellClass: 'text-ink-3 mono text-[11px]', render: (r) => r.id },
    {
      key: 'player', header: 'Player', render: (r) => (
        <div className="min-w-0">
          {r.player_name && r.player_name.trim() !== '' && <div className="font-semibold text-ink truncate">{r.player_name}</div>}
          <div className="text-[10.5px] text-ink-3 mono break-all">{r.license}</div>
        </div>
      ),
    },
    {
      key: 'reason', header: 'Reason', render: (r) => (
        <div className="min-w-0">
          <div className="font-medium text-ink">{reasonMain(r.reason)}</div>
          {reasonSub(r.reason) && <div className="text-[11.5px] text-ink-3">{reasonSub(r.reason)}</div>}
        </div>
      ),
    },
    { key: 'status', header: 'Status', width: 96, render: (r) => { const s = STATUS[r.flagged] || STATUS[0]; return <Badge tone={s.tone}>{s.label}</Badge> } },
    { key: 'admin_only', header: 'Admin Only', width: 100, render: (r) => (r.admin_only ? <Badge tone="neutral">Admin Only</Badge> : <span className="text-ink-3">—</span>) },
    { key: 'timestamp', header: 'Flagged At', width: 160, cellClass: 'text-ink-3 text-[12px]', render: (r) => dateTime(r.timestamp) },
    {
      key: 'added_by', header: 'Added By', render: (r) => (
        <div className="min-w-0">
          {r.added_by_name && r.added_by_name.trim() !== '' && <div className="text-[12px] font-medium text-ink truncate">{r.added_by_name}</div>}
          <div className="text-[10px] text-ink-3 mono break-all">{r.added_by}</div>
        </div>
      ),
    },
    {
      key: 'actions', header: '', width: 84, align: 'right', render: (r) => (canEdit || canDelete) ? (
        <RowActions>
          {canEdit && <IconButton size="sm" onClick={() => openEdit(r)} aria-label="Edit"><Pencil className="size-4" /></IconButton>}
          {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelTarget(r)} aria-label="Remove"><Trash2 className="size-4" /></IconButton>}
        </RowActions>
      ) : null,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Flagged Players"
        subtitle="Players marked for review or monitoring"
        actions={canEdit && <Button variant="primary" onClick={openAdd}><Plus className="size-4" /> Add Flag</Button>}
      />

      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, license or reason…" />
      </div>
      <FilterChips chips={chips} value={filter} onChange={setFilter} className="mb-4" />

      <Card className="overflow-hidden p-0">
        <DataTable
          columns={columns}
          rows={records}
          loading={isLoading}
          error={isError}
          onRetry={refetch}
          rowKey={(r) => r.id}
          emptyIcon={Flag}
          emptyTitle="No flagged players"
          emptyMessage="No records match your filters."
        />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      {/* Add / Edit */}
      <Modal
        open={!!editTarget}
        onOpenChange={(v) => !v && setEditTarget(null)}
        title={editTarget?._new ? 'Add Flag' : 'Edit Flag'}
        description={editTarget && !editTarget._new ? `Record #${editTarget.id}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditTarget(null)} disabled={saveMut.isPending}>Cancel</Button>
            <Button variant="primary" onClick={submit} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : (editTarget?._new ? 'Add Flag' : 'Save')}</Button>
          </>
        }
      >
        <Field label="License" htmlFor="fl-license">
          <Input id="fl-license" className="mono text-[12px]" value={form.license || ''} onChange={(e) => setForm({ ...form, license: e.target.value })} placeholder="license:abc123…" />
        </Field>
        <Field label="Reason">
          <Input value={form.reason || ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Rule 18 | 03/05/2026" />
        </Field>
        <Field label="Added By (identifier)">
          <Input className="mono text-[12px]" value={form.added_by || ''} onChange={(e) => setForm({ ...form, added_by: e.target.value })} placeholder="char1:abc123…" />
        </Field>
        <Field label="Notify (JSON array)" error={formErr.includes('Notify') ? formErr : undefined}>
          <Input className="mono text-[12px]" value={form.notifyRaw || ''} onChange={(e) => setForm({ ...form, notifyRaw: e.target.value })} placeholder="[]" />
        </Field>
        <div className="flex items-end gap-4">
          <Field label="Status" className="flex-1 mb-0">
            <Select value={form.flagged} onChange={(e) => setForm({ ...form, flagged: Number(e.target.value) })}>
              <option value={1}>Flagged</option>
              <option value={2}>Soft Ban</option>
              <option value={0}>Disabled</option>
            </Select>
          </Field>
          <div className="pb-0.5">
            <Toggle checked={!!form.admin_only} onCheckedChange={(v) => setForm({ ...form, admin_only: v })} label={form.admin_only ? 'Admin Only' : 'All Staff'} />
          </div>
        </div>
        {formErr && !formErr.includes('Notify') && <p className="mt-3 text-[12.5px] text-danger">{formErr}</p>}
      </Modal>

      <ConfirmDialog
        open={!!delTarget}
        onOpenChange={(v) => !v && setDelTarget(null)}
        title="Remove Flag"
        message={delTarget ? `Remove flag on ${delTarget.player_name || delTarget.license}? This cannot be undone.` : ''}
        confirmLabel="Yes, remove"
        busy={delMut.isPending}
        onConfirm={() => delMut.mutate(delTarget.id)}
      />
    </div>
  )
}
