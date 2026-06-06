import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Users, Car, Home, Smartphone, Flag, AlertTriangle, FileText,
  Database, ScanSearch, ChevronRight, Activity, TrendingUp, Clock,
  PieChart, ShieldAlert, HeartPulse, Trophy, History, Compass,
  CalendarClock, UserPlus, Radio,
} from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'
import { AmbientCanvas } from '../components/shell/AmbientCanvas.jsx'
import { StatCard, Card, CardHeader, CardBody, Badge, Avatar, Loading, IconTile, AnimatedList } from '../components/ui/index.js'
import { Sparkline, MiniBars, Donut } from '../components/ui/charts.jsx'
import { money, num, relativeTime, duration } from '../lib/format.js'

const SEV = { high: 'danger', medium: 'warning', low: 'neutral' }
// Soft accent chip for small inline icons (kept uniform — brand, not rainbow).
const softChip = { background: 'var(--accent-soft)', color: 'var(--accent)' }

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: sum, isLoading } = useQuery({ queryKey: ['dash-summary'], queryFn: () => api.get('/dashboard/summary').then((r) => r.data) })
  const { data: rep } = useQuery({ queryKey: ['dash-reports'], queryFn: () => api.get('/dashboard/report-widgets').then((r) => r.data) })
  const { data: feed = [] } = useQuery({ queryKey: ['notifications'], queryFn: () => api.get('/notifications').then((r) => r.data), refetchInterval: 60_000 })

  if (isLoading) return <Loading label="Loading dashboard" />
  const c = sum?.counts || {}
  const health = sum?.health || []
  const issues = health.filter((h) => h.status === 'issue' || h.status === 'warn').length
  const now = new Date()
  const hour = now.getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const dateStr = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  const timeStr = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

  // Decorative metrics share the brand accent; only Flags + Alerts carry a
  // semantic colour, because they actually signal "needs attention".
  const kpis = [
    { icon: Users, tone: 'accent', value: num(c.players), label: 'Characters', route: '/players' },
    { icon: Car, tone: 'accent', value: num(c.vehicles), label: 'Vehicles', route: '/vehicles' },
    { icon: Home, tone: 'accent', value: num(c.houses), label: 'Properties', route: '/housing' },
    { icon: Smartphone, tone: 'accent', value: num(c.phones), label: 'Phones', route: '/phones' },
    { icon: Flag, tone: 'warning', value: num(c.activeFlags), label: 'Active Flags', route: '/flagged' },
    { icon: AlertTriangle, tone: 'danger', value: num(issues), label: 'DB Alerts', route: '/content-audit' },
  ]

  // Distribution donut: a single-hue violet ramp so it reads as one palette.
  const entitySegments = [
    { label: 'Characters', value: c.players || 0, color: 'var(--accent)' },
    { label: 'Vehicles', value: c.vehicles || 0, color: 'color-mix(in srgb, var(--accent) 64%, #fff)' },
    { label: 'Properties', value: c.houses || 0, color: 'color-mix(in srgb, var(--accent) 40%, var(--ink-3))' },
    { label: 'Phones', value: c.phones || 0, color: 'var(--ink-3)' },
  ]
  // Status donut stays semantic (the colours mean something here).
  const sb = rep?.statusBreakdown || {}
  const statusSegments = [
    { label: 'Closed', value: sb.closed || 0, color: 'var(--green)' },
    { label: 'In Progress', value: sb.in_progress || 0, color: 'var(--accent)' },
    { label: 'Pending', value: sb.pending || 0, color: 'var(--amber)' },
    { label: 'Other', value: sb.other || 0, color: 'var(--ink-3)' },
  ]

  const shortcuts = [
    { label: 'Characters', icon: Users, route: '/players' },
    { label: 'Flagged', icon: Flag, route: '/flagged' },
    { label: 'Vehicles', icon: Car, route: '/vehicles' },
    { label: 'Phones', icon: Smartphone, route: '/phones' },
    { label: 'Housing', icon: Home, route: '/housing' },
    { label: 'SQL Browser', icon: Database, route: '/sql-browser' },
    { label: 'Reports', icon: FileText, route: '/reports' },
    { label: 'Content Audit', icon: ScanSearch, route: '/content-audit' },
  ]

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-line mb-6 bg-canvas-2">
        <span aria-hidden className="pointer-events-none absolute -top-24 -left-16 size-72 rounded-full blur-3xl opacity-25" style={{ background: 'var(--accent)' }} />
        <span aria-hidden className="pointer-events-none absolute -top-20 right-8 size-72 rounded-full blur-3xl opacity-[0.12]" style={{ background: 'var(--accent)' }} />
        <AmbientCanvas variant="dashboard" />
        <div className="relative z-10 px-7 py-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">
              <span className="size-1.5 rounded-full bg-accent" />{greet}
            </div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink mt-1.5">
              Welcome back, <span className="text-gradient">{user?.username}</span>
            </h1>
            <p className="text-[13px] text-ink-2 mt-1">Here's what's happening across Apollo Networks today.</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
              <CalendarClock className="size-4 text-ink-3" />{dateStr} · {timeStr}
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="success" dot>Database Online</Badge>
              <Badge tone={issues ? 'warning' : 'neutral'}>{issues ? `${issues} health alert${issues !== 1 ? 's' : ''}` : 'All systems normal'}</Badge>
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        {kpis.map((k) => (
          <StatCard key={k.label} icon={k.icon} tone={k.tone} value={k.value} label={k.label} onClick={() => navigate(k.route)} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Left / main */}
        <div className="xl:col-span-2 flex flex-col gap-5">
          {/* Reports overview */}
          <Card className="p-0 overflow-hidden">
            <CardHeader icon={FileText} title="Reports Overview" subtitle="Player report activity" aside={<Badge tone="accent">{num(rep?.openReports || 0)} open</Badge>} />
            <CardBody>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                <Metric icon={FileText} label="Today" value={num(rep?.today || 0)} />
                <Metric icon={TrendingUp} label="This Week" value={num(rep?.thisWeek || 0)} delta={rep?.weekChange} />
                <Metric icon={Clock} label="Avg Close" value={rep?.avgCloseMinutes != null ? duration(rep.avgCloseMinutes) : '—'} />
                <Metric icon={Activity} label="Self-Closed" value={`${rep?.selfClosedPct || 0}%`} />
                <Metric icon={Users} label="Top Closer" value={rep?.topCloserToday?.closed_by_name || '—'} small />
                <Metric icon={FileText} label="Open" value={num(rep?.openReports || 0)} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-3 mb-2">30-Day Trend</div>
                  <Sparkline data={rep?.dailyTrend30 || []} />
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-3 mb-2">Last 7 Days</div>
                  <MiniBars data={rep?.dailyVolume || []} labels={rep?.dailyLabels7 || []} />
                </div>
              </div>
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Card className="p-0">
              <CardHeader icon={PieChart} title="Entity Distribution" />
              <CardBody><Donut segments={entitySegments} centerLabel={num((c.players || 0) + (c.vehicles || 0) + (c.houses || 0) + (c.phones || 0))} centerSub="total records" /></CardBody>
            </Card>
            <Card className="p-0">
              <CardHeader icon={Activity} title="Reports by Status" />
              <CardBody><Donut segments={statusSegments} centerLabel={num(statusSegments.reduce((a, s) => a + s.value, 0))} centerSub="reports" /></CardBody>
            </Card>
          </div>

          {/* DB health */}
          <Card className="p-0">
            <CardHeader icon={HeartPulse} title="Database Health" subtitle="Integrity checks" />
            <CardBody>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {health.map((h) => (
                  <button key={h.key} onClick={() => h.route && navigate(h.route)} className="text-left rounded-xl border border-line p-3 hover:bg-hover hover:border-line-strong transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-medium text-ink truncate">{h.label}</span>
                      <span className="size-2 rounded-full" style={{ background: `var(--${h.status === 'ok' ? 'green' : h.status === 'warn' ? 'amber' : h.status === 'issue' ? 'red' : 'ink-3'})` }} />
                    </div>
                    <div className="text-[20px] font-bold tnum text-ink mt-1">{num(h.count)}</div>
                  </button>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Right sidebar */}
        <div className="flex flex-col gap-5">
          <Card className="p-0">
            <CardHeader icon={Radio} title="Live Activity" subtitle="Latest broadcasts" aside={<Badge tone="accent" dot>Live</Badge>} />
            <CardBody>
              {feed.length === 0 ? (
                <div className="text-[13px] text-ink-3 py-2">No recent activity.</div>
              ) : (
                <AnimatedList delay={700}>
                  {feed.slice(0, 6).map((n) => <ActivityItem key={n.id} n={n} />)}
                </AnimatedList>
              )}
            </CardBody>
          </Card>

          <Card className="p-0">
            <CardHeader icon={CalendarClock} title="Today at a Glance" />
            <CardBody className="flex flex-col gap-3">
              <Glance icon={UserPlus} label="New Characters" value={sum?.glance?.newChars} />
              <Glance icon={Car} label="Vehicle Changes" value={sum?.glance?.vehicleEdits} />
              <Glance icon={Home} label="Property Changes" value={sum?.glance?.propertyEdits} />
              <Glance icon={ShieldAlert} label="Staff Edits" value={sum?.glance?.staffEdits} />
              <Glance icon={AlertTriangle} label="Health Issues" value={sum?.glance?.issues} alert />
            </CardBody>
          </Card>

          <Card className="p-0">
            <CardHeader icon={ShieldAlert} title="Risk Watchlist" />
            <CardBody className="flex flex-col gap-2.5">
              {(sum?.watchlist || []).length === 0 && <div className="text-[13px] text-ink-3">Nothing flagged.</div>}
              {(sum?.watchlist || []).map((w) => (
                <button key={w.key} onClick={() => w.route && navigate(w.route)} className="text-left flex items-start gap-3 rounded-xl p-2.5 -mx-1 hover:bg-hover transition-colors">
                  <span className="mt-1 size-2 rounded-full shrink-0" style={{ background: `var(--${w.severity === 'high' ? 'red' : w.severity === 'medium' ? 'amber' : 'ink-3'})` }} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-ink">{w.title}</span>
                    <span className="block text-[12px] text-ink-3">{w.desc}</span>
                  </span>
                  <Badge tone={SEV[w.severity]}>{w.count}</Badge>
                </button>
              ))}
            </CardBody>
          </Card>

          <Card className="p-0">
            <CardHeader icon={Trophy} title="Richest Characters" />
            <CardBody className="flex flex-col gap-1">
              {(sum?.topRich || []).map((p, i) => (
                <button key={p.identifier} onClick={() => navigate(`/players/${encodeURIComponent(p.identifier)}`)} className="flex items-center gap-3 rounded-xl p-2 -mx-1 hover:bg-hover transition-colors text-left">
                  <span className="w-5 text-center text-[12px] font-bold tnum" style={{ color: i === 0 ? 'var(--accent)' : 'var(--ink-3)' }}>{i + 1}</span>
                  <Avatar name={p.name} size="sm" />
                  <span className="flex-1 text-[13px] font-medium text-ink truncate">{p.name}</span>
                  <span className="text-[12.5px] font-semibold text-ink tnum">{money(p.bank + (p.cash || 0))}</span>
                </button>
              ))}
            </CardBody>
          </Card>

          <Card className="p-0">
            <CardHeader icon={History} title="Recently Viewed" />
            <CardBody className="flex flex-col gap-1">
              {(sum?.recentViews || []).map((v, i) => (
                <button key={i} onClick={() => v.identifier && navigate(`/players/${encodeURIComponent(v.identifier)}`)} className="flex items-center gap-3 rounded-xl p-2 -mx-1 hover:bg-hover transition-colors text-left">
                  <Avatar name={v.title} size="sm" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-medium text-ink truncate">{v.title}</span>
                    <span className="block text-[11px] text-ink-3">{v.by} · {relativeTime(v.at)}</span>
                  </span>
                  <ChevronRight className="size-4 text-ink-3" />
                </button>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Shortcuts */}
      <Card className="p-0 mt-5">
        <CardHeader icon={Compass} title="Investigation Shortcuts" />
        <CardBody>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {shortcuts.map((s) => (
              <button key={s.label} onClick={() => navigate(s.route)} className="group flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-hover hover:border-line-strong transition-colors text-left">
                <IconTile icon={s.icon} size="sm" />
                <span className="text-[13px] font-medium text-ink">{s.label}</span>
                <ChevronRight className="size-4 text-ink-3 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  )
}

const FEED_DOT = { info: 'bg-accent', warning: 'bg-warning', urgent: 'bg-danger' }
function ActivityItem({ n }) {
  return (
    <div className="w-full flex items-start gap-2.5 rounded-xl border border-line bg-surface/50 px-3 py-2.5">
      <span className={`mt-1.5 size-1.5 rounded-full shrink-0 ${FEED_DOT[n.priority] || 'bg-ink-3'}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-semibold text-ink truncate">{n.title}</span>
        <span className="block text-[12px] text-ink-3 line-clamp-1">{n.message}</span>
        <span className="block text-[11px] text-ink-3 mt-0.5">{relativeTime(n.created_at)}</span>
      </span>
    </div>
  )
}

function Metric({ icon: Icon, label, value, delta, small }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="grid place-items-center size-6 rounded-md shrink-0" style={softChip}><Icon className="size-3.5" /></span>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-3">{label}</span>
      </div>
      <div className={`font-bold text-ink ${small ? 'text-[15px] truncate' : 'text-[22px] tnum'}`}>{value}</div>
      {delta != null && <div className={`text-[11px] font-semibold ${delta >= 0 ? 'text-success' : 'text-danger'}`}>{delta >= 0 ? '+' : ''}{delta}% vs last week</div>}
    </div>
  )
}

function Glance({ icon: Icon, label, value, alert }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid place-items-center size-7 rounded-lg shrink-0" style={softChip}><Icon className="size-3.5" /></span>
      <span className="text-[13px] text-ink-2 flex-1">{label}</span>
      <span className={`text-[14px] font-bold tnum ${alert && value ? 'text-warning' : 'text-ink'}`}>{value ?? '—'}</span>
    </div>
  )
}
