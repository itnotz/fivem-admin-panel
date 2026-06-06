import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Users, Car, Home, Smartphone, Flag, AlertTriangle, Package, FileText,
  Database, ScanSearch, ChevronRight, Activity, TrendingUp, Clock,
} from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'
import { AmbientCanvas } from '../components/shell/AmbientCanvas.jsx'
import { StatCard, Card, CardHeader, CardBody, Badge, Avatar, Loading } from '../components/ui/index.js'
import { Sparkline, MiniBars, Donut } from '../components/ui/charts.jsx'
import { money, num, relativeTime, duration } from '../lib/format.js'

const SEV = { high: 'danger', medium: 'warning', low: 'neutral' }
const HEALTH_TONE = { ok: 'success', warn: 'warning', issue: 'danger', unknown: 'neutral' }

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: sum, isLoading } = useQuery({ queryKey: ['dash-summary'], queryFn: () => api.get('/dashboard/summary').then((r) => r.data) })
  const { data: rep } = useQuery({ queryKey: ['dash-reports'], queryFn: () => api.get('/dashboard/report-widgets').then((r) => r.data) })

  if (isLoading) return <Loading label="Loading dashboard" />
  const c = sum?.counts || {}
  const health = sum?.health || []
  const issues = health.filter((h) => h.status === 'issue' || h.status === 'warn').length
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const kpis = [
    { icon: Users, tone: 'accent', value: num(c.players), label: 'Characters', route: '/players' },
    { icon: Car, tone: 'purple', value: num(c.vehicles), label: 'Vehicles', route: '/vehicles' },
    { icon: Home, tone: 'success', value: num(c.houses), label: 'Properties', route: '/housing' },
    { icon: Smartphone, tone: 'neutral', value: num(c.phones), label: 'Phones', route: '/phones' },
    { icon: Flag, tone: 'warning', value: num(c.activeFlags), label: 'Active Flags', route: '/flagged' },
    { icon: AlertTriangle, tone: 'danger', value: num(issues), label: 'DB Alerts', route: '/content-audit' },
  ]

  const entitySegments = [
    { label: 'Characters', value: c.players || 0, color: 'var(--accent)' },
    { label: 'Vehicles', value: c.vehicles || 0, color: 'var(--purple)' },
    { label: 'Properties', value: c.houses || 0, color: 'var(--green)' },
    { label: 'Phones', value: c.phones || 0, color: 'var(--amber)' },
  ]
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
      <div className="relative overflow-hidden rounded-3xl border border-line mb-6">
        <AmbientCanvas variant="dashboard" />
        <div className="relative z-10 px-7 py-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[13px] text-ink-3 font-medium">{greet}</div>
            <h1 className="text-[26px] font-bold tracking-tight text-ink mt-0.5">Welcome back, {user?.username}</h1>
            <p className="text-[13px] text-ink-2 mt-1">Here's what's happening across Apollo Networks today.</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="success" dot>Database Online</Badge>
            <Badge tone={issues ? 'warning' : 'neutral'}>{issues ? `${issues} health alert${issues !== 1 ? 's' : ''}` : 'All systems normal'}</Badge>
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
            <CardHeader title="Reports Overview" subtitle="Player report activity" aside={<Badge tone="accent">{num(rep?.openReports || 0)} open</Badge>} />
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
              <CardHeader title="Entity Distribution" />
              <CardBody><Donut segments={entitySegments} centerLabel={num((c.players || 0) + (c.vehicles || 0) + (c.houses || 0) + (c.phones || 0))} centerSub="total records" /></CardBody>
            </Card>
            <Card className="p-0">
              <CardHeader title="Reports by Status" />
              <CardBody><Donut segments={statusSegments} centerLabel={num(statusSegments.reduce((a, s) => a + s.value, 0))} centerSub="reports" /></CardBody>
            </Card>
          </div>

          {/* DB health */}
          <Card className="p-0">
            <CardHeader title="Database Health" subtitle="Integrity checks" />
            <CardBody>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {health.map((h) => (
                  <button key={h.key} onClick={() => h.route && navigate(h.route)} className="text-left rounded-xl border border-line p-3 hover:bg-hover transition-colors">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-medium text-ink truncate">{h.label}</span>
                      <span className={`size-2 rounded-full bg-${HEALTH_TONE[h.status]}`} style={{ background: `var(--${h.status === 'ok' ? 'green' : h.status === 'warn' ? 'amber' : h.status === 'issue' ? 'red' : 'ink-3'})` }} />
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
            <CardHeader title="Today at a Glance" />
            <CardBody className="flex flex-col gap-3">
              <Glance label="New Characters" value={sum?.glance?.newChars} />
              <Glance label="Vehicle Changes" value={sum?.glance?.vehicleEdits} />
              <Glance label="Property Changes" value={sum?.glance?.propertyEdits} />
              <Glance label="Staff Edits" value={sum?.glance?.staffEdits} />
              <Glance label="Health Issues" value={sum?.glance?.issues} tone="warning" />
            </CardBody>
          </Card>

          <Card className="p-0">
            <CardHeader title="Risk Watchlist" />
            <CardBody className="flex flex-col gap-2.5">
              {(sum?.watchlist || []).length === 0 && <div className="text-[13px] text-ink-3">Nothing flagged.</div>}
              {(sum?.watchlist || []).map((w) => (
                <button key={w.key} onClick={() => w.route && navigate(w.route)} className="text-left flex items-start gap-3 rounded-xl p-2.5 -mx-1 hover:bg-hover transition-colors">
                  <span className={`mt-1 size-2 rounded-full shrink-0`} style={{ background: `var(--${w.severity === 'high' ? 'red' : w.severity === 'medium' ? 'amber' : 'ink-3'})` }} />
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
            <CardHeader title="Richest Characters" />
            <CardBody className="flex flex-col gap-1">
              {(sum?.topRich || []).map((p, i) => (
                <button key={p.identifier} onClick={() => navigate(`/players/${encodeURIComponent(p.identifier)}`)} className="flex items-center gap-3 rounded-xl p-2 -mx-1 hover:bg-hover transition-colors text-left">
                  <span className="w-5 text-center text-[12px] font-bold text-ink-3 tnum">{i + 1}</span>
                  <Avatar name={p.name} size="sm" />
                  <span className="flex-1 text-[13px] font-medium text-ink truncate">{p.name}</span>
                  <span className="text-[12.5px] font-semibold text-success tnum">{money(p.bank + (p.cash || 0))}</span>
                </button>
              ))}
            </CardBody>
          </Card>

          <Card className="p-0">
            <CardHeader title="Recently Viewed" />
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
        <CardHeader title="Investigation Shortcuts" />
        <CardBody>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {shortcuts.map((s) => (
              <button key={s.label} onClick={() => navigate(s.route)} className="flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-hover hover:border-line-strong transition-colors text-left">
                <span className="grid place-items-center size-9 rounded-lg bg-accent-soft text-accent shrink-0"><s.icon className="size-[18px]" /></span>
                <span className="text-[13px] font-medium text-ink">{s.label}</span>
              </button>
            ))}
          </div>
        </CardBody>
      </Card>
    </div>
  )
}

function Metric({ icon: Icon, label, value, delta, small }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="flex items-center gap-1.5 text-ink-3 mb-1.5">
        <Icon className="size-3.5" />
        <span className="text-[11px] font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <div className={`font-bold text-ink ${small ? 'text-[15px] truncate' : 'text-[22px] tnum'}`}>{value}</div>
      {delta != null && <div className={`text-[11px] font-semibold ${delta >= 0 ? 'text-success' : 'text-danger'}`}>{delta >= 0 ? '+' : ''}{delta}% vs last week</div>}
    </div>
  )
}
function Glance({ label, value, tone }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[13px] text-ink-2">{label}</span>
      <span className={`text-[14px] font-bold tnum ${tone === 'warning' ? 'text-warning' : 'text-ink'}`}>{value ?? '—'}</span>
    </div>
  )
}
