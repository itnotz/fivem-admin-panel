import { useEffect, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import {
  Activity, LogIn, Package, Car, CreditCard, Crosshair, Skull,
  HeartPulse, Briefcase, RefreshCw, MapPin, X, Gavel, FileText, ShieldCheck,
} from 'lucide-react'
import api from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { money } from '../lib/format.js'
import {
  PageHeader, Card, SearchInput, Select, FilterChips, DataTable, Pagination,
  Badge, Avatar, Button,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

// Each activity category → its label, semantic tone and icon.
// Tone is reserved for MEANING (combat/death/moderation = danger, economy = good).
//
// Which of these actually appear is decided by the server: /activity/filters
// reports the categories this database can supply, and the chips are built from
// that. The extra entries below (connection, inventory, combat, death, medical)
// are kept so the page lights up automatically if a game-side event log is
// added later — they simply never render while no table backs them.
const CATEGORIES = {
  connection: { label: 'Connection', tone: 'neutral', icon: LogIn },
  inventory:  { label: 'Inventory',  tone: 'accent',  icon: Package },
  vehicle:    { label: 'Vehicles',   tone: 'accent',  icon: Car },
  economy:    { label: 'Economy',    tone: 'success', icon: CreditCard },
  combat:     { label: 'Combat',     tone: 'danger',  icon: Crosshair },
  death:      { label: 'Death',      tone: 'danger',  icon: Skull },
  medical:    { label: 'Medical',    tone: 'success', icon: HeartPulse },
  job:        { label: 'Jobs',       tone: 'neutral', icon: Briefcase },
  moderation: { label: 'Moderation', tone: 'danger',  icon: Gavel },
  report:     { label: 'Reports',    tone: 'warning', icon: FileText },
  staff:      { label: 'Staff Actions', tone: 'accent', icon: ShieldCheck },
}

const FALLBACK_CATEGORY = { label: 'Event', tone: 'neutral', icon: Activity }

export default function ActivityLog() {
  const [search, setSearch] = useState('')
  const [character, setCharacter] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, character, vehicle, category, limit])

  const { data: filters } = useQuery({
    queryKey: ['activity-filters'],
    queryFn: () => api.get('/activity/filters').then((r) => r.data),
  })
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['activity', { search: debSearch, character, vehicle, category, page, limit }],
    queryFn: () => api.get('/activity', { params: { search: debSearch, character, vehicle, category, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const logs = data?.logs || []
  const total = data?.total || 0
  const chars = filters?.characters || []
  const vehs = filters?.vehicles || []

  // Only offer categories this database can actually supply. The server labels
  // each one; CATEGORIES supplies the icon and tone.
  const chips = [
    { key: '', label: 'All Events' },
    ...(filters?.categories || []).map(({ key, label }) => ({
      key,
      label: CATEGORIES[key]?.label || label,
      icon: (CATEGORIES[key] || FALLBACK_CATEGORY).icon,
    })),
  ]

  const hasFilters = !!(search || character || vehicle || category)
  const clear = () => { setSearch(''); setCharacter(''); setVehicle(''); setCategory('') }

  const columns = [
    {
      key: 'time', header: 'Time', width: 120, render: (l) => (
        <div className="leading-tight">
          <div className="text-[12.5px] text-ink-2">{new Date(l.timestamp).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</div>
          <div className="text-[11px] text-ink-3 mono">{new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        </div>
      ),
    },
    {
      key: 'category', header: 'Type', width: 140, render: (l) => {
        const c = CATEGORIES[l.category] || FALLBACK_CATEGORY
        const Icon = c.icon
        return <Badge tone={c.tone}><Icon className="size-3" />{c.label}</Badge>
      },
    },
    {
      key: 'character', header: 'Character', width: 190, render: (l) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={l.character?.name} size="sm" />
          <span className="text-[13px] font-medium text-ink truncate">{l.character?.name || '—'}</span>
        </div>
      ),
    },
    {
      key: 'details', header: 'Event', render: (l) => (
        <div className="min-w-0">
          <span className="text-[13px] text-ink">{l.details}</span>
          {(l.vehicle_plate || l.target_name || l.weapon || l.amount != null) && (
            <span className="flex flex-wrap items-center gap-1.5 mt-1">
              {l.vehicle_plate && <span className="rounded-md border border-warning/35 bg-warning-soft px-1.5 py-0.5 text-[10.5px] font-bold mono text-warning">{l.vehicle_plate}</span>}
              {l.target_name && <Badge tone="neutral">→ {l.target_name}</Badge>}
              {l.weapon && <Badge tone="danger">{l.weapon}</Badge>}
              {l.amount != null && <span className={cn('text-[11.5px] font-semibold tnum', l.amount < 0 ? 'text-danger' : 'text-success')}>{money(l.amount, { sign: true })}</span>}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'location', header: 'Location', width: 160, render: (l) => l.location
        ? <span className="inline-flex items-center gap-1 text-[12px] text-ink-3"><MapPin className="size-3 shrink-0" />{l.location}</span>
        : <span className="text-ink-3">—</span>,
    },
  ]

  return (
    <div>
      <PageHeader title="Activity Log" subtitle="One chronological feed across moderation, reports, economy, jobs and staff actions" />

      {/* Filters */}
      <Card className="p-3 mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by phrase — item, weapon, action, location…" />
          <Select value={character} onChange={(e) => setCharacter(e.target.value)} className="w-auto min-w-[170px]">
            <option value="">All characters</option>
            {chars.map((c) => <option key={c.identifier} value={c.identifier}>{c.name}</option>)}
          </Select>
          <Select value={vehicle} onChange={(e) => setVehicle(e.target.value)} className="w-auto min-w-[160px]">
            <option value="">All vehicles</option>
            {vehs.map((v) => <option key={v.plate} value={v.plate}>{v.plate}{v.label ? ` · ${v.label}` : ''}</option>)}
          </Select>
          <Button size="sm" variant="ghost" onClick={() => refetch()}><RefreshCw className={cn('size-3.5', isFetching && 'animate-spin-slow')} /> Refresh</Button>
          {hasFilters && <Button size="sm" variant="ghost" onClick={clear}><X className="size-3.5" /> Clear</Button>}
        </div>
        {chips.length > 1 && <FilterChips chips={chips} value={category} onChange={setCategory} className="mt-3" />}
      </Card>

      {/* Results */}
      <Card className="overflow-hidden p-0">
        <DataTable
          columns={columns} rows={logs} loading={isLoading} error={isError} onRetry={refetch}
          rowKey={(l) => l.id}
          emptyIcon={Activity} emptyTitle="No activity found" emptyMessage="No log entries match your filters."
        />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>
    </div>
  )
}
