import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Pencil, Trash2, CreditCard } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money, dateTime, titleCase } from '../lib/format.js'
import {
  PageHeader, Card, SearchInput, FilterChips, DataTable, RowActions, IconButton,
  Badge, Pagination, Modal, ConfirmDialog, Field, Input, Select, Textarea, Toggle, Button,
} from '../components/ui/index.js'

const STATUS_TONE = { paid: 'success', pending: 'warning', cancelled: 'neutral', overdue: 'danger' }
const dateOf = (r) => r.created_at || r.date || r.timestamp || r.paid_at

export default function Billing() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('billing.billEdit')
  const canDelete = can('billing.billDelete')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 350)
  useEffect(() => { setPage(1) }, [debSearch, filter, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['billing', { search: debSearch, filter, page, limit }],
    queryFn: () => api.get('/billing', { params: { search: debSearch, filter, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const records = data?.records || []
  const total = data?.total || 0

  const [editR, setEditR] = useState(null)
  const [form, setForm] = useState({})
  const [delR, setDelR] = useState(null)

  const saveMut = useMutation({
    mutationFn: ({ source, id, body }) => api.put(`/billing/${source}/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['billing'] }); toast.success('Record updated'); setEditR(null) },
    onError: (e) => toast.error(errMsg(e)),
  })
  const delMut = useMutation({
    mutationFn: ({ source, id }) => api.delete(`/billing/${source}/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['billing'] }); toast.success('Record deleted'); setDelR(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const openEdit = (r) => {
    if (r.source === 'billing') setForm({ identifier: r.identifier || '', sender: r.sender || '', label: r.label || '', target_type: r.target_type || '', target: r.target || '', amount: r.amount ?? 0, date: dateOf(r) || '', paid: !!r.paid, paid_at: r.paid_at || '' })
    else setForm({ sender: r.sender || '', sender_partner: r.sender_partner || '', recipient: r.recipient || '', sender_label: r.sender_label || '', recipient_label: r.recipient_label || '', status: r.status || 'pending', amount: r.amount ?? 0, timestamp: r.timestamp || '', summary: r.summary || '', payments_num: r.payments_num ?? 1, payments_period: r.payments_period ?? 0, current_payment: r.current_payment ?? 0 })
    setEditR(r)
  }
  const submit = () => {
    const body = editR.source === 'billing'
      ? { ...form, amount: Number(form.amount) || 0, paid: form.paid ? 1 : 0 }
      : { ...form, amount: Number(form.amount) || 0, payments_num: Number(form.payments_num) || 1, payments_period: Number(form.payments_period) || 0, current_payment: Number(form.current_payment) || 0 }
    saveMut.mutate({ source: editR.source, id: editR.id, body })
  }

  const chips = [
    { key: 'all', label: 'All', count: total },
    { key: 'billing', label: 'Billing', dot: 'bg-ink-3' },
    { key: 'invoice', label: 'Invoices', dot: 'bg-accent' },
  ]
  const columns = [
    { key: 'source', header: 'Source', width: 90, render: (r) => <Badge tone={r.source === 'billing' ? 'purple' : 'accent'}>{r.source === 'billing' ? 'Billing' : 'Invoice'}</Badge> },
    {
      key: 'recipient', header: 'Recipient', render: (r) => { const id = r.identifier || r.recipient; return r.recipient_name || r.player_name
        ? <button className="font-medium text-ink hover:text-accent hover:underline" onClick={(e) => { e.stopPropagation(); id && navigate(`/players/${encodeURIComponent(id)}`) }}>{r.recipient_name || r.player_name}</button>
        : <span className="text-[11px] text-ink-3 mono truncate inline-block max-w-[180px]">{id || '—'}</span> },
    },
    { key: 'sender', header: 'Sender', render: (r) => <span className="text-ink-2 text-[12.5px]">{r.sender_label || r.sender || '—'}</span> },
    { key: 'desc', header: 'Description', render: (r) => <span className="text-ink truncate inline-block max-w-[280px]">{r.label || r.summary || '—'}</span> },
    { key: 'amount', header: 'Amount', width: 110, align: 'right', cellClass: 'tnum font-semibold text-ink', render: (r) => money(r.amount) },
    { key: 'date', header: 'Date', width: 150, cellClass: 'text-ink-3 text-[12px]', render: (r) => dateTime(dateOf(r)) },
    {
      key: 'status', header: 'Status', width: 100, render: (r) => r.source === 'billing'
        ? <Badge tone={r.paid ? 'success' : 'danger'}>{r.paid ? 'Paid' : 'Unpaid'}</Badge>
        : <Badge tone={STATUS_TONE[r.status] || 'warning'}>{titleCase(r.status || 'pending')}</Badge>,
    },
    (canEdit || canDelete) && {
      key: 'a', header: '', width: 84, align: 'right', render: (r) => (
        <RowActions>
          {canEdit && <IconButton size="sm" onClick={() => openEdit(r)} aria-label="Edit"><Pencil className="size-4" /></IconButton>}
          {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelR(r)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
        </RowActions>
      ),
    },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title="Billing" subtitle={`${total.toLocaleString()} billing & invoice records`} />
      <div className="flex items-center gap-3 mb-3"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search recipient, sender, label…" /></div>
      <FilterChips chips={chips} value={filter} onChange={setFilter} className="mb-4" />

      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={records} loading={isLoading} error={isError} onRetry={refetch} rowKey={(r) => `${r.source}-${r.id}`} emptyIcon={CreditCard} emptyTitle="No records found" />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      <Modal open={!!editR} onOpenChange={(v) => !v && setEditR(null)} size="lg" title={editR?.source === 'billing' ? 'Edit Billing Record' : 'Edit Invoice'} description={editR ? `#${editR.id}` : undefined}
        footer={<><Button variant="ghost" onClick={() => setEditR(null)} disabled={saveMut.isPending}>Cancel</Button><Button variant="primary" onClick={submit} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        {editR?.source === 'billing' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Recipient (identifier)"><Input className="mono text-[12px]" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} placeholder="char1:abc123…" /></Field>
              <Field label="Sender (identifier)"><Input className="mono text-[12px]" value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} placeholder="char1:abc123…" /></Field>
            </div>
            <Field label="Description"><Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Target Type"><Input value={form.target_type} onChange={(e) => setForm({ ...form, target_type: e.target.value })} placeholder="e.g. society" /></Field>
              <Field label="Target"><Input value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} placeholder="e.g. society_police" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
              <Field label="Date"><Input value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="YYYY-MM-DDTHH:MM" /></Field>
            </div>
            <div className="flex items-center justify-between mt-1">
              <Toggle checked={!!form.paid} onCheckedChange={(v) => setForm({ ...form, paid: v })} label="Paid" />
              {form.paid && <Field label="Paid At" className="mb-0 flex-1 ml-4"><Input value={form.paid_at} onChange={(e) => setForm({ ...form, paid_at: e.target.value })} placeholder="YYYY-MM-DDTHH:MM" /></Field>}
            </div>
          </>
        ) : editR ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Sender (identifier)"><Input className="mono text-[12px]" value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} /></Field>
              <Field label="Sender Partner"><Input className="mono text-[12px]" value={form.sender_partner} onChange={(e) => setForm({ ...form, sender_partner: e.target.value })} placeholder="optional" /></Field>
            </div>
            <Field label="Recipient (identifier)"><Input className="mono text-[12px]" value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Sender Label"><Input value={form.sender_label} onChange={(e) => setForm({ ...form, sender_label: e.target.value })} placeholder="Business name…" /></Field>
              <Field label="Recipient Label"><Input value={form.recipient_label} onChange={(e) => setForm({ ...form, recipient_label: e.target.value })} placeholder="Business name…" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{['pending', 'paid', 'cancelled', 'overdue'].map((s) => <option key={s} value={s} className="capitalize">{titleCase(s)}</option>)}</Select></Field>
              <Field label="Amount"><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
            </div>
            <Field label="Summary"><Textarea rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Payments" className="mb-0"><Input type="number" value={form.payments_num} onChange={(e) => setForm({ ...form, payments_num: e.target.value })} /></Field>
              <Field label="Period (days)" className="mb-0"><Input type="number" value={form.payments_period} onChange={(e) => setForm({ ...form, payments_period: e.target.value })} /></Field>
              <Field label="Completed" className="mb-0"><Input type="number" value={form.current_payment} onChange={(e) => setForm({ ...form, current_payment: e.target.value })} /></Field>
            </div>
          </>
        ) : null}
      </Modal>

      <ConfirmDialog open={!!delR} onOpenChange={(v) => !v && setDelR(null)} title="Delete Record" message={delR ? `Delete this ${delR.source} record (${money(delR.amount)})? This cannot be undone.` : ''} confirmLabel="Yes, delete" busy={delMut.isPending} onConfirm={() => delMut.mutate({ source: delR.source, id: delR.id })} />
    </div>
  )
}
