import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Shirt, Pencil, Trash2 } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { PageHeader, Card, SearchInput, DataTable, RowActions, IconButton, Pagination, Modal, ConfirmDialog, Field, Input, Button } from '../components/ui/index.js'

export default function PlayerOutfits() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('outfit.edit')
  const canDelete = can('outfit.delete')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['player-outfits', { search: debSearch, page, limit }],
    queryFn: () => api.get('/player-outfits', { params: { search: debSearch, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.rows || []
  const total = data?.total || 0

  const [editT, setEditT] = useState(null)
  const [name, setName] = useState('')
  const [delT, setDelT] = useState(null)
  const saveMut = useMutation({ mutationFn: ({ id, outfitname }) => api.put(`/player-outfits/${id}`, { outfitname }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['player-outfits'] }); toast.success('Outfit updated'); setEditT(null) }, onError: (e) => toast.error(errMsg(e)) })
  const delMut = useMutation({ mutationFn: (id) => api.delete(`/player-outfits/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ['player-outfits'] }); toast.success('Outfit deleted'); setDelT(null) }, onError: (e) => toast.error(errMsg(e)) })

  const columns = [
    { key: 'outfitname', header: 'Outfit Name', render: (r) => <span className="font-semibold text-ink">{r.outfitname}</span> },
    { key: 'owner', header: 'Owner', render: (r) => r.owner_name ? <button className="font-medium text-ink hover:text-accent hover:underline" onClick={() => r.citizenid && navigate(`/players/${encodeURIComponent(r.citizenid)}`)}>{r.owner_name}</button> : <span className="text-[11px] text-ink-3 mono">{r.citizenid || '—'}</span> },
    { key: 'model', header: 'Model', cellClass: 'text-ink-3 text-[12px]', render: (r) => r.model || '—' },
    { key: 'id', header: 'ID', width: 70, cellClass: 'text-ink-3 mono text-[11px]', render: (r) => r.id },
    (canEdit || canDelete) && { key: 'a', header: '', width: 84, align: 'right', render: (r) => <RowActions>{canEdit && <IconButton size="sm" onClick={() => { setName(r.outfitname || ''); setEditT(r) }}><Pencil className="size-4" /></IconButton>}{canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(r)}><Trash2 className="size-4" /></IconButton>}</RowActions> },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title="Player Outfits" subtitle={`${total.toLocaleString()} saved outfits`} />
      <div className="flex items-center gap-3 mb-4"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search outfit name or owner…" /></div>
      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch} rowKey={(r) => r.id} emptyIcon={Shirt} emptyTitle="No outfits found" />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      <Modal open={!!editT} onOpenChange={(v) => !v && setEditT(null)} title="Rename Outfit"
        footer={<><Button variant="ghost" onClick={() => setEditT(null)} disabled={saveMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => saveMut.mutate({ id: editT.id, outfitname: name })} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        <Field label="Outfit Name" className="mb-0"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      </Modal>
      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Delete Outfit" message={delT ? `Delete outfit "${delT.outfitname}"? This cannot be undone.` : ''} confirmLabel="Delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </div>
  )
}
