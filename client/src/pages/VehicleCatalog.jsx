import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, BookOpen } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money } from '../lib/format.js'
import { PageHeader, Card, SearchInput, FilterChips, DataTable, RowActions, IconButton, Badge, Pagination, Modal, ConfirmDialog, Field, Input, Select, Button } from '../components/ui/index.js'

export default function VehicleCatalog() {
  const qc = useQueryClient()
  const toast = useToast()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('catalog.modelEdit')
  const canDelete = can('catalog.modelDelete')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, category, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['vehicle-catalog', { search: debSearch, category, page, limit }],
    queryFn: () => api.get('/vehicle-catalog', { params: { search: debSearch, category, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.vehicles || []
  const total = data?.total || 0
  const categories = data?.categories || []

  const [editV, setEditV] = useState(null)   // { _old, name, model, price, category }
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState({ name: '', model: '', price: 0, category: '' })
  const [formErr, setFormErr] = useState('')
  const [delV, setDelV] = useState(null)

  const inv = () => qc.invalidateQueries({ queryKey: ['vehicle-catalog'] })
  const saveMut = useMutation({ mutationFn: (v) => api.put(`/vehicle-catalog/${encodeURIComponent(v._old)}`, { name: v.name, model: v.model, price: Number(v.price) || 0, category: v.category || null }), onSuccess: () => { inv(); toast.success('Vehicle updated'); setEditV(null) }, onError: (e) => toast.error(errMsg(e)) })
  const addMut = useMutation({ mutationFn: (f) => api.post('/vehicle-catalog', { ...f, price: Number(f.price) || 0 }), onSuccess: () => { inv(); toast.success('Vehicle added'); setAddOpen(false) }, onError: (e) => setFormErr(errMsg(e, 'Failed to add')) })
  const delMut = useMutation({ mutationFn: (model) => api.delete(`/vehicle-catalog/${encodeURIComponent(model)}`), onSuccess: () => { inv(); toast.success('Vehicle removed'); setDelV(null) }, onError: (e) => toast.error(errMsg(e)) })

  const submitAdd = () => { setFormErr(''); if (!form.name.trim()) return setFormErr('Name is required'); if (!form.model.trim()) return setFormErr('Model is required'); addMut.mutate(form) }

  const chips = [{ key: '', label: 'All', count: total }, ...categories.map((c) => ({ key: c, label: c }))]
  const columns = [
    { key: 'name', header: 'Name', render: (v) => <span className="font-semibold text-ink">{v.name}</span> },
    { key: 'model', header: 'Model', cellClass: 'mono text-[12px] text-ink-2', render: (v) => v.model },
    { key: 'price', header: 'Price', width: 120, cellClass: 'tnum font-semibold text-ink', render: (v) => money(v.price) },
    { key: 'category', header: 'Category', width: 160, render: (v) => (v.category_label || v.category) ? <Badge tone="neutral">{v.category_label || v.category}</Badge> : <span className="text-ink-3">—</span> },
    (canEdit || canDelete) && { key: 'a', header: '', width: 84, align: 'right', render: (v) => <RowActions>{canEdit && <IconButton size="sm" onClick={() => setEditV({ _old: v.model, name: v.name || '', model: v.model, price: v.price ?? 0, category: v.category || '' })}><Pencil className="size-4" /></IconButton>}{canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelV(v)}><Trash2 className="size-4" /></IconButton>}</RowActions> },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title="Vehicle Catalog" subtitle={`${total.toLocaleString()} models`} actions={canEdit && <Button variant="primary" onClick={() => { setForm({ name: '', model: '', price: 0, category: '' }); setFormErr(''); setAddOpen(true) }}><Plus className="size-4" /> Add Vehicle</Button>} />
      <div className="flex items-center gap-3 mb-3"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or model…" /></div>
      {categories.length > 0 && <FilterChips chips={chips} value={category} onChange={setCategory} className="mb-4" />}

      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch} rowKey={(v) => v.model} emptyIcon={BookOpen} emptyTitle="No vehicles found" />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      <Modal open={!!editV} onOpenChange={(v) => !v && setEditV(null)} title="Edit Vehicle"
        footer={<><Button variant="ghost" onClick={() => setEditV(null)} disabled={saveMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => saveMut.mutate(editV)} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        {editV && (<>
          <Field label="Display Name"><Input value={editV.name} onChange={(e) => setEditV({ ...editV, name: e.target.value })} /></Field>
          <Field label="Model"><Input className="mono" value={editV.model} onChange={(e) => setEditV({ ...editV, model: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price"><Input type="number" value={editV.price} onChange={(e) => setEditV({ ...editV, price: e.target.value })} /></Field>
            <Field label="Category">{categories.length ? <Select value={editV.category} onChange={(e) => setEditV({ ...editV, category: e.target.value })}><option value="">—</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</Select> : <Input value={editV.category} onChange={(e) => setEditV({ ...editV, category: e.target.value })} />}</Field>
          </div>
        </>)}
      </Modal>

      <Modal open={addOpen} onOpenChange={setAddOpen} title="Add Vehicle"
        footer={<><Button variant="ghost" onClick={() => setAddOpen(false)} disabled={addMut.isPending}>Cancel</Button><Button variant="primary" onClick={submitAdd} disabled={addMut.isPending}>{addMut.isPending ? 'Adding…' : 'Add Vehicle'}</Button></>}>
        <Field label="Display Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Adder" /></Field>
        <Field label="Model"><Input className="mono" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="e.g. adder" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price"><Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
          <Field label="Category">{categories.length ? <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="">—</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</Select> : <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />}</Field>
        </div>
        {formErr && <p className="mt-3 text-[12.5px] text-danger">{formErr}</p>}
      </Modal>

      <ConfirmDialog open={!!delV} onOpenChange={(v) => !v && setDelV(null)} title="Remove Vehicle" message={delV ? `Remove ${delV.name} from the catalog?` : ''} confirmLabel="Remove" busy={delMut.isPending} onConfirm={() => delMut.mutate(delV.model)} />
    </div>
  )
}
