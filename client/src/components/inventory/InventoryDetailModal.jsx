import { useEffect, useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import api, { errMsg } from '../../lib/api.js'
import { useToast } from '../../providers/ToastProvider.jsx'
import { Modal, Tabs, Button, Input, Textarea, Field, Loading, EmptyState, Badge, ConfirmDialog } from '../ui/index.js'
import { formatItemName, isWeapon } from '../../lib/items.js'
import { cn } from '../../lib/cn.js'

const blankItem = { name: '', count: 1, slot: '', weight: '', metadataRaw: '' }

export function InventoryDetailModal({ inv, canEdit, onClose, onSaved }) {
  const toast = useToast()
  const [tab, setTab] = useState('items')
  const [items, setItems] = useState([])
  const [jsonRaw, setJsonRaw] = useState('')
  const [jsonError, setJsonError] = useState('')
  const [itemModal, setItemModal] = useState(null) // {mode:'add'|'edit', idx}
  const [form, setForm] = useState(blankItem)
  const [formErr, setFormErr] = useState('')
  const [removeIdx, setRemoveIdx] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['inv-items', inv.owner, inv.name],
    queryFn: () => api.get('/inventory/items', { params: { owner: inv.owner, name: inv.name } }).then((r) => r.data),
  })
  useEffect(() => { if (Array.isArray(data)) setItems(data) }, [data])

  const saveMut = useMutation({
    mutationFn: (list) => api.put('/inventory/items', { owner: inv.owner, name: inv.name, items: list }),
    onSuccess: () => { onSaved?.(); toast.success('Inventory saved'); onClose() },
    onError: (e) => toast.error(errMsg(e)),
  })

  const switchJson = (t) => {
    if (t === 'json') { setJsonRaw(JSON.stringify(items, null, 2)); setJsonError('') }
    setTab(t)
  }
  const onJson = (v) => {
    setJsonRaw(v)
    try { const p = JSON.parse(v); if (!Array.isArray(p)) throw new Error('must be an array'); setJsonError('') }
    catch (e) { setJsonError('Invalid JSON: ' + e.message) }
  }

  const openAdd = () => { setForm(blankItem); setFormErr(''); setItemModal({ mode: 'add' }) }
  const openEdit = (idx) => {
    const it = items[idx]
    setForm({ name: it.name || '', count: it.count ?? 1, slot: it.slot ?? idx + 1, weight: it.weight ?? '', metadataRaw: it.metadata ? JSON.stringify(it.metadata, null, 2) : '' })
    setFormErr(''); setItemModal({ mode: 'edit', idx })
  }
  const submitItem = () => {
    setFormErr('')
    if (!form.name.trim()) return setFormErr('Item name is required')
    if (!form.count || form.count < 1) return setFormErr('Count must be at least 1')
    let metadata
    if (String(form.metadataRaw).trim()) {
      try { metadata = JSON.parse(form.metadataRaw) } catch { return setFormErr('Metadata is not valid JSON') }
    }
    const slots = items.map((i) => i.slot || 0)
    const built = { name: form.name.trim(), count: Number(form.count), slot: form.slot !== '' ? Number(form.slot) : (slots.length ? Math.max(...slots) + 1 : 1) }
    if (form.weight !== '' && form.weight != null) built.weight = parseFloat(form.weight)
    if (metadata) built.metadata = metadata
    setItems((prev) => itemModal.mode === 'add' ? [...prev, built] : prev.map((it, i) => i === itemModal.idx ? built : it))
    setItemModal(null)
  }

  const metaPreview = (it) => { if (!it.metadata || !Object.keys(it.metadata).length) return null; const s = JSON.stringify(it.metadata); return s.length > 50 ? s.slice(0, 48) + '…' : s }

  return (
    <Modal open onOpenChange={(v) => !v && onClose()} size="xl" title={
      <span className="flex items-center gap-2 flex-wrap">
        <Badge tone={/^char\d+:/.test(inv.owner) ? 'purple' : 'neutral'}>{/^char\d+:/.test(inv.owner) ? 'player' : 'stash'}</Badge>
        {inv.player_name && <span className="text-ink">{inv.player_name}</span>}
        <span className="mono text-[12px] text-ink-3 font-normal">{inv.name}</span>
      </span>}
      footer={canEdit && (
        tab === 'items'
          ? <><Button variant="ghost" onClick={onClose}>Close</Button><Button variant="primary" disabled={saveMut.isPending} onClick={() => saveMut.mutate(items)}>{saveMut.isPending ? 'Saving…' : 'Save Changes'}</Button></>
          : <><Button variant="ghost" onClick={onClose}>Close</Button><Button variant="primary" disabled={saveMut.isPending || !!jsonError} onClick={() => { try { saveMut.mutate(JSON.parse(jsonRaw)) } catch { setJsonError('Invalid JSON') } }}>{saveMut.isPending ? 'Saving…' : 'Save JSON'}</Button></>
      )}
    >
      <Tabs variant="segment" tabs={[{ key: 'items', label: 'Items', count: items.length }, { key: 'json', label: 'JSON' }]} value={tab} onChange={switchJson} className="mb-4" />

      {isLoading ? <Loading /> : tab === 'items' ? (
        <>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[12px] text-ink-3 tnum">{items.length} item{items.length !== 1 ? 's' : ''}</span>
            {canEdit && <Button size="sm" variant="primary" onClick={openAdd}><Plus className="size-3.5" /> Add Item</Button>}
          </div>
          {!items.length ? <EmptyState title="This inventory is empty" /> : (
            <div className="rounded-xl border border-line overflow-hidden max-h-[380px] overflow-y-auto">
              <table className="w-full text-[13px]">
                <thead><tr className="text-[10.5px] uppercase tracking-wide text-ink-3">
                  <th className="text-center px-3 py-2 w-12">Slot</th><th className="text-left px-3 py-2">Item</th>
                  <th className="text-right px-3 py-2 w-16">Count</th><th className="text-right px-3 py-2 w-20">Weight</th>
                  <th className="text-left px-3 py-2">Metadata</th><th className="w-24" />
                </tr></thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={idx} className="border-t border-line/70">
                      <td className="text-center px-3 py-2 text-ink-3 mono text-[11px]">{it.slot ?? idx + 1}</td>
                      <td className="px-3 py-2"><div className={cn('font-semibold', isWeapon(it.name) ? 'text-warning' : 'text-ink')}>{formatItemName(it.name)}</div><div className="text-[10.5px] text-ink-3 mono">{it.name}</div></td>
                      <td className="text-right px-3 py-2 mono">{it.count ?? 1}</td>
                      <td className="text-right px-3 py-2 mono text-ink-3">{it.weight != null ? Number(it.weight).toFixed(2) : '—'}</td>
                      <td className="px-3 py-2 max-w-[180px]">{metaPreview(it) ? <span className="text-[11px] mono text-ink-2 truncate inline-block max-w-[170px]" title={JSON.stringify(it.metadata, null, 2)}>{metaPreview(it)}</span> : <span className="text-ink-3">—</span>}</td>
                      <td className="px-3 py-2">{canEdit && (
                        <div className="flex gap-1 justify-end">
                          <button className="text-[12px] text-accent hover:underline" onClick={() => openEdit(idx)}>Edit</button>
                          <button className="grid place-items-center size-6 rounded-md text-ink-3 hover:bg-danger-soft hover:text-danger" onClick={() => setRemoveIdx(idx)}><X className="size-4" /></button>
                        </div>
                      )}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-3 mb-2 text-[12px]"><span className="text-ink-3">{(() => { try { return JSON.parse(jsonRaw).length } catch { return 0 } })()} items</span>{jsonError && <span className="text-danger font-semibold">{jsonError}</span>}</div>
          <Textarea spellCheck={false} value={jsonRaw} onChange={(e) => onJson(e.target.value)} className={cn('mono text-[12px] min-h-[340px] leading-relaxed', jsonError && 'border-danger')} />
        </>
      )}

      {/* Add / Edit item */}
      <Modal open={!!itemModal} onOpenChange={(v) => !v && setItemModal(null)} title={itemModal?.mode === 'add' ? 'Add Item' : 'Edit Item'}
        footer={<><Button variant="ghost" onClick={() => setItemModal(null)}>Cancel</Button><Button variant="primary" onClick={submitItem}>{itemModal?.mode === 'add' ? 'Add Item' : 'Save Item'}</Button></>}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Item Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. bread, weapon_pistol" /></Field>
          <Field label="Count"><Input type="number" min="1" value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} /></Field>
          <Field label="Slot"><Input type="number" min="1" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value })} placeholder="auto" /></Field>
          <Field label="Weight"><Input type="number" min="0" step="0.01" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} placeholder="0" /></Field>
        </div>
        <Field label="Metadata (raw JSON)" className="mb-0"><Textarea rows={3} className="mono text-[12px]" value={form.metadataRaw} onChange={(e) => setForm({ ...form, metadataRaw: e.target.value })} placeholder="{}" /></Field>
        {formErr && <p className="mt-3 text-[12.5px] text-danger">{formErr}</p>}
      </Modal>

      <ConfirmDialog open={removeIdx !== null} onOpenChange={(v) => !v && setRemoveIdx(null)} title="Remove Item"
        message={removeIdx !== null && items[removeIdx] ? `Remove ${formatItemName(items[removeIdx].name)} ×${items[removeIdx].count ?? 1}? (applies on Save)` : ''}
        confirmLabel="Remove" onConfirm={() => { setItems((prev) => prev.filter((_, i) => i !== removeIdx)); setRemoveIdx(null) }} />
    </Modal>
  )
}
