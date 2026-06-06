import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Gem } from 'lucide-react'
import api, { errMsg } from '../../lib/api.js'
import { useDebounce } from '../../hooks/useDebounce.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import { useToast } from '../../providers/ToastProvider.jsx'
import { money } from '../../lib/format.js'
import {
  PageHeader, Card, SearchInput, Tabs, DataTable, RowActions, IconButton, Badge,
  Pagination, Modal, ConfirmDialog, Field, Input, Select, Button,
} from '../ui/index.js'

/** Generic dealership page (Vehicles + Categories tabs). @param base e.g. '/gold-dealership' */
export function Dealership({ base, title, icon = Gem }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { canEdit, canDelete } = usePermissions()
  const [tab, setTab] = useState('vehicles')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, limit, tab])

  const catsQ = useQuery({ queryKey: ['deal-cats', base], queryFn: () => api.get(`${base}/categories`).then((r) => r.data) })
  const cats = catsQ.data || []
  const vehQ = useQuery({ queryKey: ['deal-veh', base, { search: debSearch, page, limit }], queryFn: () => api.get(base, { params: { search: debSearch, page, limit } }).then((r) => r.data), enabled: tab === 'vehicles', placeholderData: keepPreviousData })
  const rows = vehQ.data?.rows || []
  const total = vehQ.data?.total || 0

  const invAll = () => { qc.invalidateQueries({ queryKey: ['deal-veh', base] }); qc.invalidateQueries({ queryKey: ['deal-cats', base] }) }

  const [editV, setEditV] = useState(null)
  const [addV, setAddV] = useState(false)
  const [vForm, setVForm] = useState({ name: '', model: '', price: 0, category: '' })
  const [vErr, setVErr] = useState('')
  const [delV, setDelV] = useState(null)
  const [editC, setEditC] = useState(null)
  const [addC, setAddC] = useState(false)
  const [cForm, setCForm] = useState({ name: '', label: '' })
  const [cErr, setCErr] = useState('')
  const [delC, setDelC] = useState(null)

  const vSave = useMutation({ mutationFn: (v) => api.put(`${base}/${encodeURIComponent(v._old)}`, { name: v.name, model: v.model, price: Number(v.price) || 0, category: v.category || null }), onSuccess: () => { invAll(); toast.success('Vehicle updated'); setEditV(null) }, onError: (e) => toast.error(errMsg(e)) })
  const vAdd = useMutation({ mutationFn: (f) => api.post(base, { ...f, price: Number(f.price) || 0 }), onSuccess: () => { invAll(); toast.success('Vehicle added'); setAddV(false) }, onError: (e) => setVErr(errMsg(e, 'Failed to add')) })
  const vDel = useMutation({ mutationFn: (model) => api.delete(`${base}/${encodeURIComponent(model)}`), onSuccess: () => { invAll(); toast.success('Vehicle removed'); setDelV(null) }, onError: (e) => toast.error(errMsg(e)) })
  const cSave = useMutation({ mutationFn: (c) => api.put(`${base}/categories/${encodeURIComponent(c.orig)}`, { name: c.name, label: c.label }), onSuccess: () => { invAll(); toast.success('Category updated'); setEditC(null) }, onError: (e) => toast.error(errMsg(e)) })
  const cAdd = useMutation({ mutationFn: (f) => api.post(`${base}/categories`, f), onSuccess: () => { invAll(); toast.success('Category added'); setAddC(false) }, onError: (e) => setCErr(errMsg(e, 'Failed to add')) })
  const cDel = useMutation({ mutationFn: (name) => api.delete(`${base}/categories/${encodeURIComponent(name)}`), onSuccess: () => { invAll(); toast.success('Category removed'); setDelC(null) }, onError: (e) => toast.error(errMsg(e)) })

  const catField = (val, set) => cats.length
    ? <Select value={val} onChange={(e) => set(e.target.value)}><option value="">—</option>{cats.map((c) => <option key={c.name} value={c.name}>{c.label || c.name}</option>)}</Select>
    : <Input value={val} onChange={(e) => set(e.target.value)} />

  const vehCols = [
    { key: 'name', header: 'Name', render: (v) => <span className="font-semibold text-ink">{v.name}</span> },
    { key: 'model', header: 'Model', cellClass: 'mono text-[12px] text-ink-2', render: (v) => v.model },
    { key: 'price', header: 'Price', width: 120, cellClass: 'tnum font-semibold text-ink', render: (v) => money(v.price) },
    { key: 'category', header: 'Category', width: 160, render: (v) => (v.category_label || v.category) ? <Badge tone="purple">{v.category_label || v.category}</Badge> : <span className="text-ink-3">—</span> },
    (canEdit || canDelete) && { key: 'a', header: '', width: 84, align: 'right', render: (v) => <RowActions>{canEdit && <IconButton size="sm" onClick={() => setEditV({ _old: v.model, name: v.name || '', model: v.model, price: v.price ?? 0, category: v.category || '' })}><Pencil className="size-4" /></IconButton>}{canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelV(v)}><Trash2 className="size-4" /></IconButton>}</RowActions> },
  ].filter(Boolean)
  const catCols = [
    { key: 'name', header: 'Key', width: 220, cellClass: 'mono text-[12px] text-ink-2', render: (c) => c.name },
    { key: 'label', header: 'Label', render: (c) => <span className="font-medium text-ink">{c.label || '—'}</span> },
    (canEdit || canDelete) && { key: 'a', header: '', width: 84, align: 'right', render: (c) => <RowActions>{canEdit && <IconButton size="sm" onClick={() => setEditC({ orig: c.name, name: c.name, label: c.label || '' })}><Pencil className="size-4" /></IconButton>}{canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelC(c)}><Trash2 className="size-4" /></IconButton>}</RowActions> },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title={title} subtitle="Premium vehicle showroom"
        actions={canEdit && (tab === 'vehicles'
          ? <Button variant="primary" onClick={() => { setVForm({ name: '', model: '', price: 0, category: '' }); setVErr(''); setAddV(true) }}><Plus className="size-4" /> Add Vehicle</Button>
          : <Button variant="primary" onClick={() => { setCForm({ name: '', label: '' }); setCErr(''); setAddC(true) }}><Plus className="size-4" /> Add Category</Button>)} />
      <Tabs tabs={[{ key: 'vehicles', label: 'Vehicles', count: total }, { key: 'categories', label: 'Categories', count: cats.length }]} value={tab} onChange={setTab} className="mb-4" />
      {tab === 'vehicles' && <div className="flex items-center gap-3 mb-4"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or model…" /></div>}

      <Card className="overflow-hidden p-0">
        {tab === 'vehicles' ? (
          <>
            <DataTable columns={vehCols} rows={rows} loading={vehQ.isLoading} error={vehQ.isError} onRetry={vehQ.refetch} rowKey={(v) => v.model} emptyIcon={icon} emptyTitle="No vehicles found" />
            {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
          </>
        ) : (
          <DataTable columns={catCols} rows={cats} loading={catsQ.isLoading} rowKey={(c) => c.name} emptyTitle="No categories" />
        )}
      </Card>

      {/* Vehicle add/edit */}
      <Modal open={!!editV || addV} onOpenChange={(v) => { if (!v) { setEditV(null); setAddV(false) } }} title={editV ? 'Edit Vehicle' : `Add Vehicle — ${title}`}
        footer={<><Button variant="ghost" onClick={() => { setEditV(null); setAddV(false) }} disabled={vSave.isPending || vAdd.isPending}>Cancel</Button><Button variant="primary" onClick={() => editV ? vSave.mutate(editV) : (vForm.name.trim() && vForm.model.trim() ? vAdd.mutate(vForm) : setVErr('Name and model are required'))} disabled={vSave.isPending || vAdd.isPending}>{(vSave.isPending || vAdd.isPending) ? 'Saving…' : editV ? 'Save' : 'Add'}</Button></>}>
        {(() => { const f = editV || vForm; const set = (patch) => editV ? setEditV({ ...editV, ...patch }) : setVForm({ ...vForm, ...patch }); return (
          <>
            <Field label="Display Name"><Input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Adder" /></Field>
            <Field label="Model"><Input className="mono" value={f.model} onChange={(e) => set({ model: e.target.value })} placeholder="e.g. adder" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price"><Input type="number" value={f.price} onChange={(e) => set({ price: e.target.value })} /></Field>
              <Field label="Category">{catField(f.category, (v) => set({ category: v }))}</Field>
            </div>
            {vErr && <p className="mt-1 text-[12.5px] text-danger">{vErr}</p>}
          </>
        ) })()}
      </Modal>

      {/* Category add/edit */}
      <Modal open={!!editC || addC} onOpenChange={(v) => { if (!v) { setEditC(null); setAddC(false) } }} title={editC ? 'Edit Category' : 'Add Category'}
        footer={<><Button variant="ghost" onClick={() => { setEditC(null); setAddC(false) }} disabled={cSave.isPending || cAdd.isPending}>Cancel</Button><Button variant="primary" onClick={() => editC ? cSave.mutate(editC) : (cForm.name.trim() ? cAdd.mutate(cForm) : setCErr('Key is required'))} disabled={cSave.isPending || cAdd.isPending}>{(cSave.isPending || cAdd.isPending) ? 'Saving…' : editC ? 'Save' : 'Add'}</Button></>}>
        {(() => { const f = editC || cForm; const set = (patch) => editC ? setEditC({ ...editC, ...patch }) : setCForm({ ...cForm, ...patch }); return (
          <>
            <Field label="Key (name)"><Input className="mono" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. supercars" /></Field>
            <Field label="Display Label" className="mb-0"><Input value={f.label} onChange={(e) => set({ label: e.target.value })} placeholder="e.g. Supercars" /></Field>
            {cErr && <p className="mt-2 text-[12.5px] text-danger">{cErr}</p>}
          </>
        ) })()}
      </Modal>

      <ConfirmDialog open={!!delV} onOpenChange={(v) => !v && setDelV(null)} title="Remove Vehicle" message={delV ? `Remove ${delV.name} from ${title}?` : ''} confirmLabel="Remove" busy={vDel.isPending} onConfirm={() => vDel.mutate(delV.model)} />
      <ConfirmDialog open={!!delC} onOpenChange={(v) => !v && setDelC(null)} title="Remove Category" message={delC ? `Remove category "${delC.label || delC.name}"?` : ''} confirmLabel="Remove" busy={cDel.isPending} onConfirm={() => cDel.mutate(delC.name)} />
    </div>
  )
}
