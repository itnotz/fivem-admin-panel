import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Pencil, Trash2, Smartphone, Bird, Camera, Lock, BadgeCheck, User, AtSign, Hash } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateTime } from '../lib/format.js'
import {
  ListPage, SearchInput, RowActions, IconButton, Badge,
  Modal, ConfirmDialog, Field, Input, Button,
} from '../components/ui/index.js'

export default function Phones() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('phone.deviceEdit')
  const canDelete = can('phone.deviceDelete')
  const [params] = useSearchParams()

  const [search, setSearch] = useState(params.get('search') || '')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['phones', { search: debSearch, page, limit }],
    queryFn: () => api.get('/phones', { params: { search: debSearch, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.rows || []
  const total = data?.total || 0

  const [editT, setEditT] = useState(null)
  const [form, setForm] = useState({})
  const [delT, setDelT] = useState(null)

  const saveMut = useMutation({
    mutationFn: ({ id, body }) => api.put(`/phones/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['phones'] }); toast.success('Phone updated'); setEditT(null) },
    onError: (e) => toast.error(errMsg(e)),
  })
  const delMut = useMutation({
    mutationFn: (id) => api.delete(`/phones/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['phones'] }); toast.success('Phone deleted'); setDelT(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const openEdit = (ph) => { setForm({ phone_number: ph.phone_number, name: ph.name || '' }); setEditT(ph) }

  const columns = [
    { key: 'phone_number', header: 'Number', width: 140, render: (ph) => <span className="mono font-semibold text-ink">{ph.phone_number}</span> },
    { key: 'name', header: 'Name', render: (ph) => ph.name || <span className="text-ink-3">—</span> },
    {
      key: 'owner', header: 'Owner', render: (ph) => ph.owner_id
        ? <button className="font-medium text-ink hover:text-accent hover:underline" onClick={(e) => { e.stopPropagation(); navigate(`/players/${encodeURIComponent(ph.owner_id)}`) }}>{ph.owner_name || ph.owner_id}</button>
        : <span className="text-ink-3">—</span>,
    },
    {
      key: 'social', header: 'Social Profiles', render: (ph) => {
        const has = ph.twitter_username || ph.ig_username || ph.dc_username
        if (!has) return <span className="text-ink-3">—</span>
        return (
          <div className="flex flex-col gap-1">
            {ph.twitter_username && <Social icon={Bird} text={ph.twitter_username} verified={ph.twitter_verified} tone="text-ink-2" />}
            {ph.ig_username && <Social icon={Camera} text={ph.ig_username} verified={ph.ig_verified} tone="text-ink-2" />}
            {ph.dc_username && <Social icon={Lock} text={ph.dc_username} tone="text-ink-2" />}
          </div>
        )
      },
    },
    {
      key: 'status', header: 'Status', width: 130, render: (ph) => (
        <div className="flex gap-1 flex-wrap">
          <Badge tone={ph.is_setup ? 'success' : 'neutral'}>{ph.is_setup ? 'Setup' : 'Not Setup'}</Badge>
          {ph.assigned ? <Badge tone="accent">Assigned</Badge> : null}
        </div>
      ),
    },
    { key: 'last_seen', header: 'Last Seen', width: 160, cellClass: 'text-ink-3 text-[12px]', render: (ph) => (ph.last_seen ? dateTime(ph.last_seen) : '—') },
    {
      key: 'actions', header: '', width: 84, align: 'right', render: (ph) => (canEdit || canDelete) ? (
        <RowActions>
          {canEdit && <IconButton size="sm" onClick={() => openEdit(ph)} aria-label="Edit"><Pencil className="size-4" /></IconButton>}
          {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(ph)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
        </RowActions>
      ) : null,
    },
  ]

  // Counts come from the rows already loaded, so they describe the current
  // page rather than the whole table — labelled accordingly.
  const linked = rows.filter((r) => r.owner_name).length
  const withSocial = rows.filter((r) => r.twitter_username || r.ig_username || r.dc_username).length

  return (
    <ListPage
      title="Phones"
      subtitle={`${total.toLocaleString()} registered phones`}
      stats={[
        { icon: Smartphone, label: 'Registered Phones', value: total.toLocaleString(), sub: 'All devices' },
        { icon: User, label: 'Linked to a Character', value: linked, sub: 'On this page' },
        { icon: AtSign, label: 'With Social Accounts', value: withSocial, sub: 'On this page' },
        { icon: Hash, label: 'Showing', value: rows.length, sub: `Page ${page}` },
      ]}
      filters={
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search number, name, owner…" />
      }
      table={{
        columns, rows, loading: isLoading, error: isError, onRetry: refetch,
        rowKey: (ph) => ph.id, emptyIcon: Smartphone, emptyTitle: 'No phones found',
        emptyMessage: 'No phones match your search.',
      }}
      pagination={{ page, total, limit, onPage: setPage, onLimit: setLimit }}
    >
      <Modal open={!!editT} onOpenChange={(v) => !v && setEditT(null)} title="Edit Phone" description={editT ? `ID ${editT.id}` : undefined}
        footer={<><Button variant="ghost" onClick={() => setEditT(null)} disabled={saveMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => saveMut.mutate({ id: editT.id, body: form })} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        <Field label="Phone Number"><Input className="mono" value={form.phone_number || ''} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} placeholder="555-0100" /></Field>
        <Field label="Name" className="mb-0"><Input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Device name" /></Field>
      </Modal>

      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Delete Phone"
        message={delT ? `Delete phone ${delT.phone_number}${delT.owner_name ? ` (${delT.owner_name})` : ''}? This cannot be undone.` : ''}
        confirmLabel="Yes, delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </ListPage>
  )
}

function Social({ icon: Icon, text, verified, tone }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] ${tone}`}>
      <Icon className="size-3.5" /> {text}
      {verified ? <BadgeCheck className="size-3.5 text-accent" /> : null}
    </span>
  )
}
