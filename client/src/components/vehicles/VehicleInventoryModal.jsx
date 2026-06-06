import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, X, ChevronRight } from 'lucide-react'
import api, { errMsg } from '../../lib/api.js'
import { useToast } from '../../providers/ToastProvider.jsx'
import { Modal, Tabs, Input, Button, Badge, Loading, EmptyState, ConfirmDialog, Field, Textarea } from '../ui/index.js'
import { formatItemName, isWeapon, calcWeight, durTone, itemKey } from '../../lib/items.js'
import { cn } from '../../lib/cn.js'

export function VehicleInventoryModal({ vehicle, onClose, canEdit }) {
  const qc = useQueryClient()
  const toast = useToast()
  const plate = vehicle.plate
  const [tab, setTab] = useState('trunk')
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(new Set())
  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState({ name: '', count: 1, slot: '', ammo: '', serial: '', metaRaw: '' })
  const [addErr, setAddErr] = useState('')
  const [removeTarget, setRemoveTarget] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['veh-inventory', plate],
    queryFn: () => api.get(`/vehicles/${encodeURIComponent(plate)}/inventory`).then((r) => r.data),
  })
  const inv = data || { trunk: [], glovebox: [] }
  const items = useMemo(() => {
    const list = inv[tab] || []
    const q = search.toLowerCase()
    return q ? list.filter((i) => i.name?.toLowerCase().includes(q)) : list
  }, [inv, tab, search])

  const addMut = useMutation({
    mutationFn: (payload) => api.post(`/vehicles/${encodeURIComponent(plate)}/inventory/${tab}/item`, payload),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['veh-inventory', plate] }); toast.success('Item added'); setAddOpen(false) },
    onError: (e) => setAddErr(errMsg(e, 'Failed to add item')),
  })
  const removeMut = useMutation({
    mutationFn: (slot) => api.delete(`/vehicles/${encodeURIComponent(plate)}/inventory/${tab}/slot/${slot}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['veh-inventory', plate] }); toast.success('Item removed'); setRemoveTarget(null) },
    onError: (e) => toast.error(errMsg(e, 'Failed to remove')),
  })

  const submitAdd = () => {
    setAddErr('')
    if (!addForm.name.trim()) return setAddErr('Item name is required')
    if (!addForm.count || addForm.count < 1) return setAddErr('Count must be at least 1')
    const metadata = {}
    if (addForm.ammo !== '') metadata.ammo = parseInt(addForm.ammo)
    if (addForm.serial.trim()) metadata.serial = addForm.serial.trim()
    if (addForm.metaRaw.trim()) {
      try { Object.assign(metadata, JSON.parse(addForm.metaRaw)) } catch { return setAddErr('Extra Metadata is not valid JSON') }
    }
    addMut.mutate({
      name: addForm.name.trim(), count: Number(addForm.count),
      slot: addForm.slot !== '' ? parseInt(addForm.slot) : undefined,
      metadata: Object.keys(metadata).length ? metadata : undefined,
    })
  }

  const toggle = (k) => setExpanded((prev) => { const s = new Set(prev); s.has(k) ? s.delete(k) : s.add(k); return s })

  return (
    <Modal open onOpenChange={(v) => !v && onClose()} title={<>Inventory · <span className="mono text-warning">{plate}</span></>} size="xl">
      <Tabs
        variant="segment"
        tabs={[{ key: 'trunk', label: 'Trunk', count: inv.trunk?.length || 0 }, { key: 'glovebox', label: 'Glovebox', count: inv.glovebox?.length || 0 }]}
        value={tab} onChange={(t) => { setTab(t); setExpanded(new Set()) }}
        className="mb-4"
      />

      {isLoading ? (
        <Loading />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 mb-3">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search items…" className="max-w-[220px]" />
            <div className="flex items-center gap-3 text-[12px] text-ink-3">
              <span className="tnum">{items.length} item{items.length !== 1 ? 's' : ''}</span>
              {canEdit && <Button size="sm" variant="primary" onClick={() => { setAddForm({ name: '', count: 1, slot: '', ammo: '', serial: '', metaRaw: '' }); setAddErr(''); setAddOpen(true) }}><Plus className="size-3.5" /> Add Item</Button>}
            </div>
          </div>

          {!items.length ? (
            <EmptyState title={search ? 'No items match' : `Empty ${tab}`} />
          ) : (
            <div className="rounded-xl border border-line overflow-hidden max-h-[380px] overflow-y-auto">
              {items.map((item) => {
                const k = itemKey(item)
                const open = expanded.has(k)
                return (
                  <div key={k} className="border-b border-line/70 last:border-0">
                    <button onClick={() => toggle(item)} className={cn('w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-hover transition-colors', open && 'bg-hover')}>
                      <ChevronRight className={cn('size-3.5 text-ink-3 shrink-0 transition-transform', open && 'rotate-90')} />
                      <span className="w-8 text-center text-[11px] text-ink-3 mono shrink-0">{item.slot ?? '—'}</span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-[13px] font-semibold truncate', isWeapon(item) ? 'text-warning' : 'text-ink')}>{formatItemName(item.name)}</span>
                        <span className="block text-[10.5px] text-ink-3 mono truncate">{item.name}</span>
                      </span>
                      <span className="shrink-0 text-[12px] font-bold tnum rounded-full bg-hover border border-line px-2 py-0.5">×{item.count}</span>
                      <span className="shrink-0 w-16 text-right text-[12px] text-ink-3">{calcWeight(item)}</span>
                      <ItemTags item={item} />
                      {canEdit && (
                        <span onClick={(e) => { e.stopPropagation(); setRemoveTarget(item) }} className="shrink-0 grid place-items-center size-6 rounded-md text-ink-3 hover:bg-danger-soft hover:text-danger" title="Remove">
                          <X className="size-4" />
                        </span>
                      )}
                    </button>
                    {open && <ItemDetail item={item} />}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Add item */}
      <Modal open={addOpen} onOpenChange={setAddOpen} title={`Add Item to ${tab === 'trunk' ? 'Trunk' : 'Glovebox'}`}
        footer={<><Button variant="ghost" onClick={() => setAddOpen(false)} disabled={addMut.isPending}>Cancel</Button><Button variant="primary" onClick={submitAdd} disabled={addMut.isPending}>{addMut.isPending ? 'Adding…' : 'Add Item'}</Button></>}>
        <Field label="Item Name"><Input value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} placeholder="e.g. weapon_pistol or bread" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Count"><Input type="number" min="1" value={addForm.count} onChange={(e) => setAddForm({ ...addForm, count: e.target.value })} /></Field>
          <Field label="Slot # (optional)"><Input type="number" min="1" value={addForm.slot} onChange={(e) => setAddForm({ ...addForm, slot: e.target.value })} placeholder="auto" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ammo (weapons)"><Input type="number" min="0" value={addForm.ammo} onChange={(e) => setAddForm({ ...addForm, ammo: e.target.value })} /></Field>
          <Field label="Serial # (weapons)"><Input value={addForm.serial} onChange={(e) => setAddForm({ ...addForm, serial: e.target.value })} /></Field>
        </div>
        <Field label="Extra Metadata (JSON, optional)" className="mb-0"><Textarea rows={2} className="mono text-[12px]" value={addForm.metaRaw} onChange={(e) => setAddForm({ ...addForm, metaRaw: e.target.value })} placeholder='{"quality": 100}' /></Field>
        {addErr && <p className="mt-3 text-[12.5px] text-danger">{addErr}</p>}
      </Modal>

      <ConfirmDialog open={!!removeTarget} onOpenChange={(v) => !v && setRemoveTarget(null)} title="Remove Item"
        message={removeTarget ? `Remove ${formatItemName(removeTarget.name)} ×${removeTarget.count} from slot ${removeTarget.slot}?` : ''}
        confirmLabel="Yes, remove" busy={removeMut.isPending} onConfirm={() => removeMut.mutate(removeTarget.slot)} />
    </Modal>
  )
}

function ItemTags({ item }) {
  const m = item.metadata
  if (!m) return null
  return (
    <span className="hidden md:flex items-center gap-1 shrink-0 max-w-[180px] overflow-hidden">
      {m.ammo !== undefined && <Badge tone="warning">{m.ammo} ammo</Badge>}
      {m.durability !== undefined && <Badge tone={durTone(m.durability)}>{Math.round(m.durability)}%</Badge>}
      {m.components?.length > 0 && <Badge tone="purple">{m.components.length} mod{m.components.length !== 1 ? 's' : ''}</Badge>}
    </span>
  )
}

function ItemDetail({ item }) {
  const m = item.metadata || {}
  const fields = []
  if (m.ammo !== undefined) fields.push(['Ammo', `${m.ammo} rounds`])
  if (m.serial) fields.push(['Serial', m.serial])
  if (m.durability !== undefined) fields.push(['Durability', `${Number(m.durability).toFixed(1)}%`])
  if (m.quality !== undefined) fields.push(['Quality', `${Number(m.quality).toFixed(1)}%`])
  Object.entries(m).filter(([k]) => !['ammo', 'serial', 'durability', 'quality', 'components'].includes(k))
    .forEach(([k, v]) => fields.push([k, typeof v === 'object' ? JSON.stringify(v) : String(v)]))

  if (!fields.length && !m.components?.length) return <div className="px-10 py-3 text-[12px] text-ink-3 bg-black/10">No additional metadata.</div>
  return (
    <div className="px-10 py-3 bg-black/10 flex flex-wrap gap-x-8 gap-y-3">
      {fields.map(([k, v]) => (
        <div key={k} className="min-w-[80px]">
          <div className="text-[10px] font-bold uppercase tracking-wide text-ink-3">{k}</div>
          <div className="text-[12.5px] font-semibold text-ink mono break-all">{v}</div>
        </div>
      ))}
      {m.components?.length > 0 && (
        <div className="min-w-[200px]">
          <div className="text-[10px] font-bold uppercase tracking-wide text-ink-3 mb-1">Components</div>
          <div className="flex flex-wrap gap-1.5">{m.components.map((c) => <Badge key={c} tone="purple">{formatItemName(c.replace(/^COMPONENT_/, ''))}</Badge>)}</div>
        </div>
      )}
    </div>
  )
}
