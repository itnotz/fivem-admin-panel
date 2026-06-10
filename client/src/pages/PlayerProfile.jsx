import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, Copy, Ban, Trash2, Pencil, Check, X, Star, Plus,
  User, Package, Car, Smartphone, Home, Flag, Receipt, ScrollText, Fingerprint, History, Gavel,
  Wallet, Clock, Users, Activity, Briefcase,
} from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money, num, dateTime, dateOnly, relativeTime, initials, titleCase, duration } from '../lib/format.js'
import { formatItemName, isWeapon, calcWeight } from '../lib/items.js'
import { SANCTION_TYPES, SANCTION_STATUS } from '../lib/sanctions.js'
import {
  Card, CardHeader, CardBody, Button, IconButton, Badge, Avatar, Tabs, DataTable,
  RowActions, Loading, ErrorState, EmptyState, Input, SearchInput, Field, Modal, ConfirmDialog, Tooltip, IconTile,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const enc = encodeURIComponent

// A light touch of personality — one emoji per job (kept subtle, brand-y).
const JOB_EMOJI = {
  police: '👮', sheriff: '👮', ambulance: '🚑', doctor: '🩺', mechanic: '🔧',
  realtor: '🏠', taxi: '🚕', lawyer: '⚖️', unemployed: '🧍',
}

// Generic free-text filter over a tab's rows (matches any string/number field).
const matchRows = (rows, term) => {
  if (!term) return rows || []
  const t = term.toLowerCase()
  return (rows || []).filter((r) => JSON.stringify(r).toLowerCase().includes(t))
}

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
  const houses = useQuery({ queryKey: ['player', id, 'houses'], queryFn: () => api.get(`/players/${enc(id)}/houses`).then((r) => r.data), enabled: tab === 'general' })
  const phones = useQuery({ queryKey: ['player', id, 'phones'], queryFn: () => api.get(`/players/${enc(id)}/phones`).then((r) => r.data), enabled: tab === 'phones' })
  const txns = useQuery({ queryKey: ['player', id, 'transactions'], queryFn: () => api.get(`/players/${enc(id)}/transactions`).then((r) => r.data), enabled: tab === 'transactions' })
  const audit = useQuery({ queryKey: ['player', id, 'auditlog'], queryFn: () => api.get(`/players/${enc(id)}/auditlog`).then((r) => r.data), enabled: tab === 'auditlog' })
  const idents = useQuery({ queryKey: ['player', id, 'identifiers'], queryFn: () => api.get(`/players/${enc(id)}/identifiers`).then((r) => r.data), enabled: tab === 'general' })
  const sanctionsQ = useQuery({ queryKey: ['player', id, 'sanctions'], queryFn: () => api.get(`/players/${enc(id)}/sanctions`).then((r) => r.data), enabled: tab === 'history' })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['player', id] })
  const copy = (text) => { navigator.clipboard?.writeText(text); toast.success('Copied to clipboard') }

  const [delOpen, setDelOpen] = useState(false)
  const [tabSearch, setTabSearch] = useState('')
  const fq = (queryObj) => (queryObj ? { ...queryObj, data: matchRows(queryObj.data, tabSearch) } : queryObj)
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
  const online = (() => { const t = p.last_seen ? new Date(String(p.last_seen).replace(' ', 'T')).getTime() : NaN; return !Number.isNaN(t) && Date.now() - t < 15 * 60 * 1000 })()
  const isRich = netWorth >= 1_000_000
  const jobEmoji = JOB_EMOJI[(p.job || '').toLowerCase()] || '💼'
  const ringVar = p.disabled ? 'ink-3' : activeFlags.length ? 'red' : 'green'

  const tabs = [
    { key: 'general', label: 'General', icon: User },
    { key: 'inventory', label: 'Inventory', icon: Package, count: (p.inventory || []).length },
    { key: 'vehicles', label: 'Vehicles', icon: Car, count: sm.vehicleCount },
    { key: 'phones', label: 'Phones', icon: Smartphone },
    { key: 'history', label: 'History', icon: History, count: (sm.sanctionCount || 0) + flags.length },
    { key: 'transactions', label: 'Transactions', icon: Receipt },
    { key: 'auditlog', label: 'Audit Log', icon: ScrollText },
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

      {/* Hero header */}
      <div
        className="relative overflow-hidden rounded-3xl border border-line mb-5"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 10%, var(--canvas-2)) 0%, var(--canvas-2) 62%)' }}
      >
        <img src="/bluebird-logo.png" aria-hidden alt="" className="pointer-events-none absolute -right-5 -bottom-10 size-48 object-contain opacity-[0.06]" />
        <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-start gap-5">
          <div className="relative shrink-0" style={{ borderRadius: '999px', boxShadow: `0 0 0 3px var(--canvas-2), 0 0 0 5px var(--${ringVar})` }}>
            <Avatar name={fullName} src={p.photoId || undefined} size="xl" />
            <Tooltip label={online ? 'Online' : 'Offline'}>
              <span className="absolute -bottom-0.5 -right-0.5 size-4 rounded-full ring-2 ring-[var(--canvas-2)]" style={{ background: `var(--${online ? 'green' : 'ink-3'})` }} />
            </Tooltip>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] font-bold tracking-tight text-ink">{fullName}</h1>
              {activeFlags.length > 0 && <Badge tone="danger" dot>Flagged</Badge>}
              {!!p.disabled && <Badge tone="neutral">Disabled</Badge>}
              {isRich && <Badge tone="warning">👑 Top Earner</Badge>}
            </div>
            <button onClick={() => copy(id)} className="group inline-flex items-center gap-1.5 text-[12px] text-ink-3 mono mt-1.5 hover:text-ink transition-colors">
              {id} <Copy className="size-3 opacity-0 group-hover:opacity-100" />
            </button>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Badge tone="accent">{jobEmoji} {titleCase(p.job || 'unemployed')} · Grade {p.job_grade ?? 0}</Badge>
              {(p.group || p.group_name) && <Badge tone="neutral">{titleCase(p.group || p.group_name)}</Badge>}
              {(p.address || p.last_property) && <Badge tone="neutral"><Home className="size-3" />{p.address || p.last_property}</Badge>}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Tooltip label="Copy identifier"><IconButton onClick={() => copy(id)}><Copy className="size-4" /></IconButton></Tooltip>
            {canEdit && <Tooltip label={p.disabled ? 'Enable' : 'Disable'}><IconButton onClick={() => disableMut.mutate()}><Ban className="size-4" /></IconButton></Tooltip>}
            {canDelete && <Tooltip label="Delete character"><IconButton variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelOpen(true)}><Trash2 className="size-4" /></IconButton></Tooltip>}
          </div>
        </div>
      </div>

      {/* Status strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        <Stat icon={Activity} label="Status" value={p.disabled ? 'Disabled' : activeFlags.length ? 'Flagged' : 'Active'} tone={p.disabled ? 'neutral' : activeFlags.length ? 'danger' : 'success'} />
        <Stat icon={Wallet} label="Net Worth" value={money(netWorth)} tone="success" />
        <Stat icon={Clock} label="Last Seen" value={relativeTime(p.last_seen)} />
        <Stat icon={Users} label="Linked Chars" value={sm.siblingCount ?? '—'} />
        <Stat icon={Package} label="Inventory" value={num((p.inventory || []).length)} />
        <Stat icon={Gavel} label="Sanctions" value={num(sm.sanctionCount ?? 0)} tone={sm.sanctionCount ? 'warning' : 'neutral'} />
      </div>

      <Tabs tabs={tabs} value={tab} onChange={(t) => { setTab(t); setTabSearch('') }} className="mb-4" />
      {tab !== 'general' && (
        <SearchInput value={tabSearch} onChange={(e) => setTabSearch(e.target.value)} placeholder={`Search ${tabs.find((t) => t.key === tab)?.label || 'tab'}…`} wrapClass="mb-4 max-w-[360px]" />
      )}

      {tab === 'general' && <GeneralTab p={p} accounts={accounts} netWorth={netWorth} canEdit={canEdit} id={id} onSaved={invalidate} sm={sm} housesQ={houses} identsQ={idents} />}
      {tab === 'inventory' && <InventoryTab p={p} canEdit={canEdit} id={id} onSaved={invalidate} search={tabSearch} />}
      {tab === 'vehicles' && <VehiclesTab q={fq(vehicles)} canEdit={canEdit} canDelete={canDelete} id={id} onSaved={() => qc.invalidateQueries({ queryKey: ['player', id, 'vehicles'] })} navigate={navigate} />}
      {tab === 'phones' && <SimpleTable q={fq(phones)} columns={phoneCols} empty="No phones" />}
      {tab === 'history' && (
        <div className="flex flex-col gap-5">
          <SanctionsHistoryTab q={fq(sanctionsQ)} />
          <FlagsTab flags={matchRows(flags, tabSearch)} canDelete={canDelete} onSaved={invalidate} />
        </div>
      )}
      {tab === 'transactions' && <TransactionsTab q={fq(txns)} canEdit={canEdit} id={id} onSaved={() => qc.invalidateQueries({ queryKey: ['player', id, 'transactions'] })} />}
      {tab === 'auditlog' && <AuditTab q={fq(audit)} />}

      <ConfirmDialog open={delOpen} onOpenChange={setDelOpen} title="Delete Character"
        message={`Permanently delete ${fullName}? This removes all associated data and cannot be undone.`}
        confirmLabel="Delete forever" busy={deleteMut.isPending} onConfirm={() => deleteMut.mutate()} />
    </div>
  )
}

function Stat({ icon, label, value, tone = 'neutral' }) {
  const valColor = { success: 'text-success', danger: 'text-danger', warning: 'text-warning', neutral: 'text-ink' }[tone]
  const tileTone = { success: 'success', danger: 'danger', warning: 'warning', neutral: 'accent' }[tone]
  return (
    <div className="rounded-2xl border border-line bg-surface-solid p-3.5 flex items-center gap-3">
      <IconTile icon={icon} tone={tileTone} size="md" />
      <div className="min-w-0">
        <div className="text-[10.5px] font-bold uppercase tracking-wide text-ink-3">{label}</div>
        <div className={cn('text-[15px] font-bold truncate', valColor)}>{value}</div>
      </div>
    </div>
  )
}

/* ── General ── */
function GeneralTab({ p, accounts, netWorth, canEdit, id, onSaved, sm, housesQ, identsQ }) {
  const toast = useToast()
  const [editChar, setEditChar] = useState(false)
  const [editMoney, setEditMoney] = useState(false)
  const [charForm, setCharForm] = useState({})
  const [moneyForm, setMoneyForm] = useState({})

  const activityQ = useQuery({ queryKey: ['player', id, 'activity'], queryFn: () => api.get(`/players/${enc(id)}/activity`).then((r) => r.data) })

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

  const startChar = () => { setCharForm({ firstname: p.firstname, lastname: p.lastname, dateofbirth: p.dateofbirth || '', sex: p.sex || '', height: p.height || '', nationality: p.nationality || '', phone_number: p.phone_number || '', last_property: p.last_property || '', job: p.job || '', job_grade: p.job_grade ?? '', group: p.group || p.group_name || '' }); setEditChar(true) }
  const startMoney = () => { setMoneyForm({ ...accounts }); setEditMoney(true) }

  const age = (() => { const d = p.dateofbirth ? new Date(p.dateofbirth) : null; return d && !Number.isNaN(d.getTime()) ? Math.floor((Date.now() - d.getTime()) / 31557600000) : null })()
  const charFields = [
    { k: 'firstname', label: 'First Name' },
    { k: 'lastname', label: 'Last Name' },
    { k: 'dateofbirth', label: age != null ? `Date of Birth · ${age}y` : 'Date of Birth' },
    { k: 'sex', label: 'Sex' },
    { k: 'height', label: 'Height' },
    { k: 'nationality', label: 'Nationality' },
    { k: 'phone_number', label: 'Phone' },
    { k: 'last_property', label: 'Last Property' },
    { k: 'job', label: 'Job', display: (v) => titleCase(v || 'unemployed') },
    { k: 'job_grade', label: 'Grade', type: 'number' },
    { k: 'group', label: 'Group', display: (v) => titleCase(v || 'user') },
  ]
  const ids = sm?.playerIdentifiers || []
  const findId = (prefix) => ids.find((x) => String(x).startsWith(prefix + ':')) || '—'
  const acts = activityQ.data || []

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Left — identity + activity */}
      <div className="lg:col-span-2 flex flex-col gap-5">
        <Card className="p-0">
          <CardHeader icon={User} title="Character Details" subtitle="Identity, job & group" aside={canEdit && (editChar
            ? <div className="flex gap-1.5"><IconButton size="sm" onClick={() => saveChar.mutate(charForm)} aria-label="Save"><Check className="size-4 text-success" /></IconButton><IconButton size="sm" onClick={() => setEditChar(false)} aria-label="Cancel"><X className="size-4" /></IconButton></div>
            : <IconButton size="sm" onClick={startChar} aria-label="Edit"><Pencil className="size-4" /></IconButton>)} />
          <CardBody className="p-0">
            {(() => {
              const rows = []
              for (let i = 0; i < charFields.length; i += 3) rows.push(charFields.slice(i, i + 3))
              return rows.map((row, ri) => (
                <div key={ri} className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 px-5 py-3 border-t border-line first:border-t-0">
                  {row.map(({ k, label, display, type }) => {
                    const raw = p[k]
                    const shown = display ? display(raw) : (raw === 0 || raw ? raw : '—')
                    return (
                      <div key={k} className="min-w-0">
                        <div className="text-[9.5px] font-bold uppercase tracking-wider text-ink-3 mb-1 truncate">{label}</div>
                        {editChar
                          ? <Input type={type || 'text'} value={charForm[k] ?? ''} onChange={(e) => setCharForm({ ...charForm, [k]: e.target.value })} className="h-7 text-[12.5px] px-2" />
                          : <div className="text-[13px] font-semibold text-ink truncate">{shown}</div>}
                      </div>
                    )
                  })}
                </div>
              ))
            })()}
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={Activity} title="Recent Activity" subtitle="Latest in-game events" aside={<Badge tone="neutral">{acts.length}</Badge>} />
          <CardBody className="p-0">
            {activityQ.isLoading ? <div className="p-6"><Loading /></div>
              : !acts.length ? <div className="px-5 py-10 text-center text-[13px] text-ink-3">No recent activity recorded.</div>
              : acts.map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-5 py-2.5 border-t border-line first:border-t-0">
                  <span className="size-1.5 rounded-full bg-accent shrink-0" />
                  <span className="text-[13px] text-ink flex-1 min-w-0 truncate">{a.details}</span>
                  {a.location && <span className="hidden md:inline text-[11.5px] text-ink-3 shrink-0">{a.location}</span>}
                  <span className="text-[11.5px] text-ink-3 shrink-0 tnum w-[58px] text-right">{relativeTime(a.timestamp)}</span>
                </div>
              ))}
          </CardBody>
        </Card>
      </div>

      {/* Right — money, job, account */}
      <div className="flex flex-col gap-5">
        <Card className="p-0">
          <CardHeader icon={Wallet} title="Money & Economy" aside={canEdit && (editMoney
            ? <div className="flex gap-1.5"><IconButton size="sm" onClick={() => saveMoney.mutate(Object.fromEntries(Object.entries(moneyForm).map(([k, v]) => [k, Number(v) || 0])))} aria-label="Save"><Check className="size-4 text-success" /></IconButton><IconButton size="sm" onClick={() => setEditMoney(false)} aria-label="Cancel"><X className="size-4" /></IconButton></div>
            : <IconButton size="sm" onClick={startMoney} aria-label="Edit"><Pencil className="size-4" /></IconButton>)} />
          <CardBody className="flex flex-col gap-2.5">
            {Object.entries(accounts).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between">
                <span className="text-[13px] text-ink-2 capitalize">{k.replace(/_/g, ' ')}</span>
                {editMoney
                  ? <Input type="number" value={moneyForm[k] ?? 0} onChange={(e) => setMoneyForm({ ...moneyForm, [k]: e.target.value })} className="h-8 w-36 text-right text-[13px]" />
                  : <span className="text-[13.5px] font-semibold text-ink tnum">{money(v)}</span>}
              </div>
            ))}
            <div className="h-px bg-line my-1" />
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink">Net Worth</span>
              <span className="text-[15px] font-bold text-success tnum">{money(netWorth)}</span>
            </div>
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={Home} title="Properties" aside={<Badge tone="neutral">{(housesQ?.data || []).length}</Badge>} />
          <CardBody className="p-0">
            {housesQ?.isLoading ? <div className="p-5"><Loading /></div>
              : !(housesQ?.data || []).length ? <div className="px-5 py-6 text-center text-[13px] text-ink-3">No properties owned.</div>
              : (housesQ.data || []).map((h, i) => (
                <div key={h.houseId ?? i} className="flex items-center gap-3 px-5 py-2.5 border-t border-line first:border-t-0">
                  <Home className="size-4 text-ink-3 shrink-0" />
                  <span className="text-[13px] text-ink flex-1 min-w-0 truncate">{h.address || h.houseId || '—'}</span>
                  {h.for_sale && <Badge tone="warning">{money(h.sale_price)}</Badge>}
                  {h.locked ? <Badge tone="danger">Locked</Badge> : <Badge tone="success">Open</Badge>}
                </div>
              ))}
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={Fingerprint} title="Account & Connections" />
          <CardBody className="flex flex-col gap-2.5">
            <Row label="Citizen ID" value={p.citizenid || '—'} />
            <Row label="First Joined" value={p.created_at ? dateOnly(p.created_at) : '—'} />
            <Row label="Playtime" value={p.playtime != null ? duration(p.playtime) : '—'} />
            <Row label="Sessions" value={num(p.sessions ?? 0)} />
            <div className="h-px bg-line my-1" />
            <ConnRow label="Steam" value={findId('steam')} />
            <ConnRow label="Discord" value={findId('discord')} />
            <ConnRow label="FiveM" value={findId('fivem')} />
            <ConnRow label="License" value={findId('license')} />
            <ConnRow label="Live" value={findId('live')} />
            {(identsQ?.data || []).length > 0 && (
              <>
                <div className="h-px bg-line my-1" />
                <div className="text-[10px] font-bold uppercase tracking-wide text-ink-3">Recent Connections</div>
                {(identsQ.data || []).slice(0, 3).map((c, i) => (
                  <div key={i} className="flex items-center justify-between gap-2">
                    <span className="text-[12px] mono text-ink-2 truncate">{c.ip || '—'}</span>
                    <span className="text-[11px] text-ink-3 shrink-0">{c.recorded_at ? dateOnly(c.recorded_at) : '—'}</span>
                  </div>
                ))}
              </>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
const Row = ({ label, value }) => (
  <div className="flex items-center justify-between gap-2"><span className="text-[13px] text-ink-2">{label}</span><span className="text-[13.5px] font-semibold text-ink truncate">{value}</span></div>
)
const ConnRow = ({ label, value }) => (
  <div className="flex items-center justify-between gap-2"><span className="text-[13px] text-ink-2">{label}</span><span className="text-[12px] font-medium text-ink mono truncate max-w-[170px]">{value}</span></div>
)

/* ── Inventory ── */
function InventoryTab({ p, canEdit, id, onSaved, search }) {
  const toast = useToast()
  const [removeT, setRemoveT] = useState(null)
  const items = (p.inventory || []).filter((it) => !search || JSON.stringify(it).toLowerCase().includes(search.toLowerCase()))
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
      <CardHeader icon={Flag} title="Flags" subtitle="Legacy per-character flags & soft-bans" />
      <DataTable columns={cols} rows={flags} rowKey={(f) => f.id} emptyIcon={Flag} emptyTitle="No flags" />
      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Remove Flag" message="Remove this flag?" confirmLabel="Remove" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </Card>
  )
}

/* ── Sanctions history (tied to the player account — spans all characters) ── */
function SanctionsHistoryTab({ q }) {
  const cols = [
    { key: 'type', header: 'Type', width: 120, render: (r) => { const t = SANCTION_TYPES[r.type] || SANCTION_TYPES.warning; const Icon = t.icon; return <Badge tone={t.tone}><Icon className="size-3" />{t.label}</Badge> } },
    { key: 'reason', header: 'Reason', render: (r) => <span className="text-ink">{r.reason}</span> },
    { key: 'duration', header: 'Duration', width: 130, render: (r) => (<div className="leading-tight"><div className={cn('text-[12.5px] font-semibold', r.duration === 'Permanent' ? 'text-danger' : 'text-ink')}>{r.duration}</div>{r.expires_at && <div className="text-[10.5px] text-ink-3">until {dateOnly(r.expires_at)}</div>}</div>) },
    { key: 'by', header: 'Issued By', width: 160, render: (r) => (<div className="leading-tight"><div className="text-[13px] text-ink-2">{r.issued_by}</div><div className="text-[10.5px] text-ink-3">{relativeTime(r.created_at)}</div></div>) },
    { key: 'status', header: 'Status', width: 110, render: (r) => { const st = SANCTION_STATUS[r.status] || SANCTION_STATUS.expired; return <Badge tone={st.tone} dot={r.status === 'active'}>{st.label}</Badge> } },
  ]
  return (
    <Card className="p-0 overflow-hidden">
      <CardHeader icon={Gavel} title="Sanctions" subtitle="Account-level — apply across all of this person's characters" />
      <DataTable columns={cols} rows={q.data || []} loading={q.isLoading} error={q.isError} onRetry={q.refetch} rowKey={(r) => r.id} emptyIcon={Gavel} emptyTitle="Clean record" emptyMessage="No sanctions on this account." />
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
