import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Copy, Ban, Trash2, Pencil, Check, X, Plus, Star, ChevronDown, MoreHorizontal,
  ExternalLink, Globe,
  User, Package, Car, Home, Flag, Receipt, ScrollText, Fingerprint, History, Gavel,
  Wallet, Clock, Users, Activity, Landmark, Banknote, FileText, ShieldCheck,
} from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money, num, dateTime, dateOnly, relativeTime, titleCase, duration } from '../lib/format.js'
import { formatItemName, isWeapon, calcWeight } from '../lib/items.js'
import {
  Card, CardHeader, CardBody, Button, IconButton, Badge, Avatar, Tabs, DataTable,
  RowActions, Loading, ErrorState, EmptyState, Input, Select, SearchInput, ConfirmDialog, Tooltip, IconTile,
  Dropdown, DropdownItem, DropdownSeparator,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const enc = encodeURIComponent

// Account-slice colours for the financial donut (blue → green → amber → violet → cyan).
const ACCT_COLORS = ['var(--accent)', 'var(--green)', 'var(--amber)', '#a78bfa', '#22d3ee', 'var(--red)']

// LAN / loopback / link-local ranges can't be geolocated — label them instead.
const isPrivateIp = (ip) => !ip || /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fe80|fc|fd)/i.test(String(ip))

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
  const tab = params.get('tab') || 'overview'
  const setTab = (t) => setParams({ tab: t }, { replace: true })

  const [editMode, setEditMode] = useState(false)

  const pq = useQuery({ queryKey: ['player', id], queryFn: () => api.get(`/players/${enc(id)}`).then((r) => r.data) })
  const summary = useQuery({ queryKey: ['player', id, 'summary'], queryFn: () => api.get(`/players/${enc(id)}/summary`).then((r) => r.data) })
  const vehicles = useQuery({ queryKey: ['player', id, 'vehicles'], queryFn: () => api.get(`/players/${enc(id)}/vehicles`).then((r) => r.data), enabled: tab === 'vehicles' || tab === 'overview' })
  const houses = useQuery({ queryKey: ['player', id, 'houses'], queryFn: () => api.get(`/players/${enc(id)}/houses`).then((r) => r.data), enabled: tab === 'overview' || tab === 'properties' })
  const txns = useQuery({ queryKey: ['player', id, 'transactions'], queryFn: () => api.get(`/players/${enc(id)}/transactions`).then((r) => r.data), enabled: tab === 'financials' })
  const audit = useQuery({ queryKey: ['player', id, 'auditlog'], queryFn: () => api.get(`/players/${enc(id)}/auditlog`).then((r) => r.data), enabled: tab === 'auditlog' })
  const idents = useQuery({ queryKey: ['player', id, 'identifiers'], queryFn: () => api.get(`/players/${enc(id)}/identifiers`).then((r) => r.data), enabled: tab === 'overview' || tab === 'connections' })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['player', id] })
  const copy = (text) => { navigator.clipboard?.writeText(text); toast.success('Copied to clipboard') }

  const [delOpen, setDelOpen] = useState(false)
  const [tabSearch, setTabSearch] = useState('')
  const fq = (queryObj) => (queryObj ? { ...queryObj, data: matchRows(queryObj.data, tabSearch) } : queryObj)
  const disableMut = useMutation({ mutationFn: () => api.put(`/players/${enc(id)}/disable`), onSuccess: () => { invalidate(); toast.success('Toggled disabled state') }, onError: (e) => toast.error(errMsg(e)) })
  const deleteMut = useMutation({ mutationFn: () => api.delete(`/players/${enc(id)}`), onSuccess: () => { toast.success('Character deleted'); navigate('/players') }, onError: (e) => toast.error(errMsg(e)) })

  if (pq.isLoading) return <Loading label="Loading character" />
  if (pq.isError) return <ErrorState message={errMsg(pq.error, 'Character not found')} onRetry={pq.refetch} />
  if (!pq.data) return <Loading label="Loading character" />
  const p = pq.data
  const fullName = `${p.firstname || ''} ${p.lastname || ''}`.trim() || 'Unknown'
  const accounts = p.accounts || {}
  const netWorth = Object.values(accounts).reduce((a, v) => a + (Number(v) || 0), 0)
  const flags = p.flaggedRecords || []
  const activeFlags = flags.filter((f) => Number(f.flagged) > 0)
  const sm = summary.data || {}
  const online = (() => { const t = p.last_seen ? new Date(String(p.last_seen).replace(' ', 'T')).getTime() : NaN; return !Number.isNaN(t) && Date.now() - t < 15 * 60 * 1000 })()
  const isRich = netWorth >= 1_000_000
  const ringVar = p.disabled ? 'ink-3' : activeFlags.length ? 'red' : 'green'
  const statusLabel = p.disabled ? 'Disabled' : activeFlags.length ? 'Flagged' : online ? 'Active' : 'Offline'
  const statusTone = p.disabled ? 'ink-3' : activeFlags.length ? 'red' : online ? 'green' : 'ink-3'

  const tabs = [
    { key: 'overview', label: 'Overview', icon: User },
    { key: 'inventory', label: 'Inventory', icon: Package, count: (p.inventory || []).length },
    { key: 'vehicles', label: 'Vehicles', icon: Car, count: sm.vehicleCount },
    { key: 'properties', label: 'Properties', icon: Home, count: sm.propertyCount },
    { key: 'financials', label: 'Financials', icon: Receipt },
    { key: 'history', label: 'History', icon: History, count: flags.length || undefined },
    { key: 'connections', label: 'Connections', icon: Fingerprint },
    { key: 'auditlog', label: 'Audit Log', icon: ScrollText },
  ]

  const startEdit = () => { setTab('overview'); setEditMode(true) }

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-1.5 text-[13px] mb-4">
        <button onClick={() => navigate('/players')} className="text-ink-3 hover:text-ink transition-colors">Players</button>
        <span className="text-ink-3">›</span>
        <span className="text-ink font-medium">{fullName}</span>
      </div>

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
        {/* Decorative watermark — drawn from the accent token so it follows the
            runtime accent instead of shipping a per-server logo asset. */}
        <ShieldCheck
          aria-hidden
          className="pointer-events-none absolute -right-6 -bottom-12 size-48 opacity-[0.06] text-accent"
          strokeWidth={1.4}
        />
        <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-start gap-x-8 gap-y-5">
          {/* Identity */}
          <div className="flex items-start gap-4 min-w-[260px] flex-1">
            <div className="relative shrink-0" style={{ borderRadius: '999px', boxShadow: `0 0 0 3px var(--canvas-2), 0 0 0 5px var(--${ringVar})` }}>
              <Avatar name={fullName} src={p.photoId || undefined} size="xl" />
              <Tooltip label={online ? 'Online' : 'Offline'}>
                <span className="absolute -bottom-0.5 -right-0.5 size-4 rounded-full ring-2 ring-[var(--canvas-2)]" style={{ background: `var(--${online ? 'green' : 'ink-3'})` }} />
              </Tooltip>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-bold tracking-tight text-ink">{fullName}</h1>
                {isRich && <Badge tone="warning">👑 Top Earner</Badge>}
                {activeFlags.length > 0 && <Badge tone="danger" dot>Flagged</Badge>}
                {!!p.disabled && <Badge tone="neutral">Disabled</Badge>}
              </div>
              <button onClick={() => copy(id)} className="group inline-flex items-center gap-1.5 text-[12px] text-ink-3 mono mt-1.5 hover:text-ink transition-colors">
                {id} <Copy className="size-3 opacity-0 group-hover:opacity-100" />
              </button>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <Badge tone="accent">{titleCase(p.job || 'unemployed')} · Grade {p.job_grade ?? 0}</Badge>
                {(p.group || p.group_name) && <Badge tone="neutral">{titleCase(p.group || p.group_name)}</Badge>}
                {(p.address || p.last_property) && <Badge tone="neutral"><Home className="size-3" />{p.address || p.last_property}</Badge>}
              </div>
            </div>
          </div>

          {/* Status columns */}
          <div className="flex items-start gap-6 sm:gap-8">
            <HeaderStat label="Status" value={<span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: `var(--${statusTone})` }} />{statusLabel}</span>} sub={online ? 'In game' : relativeTime(p.last_seen)} />
            <HeaderStat label="Last Seen" value={relativeTime(p.last_seen)} sub={p.last_seen ? dateTime(p.last_seen) : '—'} />
            <HeaderStat label="Joined" value={sm.first_seen ? dateOnly(sm.first_seen) : '—'} sub={sm.first_seen ? relativeTime(sm.first_seen) : '—'} />
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 w-full sm:w-[168px]">
            <Button variant="primary" onClick={startEdit} disabled={!canEdit} className="w-full justify-center"><Pencil className="size-4" /> Edit Player</Button>
            <Button variant="secondary" onClick={() => setTab('auditlog')} className="w-full justify-center"><ScrollText className="size-4" /> View Logs</Button>
            <Dropdown trigger={
              <Button variant="secondary" className="w-full justify-center"><MoreHorizontal className="size-4" /> More Actions <ChevronDown className="size-3.5 opacity-70" /></Button>
            }>
              <DropdownItem icon={Copy} onSelect={() => copy(id)}>Copy Identifier</DropdownItem>
              {canEdit && <DropdownItem icon={Ban} onSelect={() => disableMut.mutate()}>{p.disabled ? 'Enable Character' : 'Disable Character'}</DropdownItem>}
              {canDelete && <><DropdownSeparator /><DropdownItem icon={Trash2} danger onSelect={() => setDelOpen(true)}>Delete Character</DropdownItem></>}
            </Dropdown>
          </div>
        </div>
      </div>

      <Tabs tabs={tabs} value={tab} onChange={(t) => { setTab(t); setTabSearch(''); setEditMode(false) }} className="mb-4" />
      {tab !== 'overview' && (
        <SearchInput value={tabSearch} onChange={(e) => setTabSearch(e.target.value)} placeholder={`Search ${tabs.find((t) => t.key === tab)?.label || 'tab'}…`} wrapClass="mb-4 max-w-[360px]" />
      )}

      {tab === 'overview' && <OverviewTab p={p} accounts={accounts} netWorth={netWorth} sm={sm} id={id} canEdit={canEdit} onSaved={invalidate} editMode={editMode} setEditMode={setEditMode} vehiclesQ={vehicles} housesQ={houses} flags={flags} setTab={setTab} />}
      {tab === 'inventory' && <InventoryTab p={p} canEdit={canEdit} id={id} onSaved={invalidate} search={tabSearch} />}
      {tab === 'vehicles' && <VehiclesTab q={fq(vehicles)} canEdit={canEdit} canDelete={canDelete} id={id} onSaved={() => qc.invalidateQueries({ queryKey: ['player', id, 'vehicles'] })} />}
      {tab === 'properties' && <PropertiesTab q={fq(houses)} />}
      {tab === 'financials' && <TransactionsTab q={fq(txns)} canEdit={canEdit} id={id} onSaved={() => qc.invalidateQueries({ queryKey: ['player', id, 'transactions'] })} />}
      {tab === 'history' && <FlagsTab flags={matchRows(flags, tabSearch)} canDelete={canDelete} onSaved={invalidate} />}
      {tab === 'connections' && <ConnectionsTab q={fq(idents)} copy={copy} playerIds={sm.playerIdentifiers} />}
      {tab === 'auditlog' && <AuditTab q={fq(audit)} />}

      <ConfirmDialog open={delOpen} onOpenChange={setDelOpen} title="Delete Character"
        message={`Permanently delete ${fullName}? This removes all associated data and cannot be undone.`}
        confirmLabel="Delete forever" busy={deleteMut.isPending} onConfirm={() => deleteMut.mutate()} />
    </div>
  )
}

/* ── Small header & stat primitives ── */
function HeaderStat({ label, value, sub }) {
  return (
    <div className="min-w-[84px]">
      <div className="text-[10px] font-bold uppercase tracking-wider text-ink-3 mb-1.5">{label}</div>
      <div className="text-[14px] font-semibold text-ink leading-tight">{value}</div>
      {sub && <div className="text-[11px] text-ink-3 mt-1">{sub}</div>}
    </div>
  )
}

/* ── Financial donut (account composition) ── */
function FinanceDonut({ accounts, netWorth }) {
  const size = 150, thickness = 18
  const r = (size - thickness) / 2, c = size / 2, circ = 2 * Math.PI * r
  const segs = Object.entries(accounts || {})
    .map(([k, v]) => ({ label: titleCase(k.replace(/_/g, ' ')), value: Number(v) || 0 }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((s, i) => ({ ...s, color: ACCT_COLORS[i % ACCT_COLORS.length] }))
  const total = segs.reduce((a, s) => a + s.value, 0)
  let offset = 0
  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" style={{ filter: 'drop-shadow(0 3px 5px rgba(0,0,0,0.20))' }}>
          <circle cx={c} cy={c} r={r} fill="none" stroke="var(--line)" strokeWidth={thickness} />
          {total > 0 && segs.map((s, i) => {
            const len = (s.value / total) * circ
            const gap = segs.length > 1 ? circ * 0.012 : 0
            const draw = Math.max(0, len - gap)
            const el = <circle key={i} cx={c} cy={c} r={r} fill="none" stroke={s.color} strokeWidth={thickness} strokeDasharray={`${draw} ${circ - draw}`} strokeDashoffset={-offset} strokeLinecap="round" />
            offset += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-ink-3">Net Worth</div>
            <div className="text-[15px] font-bold text-success tnum leading-tight mt-0.5">{money(netWorth)}</div>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2 min-w-0 flex-1">
        {segs.length === 0 && <div className="text-[12px] text-ink-3">No positive balances.</div>}
        {segs.map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-[12px]">
            <span className="size-2 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="text-ink-2 flex-1 truncate">{s.label} <span className="text-ink-3">({total ? Math.round((s.value / total) * 100) : 0}%)</span></span>
            <span className="text-ink font-semibold tnum">{money(s.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── Overview ── */
function OverviewTab({ p, accounts, netWorth, sm, id, canEdit, onSaved, editMode, setEditMode, vehiclesQ, housesQ, flags, setTab }) {
  const toast = useToast()
  const [charForm, setCharForm] = useState({})
  const [moneyForm, setMoneyForm] = useState({})

  // One "Edit Player" toggle (editMode) drives every editable section. Saving
  // commits character fields, job/grade, group and account balances together —
  // each via its own endpoint, and only when that section actually changed.
  const saveAll = useMutation({
    mutationFn: async () => {
      await api.put(`/players/${enc(id)}/character`, charForm)
      if (charForm.job && (charForm.job !== p.job || String(charForm.job_grade ?? '') !== String(p.job_grade ?? '')))
        await api.put(`/players/${enc(id)}/job`, { job: charForm.job, job_grade: Number(charForm.job_grade) || 0 })
      if ((charForm.group ?? '') !== (p.group || p.group_name || ''))
        await api.put(`/players/${enc(id)}/group`, { group: charForm.group })
      const norm = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v) || 0]))
      const newMoney = norm(moneyForm)
      if (JSON.stringify(newMoney) !== JSON.stringify(norm(accounts)))
        await api.put(`/players/${enc(id)}/accounts`, { accounts: newMoney })
    },
    onSuccess: () => { onSaved(); toast.success('Player updated'); setEditMode(false) },
    onError: (e) => toast.error(errMsg(e)),
  })

  // Seed every editable form when edit mode is turned on.
  useEffect(() => {
    if (editMode) {
      setCharForm({ firstname: p.firstname || '', lastname: p.lastname || '', dateofbirth: p.dateofbirth || '', sex: p.sex || '', height: p.height || '', phone_number: p.phone_number || '', last_property: p.last_property || '', job: p.job || '', job_grade: p.job_grade ?? 0, group: p.group || p.group_name || '' })
      setMoneyForm({ ...accounts })
    }
  }, [editMode]) // eslint-disable-line react-hooks/exhaustive-deps

  const age = (() => { const d = p.dateofbirth ? new Date(p.dateofbirth) : null; return d && !Number.isNaN(d.getTime()) ? Math.floor((Date.now() - d.getTime()) / 31557600000) : null })()

  const charFields = [
    { k: 'firstname', label: 'First Name', edit: true },
    { k: 'job', label: 'Job', edit: true, display: () => titleCase(p.job || 'unemployed') },
    { k: 'lastname', label: 'Last Name', edit: true },
    { k: 'group', label: 'Group', edit: true, display: () => titleCase(p.group || p.group_name || 'user') },
    { k: 'dateofbirth', label: age != null ? `Date of Birth · ${age}y` : 'Date of Birth', edit: true },
    { k: 'last_property', label: 'Last Property', edit: true },
    { k: 'sex', label: 'Gender', edit: true, display: (v) => titleCase(v || '') || '—' },
    { k: 'job_grade', label: 'Grade', edit: true, type: 'number', display: () => p.job_grade ?? 0 },
    { k: 'nationality', label: 'Nationality' },
    { k: 'height', label: 'Height', edit: true },
    { k: 'phone_number', label: 'Phone', edit: true },
    { k: '__created', label: 'Created', display: () => (sm.first_seen ? dateOnly(sm.first_seen) : '—') },
  ]

  const ipInfoQ = useQuery({
    queryKey: ['player', id, 'ipinfo', sm.currentIp],
    queryFn: () => api.get(`/players/${enc(id)}/ipinfo`, { params: { ip: sm.currentIp } }).then((r) => r.data),
    enabled: !!sm.currentIp && !isPrivateIp(sm.currentIp),
    staleTime: 60 * 60 * 1000,
  })

  // Job picker (edit mode): all jobs + the grades for whichever job is selected.
  const jobsQ = useQuery({ queryKey: ['jobs'], queryFn: () => api.get('/jobs').then((r) => r.data), enabled: editMode, staleTime: 5 * 60 * 1000 })
  const gradesQ = useQuery({ queryKey: ['jobgrades', charForm.job], queryFn: () => api.get(`/jobs/${enc(charForm.job)}/grades`).then((r) => r.data), enabled: editMode && !!charForm.job, staleTime: 5 * 60 * 1000 })

  const recent = sm.recentChanges || []
  const vehList = vehiclesQ?.data || []
  const houseList = housesQ?.data || []
  const ids = sm.playerIdentifiers || []
  const findId = (prefix) => { const v = ids.find((x) => String(x).startsWith(prefix + ':')); return v ? v.split(':').slice(1).join(':') : '—' }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Column 1 — character + activity */}
      <div className="flex flex-col gap-5">
        <Card className="p-0">
          <CardHeader icon={User} title="Character Details" subtitle="Identity, job & group" aside={canEdit && (editMode
            ? <div className="flex gap-1.5"><IconButton size="sm" disabled={saveAll.isPending} onClick={() => saveAll.mutate()} aria-label="Save"><Check className="size-4 text-success" /></IconButton><IconButton size="sm" onClick={() => setEditMode(false)} aria-label="Cancel"><X className="size-4" /></IconButton></div>
            : <IconButton size="sm" onClick={() => setEditMode(true)} aria-label="Edit"><Pencil className="size-4" /></IconButton>)} />
          <CardBody className="grid grid-cols-2 gap-x-6 gap-y-3.5">
            {charFields.map(({ k, label, display, edit, type }) => {
              const raw = p[k]
              const shown = display ? display(raw) : (raw === 0 || raw ? raw : '—')
              return (
                <div key={k} className="min-w-0">
                  <div className="text-[9.5px] font-bold uppercase tracking-wider text-ink-3 mb-1 truncate">{label}</div>
                  {!(editMode && edit)
                    ? <div className="text-[13px] font-semibold text-ink truncate">{shown}</div>
                    : k === 'job'
                    ? <Select value={charForm.job ?? ''} onChange={(e) => setCharForm({ ...charForm, job: e.target.value, job_grade: 0 })} className="h-7 text-[12.5px] px-2 pr-7">
                        {charForm.job && !(jobsQ.data || []).some((j) => j.name === charForm.job) && <option value={charForm.job}>{titleCase(charForm.job)}</option>}
                        {(jobsQ.data || []).map((j) => <option key={j.name} value={j.name}>{j.label || titleCase(j.name)}</option>)}
                      </Select>
                    : k === 'job_grade'
                    ? <Select value={String(charForm.job_grade ?? 0)} onChange={(e) => setCharForm({ ...charForm, job_grade: Number(e.target.value) })} className="h-7 text-[12.5px] px-2 pr-7" disabled={gradesQ.isLoading}>
                        {(gradesQ.data || []).length === 0 && <option value={charForm.job_grade ?? 0}>Grade {charForm.job_grade ?? 0}</option>}
                        {(gradesQ.data || []).map((g) => <option key={g.grade} value={g.grade}>Grade {g.grade}{g.label ? ` · ${g.label}` : ''}</option>)}
                      </Select>
                    : <Input type={type || 'text'} value={charForm[k] ?? ''} onChange={(e) => setCharForm({ ...charForm, [k]: e.target.value })} className="h-7 text-[12.5px] px-2" />}
                </div>
              )
            })}
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={Activity} title="Recent Activity" subtitle="Latest staff changes" aside={<button onClick={() => setTab('auditlog')} className="text-[12px] font-medium text-accent hover:underline">View All</button>} />
          <CardBody className="p-0">
            {!recent.length ? <div className="px-5 py-10 text-center text-[13px] text-ink-3">No recent activity recorded.</div>
              : recent.map((a, i) => (
                <div key={i} className="flex items-start gap-3 px-5 py-3 border-t border-line first:border-t-0">
                  <IconTile icon={Activity} tone="accent" size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-ink font-medium truncate">{a.action}</div>
                    <div className="text-[11.5px] text-ink-3 truncate">{a.performer_name || a.performed_by || 'System'}</div>
                  </div>
                  <span className="text-[11.5px] text-ink-3 shrink-0 tnum whitespace-nowrap">{relativeTime(a.created_at)}</span>
                </div>
              ))}
          </CardBody>
        </Card>
      </div>

      {/* Column 2 — financials + vehicles */}
      <div className="flex flex-col gap-5">
        <Card className="p-0">
          <CardHeader icon={Wallet} title="Financial Overview" subtitle="Account composition" aside={canEdit && (editMode
            ? <div className="flex gap-1.5"><IconButton size="sm" disabled={saveAll.isPending} onClick={() => saveAll.mutate()} aria-label="Save"><Check className="size-4 text-success" /></IconButton><IconButton size="sm" onClick={() => setEditMode(false)} aria-label="Cancel"><X className="size-4" /></IconButton></div>
            : <IconButton size="sm" onClick={() => setEditMode(true)} aria-label="Edit"><Pencil className="size-4" /></IconButton>)} />
          <CardBody>
            {editMode ? (
              <div className="flex flex-col gap-2.5">
                {Object.entries(accounts).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-ink-2 capitalize">{k.replace(/_/g, ' ')}</span>
                    <Input type="number" value={moneyForm[k] ?? 0} onChange={(e) => setMoneyForm({ ...moneyForm, [k]: e.target.value })} className="h-8 w-36 text-right text-[13px]" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <Metric label="Net Worth" value={money(netWorth)} tone="success" />
                  <Metric label="Bank Balance" value={money(accounts.bank ?? 0)} />
                  <Metric label="Cash on Hand" value={money(accounts.money ?? accounts.cash ?? 0)} />
                  {'black_money' in accounts && <Metric label="Black Money" value={money(accounts.black_money)} tone="danger" />}
                </div>
                <div className="h-px bg-line mb-4" />
                <FinanceDonut accounts={accounts} netWorth={netWorth} />
              </>
            )}
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={Car} title="Vehicle Summary" subtitle={`${vehList.length} owned`} aside={<button onClick={() => setTab('vehicles')} className="text-[12px] font-medium text-accent hover:underline">View All</button>} />
          <CardBody className="p-0">
            {vehiclesQ?.isLoading ? <div className="p-5"><Loading /></div>
              : !vehList.length ? <div className="px-5 py-8 text-center text-[13px] text-ink-3">No vehicles owned.</div>
              : vehList.slice(0, 4).map((v) => (
                <div key={v.plate} className="flex items-center gap-3 px-5 py-3 border-t border-line first:border-t-0">
                  <IconTile icon={Car} tone="accent" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-ink truncate">{v.model ? v.model.replace(/_/g, ' ').toUpperCase() : '—'}</div>
                    <div className="text-[11px] text-ink-3 capitalize truncate">{v.type || 'car'}{v.parking ? ` · ${v.parking}` : ''}</div>
                  </div>
                  <span className="rounded-md border border-warning/35 bg-warning-soft px-2 py-1 text-[11px] font-bold mono text-warning shrink-0">{v.plate}</span>
                  {v.impound ? <Badge tone="danger">Impound</Badge> : (v.stored || v.in_garage) ? <Badge tone="success" dot>Stored</Badge> : <Badge tone="neutral">Out</Badge>}
                </div>
              ))}
            {vehList.length > 0 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-line text-[12px]">
                <span className="text-ink-3">Total Vehicles</span>
                <span className="text-ink font-semibold tnum">{vehList.length}</span>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Column 3 — properties + account + notes */}
      <div className="flex flex-col gap-5">
        <Card className="p-0">
          <CardHeader icon={Home} title="Properties & Assets" subtitle={`${houseList.length} owned`} aside={<button onClick={() => setTab('properties')} className="text-[12px] font-medium text-accent hover:underline">View All</button>} />
          <CardBody className="p-0">
            {housesQ?.isLoading ? <div className="p-5"><Loading /></div>
              : !houseList.length ? <div className="px-5 py-8 text-center text-[13px] text-ink-3">No properties owned.</div>
              : houseList.slice(0, 3).map((h, i) => (
                <div key={h.houseId ?? i} className="flex items-center gap-3 px-5 py-3 border-t border-line first:border-t-0">
                  <IconTile icon={Home} tone="accent" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-ink truncate">{h.address || h.houseId || '—'}</div>
                    <div className="text-[11px] text-ink-3 truncate">{h.shell_model || 'Residential'}</div>
                  </div>
                  {h.for_sale ? <Badge tone="warning">{money(h.sale_price)}</Badge> : <Badge tone="success">Owned</Badge>}
                </div>
              ))}
            <div className="flex items-center justify-between px-5 py-3 border-t border-line text-[12px]">
              <span className="text-ink-3">Total Properties</span>
              <span className="text-ink font-semibold tnum">{houseList.length}</span>
            </div>
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={Fingerprint} title="Account & Connections" />
          <CardBody className="flex flex-col gap-2.5">
            <Row label="Citizen ID" value={p.citizenid || '—'} />
            <Row label="Account Created" value={sm.first_seen ? dateTime(sm.first_seen) : '—'} />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-ink-2">Linked Characters</span>
              <button onClick={() => setTab('connections')} className="text-[12px] font-medium text-accent hover:underline">{sm.siblingCount ?? 0} · View</button>
            </div>
            <div className="h-px bg-line my-1" />
            <ConnRow label="Discord" value={findId('discord')} />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-ink-2">IP Address (Last Seen)</span>
              {sm.currentIp
                ? <a href={`https://ipinfo.io/${sm.currentIp}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-medium text-accent mono hover:underline">{sm.currentIp}<ExternalLink className="size-3" /></a>
                : <span className="text-[12px] text-ink-3 mono">—</span>}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-ink-2">Country (Last Seen)</span>
              {!sm.currentIp
                ? <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3"><Globe className="size-3.5" /> —</span>
                : isPrivateIp(sm.currentIp)
                ? <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3"><Globe className="size-3.5" /> Local network</span>
                : ipInfoQ.data?.countryCode
                  ? <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-ink">
                      <img src={`https://flagcdn.com/24x18/${ipInfoQ.data.countryCode.toLowerCase()}.png`} srcSet={`https://flagcdn.com/48x36/${ipInfoQ.data.countryCode.toLowerCase()}.png 2x`} width="20" height="15" alt={ipInfoQ.data.country || ipInfoQ.data.countryCode} className="rounded-[2px] ring-1 ring-line shrink-0" />
                      {ipInfoQ.data.country || ipInfoQ.data.countryCode}
                    </span>
                  : <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-3"><Globe className="size-3.5" /> {ipInfoQ.isLoading ? 'Locating…' : '—'}</span>}
            </div>
          </CardBody>
        </Card>

        <Card className="p-0">
          <CardHeader icon={FileText} title="Notes & Admin Flags" aside={<button onClick={() => setTab('history')} className="text-[12px] font-medium text-accent hover:underline">View All</button>} />
          <CardBody className="p-0">
            {!flags.length ? <div className="px-5 py-6 text-center text-[13px] text-ink-3">No notes or flags on record.</div>
              : flags.slice(0, 3).map((f, i) => (
                <div key={f.id ?? i} className="flex items-start gap-3 px-5 py-3 border-t border-line first:border-t-0">
                  <IconTile icon={Flag} tone={Number(f.flagged) > 0 ? 'danger' : 'neutral'} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-ink truncate">{f.reason || '—'}</div>
                    <div className="text-[11px] text-ink-3">{f.added_by_name || 'Unknown'} · {f.timestamp ? dateOnly(f.timestamp) : '—'}</div>
                  </div>
                </div>
              ))}
            <div className="px-5 py-3 border-t border-line">
              <Button variant="secondary" size="sm" className="w-full justify-center" onClick={() => toast.success('Notes aren’t wired to a backend yet — manage flags from the History tab.')}>
                <Plus className="size-4" /> Add Note
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

const Metric = ({ label, value, tone }) => (
  <div>
    <div className="text-[10px] font-bold uppercase tracking-wider text-ink-3 mb-1">{label}</div>
    <div className={cn('text-[15px] font-bold tnum', tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : 'text-ink')}>{value}</div>
  </div>
)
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
function VehiclesTab({ q, canEdit, canDelete, id, onSaved }) {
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

/* ── Properties ── */
function PropertiesTab({ q }) {
  return (
    <Card className="p-0 overflow-hidden">
      <CardHeader icon={Home} title="Properties" subtitle="Owned housing & assets" />
      <DataTable columns={houseCols} rows={q.data || []} loading={q.isLoading} error={q.isError} onRetry={q.refetch} rowKey={(r, i) => r.houseId ?? i} emptyIcon={Home} emptyTitle="No properties" />
    </Card>
  )
}

/* ── Flags / History ── */
function FlagsTab({ flags, canDelete, onSaved }) {
  const toast = useToast()
  const [delT, setDelT] = useState(null)
  const delMut = useMutation({ mutationFn: (fid) => api.delete(`/flagged/${fid}`), onSuccess: () => { onSaved(); toast.success('Flag removed'); setDelT(null) }, onError: (e) => toast.error(errMsg(e)) })
  const STATUS = { 1: ['Flagged', 'danger'], 2: ['Soft Ban', 'warning'], 0: ['Disabled', 'neutral'] }
  const cols = [
    { key: 'status', header: 'Status', width: 100, render: (f) => { const s = STATUS[f.flagged] || STATUS[0]; return <Badge tone={s[1]}>{s[0]}</Badge> } },
    { key: 'reason', header: 'Reason', render: (f) => <span className="text-ink">{f.reason}</span> },
    { key: 'admin', header: 'Admin Only', width: 100, render: (f) => f.admin_only ? <Badge tone="neutral">Yes</Badge> : <span className="text-ink-3">—</span> },
    { key: 'by', header: 'Added By', width: 150, cellClass: 'text-ink-2 text-[12px]', render: (f) => f.added_by_name || '—' },
    { key: 'date', header: 'Date', width: 160, cellClass: 'text-ink-3 text-[12px]', render: (f) => dateTime(f.timestamp) },
    (canDelete) && { key: 'a', header: '', width: 56, align: 'right', render: (f) => <RowActions><IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(f)} aria-label="Remove"><Trash2 className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)
  return (
    <Card className="p-0 overflow-hidden">
      <CardHeader icon={Gavel} title="History" subtitle="Flags & soft-bans on this character" />
      <DataTable columns={cols} rows={flags} rowKey={(f, i) => f.id ?? i} emptyIcon={Gavel} emptyTitle="Clean record" emptyMessage="No flags on record." />
      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Remove Flag" message="Remove this flag?" confirmLabel="Remove" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </Card>
  )
}

/* ── Financials ── */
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
      <CardHeader icon={Receipt} title="Financials" subtitle="Invoices & transfers" />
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
  return <Card className="p-0 overflow-hidden"><CardHeader icon={ScrollText} title="Audit Log" subtitle="Every staff action on this character" /><DataTable columns={cols} rows={q.data || []} loading={q.isLoading} error={q.isError} onRetry={q.refetch} rowKey={(a, i) => i} emptyIcon={ScrollText} emptyTitle="No audit entries" /></Card>
}

/* ── Connections ── */
function ConnectionsTab({ q, copy, playerIds }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card className="p-0">
        <CardHeader icon={Fingerprint} title="Linked Identifiers" subtitle="All known identifiers for this account" />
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
        <CardHeader icon={History} title="Connection History" subtitle="Recent IPs & client identifiers" />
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

const houseCols = [
  { key: 'houseId', header: 'ID', width: 100, render: (r) => <span className="mono text-ink-2 text-[12px]">{r.houseId}</span> },
  { key: 'address', header: 'Address', render: (r) => r.address || '—' },
  { key: 'locked', header: 'Locked', width: 90, render: (r) => r.locked ? <Badge tone="danger">Locked</Badge> : <Badge tone="success">Open</Badge> },
  { key: 'sale', header: 'For Sale', width: 110, render: (r) => r.for_sale ? <Badge tone="warning">{money(r.sale_price)}</Badge> : <span className="text-ink-3">—</span> },
  { key: 'shell', header: 'Shell', render: (r) => <span className="text-ink-3 text-[12px]">{r.shell_model || '—'}</span> },
]
