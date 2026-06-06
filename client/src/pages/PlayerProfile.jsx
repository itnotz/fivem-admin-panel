import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, Copy, Ban, Trash2, Pencil, Check, X, Star, Plus,
  User, Package, Car, Smartphone, Home, Flag, Receipt, ScrollText, Fingerprint,
  Wallet, Clock, Users, Activity, Calendar, Ruler, Phone, MapPin, Briefcase,
  Landmark, Coins, Skull, ShieldCheck, CircleUser, Award, Banknote,
} from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money, num, dateTime, dateOnly, relativeTime, initials, titleCase } from '../lib/format.js'
import { formatItemName, isWeapon, calcWeight } from '../lib/items.js'
import {
  Card, CardHeader, CardBody, Button, IconButton, Badge, Avatar, Tabs, DataTable,
  RowActions, Loading, ErrorState, EmptyState, Input, Field, Modal, ConfirmDialog, Tooltip, IconTile,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const enc = encodeURIComponent

export default function PlayerProfile() {
  const { identifier } = useParams()
  const id = decodeURIComponent(identifier)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { canEdit, canDelete } = usePermissions()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'general'
  const setTab = (t) => setParams({ tab: t }, { replace: true })

  const pq = useQuery({ queryKey: ['player', id], queryFn: () => api.get(`/players/${enc(id)}`).then((r) => r.data) })
  const summary = useQuery({ queryKey: ['player', id, 'summary'], queryFn: () => api.get(`/players/${enc(id)}/summary`).then((r) => r.data) })
  const vehicles = useQuery({ queryKey: ['player', id, 'vehicles'], queryFn: () => api.get(`/players/${enc(id)}/vehicles`).then((r) => r.data), enabled: tab === 'vehicles' })
  const houses = useQuery({ queryKey: ['player', id, 'houses'], queryFn: () => api.get(`/players/${enc(id)}/houses`).then((r) => r.data), enabled: tab === 'houses' })
  const phones = useQuery({ queryKey: ['player', id, 'phones'], queryFn: () => api.get(`/players/${enc(id)}/phones`).then((r) => r.data), enabled: tab === 'phones' })
  const txns = useQuery({ queryKey: ['player', id, 'transactions'], queryFn: () => api.get(`/players/${enc(id)}/transactions`).then((r) => r.data), enabled: tab === 'transactions' })
  const audit = useQuery({ queryKey: ['player', id, 'auditlog'], queryFn: () => api.get(`/players/${enc(id)}/auditlog`).then((r) => r.data), enabled: tab === 'auditlog' })
  const idents = useQuery({ queryKey: ['player', id, 'identifiers'], queryFn: () => api.get(`/players/${enc(id)}/identifiers`).then((r) => r.data), enabled: tab === 'identifiers' })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['player', id] })
  const copy = (text) => { navigator.clipboard?.writeText(text); toast.success('Copied to clipboard') }

  const [delOpen, setDelOpen] = useState(false)
  const disableMut = useMutation({ mutationFn: () => api.put(`/players/${enc(id)}/disable`), onSuccess: () => { invalidate(); toast.success('Toggled disabled state') }, onError: (e) => toast.error(errMsg(e)) })
  const deleteMut = useMutation({ mutationFn: () => api.delete(`/players/${enc(id)}`), onSuccess: () => { toast.success('Character deleted'); navigate('/players') }, onError: (e) => toast.error(errMsg(e)) })

  if (pq.isLoading) return <Loading label="Loading character" />
  if (pq.isError) return <ErrorState message={errMsg(pq.error, 'Character not found')} onRetry={pq.refetch} />
  const p = pq.data
  const fullName = `${p.firstname || ''} ${p.lastname || ''}`.trim() || 'Unknown'
  const accounts = p.accounts || {}
  const netWorth = Object.values(accounts).reduce((a, v) => a + (Number(v) || 0), 0)
  const flags = p.flaggedRecords || []
  const activeFlags = flags.filter((f) => Number(f.flagged) > 0)
  const sm = summary.data || {}

  const tabs = [
    { key: 'general', label: 'General', icon: User },
    { key: 'inventory', label: 'Inventory', icon: Package, count: (p.inventory || []).length },
    { key: 'vehicles', label: 'Vehicles', icon: Car, count: sm.vehicleCount },
    { key: 'phones', label: 'Phones', icon: Smartphone },
    { key: 'houses', label: 'Houses', icon: Home, count: sm.propertyCount },
    { key: 'flags', label: 'Flags', icon: Flag, count: flags.length },
    { key: 'transactions', label: 'Transactions', icon: Receipt },
    { key: 'auditlog', label: 'Audit Log', icon: ScrollText },
    { key: 'identifiers', label: 'Identifiers', icon: Fingerprint },
  ]

  return (
    <div>
      <button onClick={() => navigate('/players')} className="inline-flex items-center gap-1.5 text-[13px] text-ink-3 hover:text-ink mb-4 transition-colors">
        <ArrowLeft className="size-4" /> Back to Characters
      </button>

      {activeFlags.length > 0 && (
        <div className="rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 mb-4 flex items-center gap-3">
          <Flag className="size-4 text-danger shrink-0" />
          <span className="text-[13px] text-danger font-medium">
            This character has {activeFlags.length} active flag{activeFlags.length !== 1 ? 's' : ''}: {activeFlags.map((f) => f.reason?.split('|')[0]).join(', ')}
          </span>
        </div>
      )}

      {/* Header */}
      <Card className="relative overflow-hidden p-5 mb-5">
        <span aria-hidden className="pointer-events-none absolute -top-20 -left-12 size-56 rounded-full blur-3xl opacity-[0.16]" style={{ background: 'var(--accent)' }} />
        <span aria-hidden className="pointer-events-none absolute -top-16 right-10 size-48 rounded-full blur-3xl opacity-[0.08]" style={{ background: 'var(--purple)' }} />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="rounded-full p-0.5 ring-2 ring-[var(--accent-ring)] shrink-0">
            <Avatar name={fullName} src={p.photoId || undefined} size="xl" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-[20px] font-bold tracking-tight text-ink">{fullName}</h1>
              {activeFlags.length > 0 && <Badge tone="danger" dot>Flagged</Badge>}
              {p.disabled ? <Badge tone="neutral">Disabled</Badge> : <Badge tone="success" dot>Active</Badge>}
            </div>
            <button onClick={() => copy(id)} className="group inline-flex items-center gap-1.5 text-[12px] text-ink-3 mono mt-1 hover:text-ink">
              {id} <Copy className="size-3 opacity-0 group-hover:opacity-100" />
            </button>
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <Badge tone="accent"><Briefcase className="size-3" />{titleCase(p.job || 'unemployed')} · Grade {p.job_grade ?? 0}</Badge>
              {(p.group || p.group_name) && <Badge tone="purple"><Users className="size-3" />{titleCase(p.group || p.group_name)}</Badge>}
              {(p.address || p.last_property) && <Badge tone="neutral"><MapPin className="size-3" />{p.address || p.last_property}</Badge>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Tooltip label="Copy identifier"><IconButton onClick={() => copy(id)}><Copy className="size-4" /></IconButton></Tooltip>
            {canEdit && <Tooltip label={p.disabled ? 'Enable' : 'Disable'}><IconButton onClick={() => disableMut.mutate()}><Ban className="size-4" /></IconButton></Tooltip>}
            {canDelete && <Tooltip label="Delete character"><IconButton variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelOpen(true)}><Trash2 className="size-4" /></IconButton></Tooltip>}
          </div>
        </div>
      </Card>

      {/* Status strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        <StatTile icon={p.disabled ? Ban : activeFlags.length ? Flag : ShieldCheck} label="Status"
          value={p.disabled ? 'Disabled' : activeFlags.length ? 'Flagged' : 'Active'}
          tone={p.disabled ? 'neutral' : activeFlags.length ? 'danger' : 'success'} valueClass={p.disabled ? 'text-ink' : activeFlags.length ? 'text-danger' : 'text-success'} />
        <StatTile icon={Wallet} label="Net Worth" value={money(netWorth)} tone="success" valueClass="text-success tnum" />
        <StatTile icon={Clock} label="Last Seen" value={relativeTime(p.last_seen)} tone="accent" />
        <StatTile icon={Users} label="Linked Chars" value={sm.siblingCount ?? '—'} tone="purple" />
        <StatTile icon={Package} label="Inventory" value={num((p.inventory || []).length)} tone="warning" />
        <StatTile icon={Flag} label="Flags" value={num(flags.length)} tone={activeFlags.length ? 'danger' : 'neutral'} valueClass={activeFlags.length ? 'text-danger tnum' : 'text-ink tnum'} />
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-5" />

      {tab === 'general' && <GeneralTab p={p} accounts={accounts} netWorth={netWorth} canEdit={canEdit} id={id} onSaved={invalidate} />}
      {tab === 'inventory' && <InventoryTab p={p} canEdit={canEdit} id={id} onSaved={invalidate} />}
      {tab === 'vehicles' && <VehiclesTab q={vehicles} canEdit={canEdit} canDelete={canDelete} id={id} onSaved={() => qc.invalidateQueries({ queryKey: ['player', id, 'vehicles'] })} navigate={navigate} />}
      {tab === 'phones' && <SimpleTable q={phones} columns={phoneCols} empty="No phones" />}
      {tab === 'houses' && <SimpleTable q={houses} columns={houseCols} empty="No properties" />}
      {tab === 'flags' && <FlagsTab flags={flags} canDelete={canDelete} onSaved={invalidate} />}
      {tab === 'transactions' && <TransactionsTab q={txns} canEdit={canEdit} id={id} onSaved={() => qc.invalidateQueries({ queryKey: ['player', id, 'transactions'] })} />}
      {tab === 'auditlog' && <AuditTab q={audit} />}
      {tab === 'identifiers' && <IdentifiersTab q={idents} copy={copy} playerIds={sm.playerIdentifiers} />}

      <ConfirmDialog open={delOpen} onOpenChange={setDelOpen} title="Delete Character"
        message={`Permanently delete ${fullName}? This removes all associated data and cannot be undone.`}
        confirmLabel="Delete forever" busy={deleteMut.isPending} onConfirm={() => deleteMut.mutate()} />
    </div>
  )
}

const WASH_VAR = { accent: '--accent', success: '--green', danger: '--red', warning: '--amber', purple: '--purple', pink: '--pink', neutral: null }
function StatTile({ icon, label, value, tone = 'accent', valueClass }) {
  const wash = WASH_VAR[tone]
  return (
    <div className="card rounded-2xl p-3.5 relative overflow-hidden group transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      {wash && <span aria-hidden className="pointer-events-none absolute -top-8 -right-8 size-24 rounded-full opacity-[0.12] blur-2xl transition-opacity duration-300 group-hover:opacity-20" style={{ background: `var(${wash})` }} />}
      <div className="relative flex items-center gap-2.5 mb-2.5">
        <IconTile icon={icon} tone={tone} size="sm" />
        <span className="text-[10.5px] font-bold uppercase tracking-wide text-ink-3 truncate">{label}</span>
      </div>
      <div className={cn('relative text-[18px] font-bold truncate leading-none', valueClass || 'text-ink')}>{value}</div>
    </div>
  )
}

/* ── General ── */
function GeneralTab({ p, accounts, netWorth, canEdit, id, onSaved }) {
  const toast = useToast()
  const [editChar, setEditChar] = useState(false)
  const [editMoney, setEditMoney] = useState(false)
  const [charForm, setCharForm] = useState({})
  const [moneyForm, setMoneyForm] = useState({})

  const saveChar = useMutation({
    mutationFn: (body) => api.put(`/players/${enc(id)}/character`, body),
    onSuccess: () => { onSaved(); toast.success('Character updated'); setEditChar(false) },
    onError: (e) => toast.error(errMsg(e)),
  })
  const saveMoney = useMutation({
    mutationFn: (body) => api.put(`/players/${enc(id)}/accounts`, { accounts: body }),
    onSuccess: () => { onSaved(); toast.success('Accounts updated'); setEditMoney(false) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const startChar = () => { setCharForm({ firstname: p.firstname, lastname: p.lastname, dateofbirth: p.dateofbirth || '', sex: p.sex || '', height: p.height || '', phone_number: p.phone_number || '', last_property: p.last_property || '' }); setEditChar(true) }
  const startMoney = () => { setMoneyForm({ ...accounts }); setEditMoney(true) }

  const charFields = [
    ['firstname', 'First Name', User], ['lastname', 'Last Name', User], ['dateofbirth', 'Date of Birth', Calendar],
    ['sex', 'Sex', CircleUser], ['height', 'Height', Ruler], ['phone_number', 'Phone', Phone], ['last_property', 'Last Property', Home],
  ]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card className="p-0">
        <CardHeader icon={User} title="Character Details" aside={canEdit && (editChar
          ? <div className="flex gap-1.5"><IconButton size="sm" onClick={() => saveChar.mutate(charForm)} aria-label="Save"><Check className="size-4 text-success" /></IconButton><IconButton size="sm" onClick={() => setEditChar(false)} aria-label="Cancel"><X className="size-4" /></IconButton></div>
          : <IconButton size="sm" onClick={startChar} aria-label="Edit"><Pencil className="size-4" /></IconButton>)} />
        <CardBody className="grid grid-cols-2 gap-3">
          {charFields.map(([k, label, Icon]) => (
            <div key={k} className="rounded-xl border border-line bg-surface/40 p-3 transition-colors hover:border-line-strong">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Icon className="size-3.5 text-accent shrink-0" />
                <span className="text-[10px] font-bold uppercase tracking-wide text-ink-3">{label}</span>
              </div>
              {editChar
                ? <Input value={charForm[k] ?? ''} onChange={(e) => setCharForm({ ...charForm, [k]: e.target.value })} className="h-8 text-[13px]" />
                : <div className="text-[13.5px] font-semibold text-ink truncate">{p[k] || '—'}</div>}
            </div>
          ))}
        </CardBody>
      </Card>

      <div className="flex flex-col gap-5">
        <Card className="p-0">
          <CardHeader icon={Wallet} tone="success" title="Money & Economy" aside={canEdit && (editMoney
            ? <div className="flex gap-1.5"><IconButton size="sm" onClick={() => saveMoney.mutate(Object.fromEntries(Object.entries(moneyForm).map(([k, v]) => [k, Number(v) || 0])))} aria-label="Save"><Check className="size-4 text-success" /></IconButton><IconButton size="sm" onClick={() => setEditMoney(false)} aria-label="Cancel"><X className="size-4" /></IconButton></div>
            : <IconButton size="sm" onClick={startMoney} aria-label="Edit"><Pencil className="size-4" /></IconButton>)} />
          <CardBody className="flex flex-col gap-2">
            {Object.entries(accounts).map(([k, v]) => {
              const a = accountMeta(k)
              return (
                <div key={k} className="flex items-center gap-3 rounded-xl px-2 py-1.5 -mx-1 hover:bg-hover transition-colors">
                  <IconTile icon={a.icon} tone={a.tone} size="sm" />
                  <span className="text-[13px] text-ink-2 capitalize flex-1">{k.replace(/_/g, ' ')}</span>
                  {editMoney
                    ? <Input type="number" value={moneyForm[k] ?? 0} onChange={(e) => setMoneyForm({ ...moneyForm, [k]: e.target.value })} className="h-8 w-36 text-right text-[13px]" />
                    : <span className="text-[13.5px] font-semibold text-ink tnum">{money(v)}</span>}
                </div>
              )
            })}
            <div className="h-px bg-line my-1" />
            <div className="flex items-center gap-3 rounded-xl px-2 py-1.5 -mx-1">
              <IconTile icon={Coins} tone="success" size="sm" />
              <span className="text-[13px] font-semibold text-ink flex-1">Net Worth</span>
              <span className="text-[16px] font-bold text-success tnum">{money(netWorth)}</span>
            </div>
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={Briefcase} title="Job & Group" />
          <CardBody className="flex flex-col gap-1">
            <Row icon={Briefcase} tone="accent" label="Job" value={titleCase(p.job || 'unemployed')} />
            <Row icon={Award} tone="warning" label="Grade" value={p.job_grade ?? 0} />
            <Row icon={Users} tone="purple" label="Group" value={titleCase(p.group || p.group_name || 'user')} />
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
const Row = ({ icon, tone = 'accent', label, value }) => (
  <div className="flex items-center gap-3 rounded-xl px-2 py-1.5 -mx-1 hover:bg-hover transition-colors">
    {icon && <IconTile icon={icon} tone={tone} size="sm" />}
    <span className="text-[13px] text-ink-2 flex-1">{label}</span>
    <span className="text-[13.5px] font-semibold text-ink">{value}</span>
  </div>
)

// Map an economy account key to a meaningful icon + colour.
function accountMeta(key) {
  const k = (key || '').toLowerCase()
  if (k.includes('bank')) return { icon: Landmark, tone: 'accent' }
  if (k.includes('black')) return { icon: Skull, tone: 'danger' }
  if (k.includes('crypto')) return { icon: Coins, tone: 'warning' }
  if (k.includes('money') || k.includes('cash')) return { icon: Banknote, tone: 'success' }
  return { icon: Coins, tone: 'neutral' }
}

/* ── Inventory ── */
function InventoryTab({ p, canEdit, id, onSaved }) {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [removeT, setRemoveT] = useState(null)
  const items = (p.inventory || []).filter((it) => !q || it.name?.toLowerCase().includes(q.toLowerCase()))
  const removeMut = useMutation({
    mutationFn: (slot) => api.delete(`/players/${enc(id)}/inventory/slot/${slot}`),
    onSuccess: () => { onSaved(); toast.success('Item removed'); setRemoveT(null) },
    onError: (e) => toast.error(errMsg(e)),
  })
  const cols = [
    { key: 'slot', header: 'Slot', width: 56, align: 'center', cellClass: 'text-ink-3 mono text-[11px]', render: (it) => it.slot ?? '—' },
    { key: 'name', header: 'Item', render: (it) => (<div><div className={cn('font-semibold', isWeapon(it) ? 'text-warning' : 'text-ink')}>{formatItemName(it.name)}</div><div className="text-[10.5px] text-ink-3 mono">{it.name}</div></div>) },
    { key: 'count', header: 'Qty', width: 70, render: (it) => <span className="rounded-full bg-hover border border-line px-2 py-0.5 text-[12px] font-bold tnum">×{it.count}</span> },
    { key: 'weight', header: 'Weight', width: 90, cellClass: 'text-ink-3 text-[12px]', render: (it) => calcWeight(it) },
    canEdit && { key: 'a', header: '', width: 56, align: 'right', render: (it) => <RowActions><IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setRemoveT(it)} aria-label="Remove"><Trash2 className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)
  return (
    <Card className="p-0 overflow-hidden">
      <div className="p-3 border-b border-line"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items…" className="max-w-[260px]" /></div>
      <DataTable columns={cols} rows={items} rowKey={(it) => it.slot ?? it.name} emptyIcon={Package} emptyTitle="Empty inventory" />
      <ConfirmDialog open={!!removeT} onOpenChange={(v) => !v && setRemoveT(null)} title="Remove Item" message={removeT ? `Remove ${formatItemName(removeT.name)} ×${removeT.count}?` : ''} confirmLabel="Remove" busy={removeMut.isPending} onConfirm={() => removeMut.mutate(removeT.slot)} />
    </Card>
  )
}

/* ── Vehicles ── */
function VehiclesTab({ q, canEdit, canDelete, id, onSaved, navigate }) {
  const toast = useToast()
  const [delT, setDelT] = useState(null)
  const favMut = useMutation({ mutationFn: (plate) => api.patch(`/players/${enc(id)}/vehicles/${enc(plate)}/fav`), onSuccess: onSaved, onError: (e) => toast.error(errMsg(e)) })
  const delMut = useMutation({ mutationFn: (plate) => api.delete(`/players/${enc(id)}/vehicles/${enc(plate)}`), onSuccess: () => { onSaved(); toast.success('Vehicle deleted'); setDelT(null) }, onError: (e) => toast.error(errMsg(e)) })
  const cols = [
    { key: 'fav', header: '', width: 40, render: (v) => <button onClick={() => favMut.mutate(v.plate)}><Star className={cn('size-4', v.fav ? 'fill-warning text-warning' : 'text-ink-3')} /></button> },
    { key: 'plate', header: 'Plate', width: 120, render: (v) => <span className="rounded-md border border-warning/35 bg-warning-soft px-2 py-1 text-[12px] font-bold mono text-warning">{v.plate}</span> },
    { key: 'model', header: 'Model', render: (v) => (<div><div className="font-semibold text-ink">{v.model ? v.model.replace(/_/g, ' ').toUpperCase() : '—'}</div>{v.nickname && <div className="text-[11px] text-ink-3">{v.nickname}</div>}</div>) },
    { key: 'type', header: 'Type', width: 80, render: (v) => <Badge tone="neutral" className="capitalize">{v.type || 'car'}</Badge> },
    { key: 'status', header: 'Status', width: 110, render: (v) => v.impound ? <Badge tone="danger">Impounded</Badge> : v.stolen ? <Badge tone="warning">Stolen</Badge> : (v.stored || v.in_garage) ? <Badge tone="success" dot>Stored</Badge> : <Badge tone="neutral">Out</Badge> },
    (canDelete) && { key: 'a', header: '', width: 56, align: 'right', render: (v) => <RowActions><IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(v)} aria-label="Delete"><Trash2 className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)
  return (
    <Card className="p-0 overflow-hidden">
      <DataTable columns={cols} rows={q.data || []} loading={q.isLoading} error={q.isError} onRetry={q.refetch} rowKey={(v) => v.plate} emptyIcon={Car} emptyTitle="No vehicles" />
      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Delete Vehicle" message={delT ? `Delete ${delT.plate}?` : ''} confirmLabel="Delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.plate)} />
    </Card>
  )
}

/* ── Flags ── */
function FlagsTab({ flags, canDelete, onSaved }) {
  const toast = useToast()
  const [delT, setDelT] = useState(null)
  const delMut = useMutation({ mutationFn: (fid) => api.delete(`/flagged/${fid}`), onSuccess: () => { onSaved(); toast.success('Flag removed'); setDelT(null) }, onError: (e) => toast.error(errMsg(e)) })
  const STATUS = { 1: ['Flagged', 'danger'], 2: ['Soft Ban', 'warning'], 0: ['Disabled', 'neutral'] }
  const cols = [
    { key: 'status', header: 'Status', width: 100, render: (f) => { const s = STATUS[f.flagged] || STATUS[0]; return <Badge tone={s[1]}>{s[0]}</Badge> } },
    { key: 'reason', header: 'Reason', render: (f) => <span className="text-ink">{f.reason}</span> },
    { key: 'admin', header: 'Admin Only', width: 100, render: (f) => f.admin_only ? <Badge tone="neutral">Yes</Badge> : <span className="text-ink-3">—</span> },
    { key: 'date', header: 'Date', width: 160, cellClass: 'text-ink-3 text-[12px]', render: (f) => dateTime(f.timestamp) },
    (canDelete) && { key: 'a', header: '', width: 56, align: 'right', render: (f) => <RowActions><IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(f)} aria-label="Remove"><Trash2 className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)
  return (
    <Card className="p-0 overflow-hidden">
      <DataTable columns={cols} rows={flags} rowKey={(f) => f.id} emptyIcon={Flag} emptyTitle="No flags" />
      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Remove Flag" message="Remove this flag?" confirmLabel="Remove" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </Card>
  )
}

/* ── Transactions ── */
function TransactionsTab({ q, canEdit, id, onSaved }) {
  const toast = useToast()
  const [delT, setDelT] = useState(null)
  const delMut = useMutation({ mutationFn: (tid) => api.delete(`/players/${enc(id)}/transactions/${tid}`), onSuccess: () => { onSaved(); toast.success('Transaction deleted'); setDelT(null) }, onError: (e) => toast.error(errMsg(e)) })
  const cols = [
    { key: 'role', header: 'Type', width: 100, render: (t) => <Badge tone={t.role === 'recipient' ? 'success' : 'neutral'}>{titleCase(t.role || 'tx')}</Badge> },
    { key: 'desc', header: 'Description', render: (t) => <span className="text-ink">{t.description || t.sender_label || '—'}</span> },
    { key: 'amount', header: 'Amount', width: 120, align: 'right', render: (t) => <span className={cn('font-semibold tnum', Number(t.amount) < 0 ? 'text-danger' : 'text-success')}>{money(t.amount, { sign: true })}</span> },
    { key: 'status', header: 'Status', width: 100, render: (t) => <Badge tone="neutral">{titleCase(t.status || 'pending')}</Badge> },
    { key: 'date', header: 'Date', width: 150, cellClass: 'text-ink-3 text-[12px]', render: (t) => dateOnly(t.created_at) },
    (canEdit) && { key: 'a', header: '', width: 56, align: 'right', render: (t) => <RowActions><IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(t)} aria-label="Delete"><Trash2 className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)
  return (
    <Card className="p-0 overflow-hidden">
      <DataTable columns={cols} rows={q.data || []} loading={q.isLoading} error={q.isError} onRetry={q.refetch} rowKey={(t, i) => t.id ?? i} emptyIcon={Receipt} emptyTitle="No transactions" />
      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Delete Transaction" message="Delete this transaction?" confirmLabel="Delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </Card>
  )
}

/* ── Audit ── */
function AuditTab({ q }) {
  const cols = [
    { key: 'action', header: 'Action', render: (a) => <span className="text-ink font-medium">{a.action}</span> },
    { key: 'by', header: 'Performed By', width: 200, render: (a) => <span className="text-ink-2">{a.performer_name || a.performed_by}</span> },
    { key: 'date', header: 'When', width: 180, cellClass: 'text-ink-3 text-[12px]', render: (a) => dateTime(a.created_at) },
  ]
  return <Card className="p-0 overflow-hidden"><DataTable columns={cols} rows={q.data || []} loading={q.isLoading} error={q.isError} onRetry={q.refetch} rowKey={(a, i) => i} emptyIcon={ScrollText} emptyTitle="No audit entries" /></Card>
}

/* ── Identifiers ── */
function IdentifiersTab({ q, copy, playerIds }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card className="p-0">
        <CardHeader title="Linked Identifiers" />
        <CardBody className="flex flex-col gap-2">
          {(playerIds || []).length === 0 && <div className="text-[13px] text-ink-3">No identifiers recorded.</div>}
          {(playerIds || []).map((pid, i) => (
            <button key={i} onClick={() => copy(pid)} className="group flex items-center justify-between rounded-xl border border-line p-2.5 hover:bg-hover text-left">
              <span className="text-[12.5px] mono text-ink truncate">{pid}</span>
              <Copy className="size-3.5 text-ink-3 opacity-0 group-hover:opacity-100" />
            </button>
          ))}
        </CardBody>
      </Card>
      <Card className="p-0">
        <CardHeader title="Identifier History" />
        <CardBody>
          {q.isLoading ? <Loading /> : q.isError ? <ErrorState onRetry={q.refetch} /> : !(q.data || []).length ? <EmptyState title="No history" /> : (
            <div className="flex flex-col gap-2">
              {(q.data || []).map((r, i) => (
                <div key={i} className="rounded-xl border border-line p-3 text-[12px]">
                  <div className="grid grid-cols-2 gap-1">
                    {['steam', 'discord', 'fivem', 'ip'].map((k) => r[k] && <div key={k}><span className="text-ink-3 uppercase text-[10px] font-bold mr-1">{k}</span><span className="mono text-ink">{r[k]}</span></div>)}
                  </div>
                  {r.recorded_at && <div className="text-ink-3 mt-1">{dateTime(r.recorded_at)}</div>}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

/* ── Generic read-only tables ── */
function SimpleTable({ q, columns, empty }) {
  return <Card className="p-0 overflow-hidden"><DataTable columns={columns} rows={q.data || []} loading={q.isLoading} error={q.isError} onRetry={q.refetch} rowKey={(r, i) => r.id ?? r.houseId ?? i} emptyTitle={empty} /></Card>
}
const phoneCols = [
  { key: 'phone_number', header: 'Number', render: (r) => <span className="mono text-ink font-medium">{r.phone_number}</span> },
  { key: 'name', header: 'Name', render: (r) => r.name || '—' },
  { key: 'social', header: 'Social', render: (r) => (<div className="flex gap-1.5">{r.twitter_username && <Badge tone="neutral">@{r.twitter_username}</Badge>}{r.ig_username && <Badge tone="neutral">{r.ig_username}</Badge>}{r.dc_username && <Badge tone="neutral">{r.dc_username}</Badge>}</div>) },
  { key: 'last', header: 'Last Seen', width: 150, cellClass: 'text-ink-3 text-[12px]', render: (r) => relativeTime(r.last_seen) },
]
const houseCols = [
  { key: 'houseId', header: 'ID', width: 100, render: (r) => <span className="mono text-ink-2 text-[12px]">{r.houseId}</span> },
  { key: 'address', header: 'Address', render: (r) => r.address || '—' },
  { key: 'locked', header: 'Locked', width: 90, render: (r) => r.locked ? <Badge tone="danger">Locked</Badge> : <Badge tone="success">Open</Badge> },
  { key: 'sale', header: 'For Sale', width: 110, render: (r) => r.for_sale ? <Badge tone="warning">{money(r.sale_price)}</Badge> : <span className="text-ink-3">—</span> },
  { key: 'shell', header: 'Shell', render: (r) => <span className="text-ink-3 text-[12px]">{r.shell_model || '—'}</span> },
]
