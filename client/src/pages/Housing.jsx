import { Fragment, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Pencil, Trash2, Home, ChevronRight, X } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money, dateTime, titleCase } from '../lib/format.js'
import {
  PageHeader, Card, SearchInput, FilterChips, RowActions, IconButton, Button, Badge,
  Pagination, Modal, ConfirmDialog, Field, Input, Select, Loading, EmptyState,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const SKIP = new Set(['player_identifier', 'suburb'])
const OWNER_COLS = new Set(['owner', 'identifier', 'citizenid'])
const EXPAND_ONLY = new Set(['coords', 'spawn', 'door_data', 'garage_data', 'furniture', 'data', 'metadata', 'extra'])
const COUNT_COLS = new Set(['key_holders', 'houseKeys'])
const ID_COLS = new Set(['id', 'houseId'])
const PRICE_COLS = new Set(['price', 'value', 'cost', 'sale_price'])
const DATE_COLS = new Set(['lastEntry', 'purchased_on', 'lastupdate', 'lastupdated', 'last_entry'])
const PRIORITY = ['houseId', 'id', 'address', 'name', 'label', 'for_sale', 'sale_price', 'locked', 'shell_model', 'lastEntry', 'purchased_on', 'houseKeys', 'key_holders', 'street', 'price', 'owned', 'house_status', 'property_status', 'status']
const COL_LABELS = { player_name: 'Owner', houseId: 'ID', for_sale: 'Sale', sale_price: 'Price', shell_model: 'Shell', lastEntry: 'Last Entry' }
const colLabel = (c) => COL_LABELS[c] || titleCase(c)

export default function Housing() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('housing.edit')
  const canDelete = can('housing.delete')
  const [params] = useSearchParams()

  const [search, setSearch] = useState(params.get('search') || '')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const [expanded, setExpanded] = useState(null)
  const debSearch = useDebounce(search, 350)
  useEffect(() => { setPage(1) }, [debSearch, filter, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['houses', { search: debSearch, filter, page, limit }],
    queryFn: () => api.get('/houses', { params: { search: debSearch, filter, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const houses = data?.houses || []
  const total = data?.total || 0
  const ownerCol = data?.ownerCol

  const cols = useMemo(() => {
    if (!houses.length) return []
    const keys = Object.keys(houses[0]).filter((k) => !SKIP.has(k))
    const out = []
    if (ownerCol) out.push(keys.includes('player_name') ? 'player_name' : ownerCol)
    PRIORITY.forEach((p) => { if (keys.includes(p) && !OWNER_COLS.has(p) && !out.includes(p)) out.push(p) })
    keys.forEach((k) => { if (!out.includes(k) && !OWNER_COLS.has(k) && k !== 'player_name' && !EXPAND_ONLY.has(k)) out.push(k) })
    return out.filter((c) => !EXPAND_ONLY.has(c)).slice(0, 7)
  }, [houses, ownerCol])
  const expandKeys = useMemo(() => houses.length ? Object.keys(houses[0]).filter((k) => EXPAND_ONLY.has(k) || (k.endsWith('_data'))) : [], [houses])

  const [editH, setEditH] = useState(null)
  const [form, setForm] = useState({})
  const [newKey, setNewKey] = useState('')
  const [delH, setDelH] = useState(null)

  const saveMut = useMutation({
    mutationFn: ({ id, body }) => api.put(`/houses/${encodeURIComponent(id)}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['houses'] }); toast.success('Property updated'); setEditH(null) },
    onError: (e) => toast.error(errMsg(e)),
  })
  const delMut = useMutation({
    mutationFn: (id) => api.delete(`/houses/${encodeURIComponent(id)}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['houses'] }); toast.success('Property deleted'); setDelH(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const openEdit = (h) => {
    let keys = h.houseKeys
    if (typeof keys === 'string') { try { keys = JSON.parse(keys) } catch { keys = [] } }
    setForm({ player_name: h.player_name || '', player_identifier: h.player_identifier || h.owner || '', locked: h.locked ?? 0, for_sale: h.for_sale ?? 0, sale_price: h.sale_price ?? 0, houseKeys: Array.isArray(keys) ? keys : [] })
    setNewKey(''); setEditH(h)
  }

  const renderCell = (h, col) => {
    const v = h[col]
    if (col === 'player_name' || col === ownerCol) {
      return h.player_name
        ? <button className="font-semibold text-ink hover:text-accent hover:underline" onClick={(e) => { e.stopPropagation(); (h.player_identifier || h.owner) && navigate(`/players/${encodeURIComponent(h.player_identifier || h.owner)}`) }}>{h.player_name}</button>
        : <span className="text-[11px] text-ink-3 mono truncate inline-block max-w-[200px]">{v || '—'}</span>
    }
    if (col === 'locked') return v ? <Badge tone="danger">Locked</Badge> : <Badge tone="neutral">Unlocked</Badge>
    if (col === 'for_sale') return v ? <Badge tone="warning">For Sale</Badge> : <span className="text-ink-3">Private</span>
    if (PRICE_COLS.has(col)) return <span className="tnum">{money(v)}</span>
    if (DATE_COLS.has(col)) return <span className="text-ink-3 text-[12px]">{v ? dateTime(v) : '—'}</span>
    if (COUNT_COLS.has(col)) { let a = v; if (typeof a === 'string') { try { a = JSON.parse(a) } catch { a = [] } } return <Badge tone="neutral">{Array.isArray(a) ? a.length : 0} keys</Badge> }
    if (ID_COLS.has(col)) return <span className="mono text-[12px] text-ink-2">{v}</span>
    return <span className="text-ink-2 truncate inline-block max-w-[220px]">{v == null || v === '' ? '—' : String(v)}</span>
  }

  const chips = [
    { key: 'all', label: 'All', count: data?.allCount ?? total },
    { key: 'for_sale', label: 'For Sale', dot: 'bg-warning', count: data?.forSaleCount },
    { key: 'locked', label: 'Locked', dot: 'bg-danger', count: data?.lockedCount },
  ]

  return (
    <div>
      <PageHeader title="Housing" subtitle={`${total.toLocaleString()} properties`} />
      <div className="flex items-center gap-3 mb-3"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by owner or property…" /></div>
      <FilterChips chips={chips} value={filter} onChange={setFilter} className="mb-4" />

      <Card className="overflow-hidden p-0">
        {isLoading ? <Loading /> : isError ? <EmptyState icon={Home} title="Failed to load" /> : !houses.length ? <EmptyState icon={Home} title="No properties found" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead><tr>
                <th className="w-8" />
                {cols.map((c) => <th key={c} className="text-left font-bold uppercase tracking-wide text-[10.5px] text-ink-3 px-3.5 py-2.5 border-b border-line whitespace-nowrap">{colLabel(c)}</th>)}
                <th className="w-20 border-b border-line" />
              </tr></thead>
              <tbody>
                {houses.map((h, i) => {
                  const open = expanded === (h.houseId ?? i)
                  return (
                    <Fragment key={h.houseId ?? i}>
                      <tr className="border-b border-line/70 hover:bg-hover transition-colors">
                        <td className="px-2 text-center">{expandKeys.length > 0 && <button onClick={() => setExpanded(open ? null : (h.houseId ?? i))}><ChevronRight className={cn('size-3.5 text-ink-3 transition-transform', open && 'rotate-90')} /></button>}</td>
                        {cols.map((c) => <td key={c} className="px-3.5 py-2.5 align-middle">{renderCell(h, c)}</td>)}
                        <td className="px-3.5 py-2.5">
                          {(canEdit || canDelete) && (
                            <RowActions>
                              {canEdit && <IconButton size="sm" onClick={() => openEdit(h)} aria-label="Edit"><Pencil className="size-4" /></IconButton>}
                              {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelH(h)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
                            </RowActions>
                          )}
                        </td>
                      </tr>
                      {open && (
                        <tr className="bg-black/10"><td colSpan={cols.length + 2} className="px-10 py-3">
                          <div className="flex flex-wrap gap-x-8 gap-y-2">
                            {expandKeys.map((k) => (
                              <div key={k} className="min-w-[120px]"><div className="text-[10px] font-bold uppercase tracking-wide text-ink-3">{colLabel(k)}</div><div className="text-[12px] mono text-ink-2 break-all max-w-[320px]">{typeof h[k] === 'object' ? JSON.stringify(h[k]) : String(h[k] ?? '—')}</div></div>
                            ))}
                          </div>
                        </td></tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      <Modal open={!!editH} onOpenChange={(v) => !v && setEditH(null)} title="Edit Property" description={editH?.houseId}
        footer={<><Button variant="ghost" onClick={() => setEditH(null)} disabled={saveMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => saveMut.mutate({ id: editH.houseId, body: { ...form, sale_price: Number(form.sale_price) || 0, locked: Number(form.locked), for_sale: Number(form.for_sale) } })} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save Changes'}</Button></>}>
        {editH && (
          <>
            <Field label="Owner Name"><Input value={form.player_name} onChange={(e) => setForm({ ...form, player_name: e.target.value })} placeholder="Jordan Hemsworth" /></Field>
            <Field label="Owner Identifier"><Input className="mono text-[12px]" value={form.player_identifier} onChange={(e) => setForm({ ...form, player_identifier: e.target.value })} placeholder="char1:abc123…" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Locked"><Select value={form.locked} onChange={(e) => setForm({ ...form, locked: e.target.value })}><option value={0}>Unlocked</option><option value={1}>Locked</option></Select></Field>
              <Field label="For Sale"><Select value={form.for_sale} onChange={(e) => setForm({ ...form, for_sale: e.target.value })}><option value={0}>Private</option><option value={1}>For Sale</option></Select></Field>
            </div>
            <Field label="Sale Price"><Input type="number" min="0" value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} /></Field>
            <Field label="Key Holders" className="mb-0">
              <div className="rounded-xl border border-line p-2.5">
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {form.houseKeys?.length ? form.houseKeys.map((k, i) => (
                    <span key={i} className="inline-flex items-center gap-1 rounded-full bg-hover border border-line px-2 py-0.5 text-[11px] mono">{k}<button onClick={() => setForm({ ...form, houseKeys: form.houseKeys.filter((_, x) => x !== i) })} className="text-ink-3 hover:text-danger"><X className="size-3" /></button></span>
                  )) : <span className="text-[12px] text-ink-3">No key holders</span>}
                </div>
                <div className="flex gap-2">
                  <Input className="mono text-[12px]" value={newKey} onChange={(e) => setNewKey(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (newKey.trim() && !form.houseKeys.includes(newKey.trim())) { setForm({ ...form, houseKeys: [...form.houseKeys, newKey.trim()] }); setNewKey('') } } }} placeholder="char1:abc123… then Enter" />
                  <Button variant="secondary" onClick={() => { if (newKey.trim() && !form.houseKeys.includes(newKey.trim())) { setForm({ ...form, houseKeys: [...form.houseKeys, newKey.trim()] }); setNewKey('') } }}>Add</Button>
                </div>
              </div>
            </Field>
          </>
        )}
      </Modal>

      <ConfirmDialog open={!!delH} onOpenChange={(v) => !v && setDelH(null)} title="Delete Property" message={delH ? `Delete property ${delH.address || delH.houseId}? This cannot be undone.` : ''} confirmLabel="Yes, delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delH.houseId)} />
    </div>
  )
}
