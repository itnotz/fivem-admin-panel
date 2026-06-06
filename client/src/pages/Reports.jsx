import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import {
  FileText, Clock, Calendar, Timer, User, Copy, ExternalLink, ChevronLeft, ChevronRight, X,
} from 'lucide-react'
import api from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { num, duration, dateTime } from '../lib/format.js'
import {
  PageHeader, Card, CardHeader, CardBody, StatCard, SearchInput, Select, Input,
  Button, Badge, Sheet, DataTable, Avatar, Loading,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const LIMIT = 25
const todayStr = () => new Date().toISOString().slice(0, 10)
const isSelfClosed = (r) => r.closed_by_name === '(Self-Closed)'
const closeTone = (m) => (m == null ? 'neutral' : m < 5 ? 'success' : m < 15 ? 'warning' : 'danger')

const QUICK = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'self', label: 'Self-Closed' },
  { key: 'staff', label: 'Staff-Closed' },
  { key: 'slow', label: 'Slow (>10m)' },
]

export default function Reports() {
  const navigate = useNavigate()
  const toast = useToast()
  const [sp] = useSearchParams()

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('created_at|desc')
  const [dateFrom, setDateFrom] = useState(sp.get('dateFrom') || '')
  const [dateTo, setDateTo] = useState(sp.get('dateTo') || '')
  const [quick, setQuick] = useState('')
  const [extra, setExtra] = useState({ closedByName: sp.get('closedByName') || '', playerName: sp.get('playerName') || '', selfClosed: sp.get('selfClosed') || '', staffClosed: '', slowOnly: sp.get('slowOnly') || '' })
  const [page, setPage] = useState(1)
  const [drawer, setDrawer] = useState(null)
  const debSearch = useDebounce(search, 320)
  useEffect(() => { setPage(1) }, [debSearch, status, sort, dateFrom, dateTo, extra])

  const [sortBy, sortOrder] = sort.split('|')
  const { data: stats } = useQuery({ queryKey: ['reports-stats'], queryFn: () => api.get('/reports/stats').then((r) => r.data) })
  const { data: staff = [] } = useQuery({ queryKey: ['reports-staff'], queryFn: () => api.get('/reports/analytics/staff').then((r) => r.data) })
  const { data: players = { top: [], repeat: [] } } = useQuery({ queryKey: ['reports-players'], queryFn: () => api.get('/reports/analytics/players').then((r) => r.data) })
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports', { search: debSearch, status, sortBy, sortOrder, dateFrom, dateTo, extra, page }],
    queryFn: () => api.get('/reports', { params: {
      search: debSearch || undefined, status: status || undefined, sortBy, sortOrder, page, limit: LIMIT,
      dateFrom: dateFrom || undefined, dateTo: dateTo || undefined,
      closedByName: extra.closedByName || undefined, playerName: extra.playerName || undefined,
      selfClosed: extra.selfClosed || undefined, staffClosed: extra.staffClosed || undefined, slowOnly: extra.slowOnly || undefined,
    } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.rows || []
  const total = data?.total || 0
  const pages = Math.max(1, Math.ceil(total / LIMIT))

  const applyQuick = (key) => {
    if (quick === key) { setQuick(''); setDateFrom(''); setDateTo(''); setExtra({ ...extra, selfClosed: '', staffClosed: '', slowOnly: '' }); return }
    setQuick(key)
    const next = { dateFrom: '', dateTo: '', selfClosed: '', staffClosed: '', slowOnly: '' }
    if (key === 'today') { next.dateFrom = todayStr(); next.dateTo = todayStr() }
    if (key === 'week') { const d = new Date(); d.setDate(d.getDate() - d.getDay() + 1); next.dateFrom = d.toISOString().slice(0, 10); next.dateTo = todayStr() }
    if (key === 'month') { const d = new Date(); d.setDate(1); next.dateFrom = d.toISOString().slice(0, 10); next.dateTo = todayStr() }
    if (key === 'self') next.selfClosed = 'true'
    if (key === 'staff') next.staffClosed = 'true'
    if (key === 'slow') next.slowOnly = 'true'
    setDateFrom(next.dateFrom); setDateTo(next.dateTo)
    setExtra({ ...extra, selfClosed: next.selfClosed, staffClosed: next.staffClosed, slowOnly: next.slowOnly })
  }
  const clearAll = () => { setSearch(''); setStatus(''); setSort('created_at|desc'); setDateFrom(''); setDateTo(''); setQuick(''); setExtra({ closedByName: '', playerName: '', selfClosed: '', staffClosed: '', slowOnly: '' }) }
  const copy = (t) => { navigator.clipboard?.writeText(t); toast.success('Copied') }

  const s = stats || {}
  const trend = s.weekTrend || {}
  const statCards = [
    { key: 'total', icon: FileText, tone: 'accent', value: num(s.total), label: 'Total Reports', sub: 'All time' },
    { key: 'today', icon: Clock, tone: 'purple', value: num(s.today), label: 'Today', sub: 'Reports today', quick: 'today' },
    { key: 'week', icon: Calendar, tone: 'success', value: num(trend.thisWeek), label: 'This Week', sub: trend.change != null ? `${trend.change > 0 ? '↑' : '↓'}${Math.abs(trend.change)}% vs last week` : 'vs last week', quick: 'week' },
    { key: 'avg', icon: Timer, tone: 'warning', value: s.avgCloseMinutes != null ? duration(s.avgCloseMinutes) : '—', label: 'Avg Close Time', sub: 'Staff-closed' },
    { key: 'self', icon: User, tone: 'neutral', value: `${s.selfClosedPct || 0}%`, label: 'Self-Closed', sub: `${num(s.selfClosedCount)} reports`, quick: 'self' },
  ]

  const columns = [
    { key: 'id', header: 'ID', width: 70, render: (r) => <span className="rounded-md bg-hover border border-line px-2 py-0.5 text-[12px] font-bold mono">#{r.id}</span> },
    { key: 'player', header: 'Player', render: (r) => (<div className="min-w-0"><div className="font-semibold text-ink truncate">{r.player_name || '—'}</div>{(r.player_identifier || r.identifier) && <div className="text-[10.5px] text-ink-3 mono truncate max-w-[240px]">{r.player_identifier || r.identifier}</div>}</div>) },
    { key: 'status', header: 'Status', width: 100, render: (r) => <Badge tone={r.status === 'open' ? 'success' : 'neutral'}>{r.status || 'closed'}</Badge> },
    { key: 'closed_by', header: 'Closed By', render: (r) => isSelfClosed(r) ? <Badge tone="purple">Self-Closed</Badge> : <span className="text-ink-2">{r.closed_by_name || '—'}</span> },
    { key: 'close', header: 'Close Time', width: 110, render: (r) => r.close_minutes != null ? <Badge tone={closeTone(r.close_minutes)}>{duration(r.close_minutes)}</Badge> : <span className="text-ink-3">—</span> },
    { key: 'created', header: 'Created', width: 160, cellClass: 'text-ink-3 text-[12px]', render: (r) => dateTime(r.created_at) },
  ]

  return (
    <div>
      <PageHeader title="Reports" subtitle="Player reports & resolution analytics" />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 mb-5">
        {statCards.map((c) => <StatCard key={c.key} icon={c.icon} tone={c.tone} value={c.value} label={c.label} sub={c.sub} onClick={c.quick ? () => applyQuick(c.quick) : undefined} />)}
      </div>

      <Card className="p-4 mb-5">
        <div className="flex items-center gap-2.5 flex-wrap mb-3">
          <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by ID, player, identifier, staff…" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto min-w-[120px]"><option value="">All Status</option><option value="open">Open</option><option value="closed">Closed</option></Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto min-w-[150px]"><option value="created_at|desc">Newest</option><option value="created_at|asc">Oldest</option><option value="close_minutes|asc">Fastest close</option><option value="close_minutes|desc">Slowest close</option></Select>
          <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setQuick('') }} className="w-auto" />
          <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setQuick('') }} className="w-auto" />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {QUICK.map((q) => (
            <button key={q.key} onClick={() => applyQuick(q.key)} className={cn('h-7 px-3 rounded-full border text-[12px] font-medium transition-colors', quick === q.key ? 'bg-accent-soft border-accent/30 text-accent' : 'border-line text-ink-3 hover:bg-hover hover:text-ink-2')}>{q.label}</button>
          ))}
          {(extra.closedByName || extra.playerName) && <Badge tone="accent">filtered: {extra.closedByName || extra.playerName}</Badge>}
          <button onClick={clearAll} className="h-7 px-3 rounded-full text-[12px] text-ink-3 hover:text-ink ml-1">Clear</button>
        </div>
      </Card>

      <Card className="overflow-hidden p-0 mb-5">
        <DataTable columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch} onRowClick={(r) => setDrawer(r)} rowKey={(r) => r.id} emptyIcon={FileText} emptyTitle="No reports found" />
        {total > 0 && (
          <div className="flex items-center gap-3 px-4 py-3 border-t border-line">
            <span className="text-[12px] text-ink-3 tnum">{(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {num(total)}</span>
            <div className="ml-auto flex items-center gap-1">
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></Button>
              <span className="text-[12px] text-ink-2 tnum px-1">{page} / {pages}</span>
              <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></Button>
            </div>
          </div>
        )}
      </Card>

      {/* Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-0">
          <CardHeader title="Staff Leaderboard" subtitle="Top closers" />
          <CardBody className="flex flex-col gap-1">
            {staff.slice(0, 10).map((m, i) => (
              <button key={i} onClick={() => { setExtra({ ...extra, closedByName: m.closed_by_name }); setQuick('') }} className="flex items-center gap-3 rounded-xl p-2 -mx-1 hover:bg-hover text-left">
                <span className={cn('grid place-items-center size-6 rounded-full text-[11px] font-bold tnum', i < 3 ? 'bg-accent-soft text-accent' : 'bg-hover text-ink-3')}>{i + 1}</span>
                <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium text-ink truncate">{m.closed_by_name || '—'}</span><span className="block text-[11px] text-ink-3">avg {duration(m.avg_minutes)} · fastest {duration(m.fastest_minutes)}</span></span>
                <span className="text-[13px] font-bold tnum text-ink">{num(m.total_closed)}</span>
              </button>
            ))}
            {!staff.length && <div className="text-[13px] text-ink-3 py-4 text-center">No data yet.</div>}
          </CardBody>
        </Card>
        <Card className="p-0">
          <CardHeader title="Frequent Reporters" subtitle="Most reports filed" />
          <CardBody className="flex flex-col gap-1">
            {(players.repeat || players.top || []).slice(0, 10).map((p, i) => (
              <button key={i} onClick={() => { p.player_name && setExtra({ ...extra, playerName: p.player_name }); setQuick('') }} className="flex items-center gap-3 rounded-xl p-2 -mx-1 hover:bg-hover text-left">
                <Avatar name={p.player_name} size="sm" />
                <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium text-ink truncate">{p.player_name || '—'}</span>{p.identifier && <span className="block text-[10.5px] text-ink-3 mono truncate">{p.identifier}</span>}</span>
                <span className="text-[13px] font-bold tnum text-warning">{num(p.cnt || p.count || p.total)}</span>
              </button>
            ))}
            {!(players.repeat || players.top || []).length && <div className="text-[13px] text-ink-3 py-4 text-center">No data yet.</div>}
          </CardBody>
        </Card>
      </div>

      {/* Detail drawer */}
      <Sheet open={!!drawer} onOpenChange={(v) => !v && setDrawer(null)} title={drawer ? `Report #${drawer.id}` : ''}
        aside={drawer && <Badge tone={drawer.status === 'open' ? 'success' : 'neutral'}>{drawer.status || 'closed'}</Badge>}>
        {drawer && (
          <div className="flex flex-col gap-5">
            <section>
              <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 mb-2">Player</div>
              <div className="flex items-center gap-3">
                <Avatar name={drawer.player_name} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-ink">{drawer.player_name || '—'}</div>
                  {(drawer.player_identifier || drawer.identifier) && <button onClick={() => copy(drawer.player_identifier || drawer.identifier)} className="text-[11px] text-ink-3 mono inline-flex items-center gap-1 hover:text-ink">{drawer.player_identifier || drawer.identifier} <Copy className="size-3" /></button>}
                </div>
                {(drawer.player_identifier || drawer.identifier) && <Button size="sm" variant="secondary" onClick={() => navigate(`/players/${encodeURIComponent(drawer.player_identifier || drawer.identifier)}`)}><ExternalLink className="size-3.5" /> Profile</Button>}
              </div>
            </section>
            {drawer.message && <section><div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 mb-2">Report</div><p className="text-[13px] text-ink-2 leading-relaxed">{drawer.message}</p></section>}
            <section>
              <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3 mb-2">Timeline</div>
              <div className="flex flex-col gap-2 text-[13px]">
                <div className="flex justify-between"><span className="text-ink-3">Opened</span><span className="text-ink">{dateTime(drawer.created_at)}</span></div>
                <div className="flex justify-between"><span className="text-ink-3">Closed</span><span className="text-ink">{drawer.closed_at ? dateTime(drawer.closed_at) : (drawer.status === 'open' ? 'Still open' : '—')}</span></div>
                {drawer.close_minutes != null && <div className="flex justify-between items-center"><span className="text-ink-3">Duration</span><Badge tone={closeTone(drawer.close_minutes)}>{duration(drawer.close_minutes)}</Badge></div>}
                <div className="flex justify-between"><span className="text-ink-3">Closed By</span><span className="text-ink">{isSelfClosed(drawer) ? 'Self-Closed' : (drawer.closed_by_name || '—')}</span></div>
              </div>
            </section>
            <section className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => copy(String(drawer.id))}><Copy className="size-3.5" /> Copy ID</Button>
              {drawer.closed_by_name && !isSelfClosed(drawer) && <Button size="sm" variant="secondary" onClick={() => { setExtra({ ...extra, closedByName: drawer.closed_by_name }); setDrawer(null) }}>Reports by {drawer.closed_by_name}</Button>}
            </section>
          </div>
        )}
      </Sheet>
    </div>
  )
}
