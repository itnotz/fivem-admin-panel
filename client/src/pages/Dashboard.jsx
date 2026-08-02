import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Users, Car, Home, Smartphone, Flag, AlertTriangle, FileText,
  Database, ScanSearch, ChevronRight, Activity, Clock,
  ShieldCheck, ClipboardList, Timer, UserX, Inbox, ScanFace,
  Armchair, Target, TrendingUp,
} from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'
import { usePermissions } from '../hooks/usePermissions.js'
import { AmbientCanvas } from '../components/shell/AmbientCanvas.jsx'
import { BrandMark } from '../components/shell/BrandMark.jsx'
import { StatCard, Card, CardHeader, CardBody, Badge, Avatar, Loading, IconTile } from '../components/ui/index.js'
import { Sparkline, MiniBars } from '../components/ui/charts.jsx'
import { num, relativeTime, duration, titleCase } from '../lib/format.js'
import { cn } from '../lib/cn.js'

/**
 * Staffing dashboard.
 *
 * Composition is decided by the server: /api/dashboard/staff returns only the
 * blocks the caller's role may see, and `blocks` lists what arrived. A
 * moderator gets "my work" and "the queue"; management additionally gets team
 * performance; technical roles additionally get database health. Nothing is
 * merely hidden here — absent blocks were never sent.
 */

const softChip = { background: 'var(--accent-soft)', color: 'var(--accent)' }

/** Response/wait time tone — under 10 min good, over 30 a problem. */
function waitTone(mins) {
  if (mins == null) return 'neutral'
  if (mins <= 10) return 'success'
  if (mins <= 30) return 'warning'
  return 'danger'
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { pages, isLocked } = usePermissions()

  const { data, isLoading } = useQuery({
    queryKey: ['dash-staff'],
    queryFn: () => api.get('/dashboard/staff').then((r) => r.data),
    refetchInterval: 120_000,
  })

  // World counts stay available to roles that can see characters, but they are
  // context now rather than the headline.
  const canSeeWorld = isLocked || pages.includes('players')
  const { data: sum } = useQuery({
    queryKey: ['dash-summary'],
    queryFn: () => api.get('/dashboard/summary').then((r) => r.data),
    enabled: canSeeWorld,
  })

  if (isLoading) return <Loading label="Loading dashboard" />

  const has = (b) => (data?.blocks || []).includes(b)
  const me = data?.me || {}
  const sits = me.sits || {}
  const kpis = me.kpis || {}
  const rs = data?.reportStats || {}
  const team = data?.team || {}
  const health = data?.health?.checks || []
  const c = sum?.counts || {}

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const shortcuts = [
    { label: 'Reports', icon: FileText, route: '/reports', page: 'reports' },
    { label: 'Flagged', icon: Flag, route: '/flagged', page: 'flagged' },
    { label: 'Dossier', icon: ScanFace, route: '/dossier', page: 'dossier' },
    { label: 'Characters', icon: Users, route: '/players', page: 'players' },
    { label: 'Staff Report', icon: ClipboardList, route: '/staff-report', page: 'staff-report' },
    { label: 'SQL Browser', icon: Database, route: '/sql-browser', page: 'sql-browser' },
  ].filter((s) => isLocked || pages.includes(s.page))

  return (
    <div>
      {/* Hero */}
      <div
        className="relative overflow-hidden rounded-3xl border border-line mb-5"
        style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 9%, var(--canvas-2)) 0%, var(--canvas-2) 55%)' }}
      >
        <AmbientCanvas variant="dashboard" />
        <div className="relative z-10 px-7 py-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandMark size="lg" />
            <div>
              <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-accent">
                <span className="size-1.5 rounded-full bg-accent" />{greet}
              </div>
              <h1 className="text-[28px] font-bold tracking-tight text-ink mt-1.5">
                Welcome back, <span className="text-gradient">{user?.username}</span>
              </h1>
              <p className="text-[13px] text-ink-2 mt-1 flex items-center gap-2">
                <Badge tone="accent">{titleCase(user?.role || '')}</Badge>
                <span>Your view is scoped to what your role can action.</span>
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <HeroStat value={num(sits.total)} label="sits logged" sub={`last ${data?.days ?? 30} days`} />
            <HeroStat value={num(me.reportsClosed)} label="reports closed" sub="by you" />
          </div>
        </div>
      </div>

      {/* ── My Work — everyone ───────────────────────────────────────── */}
      <SectionTitle icon={Activity} title="My Work" sub={`Your record over the last ${data?.days ?? 30} days`} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <StatCard icon={Armchair} tone="accent" value={num(sits.total)} label="Sits Logged" sub={sits.openSits > 0 ? `${sits.openSits} still open` : 'all closed'} />
        <StatCard icon={FileText} tone="accent" value={num(me.reportsClosed)} label="Reports Closed" sub="By you" />
        <StatCard
          icon={Timer} tone={waitTone(me.avgCloseMinutes)}
          value={me.avgCloseMinutes != null ? `${me.avgCloseMinutes}m` : '—'}
          label="Your Avg Response" sub="Time to close a report"
        />
        <StatCard icon={Activity} tone="accent" value={num(me.actions)} label="Panel Actions" sub={`${num(me.activeDays)} active days`} />
      </div>

      {/* Sits + closed reports — the actual record, not just counts */}
      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card className="overflow-hidden p-0">
          <CardHeader
            icon={Armchair} title="My Sits" subtitle={sits.avgMinutes != null ? `Averaging ${sits.avgMinutes} min each` : 'Recorded sit sessions'}
          />
          {sits.recent?.length ? (
            <div className="divide-y divide-line/70">
              {sits.recent.map((s) => (
                <div key={s.id} className="flex items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-ink truncate">{s.player_name || s.player_identifier || 'Unnamed player'}</div>
                    {s.reason && <div className="text-[11.5px] text-ink-3 truncate">{s.reason}</div>}
                  </div>
                  {s.outcome && <Badge tone={s.outcome === 'ban' ? 'danger' : s.outcome === 'no_action' ? 'neutral' : 'accent'}>{s.outcome.replace('_', ' ')}</Badge>}
                  <span className="text-[11px] text-ink-3 shrink-0 w-16 text-right">
                    {s.ended_at ? duration(s.duration_minutes) : 'open'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <CardBody><p className="text-[13px] text-ink-3">No sits recorded yet.</p></CardBody>
          )}
        </Card>

        <Card className="overflow-hidden p-0">
          <CardHeader icon={FileText} title="Reports I Closed" subtitle="Most recent first" />
          {me.closedReports?.length ? (
            <div className="divide-y divide-line/70">
              {me.closedReports.map((r) => (
                <div key={r.id} className="flex items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] text-ink truncate">{r.subject || `Report #${r.id}`}</div>
                    {r.player_name && <div className="text-[11.5px] text-ink-3 truncate">{r.player_name}</div>}
                  </div>
                  <Badge tone={waitTone(r.close_minutes)}>{duration(r.close_minutes)}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <CardBody><p className="text-[13px] text-ink-3">You have not closed any reports yet.</p></CardBody>
          )}
        </Card>
      </div>

      {/* Last month's KPIs, as entered by management */}
      <Card className="overflow-hidden p-0 mb-6">
        <CardHeader
          icon={Target} title="Last Month's KPIs"
          subtitle={kpis.month ? `Period ${kpis.month} · entered by management` : 'Entered by management at month end'}
        />
        {kpis.entries?.length ? (
          <CardBody className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {kpis.entries.map((k) => (
              <div key={k.metric} className="rounded-xl border border-line bg-elevated p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] text-ink-2 truncate">{k.metric}</span>
                  {k.met != null && <Badge tone={k.met ? 'success' : 'danger'}>{k.met ? 'met' : 'missed'}</Badge>}
                </div>
                <div className="text-[22px] font-bold tnum text-ink leading-tight mt-1">
                  {k.actual ?? '—'}
                  {k.target != null && <span className="text-[13px] text-ink-3 font-medium"> / {k.target}</span>}
                </div>
                {k.percent != null && (
                  <div className="mt-2 h-1.5 rounded-full bg-hover overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, k.percent)}%`,
                        background: k.met ? 'var(--green)' : 'var(--amber)',
                      }}
                    />
                  </div>
                )}
                {k.note && <div className="text-[11px] text-ink-3 mt-1.5">{k.note}</div>}
              </div>
            ))}
          </CardBody>
        ) : (
          <CardBody>
            <p className="text-[13px] text-ink-3">
              No KPIs recorded for {kpis.month || 'last month'} yet — management uploads these at month end.
            </p>
          </CardBody>
        )}
      </Card>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <Card className="overflow-hidden p-0">
          <CardHeader icon={Activity} title="Your Recent Actions" subtitle="Everything you do is audited" />
          {me.recent?.length ? (
            <div className="divide-y divide-line/70">
              {me.recent.map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="size-1.5 rounded-full bg-accent shrink-0" />
                  <span className="text-[13px] text-ink flex-1 truncate">{a.action}</span>
                  <span className="text-[11px] text-ink-3 shrink-0">{relativeTime(a.created_at)}</span>
                </div>
              ))}
            </div>
          ) : (
            <CardBody><p className="text-[13px] text-ink-3">No recorded actions yet.</p></CardBody>
          )}
        </Card>

        {/* Shortcuts, filtered to what this role can actually open */}
        <Card>
          <CardHeader icon={ChevronRight} title="Jump To" subtitle="Pages available to your role" />
          <CardBody className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {shortcuts.map((s) => (
              <button
                key={s.route} onClick={() => navigate(s.route)}
                className="flex flex-col items-center gap-2 rounded-xl border border-line bg-elevated px-2 py-3 hover:bg-hover hover:-translate-y-0.5 transition-all"
              >
                <span className="grid place-items-center size-9 rounded-[10px]" style={softChip}>
                  <s.icon className="size-4" />
                </span>
                <span className="text-[11.5px] text-ink-2 text-center leading-tight">{s.label}</span>
              </button>
            ))}
          </CardBody>
        </Card>
      </div>

      {/* ── Report statistics — reports page ──────────────────────────── */}
      {has('reportStats') && (
        <>
          <SectionTitle icon={TrendingUp} title="Report Statistics" sub={`Volume and close times over ${data?.days ?? 30} days`} />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <StatCard icon={Inbox} tone="accent" value={num(rs.total)} label="Total Reports" sub={`${num(rs.thisMonth)} this month`} />
            <StatCard icon={Clock} tone={waitTone(rs.avgCloseMinutes)} value={rs.avgCloseMinutes != null ? duration(rs.avgCloseMinutes) : '—'} label="Avg Close Time" sub="Across all staff" />
            <StatCard icon={Timer} tone="success" value={rs.fastestMinutes != null ? duration(rs.fastestMinutes) : '—'} label="Fastest Close" sub={rs.slowestMinutes != null ? `slowest ${duration(rs.slowestMinutes)}` : ''} />
            <StatCard icon={UserX} tone={rs.selfClosedPct > 25 ? 'warning' : 'neutral'} value={rs.selfClosedPct != null ? `${rs.selfClosedPct}%` : '—'} label="Self-Closed" sub="Closed without staff" />
          </div>

          <div className="grid lg:grid-cols-2 gap-4 mb-4">
            {rs.byDay?.length > 1 && (
              <Card>
                <CardHeader icon={TrendingUp} title="Daily Volume" subtitle="Reports submitted per day" />
                <CardBody><Sparkline data={rs.byDay.map((d) => Number(d.count))} height={72} /></CardBody>
              </Card>
            )}
            {rs.byHour?.some((h) => h.count > 0) && (
              <Card>
                <CardHeader icon={Clock} title="When Reports Arrive" subtitle="By hour of day — where cover is needed" />
                <CardBody>
                  <MiniBars
                    data={rs.byHour.map((h) => h.count)}
                    labels={rs.byHour.map((h) => (h.hour % 6 === 0 ? `${h.hour}h` : ''))}
                  />
                </CardBody>
              </Card>
            )}
          </div>

          {rs.topClosers?.length > 0 && (
            <Card className="overflow-hidden p-0 mb-6">
              <CardHeader icon={ClipboardList} title="Who Is Closing Reports" subtitle="By volume, with average close time" />
              <div className="divide-y divide-line/70">
                {rs.topClosers.map((s) => (
                  <div key={s.staff} className="flex items-center gap-3 px-5 py-2.5">
                    <Avatar name={s.staff} size="sm" />
                    <span className="text-[13px] text-ink flex-1 truncate">{s.staff}</span>
                    <Badge tone={waitTone(Number(s.avg_min))}>{duration(Number(s.avg_min))}</Badge>
                    <span className="text-[13px] tnum text-ink-2 w-10 text-right">{num(s.closed)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {/* ── Team — staff-report page (management tier) ────────────────── */}
      {has('team') && (
        <>
          <SectionTitle icon={ShieldCheck} title="Team" sub="How the staff team is performing" />
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            <StatCard icon={ShieldCheck} tone="accent" value={`${num(team.activeCount)}/${num(team.staffCount)}`} label="Active Staff" sub="With logged activity" />
            <StatCard icon={UserX} tone={team.inactive?.length ? 'warning' : 'success'} value={num(team.inactive?.length)} label="Inactive" sub="No activity in window" />
            <StatCard icon={ClipboardList} tone="accent" value={num(team.leaderboard?.[0]?.actions)} label="Top Contributor" sub={team.leaderboard?.[0]?.username || '—'} onClick={() => navigate('/staff-report')} />
          </div>

          <div className="grid lg:grid-cols-2 gap-4 mb-6">
            <Card className="overflow-hidden p-0">
              <CardHeader
                icon={ClipboardList} title="Most Active Staff" subtitle="By panel actions"
                aside={<button onClick={() => navigate('/staff-report')} className="text-[12px] text-accent hover:underline">Full report</button>}
              />
              <div className="divide-y divide-line/70">
                {(team.leaderboard || []).map((s) => (
                  <div key={s.username} className="flex items-center gap-3 px-5 py-2.5">
                    <Avatar name={s.username} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] text-ink truncate">{s.username}</div>
                      <div className="text-[11px] text-ink-3">{titleCase(s.role)}</div>
                    </div>
                    {s.sits > 0 && <Badge tone="accent">{num(s.sits)} sits</Badge>}
                    <span className="text-[13px] tnum text-ink-2 w-10 text-right">{num(s.actions)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="overflow-hidden p-0">
              <CardHeader icon={UserX} title="Needs a Nudge" subtitle="Staff with no recorded activity" />
              {team.inactive?.length ? (
                <div className="divide-y divide-line/70">
                  {team.inactive.map((s) => (
                    <div key={s.username} className="flex items-center gap-3 px-5 py-2.5">
                      <Avatar name={s.username} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] text-ink truncate">{s.username}</div>
                        <div className="text-[11px] text-ink-3">{titleCase(s.role)}</div>
                      </div>
                      <span className="text-[11px] text-ink-3">
                        {s.lastActive ? relativeTime(s.lastActive) : 'never active'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <CardBody><p className="text-[13px] text-ink-3">Everyone has been active. Nothing to chase.</p></CardBody>
              )}
            </Card>
          </div>
        </>
      )}

      {/* ── Server & database — technical roles ───────────────────────── */}
      {(canSeeWorld || has('health')) && (
        <>
          <SectionTitle icon={Database} title="Server" sub="Population and database integrity" />
          {/* Each tile links to a page, so only show the ones this role can
              actually open — otherwise clicking bounces them straight back. */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {[
              { page: 'players', icon: Users, value: c.players, label: 'Characters', route: '/players' },
              { page: 'vehicles', icon: Car, value: c.vehicles, label: 'Vehicles', route: '/vehicles' },
              { page: 'housing', icon: Home, value: c.houses, label: 'Properties', route: '/housing' },
              { page: 'phones', icon: Smartphone, value: c.phones, label: 'Phones', route: '/phones' },
            ]
              .filter((t) => isLocked || pages.includes(t.page))
              .map((t) => (
                <StatCard
                  key={t.page} icon={t.icon} tone="accent"
                  value={num(t.value)} label={t.label}
                  onClick={() => navigate(t.route)}
                />
              ))}
          </div>

          {has('health') && health.length > 0 && (
            <Card className="overflow-hidden p-0 mb-6">
              <CardHeader icon={ScanSearch} title="Database Integrity" subtitle="Automated consistency checks" />
              <div className="divide-y divide-line/70">
                {health.map((h) => (
                  <button
                    key={h.key} onClick={() => navigate(h.route)}
                    className="w-full flex items-center gap-3 px-5 py-2.5 text-left hover:bg-hover transition-colors"
                  >
                    <IconTile
                      icon={h.status === 'ok' ? ShieldCheck : AlertTriangle}
                      tone={h.status === 'issue' ? 'danger' : h.status === 'warn' ? 'warning' : 'success'}
                      size="sm"
                    />
                    <span className="text-[13px] text-ink flex-1">{h.label}</span>
                    <Badge tone={h.status === 'issue' ? 'danger' : h.status === 'warn' ? 'warning' : 'success'}>
                      {h.count}
                    </Badge>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

/** Compact figure in the hero strip. */
function HeroStat({ value, label, sub }) {
  return (
    <div className="rounded-2xl border border-line bg-elevated/60 px-5 py-4 min-w-[120px]">
      <div className="text-[30px] font-bold tnum leading-none text-ink">{value}</div>
      <div className="text-[12px] text-ink-3 mt-1">{label}</div>
      {sub && <div className="text-[11px] text-ink-3 opacity-70">{sub}</div>}
    </div>
  )
}

/** Consistent section heading between dashboard blocks. */
function SectionTitle({ icon: Icon, title, sub }) {
  return (
    <div className="flex items-center gap-2.5 mb-3">
      <span className="grid place-items-center size-7 rounded-lg" style={softChip}>
        <Icon className="size-3.5" />
      </span>
      <div>
        <h2 className="text-[15px] font-bold text-ink leading-tight">{title}</h2>
        {sub && <p className="text-[11.5px] text-ink-3">{sub}</p>}
      </div>
    </div>
  )
}
