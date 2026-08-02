import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Pencil, Users, Trash2, Package } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateTime } from '../lib/format.js'
import { InventoryDetailModal } from '../components/inventory/InventoryDetailModal.jsx'
import {
  PageHeader, Card, SearchInput, FilterChips, DataTable, RowActions, IconButton,
  Badge, Pagination, Modal, ConfirmDialog, Field, Input, Button,
} from '../components/ui/index.js'

const isPlayerOwner = (owner) => /^char\d+:/.test(owner || '')

export default function Inventory() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('item.edit')
  const canDelete = can('item.edit')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 350)
  useEffect(() => { setPage(1) }, [debSearch, filter, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['inventory', { search: debSearch, page, limit }],
    queryFn: () => api.get('/inventory', { params: { search: debSearch, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const total = data?.total || 0
  const rows = useMemo(() => {
    let list = data?.inventories || []
    if (filter === 'player') list = list.filter((i) => isPlayerOwner(i.owner))
    else if (filter === 'stash') list = list.filter((i) => !isPlayerOwner(i.owner))
    return list
  }, [data, filter])

  const [detailInv, setDetailInv] = useState(null)
  const [ownerInv, setOwnerInv] = useState(null)
  const [ownerForm, setOwnerForm] = useState({ newOwner: '', newName: '' })
  const [delInv, setDelInv] = useState(null)

  const ownerMut = useMutation({
    mutationFn: ({ owner, name, newOwner, newName }) => api.patch('/inventory/owner', { owner, name, newOwner: newOwner || undefined, newName: newName || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['inventory'] }); toast.success('Inventory updated'); setOwnerInv(null) },
    onError: (e) => toast.error(errMsg(e)),
  })
  const delMut = useMutation({
    mutationFn: ({ owner, name }) => api.delete('/inventory', { params: { owner, name } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['inventory'] }); toast.success('Inventory deleted'); setDelInv(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const chips = [
    { key: 'all', label: 'All', count: total },
    { key: 'player', label: 'Players', dot: 'bg-accent' },
    { key: 'stash', label: 'Stashes', dot: 'bg-ink-3' },
  ]

  const columns = [
    {
      key: 'owner', header: 'Owner', render: (inv) => (
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <Badge tone={isPlayerOwner(inv.owner) ? 'purple' : 'neutral'}>{isPlayerOwner(inv.owner) ? 'player' : 'stash'}</Badge>
          {inv.player_name
            ? <button className="font-semibold text-ink hover:text-accent hover:underline" onClick={(e) => { e.stopPropagation(); inv.identifier && navigate(`/players/${encodeURIComponent(inv.identifier)}`) }}>{inv.player_name}</button>
            : <span className="text-[11px] text-ink-3 mono truncate max-w-[260px]" title={inv.owner}>{inv.owner}</span>}
        </div>
      ),
    },
    { key: 'name', header: 'Inventory Name', render: (inv) => <span className="mono text-[12px] text-ink-2">{inv.name}</span> },
    { key: 'item_count', header: 'Items', width: 80, align: 'right', render: (inv) => <span className="rounded-full bg-hover border border-line px-2 py-0.5 text-[12px] font-bold tnum">{inv.item_count}</span> },
    { key: 'lastupdated', header: 'Last Updated', width: 180, cellClass: 'text-ink-3 text-[12px]', render: (inv) => dateTime(inv.lastupdated) },
    {
      key: 'actions', header: '', width: 116, align: 'right', render: (inv) => (
        <RowActions>
          <IconButton size="sm" onClick={() => setDetailInv(inv)} aria-label="Edit items"><Pencil className="size-4" /></IconButton>
          {canEdit && <IconButton size="sm" onClick={() => { setOwnerForm({ newOwner: '', newName: '' }); setOwnerInv(inv) }} aria-label="Change owner"><Users className="size-4" /></IconButton>}
          {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelInv(inv)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
        </RowActions>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Inventory" subtitle={`${total.toLocaleString()} inventories in ox_inventory`} />
      <div className="flex items-center gap-3 mb-3"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search owner, name or player…" /></div>
      <FilterChips chips={chips} value={filter} onChange={setFilter} className="mb-4" />

      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch} rowKey={(inv) => `${inv.owner}::${inv.name}`} emptyIcon={Package} emptyTitle="No inventories found" />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      {detailInv && <InventoryDetailModal inv={detailInv} canEdit={canEdit} onClose={() => setDetailInv(null)} onSaved={() => qc.invalidateQueries({ queryKey: ['inventory'] })} />}

      <Modal open={!!ownerInv} onOpenChange={(v) => !v && setOwnerInv(null)} title="Edit Inventory Identity"
        footer={<><Button variant="ghost" onClick={() => setOwnerInv(null)} disabled={ownerMut.isPending}>Cancel</Button><Button variant="primary" disabled={ownerMut.isPending || (!ownerForm.newOwner.trim() && !ownerForm.newName.trim())} onClick={() => ownerMut.mutate({ owner: ownerInv.owner, name: ownerInv.name, ...ownerForm })}>{ownerMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        {ownerInv && (
          <div className="rounded-xl border border-line bg-elevated p-3 mb-4 grid grid-cols-2 gap-3">
            <div><div className="text-[10px] text-ink-3 mb-1">Current Owner</div><div className="mono text-[11px] text-ink break-all">{ownerInv.owner}</div></div>
            <div><div className="text-[10px] text-ink-3 mb-1">Current Name</div><div className="mono text-[11px] text-ink-2 break-all">{ownerInv.name}</div></div>
          </div>
        )}
        <Field label="New Owner Identifier"><Input className="mono text-[12px]" value={ownerForm.newOwner} onChange={(e) => setOwnerForm({ ...ownerForm, newOwner: e.target.value })} placeholder="leave blank to keep current" /></Field>
        <Field label="New Inventory Name" className="mb-0"><Input className="mono text-[12px]" value={ownerForm.newName} onChange={(e) => setOwnerForm({ ...ownerForm, newName: e.target.value })} placeholder="leave blank to keep current" /></Field>
      </Modal>

      <ConfirmDialog open={!!delInv} onOpenChange={(v) => !v && setDelInv(null)} title="Delete Inventory"
        message={delInv ? `Delete inventory "${delInv.name}" for ${delInv.owner}? This cannot be undone.` : ''}
        confirmLabel="Yes, delete" busy={delMut.isPending} onConfirm={() => delMut.mutate({ owner: delInv.owner, name: delInv.name })} />
    </div>
  )
}
