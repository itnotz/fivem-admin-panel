import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Users, FileText, Flag, ChevronRight, Clock, Armchair, Target, Timer,
  ShieldCheck, ClipboardList, UserX, ScanFace, Database, TrendingUp,
} from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'
import { usePermissions } from '../hooks/usePermissions.js'
import { BrandMark } from '../components/shell/BrandMark.jsx'
import { Card, CardHeader, CardBody, Badge, Avatar, Loading } from '../components/ui/index.js'
import { Sparkline } from '../components/ui/charts.jsx'
import { num, relativeTime, duration, titleCase } from '../lib/format.js'
import { cn } from '../lib/cn.js'

/**
 * The staff dashboard.
 *
 * Deliberately narrow. Its job is to answer "how am I doing, and what do I
 * need to open" — not to be a readout of everything the database knows.
 * Server population counts, database integrity and per-action tallies were all
 * removed: they never changed a decision, and they buried the few figures that
 * do.
 *
 * What survives is the person's own record (the accountability the panel exists
 * for), last month's agreed KPIs, one line showing whether report volume is
 * moving, and a way to get where you are going. Management additionally sees
 * how the team is tracking.
 *
 * Composition is still decided server-side by role — see routes/staff-dashboard.
 */

/** Response time tone. Under 10 min good, over 30 a problem. */
function paceTone(mins) {
  if (mins == null) return 'neutral'
  if (mins <= 10) return 'success'
  if (mins <= 30) return 'warning'
  return 'danger'
}

const TONE_TEXT = {
  success: 'text-success', warning: 'text-warning',
  danger: 'text-danger', accent: 'text-accent', neutral: 'text-ink',
}

/**
 * A single headline figure.
 *
 * Bigger and plainer than the old StatCard: no icon tile, no gradient wash, no
 * hover lift. Three of these read as a summary; a grid of twelve reads as noise,
 * which is what the previous version had become.
 */
function Figure({ value, label, hint, tone = 'neutral' }) {
  return (
    <div className="flex-1 min-w-[140px] px-5 py-4">
      <div className={cn('text-[30px] font-bold tracking-tight tnum leading-none', TONE_TEXT[tone])}>
        {value}
      </div>
      <div className="text-[13px] font-medium text-ink mt-2">{label}</div>
      {hint && <div className="text-[11.5px] text-ink-3 mt-0.5">{hint}</div>}
    </div>
  )
}

/** Section heading. Plain type, no icon chips — the content carries it. */
function Section({ title, aside, children }) {
  return (
    <section className="mb-7">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <h2 className="text-[13px] font-bold uppercase tracking-[0.07em] text-ink-3">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

/** Rows shared by the sits and reports lists. */
function ListRow({ primary, secondary, trailing, trailingTone }) {
  return (
    <div className="flex items-center gap-3 px-5 py-3 border-b border-line/60 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="text-[13px] text-ink truncate">{primary}</div>
        {secondary && <div className="text-[11.5px] text-ink-3 truncate mt-0.5">{secondary}</div>}
      </div>
      {trailing && (
        <span className={cn('text-[11.5px] shrink-0 tnum', TONE_TEXT[trailingTone] || 'text-ink-3')}>
          {trailing}
        </span>
      )}
    </div>
  )
}

function Empty({ children }) {
  return <div className="px-5 py-8 text-center text-[13px] text-ink-3">{children}</div>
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

  if (isLoading) return <Loading label="Loading dashboard" />

  const has = (b) => (data?.blocks || []).includes(b)
  const me = data?.me || {}
  const sits = me.sits || {}
  const kpis = me.kpis || {}
  const rs = data?.reportStats || {}
  const team = data?.team || {}
  const days = data?.days ?? 30

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const shortcuts = [
    { label: 'Characters', icon: Users, route: '/players', page: 'players' },
    { label: 'Flagged', icon: Flag, route: '/flagged', page: 'flagged' },
    { label: 'Reports', icon: FileText, route: '/reports', page: 'reports' },
    { label: 'Dossier', icon: ScanFace, route: '/dossier', page: 'dossier' },
    { label: 'Staff Report', icon: ClipboardList, route: '/staff-report', page: 'staff-report' },
    { label: 'SQL Browser', icon: Database, route: '/sql-browser', page: 'sql-browser' },
  ].filter((s) => isLocked || pages.includes(s.page))

  const trend = (rs.byDay || []).map((d) => Number(d.count))

  return (
    <div className="max-w-[1180px]">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <header className="flex items-center gap-4 mb-8">
        <BrandMark size="md" />
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold tracking-tight text-ink leading-tight">
            {greet}, {user?.username}
          </h1>
          <p className="text-[12.5px] text-ink-3 mt-1 flex items-center gap-2 flex-wrap">
            <Badge tone="neutral">{titleCase(user?.role || '')}</Badge>
            <span>Your last {days} days</span>
          </p>
        </div>
      </header>

      {/* ── My work ────────────────────────────────────────────────── */}
      <Section title="My work">
        <Card className="p-0 overflow-hidden">
          <div className="flex flex-wrap divide-x divide-line/60">
            <Figure
              value={num(sits.total)} label="Sits taken"
              hint={sits.openSits > 0 ? `${sits.openSits} still open` : 'All closed'}
            />
            <Figure value={num(me.reportsClosed)} label="Reports closed" hint="By you" />
            <Figure
              value={me.avgCloseMinutes != null ? duration(me.avgCloseMinutes) : '—'}
              label="Average response" tone={paceTone(me.avgCloseMinutes)}
              hint={me.lastActive ? `Last active ${relativeTime(me.lastActive)}` : 'No activity yet'}
            />
          </div>
        </Card>

        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <Card className="p-0 overflow-hidden">
            <CardHeader
              title="Recent sits"
              subtitle={sits.avgMinutes != null ? `Averaging ${duration(sits.avgMinutes)}` : 'Your sit history'}
            />
            {sits.recent?.length ? (
              sits.recent.slice(0, 5).map((s) => (
                <ListRow
                  key={s.id}
                  primary={s.player_name || s.player_identifier || 'Unnamed player'}
                  secondary={s.reason}
                  trailing={s.ended_at ? duration(s.duration_minutes) : 'open'}
                  trailingTone={s.ended_at ? 'neutral' : 'warning'}
                />
              ))
            ) : (
              <Empty>No sits recorded yet.</Empty>
            )}
          </Card>

          <Card className="p-0 overflow-hidden">
            <CardHeader title="Reports you closed" subtitle="Most recent first" />
            {me.closedReports?.length ? (
              me.closedReports.slice(0, 5).map((r) => (
                <ListRow
                  key={r.id}
                  primary={r.subject || `Report #${r.id}`}
                  secondary={r.player_name}
                  trailing={duration(r.close_minutes)}
                  trailingTone={paceTone(r.close_minutes)}
                />
              ))
            ) : (
              <Empty>You have not closed any reports yet.</Empty>
            )}
          </Card>
        </div>
      </Section>

      {/* ── KPIs ───────────────────────────────────────────────────── */}
      <Section
        title="Last month"
        aside={kpis.month && <span className="text-[11.5px] text-ink-3 tnum">{kpis.month}</span>}
      >
        <Card className="p-0 overflow-hidden">
          {kpis.entries?.length ? (
            <CardBody className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
              {kpis.entries.map((k) => (
                <div key={k.metric}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[12.5px] text-ink-2 truncate">{k.metric}</span>
                    {k.met != null && (
                      <span className={cn('text-[11px] font-semibold shrink-0',
                        k.met ? 'text-success' : 'text-danger')}>
                        {k.met ? 'Met' : 'Missed'}
                      </span>
                    )}
                  </div>
                  <div className="text-[20px] font-bold tnum text-ink leading-tight mt-1">
                    {k.actual ?? '—'}
                    {k.target != null && (
                      <span className="text-[13px] text-ink-3 font-medium"> / {k.target}</span>
                    )}
                  </div>
                  {k.percent != null && (
                    <div className="mt-2 h-1 rounded-full bg-hover overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-500"
                        style={{
                          width: `${Math.min(100, k.percent)}%`,
                          background: k.met ? 'var(--green)' : 'var(--amber)',
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </CardBody>
          ) : (
            <Empty>
              Nothing recorded for {kpis.month || 'last month'} yet — management enter these at month end.
            </Empty>
          )}
        </Card>
      </Section>

      {/* ── Reports trend — one line, not a wall of charts ──────────── */}
      {has('reportStats') && (
        <Section
          title="Reports"
          aside={
            <button onClick={() => navigate('/reports')} className="text-[12px] text-accent hover:underline">
              Open reports
            </button>
          }
        >
          <Card className="p-0 overflow-hidden">
            <div className="flex flex-wrap divide-x divide-line/60">
              <Figure value={num(rs.total)} label="Total reports" hint={`${num(rs.thisMonth)} this month`} />
              <Figure
                value={rs.avgCloseMinutes != null ? duration(rs.avgCloseMinutes) : '—'}
                label="Average close" tone={paceTone(rs.avgCloseMinutes)} hint="Across all staff"
              />
              <Figure
                value={rs.selfClosedPct != null ? `${rs.selfClosedPct}%` : '—'}
                label="Self-closed" tone={rs.selfClosedPct > 25 ? 'warning' : 'neutral'}
                hint="Resolved without staff"
              />
            </div>
            {trend.length > 1 && (
              <div className="px-5 pb-4 pt-1 border-t border-line/60">
                <div className="flex items-center gap-1.5 text-[11px] text-ink-3 mb-1.5">
                  <TrendingUp className="size-3" /> Daily volume, last {days} days
                </div>
                <Sparkline data={trend} height={54} />
              </div>
            )}
          </Card>
        </Section>
      )}

      {/* ── Team — management only ─────────────────────────────────── */}
      {has('team') && (
        <Section
          title="Team"
          aside={
            <button onClick={() => navigate('/staff-report')} className="text-[12px] text-accent hover:underline">
              Full report
            </button>
          }
        >
          <div className="grid lg:grid-cols-2 gap-4">
            <Card className="p-0 overflow-hidden">
              <CardHeader
                title="Most active"
                subtitle={`${num(team.activeCount)} of ${num(team.staffCount)} staff active`}
              />
              {team.leaderboard?.length ? (
                team.leaderboard.slice(0, 5).map((s) => (
                  <div key={s.username} className="flex items-center gap-3 px-5 py-2.5 border-b border-line/60 last:border-0">
                    <Avatar name={s.username} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] text-ink truncate">{s.username}</div>
                      <div className="text-[11px] text-ink-3">{titleCase(s.role)}</div>
                    </div>
                    {s.sits > 0 && <span className="text-[11.5px] text-ink-3 tnum">{num(s.sits)} sits</span>}
                  </div>
                ))
              ) : (
                <Empty>No recorded activity.</Empty>
              )}
            </Card>

            <Card className="p-0 overflow-hidden">
              <CardHeader
                icon={UserX}
                tone={team.inactive?.length ? 'warning' : 'success'}
                title="Needs a nudge"
                subtitle={team.inactive?.length ? `${team.inactive.length} with no activity` : 'Everyone is active'}
              />
              {team.inactive?.length ? (
                team.inactive.slice(0, 5).map((s) => (
                  <ListRow
                    key={s.username}
                    primary={s.username}
                    secondary={titleCase(s.role)}
                    trailing={s.lastActive ? relativeTime(s.lastActive) : 'never active'}
                  />
                ))
              ) : (
                <Empty>Nothing to chase.</Empty>
              )}
            </Card>
          </div>
        </Section>
      )}

      {/* ── Navigation ─────────────────────────────────────────────── */}
      <Section title="Go to">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {shortcuts.map((s) => (
            <button
              key={s.route}
              onClick={() => navigate(s.route)}
              className="group flex items-center gap-2.5 rounded-xl border border-line bg-elevated
                         px-3.5 py-3 text-left hover:border-line-strong hover:bg-hover transition-colors"
            >
              <s.icon className="size-4 text-ink-3 group-hover:text-ink transition-colors shrink-0" />
              <span className="text-[12.5px] text-ink-2 group-hover:text-ink truncate">{s.label}</span>
              <ChevronRight className="size-3.5 text-ink-3 ml-auto opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          ))}
        </div>
      </Section>
    </div>
  )
}
