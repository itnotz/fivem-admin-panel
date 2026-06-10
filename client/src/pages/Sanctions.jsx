import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Gavel, Ban, AlertTriangle, Clock, RefreshCw, X, Undo2, Pencil } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { SANCTION_TYPES as TYPES, SANCTION_STATUS as STATUS } from '../lib/sanctions.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateOnly, relativeTime } from '../lib/format.js'
import {
  PageHeader, StatCard, Card, SearchInput, Select, FilterChips, DataTable, Pagination,
  Badge, Avatar, Button, IconButton, RowActions, Tooltip, ConfirmDialog, Modal, Field, Input, Textarea,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

// Type/status config is shared with the player History tab (lib/sanctions.js).
const TYPE_CHIPS = [
  { key: '', label: 'All Types' },
  ...Object.entries(TYPES).map(([key, t]) => ({ key, label: `${t.label}s`, icon: t.icon })),
]

export default function Sanctions() {
  const { canEdit, canDelete } = usePermissions()
  const qc = useQueryClient()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const [revokeT, setRevokeT] = useState(null)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, type, status, limit])

  const { data: stats } = useQuery({ queryKey: ['sanctions-stats'], queryFn: () => api.get('/sanctions/stats').then((r) => r.data) })
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['sanctions', { search: debSearch, type, status, page, limit }],
    queryFn: () => api.get('/sanctions', { params: { search: debSearch, type, status, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.sanctions || []
  const total = data?.total || 0
  const s = stats || {}

  const revokeMut = useMutation({
    mutationFn: (id) => api.put(`/sanctions/${id}/revoke`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sanctions'] }); qc.invalidateQueries({ queryKey: ['sanctions-stats'] }); toast.success('Sanction revoked'); setRevokeT(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const [editT, setEditT] = useState(null)
  const [form, setForm] = useState({})
  const openEdit = (r) => { setForm({ type: r.type, reason: r.reason, duration: r.duration, status: r.status }); setEditT(r) }
  const saveMut = useMutation({
    mutationFn: (body) => api.put(`/sanctions/${editT.id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sanctions'] }); qc.invalidateQueries({ queryKey: ['sanctions-stats'] }); toast.success('Sanction updated'); setEditT(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const hasFilters = !!(search || type || status)
  const clear = () => { setSearch(''); setType(''); setStatus('') }

  const columns = [
    {
      key: 'type', header: 'Type', width: 120, render: (r) => {
        const t = TYPES[r.type] || TYPES.warning
        const Icon = t.icon
        return <Badge tone={t.tone}><Icon className="size-3" />{t.label}</Badge>
      },
    },
    {
      key: 'target', header: 'Issued To', width: 210, render: (r) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={r.target?.name} size="sm" />
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-ink truncate">{r.target?.name || '—'}</div>
            <div className="text-[10.5px] text-ink-3 mono truncate max-w-[160px]">{r.target?.identifier}</div>
          </div>
        </div>
      ),
    },
    { key: 'reason', header: 'Reason', render: (r) => <span className="text-[13px] text-ink">{r.reason}</span> },
    {
      key: 'duration', header: 'Duration', width: 140, render: (r) => (
        <div className="leading-tight">
          <div className={cn('text-[12.5px] font-semibold', r.duration === 'Permanent' ? 'text-danger' : 'text-ink')}>{r.duration}</div>
          {r.expires_at && <div className="text-[10.5px] text-ink-3">until {dateOnly(r.expires_at)}</div>}
        </div>
      ),
    },
    {
      key: 'by', header: 'Issued By', width: 150, render: (r) => (
        <div className="leading-tight">
          <div className="text-[13px] text-ink-2">{r.issued_by}</div>
          <div className="text-[10.5px] text-ink-3">{relativeTime(r.created_at)}</div>
        </div>
      ),
    },
    {
      key: 'status', header: 'Status', width: 110, render: (r) => {
        const st = STATUS[r.status] || STATUS.expired
        return <Badge tone={st.tone} dot={r.status === 'active'}>{st.label}</Badge>
      },
    },
    (canEdit || canDelete) && {
      key: 'a', header: '', width: 92, align: 'right', render: (r) => (
        <RowActions>
          {canEdit && <Tooltip label="Edit"><IconButton size="sm" variant="ghost" onClick={() => openEdit(r)} aria-label="Edit"><Pencil className="size-4" /></IconButton></Tooltip>}
          {canDelete && r.status === 'active' && <Tooltip label="Revoke"><IconButton size="sm" variant="ghost" onClick={() => setRevokeT(r)} aria-label="Revoke"><Undo2 className="size-4" /></IconButton></Tooltip>}
        </RowActions>
      ),
    },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title="Sanctions" subtitle="Bans, warnings & disciplinary actions across the server" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard icon={Gavel} tone="accent" value={(s.total ?? 0).toLocaleString()} label="Total Sanctions" sub="All time" />
        <StatCard icon={Ban} tone="danger" value={s.active_bans ?? 0} label="Active Bans" sub="Currently enforced" />
        <StatCard icon={AlertTriangle} tone="warning" value={s.active_warnings ?? 0} label="Active Warnings" sub="On record" />
        <StatCard icon={Clock} tone="accent" value={s.expiring_soon ?? 0} label="Expiring Soon" sub="Next 24 hours" />
      </div>

      {/* Filters */}
      <Card className="p-3 mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by player, reason or staff…" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto min-w-[150px]">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="revoked">Revoked</option>
          </Select>
          <Button size="sm" variant="ghost" onClick={() => refetch()}><RefreshCw className={cn('size-3.5', isFetching && 'animate-spin-slow')} /> Refresh</Button>
          {hasFilters && <Button size="sm" variant="ghost" onClick={clear}><X className="size-3.5" /> Clear</Button>}
        </div>
        <FilterChips chips={TYPE_CHIPS} value={type} onChange={setType} className="mt-3" />
      </Card>

      {/* Results */}
      <Card className="overflow-hidden p-0">
        <DataTable
          columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch}
          rowKey={(r) => r.id}
          emptyIcon={Gavel} emptyTitle="No sanctions found" emptyMessage="No sanctions match your filters."
        />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      <Modal
        open={!!editT} onOpenChange={(v) => !v && setEditT(null)}
        title="Edit Sanction" description={editT ? `${editT.target?.name} · #${editT.id}` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditT(null)} disabled={saveMut.isPending}>Cancel</Button>
            <Button variant="primary" onClick={() => saveMut.mutate(form)} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save changes'}</Button>
          </>
        }
      >
        <Field label="Type"><Select value={form.type || ''} onChange={(e) => setForm({ ...form, type: e.target.value })}>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select></Field>
        <Field label="Reason"><Textarea value={form.reason || ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duration" className="mb-0"><Input value={form.duration || ''} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="7 days · Permanent · -" /></Field>
          <Field label="Status" className="mb-0"><Select value={form.status || 'active'} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="expired">Expired</option><option value="revoked">Revoked</option></Select></Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!revokeT} onOpenChange={(v) => !v && setRevokeT(null)}
        title="Revoke Sanction"
        message={revokeT ? `Revoke the ${TYPES[revokeT.type]?.label.toLowerCase() || 'sanction'} on ${revokeT.target?.name}? It will no longer be enforced.` : ''}
        confirmLabel="Revoke" busy={revokeMut.isPending} onConfirm={() => revokeMut.mutate(revokeT.id)}
      />
    </div>
  )
}
