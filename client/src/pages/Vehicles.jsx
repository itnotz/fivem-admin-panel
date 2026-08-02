import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Package, Car, Warehouse, Lock, AlertTriangle } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { VehicleInventoryModal } from '../components/vehicles/VehicleInventoryModal.jsx'
import {
  ListPage, SearchInput, RowActions, IconButton,
  Button, Badge, Modal, ConfirmDialog, Field, Input, Select,
} from '../components/ui/index.js'

const prettyModel = (m) => (m ? m.replace(/_/g, ' ').toUpperCase() : '—')

function statusBadge(v) {
  if (v.impound) return <Badge tone="danger">Impounded</Badge>
  if (v.stolen) return <Badge tone="warning">Stolen</Badge>
  if (v.stored || v.in_garage) return <Badge tone="success" dot>Stored</Badge>
  return <Badge tone="neutral">Out</Badge>
}

export default function Vehicles() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('vehicle.edit')
  const canDelete = can('vehicle.delete')
  const [params] = useSearchParams()

  const [search, setSearch] = useState(params.get('search') || '')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 350)
  useEffect(() => { setPage(1) }, [debSearch, status, limit])

  // Real totals for the metric row. Returns { unavailable: true } rather than
  // failing if owned_vehicles is missing, so the page still renders.
  const { data: stats } = useQuery({
    queryKey: ['vehicles-stats'],
    queryFn: () => api.get('/vehicles/stats').then((r) => r.data),
  })

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['vehicles', { search: debSearch, status, page, limit }],
    queryFn: () => api.get('/vehicles', { params: { search: debSearch, status, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const vehicles = data?.vehicles || []
  const total = data?.total || 0

  const [editV, setEditV] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState({ plate: '', model: '', owner: '', type: 'car', stored: 1 })
  const [formErr, setFormErr] = useState('')
  const [delTarget, setDelTarget] = useState(null)
  const [invVehicle, setInvVehicle] = useState(null)

  const openEdit = (v) => {
    setEditV({ _old: v.plate, newPlate: v.plate, type: v.type || 'car', stored: v.stored ? 1 : 0, impound: v.impound ? 1 : 0, nickname: v.nickname || '', owner: v.owner || '' })
    setFormErr('')
  }
  const openAdd = () => { setAddForm({ plate: '', model: '', owner: '', type: 'car', stored: 1 }); setFormErr(''); setAddOpen(true) }

  const editMut = useMutation({
    mutationFn: (v) => api.put(`/vehicles/${encodeURIComponent(v._old)}`, v),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vehicles'] }); toast.success('Vehicle updated'); setEditV(null) },
    onError: (e) => setFormErr(errMsg(e, 'Failed to save')),
  })
  const addMut = useMutation({
    mutationFn: (f) => api.post('/vehicles', { ...f, plate: f.plate.toUpperCase() }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vehicles'] }); toast.success('Vehicle added'); setAddOpen(false) },
    onError: (e) => setFormErr(errMsg(e, 'Failed to add vehicle')),
  })
  const delMut = useMutation({
    mutationFn: (plate) => api.delete(`/vehicles/${encodeURIComponent(plate)}`),
    onSuccess: (_d, plate) => { qc.invalidateQueries({ queryKey: ['vehicles'] }); toast.success(`${plate} deleted`); setDelTarget(null) },
    onError: (e) => toast.error(errMsg(e, 'Failed to delete')),
  })

  const submitAdd = () => {
    setFormErr('')
    if (!addForm.plate.trim()) return setFormErr('Plate is required')
    if (!addForm.model.trim()) return setFormErr('Model is required')
    if (!addForm.owner.trim()) return setFormErr('Owner identifier is required')
    addMut.mutate(addForm)
  }

  const chips = [
    { key: 'all', label: 'All', count: total },
    { key: 'stored', label: 'Stored', dot: 'bg-success' },
    { key: 'out', label: 'Out', dot: 'bg-ink-3' },
    { key: 'impounded', label: 'Impounded', dot: 'bg-danger' },
    { key: 'stolen', label: 'Stolen', dot: 'bg-warning' },
  ]

  const columns = [
    { key: 'plate', header: 'Plate', width: 120, render: (v) => <span className="inline-flex items-center rounded-md border border-warning/35 bg-warning-soft px-2 py-1 text-[12px] font-bold mono tracking-wide text-warning">{v.plate}</span> },
    {
      key: 'model', header: 'Model', render: (v) => (
        <div className="min-w-0"><div className="font-semibold text-ink">{prettyModel(v.model)}</div>{v.nickname && <div className="text-[11px] text-ink-3">{v.nickname}</div>}</div>
      ),
    },
    {
      key: 'player', header: 'Player', cellClass: 'max-w-[240px]', render: (v) => v.player_name
        ? <button className="font-semibold text-ink hover:text-accent hover:underline" onClick={(e) => { e.stopPropagation(); v.identifier && navigate(`/players/${encodeURIComponent(v.identifier)}`) }}>{v.player_name}</button>
        : <span className="text-[11px] text-ink-3 mono truncate inline-block max-w-[230px] align-middle" title={v.owner}>{v.owner}</span>,
    },
    { key: 'type', header: 'Type', width: 80, render: (v) => <Badge tone="neutral" className="capitalize">{v.type || 'car'}</Badge> },
    { key: 'status', header: 'Status', width: 110, render: statusBadge },
    { key: 'mileage', header: 'Mileage', width: 96, cellClass: 'text-ink-3 text-[12.5px] tnum', render: (v) => (v.mileage ? Number(v.mileage).toFixed(1) + ' km' : '—') },
    {
      key: 'actions', header: '', width: 116, align: 'right', render: (v) => (canEdit || canDelete) ? (
        <RowActions>
          <IconButton size="sm" onClick={() => setInvVehicle(v)} aria-label="Inventory"><Package className="size-4" /></IconButton>
          {canEdit && <IconButton size="sm" onClick={() => openEdit(v)} aria-label="Edit"><Pencil className="size-4" /></IconButton>}
          {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelTarget(v)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
        </RowActions>
      ) : null,
    },
  ]

  return (
    <ListPage
      title="Owned Vehicles"
      subtitle="All vehicles registered in owned_vehicles"
      actions={canEdit && <Button variant="primary" onClick={openAdd}><Plus className="size-4" /> Add Vehicle</Button>}
      stats={stats && !stats.unavailable ? [
        { icon: Car, label: 'Total Vehicles', value: (stats.total || 0).toLocaleString(), sub: 'Registered' },
        { icon: Warehouse, label: 'Stored', value: stats.stored ?? 0, sub: 'In a garage' },
        { icon: Lock, tone: stats.impounded ? 'warning' : 'accent', label: 'Impounded', value: stats.impounded ?? 0, sub: 'Held' },
        { icon: AlertTriangle, tone: stats.stolen ? 'danger' : 'accent', label: 'Stolen', value: stats.stolen ?? 0, sub: 'Flagged stolen' },
      ] : null}
      filters={
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search plate, player or owner ID…" />
      }
      chips={{ chips, value: status, onChange: setStatus }}
      table={{
        columns, rows: vehicles, loading: isLoading, error: isError, onRetry: refetch,
        rowKey: (v) => v.plate, emptyIcon: Car, emptyTitle: 'No vehicles found',
        emptyMessage: 'No vehicles match your filters.',
      }}
      pagination={{ page, total, limit, onPage: setPage, onLimit: setLimit }}
    >

      {/* Edit */}
      <Modal
        open={!!editV} onOpenChange={(v) => !v && setEditV(null)}
        title="Edit Vehicle" description={editV?._old}
        footer={<><Button variant="ghost" onClick={() => setEditV(null)} disabled={editMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => editMut.mutate(editV)} disabled={editMut.isPending}>{editMut.isPending ? 'Saving…' : 'Save'}</Button></>}
      >
        {editV && (
          <>
            <Field label="Plate"><Input value={editV.newPlate} onChange={(e) => setEditV({ ...editV, newPlate: e.target.value.toUpperCase() })} className="uppercase mono" /></Field>
            <Field label="Owner Identifier"><Input value={editV.owner} onChange={(e) => setEditV({ ...editV, owner: e.target.value })} className="mono text-[12px]" placeholder="char1:abc123…" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Type"><Select value={editV.type} onChange={(e) => setEditV({ ...editV, type: e.target.value })}>{['car', 'bike', 'boat', 'heli', 'plane', 'trailer'].map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}</Select></Field>
              <Field label="Status"><Select value={editV.stored} onChange={(e) => setEditV({ ...editV, stored: Number(e.target.value) })}><option value={1}>Stored</option><option value={0}>Out</option></Select></Field>
            </div>
            <Field label="Nickname"><Input value={editV.nickname} onChange={(e) => setEditV({ ...editV, nickname: e.target.value })} placeholder="Custom name (optional)" /></Field>
            <Field label="Impounded" className="mb-0"><Select value={editV.impound} onChange={(e) => setEditV({ ...editV, impound: Number(e.target.value) })}><option value={0}>No</option><option value={1}>Yes</option></Select></Field>
            {formErr && <p className="mt-3 text-[12.5px] text-danger">{formErr}</p>}
          </>
        )}
      </Modal>

      {/* Add */}
      <Modal
        open={addOpen} onOpenChange={setAddOpen} title="Add Vehicle"
        footer={<><Button variant="ghost" onClick={() => setAddOpen(false)} disabled={addMut.isPending}>Cancel</Button><Button variant="primary" onClick={submitAdd} disabled={addMut.isPending}>{addMut.isPending ? 'Adding…' : 'Add Vehicle'}</Button></>}
      >
        <Field label="Plate"><Input value={addForm.plate} onChange={(e) => setAddForm({ ...addForm, plate: e.target.value.toUpperCase() })} className="uppercase mono" placeholder="ABC1234" /></Field>
        <Field label="Model Name"><Input value={addForm.model} onChange={(e) => setAddForm({ ...addForm, model: e.target.value })} placeholder="e.g. adder, sultan, police" /></Field>
        <Field label="Owner Identifier"><Input value={addForm.owner} onChange={(e) => setAddForm({ ...addForm, owner: e.target.value })} className="mono text-[12px]" placeholder="char1:abc123…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type" className="mb-0"><Select value={addForm.type} onChange={(e) => setAddForm({ ...addForm, type: e.target.value })}>{['car', 'bike', 'boat', 'heli', 'plane', 'trailer'].map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}</Select></Field>
          <Field label="Status" className="mb-0"><Select value={addForm.stored} onChange={(e) => setAddForm({ ...addForm, stored: Number(e.target.value) })}><option value={1}>Stored</option><option value={0}>Out</option></Select></Field>
        </div>
        {formErr && <p className="mt-3 text-[12.5px] text-danger">{formErr}</p>}
      </Modal>

      <ConfirmDialog
        open={!!delTarget} onOpenChange={(v) => !v && setDelTarget(null)} title="Delete Vehicle"
        message={delTarget ? `Permanently delete ${delTarget.plate}${delTarget.model ? ` (${prettyModel(delTarget.model)})` : ''}? This cannot be undone.` : ''}
        confirmLabel="Yes, delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delTarget.plate)}
      />

      {invVehicle && <VehicleInventoryModal vehicle={invVehicle} onClose={() => setInvVehicle(null)} canEdit={canEdit} />}
    </ListPage>
  )
}
