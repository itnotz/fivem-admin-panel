import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Users, Car, Home, Smartphone, Flag, AlertTriangle, FileText,
  Database, ScanSearch, ChevronRight, Activity, Clock, Gavel, Ban,
  ShieldCheck, ClipboardList, Timer, UserX, Inbox, Search, ScanFace,
} from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'
import { usePermissions } from '../hooks/usePermissions.js'
import { AmbientCanvas } from '../components/shell/AmbientCanvas.jsx'
import { BrandMark } from '../components/shell/BrandMark.jsx'
import { StatCard, Card, CardHeader, CardBody, Badge, Avatar, Loading, IconTile } from '../components/ui/index.js'
import { Sparkline } from '../components/ui/charts.jsx'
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
  const queue = data?.queue || {}
  const mod = data?.moderation || {}
  const team = data?.team || {}
  const health = data?.health?.checks || []
  const c = sum?.counts || {}

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const shortcuts = [
    { label: 'Reports', icon: FileText, route: '/reports', page: 'reports' },
    { label: 'Sanctions', icon: Gavel, route: '/sanctions', page: 'sanctions' },
    { label: 'Flagged', icon: Flag, route: '/flagged', page: 'flagged' },
    { label: 'Dossier', icon: ScanFace, route: '/dossier', page: 'dossier' },
    { label: 'Activity', icon: Search, route: '/activity', page: 'activity' },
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
          {has('queue') && (
            <button
              onClick={() => navigate('/reports')}
              className="text-left rounded-2xl border border-line bg-elevated/60 px-5 py-4 hover:bg-hover transition-colors"
            >
              <div className={cn('text-[30px] font-bold tnum leading-none',
                queue.openReports > 0 ? 'text-warning' : 'text-ink')}>
                {num(queue.openReports)}
              </div>
              <div className="text-[12px] text-ink-3 mt-1">open reports waiting</div>
              {queue.oldestOpenMinutes != null && queue.openReports > 0 && (
                <div className="text-[11px] text-danger mt-0.5">oldest {duration(queue.oldestOpenMinutes)}</div>
              )}
            </button>
          )}
        </div>
      </div>

      {/* ── My Work — everyone ───────────────────────────────────────── */}
      <SectionTitle icon={Activity} title="My Work" sub={`Your activity over the last ${data?.days ?? 30} days`} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard icon={Activity} tone="accent" value={num(me.actions)} label="Panel Actions" sub={`${num(me.activeDays)} active days`} />
        <StatCard icon={Gavel} tone={me.sanctions > 0 ? 'danger' : 'neutral'} value={num(me.sanctions)} label="Sanctions Issued" sub="By you" />
        <StatCard icon={FileText} tone="accent" value={num(me.reportsClosed)} label="Reports Closed" sub="By you" />
        <StatCard
          icon={Timer} tone={waitTone(me.avgCloseMinutes)}
          value={me.avgCloseMinutes != null ? `${me.avgCloseMinutes}m` : '—'}
          label="Your Avg Response" sub={me.lastActive ? `last active ${relativeTime(me.lastActive)}` : 'no activity yet'}
        />
      </div>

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

      {/* ── Queue — reports / flagged ─────────────────────────────────── */}
      {has('queue') && (
        <>
          <SectionTitle icon={Inbox} title="The Queue" sub="What is waiting on staff right now" />
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            <StatCard icon={Inbox} tone={queue.openReports > 0 ? 'warning' : 'success'} value={num(queue.openReports)} label="Open Reports" sub="Not yet closed" />
            {queue.unclaimedReports != null && (
              <StatCard icon={UserX} tone={queue.unclaimedReports > 0 ? 'danger' : 'success'} value={num(queue.unclaimedReports)} label="Unclaimed" sub="Nobody has picked these up" />
            )}
            <StatCard icon={Flag} tone={queue.activeFlags > 0 ? 'warning' : 'neutral'} value={num(queue.activeFlags)} label="Active Flags" sub="Players needing review" />
          </div>

          <Card className="overflow-hidden p-0 mb-6">
            <CardHeader icon={Clock} title="Longest Waiting" subtitle="Oldest unresolved reports first" />
            {queue.items?.length ? (
              <div className="divide-y divide-line/70">
                {queue.items.map((it) => (
                  <button
                    key={it.id} onClick={() => navigate(it.route)}
                    className="w-full flex items-center gap-3 px-5 py-3 text-left hover:bg-hover transition-colors"
                  >
                    <IconTile icon={FileText} tone={waitTone(it.waitingMinutes)} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] text-ink truncate">{it.title}</div>
                      {it.player && <div className="text-[11.5px] text-ink-3 truncate">{it.player}</div>}
                    </div>
                    <Badge tone={waitTone(it.waitingMinutes)}>{duration(it.waitingMinutes)}</Badge>
                  </button>
                ))}
              </div>
            ) : (
              <CardBody><p className="text-[13px] text-ink-3">Queue is clear — nothing waiting.</p></CardBody>
            )}
          </Card>
        </>
      )}

      {/* ── Moderation — sanctions page ───────────────────────────────── */}
      {has('moderation') && (
        <>
          <SectionTitle icon={Gavel} title="Moderation" sub={`Disciplinary activity over ${data?.days ?? 30} days`} />
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            <StatCard icon={Gavel} tone="accent" value={num(mod.total)} label="Sanctions Issued" sub="All staff" />
            <StatCard icon={Ban} tone={mod.activeBans > 0 ? 'danger' : 'neutral'} value={num(mod.activeBans)} label="Active Bans" sub="Currently enforced" />
            <StatCard icon={Clock} tone={mod.expiringSoon > 0 ? 'warning' : 'neutral'} value={num(mod.expiringSoon)} label="Expiring Soon" sub="Next 24 hours" />
          </div>

          <div className="grid lg:grid-cols-2 gap-4 mb-6">
            <Card className="overflow-hidden p-0">
              <CardHeader icon={Gavel} title="Recent Sanctions" subtitle="Latest disciplinary actions" />
              {mod.recent?.length ? (
                <div className="divide-y divide-line/70">
                  {mod.recent.map((s) => (
                    <div key={s.id} className="flex items-center gap-3 px-5 py-2.5">
                      <Badge tone={s.type === 'ban' ? 'danger' : s.type === 'warning' ? 'warning' : 'neutral'}>{s.type}</Badge>
                      <span className="text-[13px] text-ink flex-1 truncate">{s.target_name || 'Unknown'}</span>
                      <span className="text-[11px] text-ink-3 shrink-0">{s.issued_by}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <CardBody><p className="text-[13px] text-ink-3">No sanctions recorded.</p></CardBody>
              )}
            </Card>

            {mod.byDay?.length > 1 && (
              <Card>
                <CardHeader icon={Activity} title="Sanction Volume" subtitle="Per day across the window" />
                <CardBody><Sparkline data={mod.byDay.map((d) => Number(d.count))} height={72} /></CardBody>
              </Card>
            )}
          </div>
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
                    <span className="text-[13px] tnum text-ink-2">{num(s.actions)}</span>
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
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {canSeeWorld && <>
              <StatCard icon={Users} tone="accent" value={num(c.players)} label="Characters" onClick={() => navigate('/players')} />
              <StatCard icon={Car} tone="accent" value={num(c.vehicles)} label="Vehicles" onClick={() => navigate('/vehicles')} />
              <StatCard icon={Home} tone="accent" value={num(c.houses)} label="Properties" onClick={() => navigate('/housing')} />
              <StatCard icon={Smartphone} tone="accent" value={num(c.phones)} label="Phones" onClick={() => navigate('/phones')} />
            </>}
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
