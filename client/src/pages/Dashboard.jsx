import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Armchair, FileText, Timer, CalendarDays, Target, TrendingUp,
  ShieldCheck, UserX, ClipboardList,
} from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'
import {
  PageHeader, StatCard, Card, CardHeader, CardBody, DataTable, Badge, Avatar, Loading,
} from '../components/ui/index.js'
import { Sparkline, Gauge } from '../components/ui/charts.jsx'
import { num, relativeTime, duration, titleCase } from '../lib/format.js'
import { cn } from '../lib/cn.js'

/**
 * The staff dashboard.
 *
 * Shows one person's own record: their sits, the reports they closed, and last
 * month's agreed KPIs. Server population counts, database integrity and click
 * tallies were removed — none of them changed a decision, and they buried the
 * figures that do.
 *
 * Built from the panel's own components rather than bespoke markup, so it uses
 * the same Card, CardHeader, DataTable and Badge as every other page and
 * improves alongside them. Navigation stays with the dock; there is no
 * shortcuts block here duplicating it.
 *
 * Which blocks arrive is decided server-side by role — see
 * routes/staff-dashboard.js.
 */

/** Response time tone. Under 10 min good, over 30 a problem. */
function paceTone(mins) {
  if (mins == null) return 'neutral'
  if (mins <= 10) return 'success'
  if (mins <= 30) return 'warning'
  return 'danger'
}

/**
 * Tone to text class, written out in full.
 *
 * Tailwind only generates classes it can see as literal strings, so building
 * one as `text-${tone}` produces nothing at all — silently, with no build
 * error. Map them instead.
 */
const PACE_TEXT = {
  neutral: 'text-ink-3', success: 'text-success',
  warning: 'text-warning', danger: 'text-danger',
}
const PACE_TEXT_STRONG = {
  neutral: 'text-ink', success: 'text-success',
  warning: 'text-warning', danger: 'text-danger',
}

/** Sit outcomes as pills — the state should be readable at a glance. */
const OUTCOME = {
  resolved:  { tone: 'success', label: 'Resolved' },
  warning:   { tone: 'warning', label: 'Warning' },
  kick:      { tone: 'warning', label: 'Kick' },
  ban:       { tone: 'danger',  label: 'Ban' },
  escalated: { tone: 'danger',  label: 'Escalated' },
  no_action: { tone: 'neutral', label: 'No action' },
  other:     { tone: 'neutral', label: 'Other' },
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()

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
  const kpisMet = (kpis.entries || []).filter((k) => k.met === true).length
  const trend = (rs.byDay || []).map((d) => Number(d.count))
  const mtd = me.thisMonth || {}

  /**
   * Pace is measured against last month's agreed sit target, which is the only
   * number management has actually signed off. With no target there is nothing
   * to be on or off pace against, so the gauge and badge are simply omitted.
   */
  const sitTarget = (kpis.entries || [])
    .find((k) => /sit/i.test(k.metric) && k.target != null)?.target ?? null
  const onPaceForSits = sitTarget != null && mtd.projectedSits >= sitTarget
  const paceBadge = sitTarget == null
    ? { tone: 'neutral', label: 'No target set' }
    : onPaceForSits
      ? { tone: 'success', label: 'On pace' }
      : { tone: 'warning', label: 'Behind pace' }

  const sitColumns = [
    {
      key: 'player', header: 'Player', render: (s) => (
        <div className="min-w-0">
          <div className="text-[13px] text-ink truncate">
            {s.player_name || s.player_identifier || 'Unnamed player'}
          </div>
          {s.reason && <div className="text-[11.5px] text-ink-3 truncate mt-0.5">{s.reason}</div>}
        </div>
      ),
    },
    {
      key: 'outcome', header: 'Outcome', width: 120, render: (s) => {
        if (!s.outcome) return <span className="text-ink-3">—</span>
        const o = OUTCOME[s.outcome] || OUTCOME.other
        return <Badge tone={o.tone}>{o.label}</Badge>
      },
    },
    {
      key: 'len', header: 'Length', width: 90, align: 'right',
      render: (s) => (
        s.ended_at
          ? <span className="text-[12.5px] tnum text-ink-3">{duration(s.duration_minutes)}</span>
          : <Badge tone="warning">Open</Badge>
      ),
    },
  ]

  const reportColumns = [
    {
      key: 'subject', header: 'Report', render: (r) => (
        <div className="min-w-0">
          <div className="text-[13px] text-ink truncate">{r.subject || `Report #${r.id}`}</div>
          {r.player_name && <div className="text-[11.5px] text-ink-3 truncate mt-0.5">{r.player_name}</div>}
        </div>
      ),
    },
    {
      key: 'closed', header: 'Resolved in', width: 120, align: 'right',
      render: (r) => (
        <span className={cn('text-[12.5px] tnum', PACE_TEXT[paceTone(r.close_minutes)])}>
          {duration(r.close_minutes)}
        </span>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title={`${greet}, ${user?.username}`}
        subtitle={`${titleCase(user?.role || '')} · your last ${days} days`}
      />

      {/* Headline figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard
          icon={Armchair} label="Sits This Month" value={num(sits.total)}
          sub={sits.openSits > 0 ? `${sits.openSits} still open` : 'All closed'}
        />
        <StatCard
          icon={FileText} label="Reports Closed" value={num(me.reportsClosed)}
          sub={rs.total ? `of ${num(rs.total)} across all staff` : 'By you'}
        />
        <StatCard
          icon={Timer} label="Avg Response" tone={paceTone(me.avgCloseMinutes)}
          value={me.avgCloseMinutes != null ? duration(me.avgCloseMinutes) : '—'}
          sub="Report opened to closed"
        />
        <StatCard
          icon={CalendarDays} label="Days Active" value={num(me.activeDays)}
          sub={me.lastActive ? `Last active ${relativeTime(me.lastActive)}` : 'No activity yet'}
        />
      </div>

      {/* This month — progress, not a list */}
      <Card className="overflow-hidden p-0 mb-4">
        <CardHeader
          icon={CalendarDays} title="This Month"
          subtitle={`Day ${mtd.dayOfMonth} of ${mtd.daysInMonth} · tracking against last month's targets`}
          aside={
            <Badge tone={paceBadge.tone}>{paceBadge.label}</Badge>
          }
        />
        <CardBody className="grid lg:grid-cols-[1fr_auto] gap-6 items-center">
          <div>
            <div className="flex items-baseline gap-6 flex-wrap mb-3">
              <div>
                <div className="text-[24px] font-bold tnum text-ink leading-none">{num(mtd.sits)}</div>
                <div className="text-[11.5px] text-ink-3 mt-1">
                  sits · on pace for <span className="text-ink-2 tnum">{num(mtd.projectedSits)}</span>
                </div>
              </div>
              <div>
                <div className="text-[24px] font-bold tnum text-ink leading-none">{num(mtd.reportsClosed)}</div>
                <div className="text-[11.5px] text-ink-3 mt-1">
                  reports · on pace for <span className="text-ink-2 tnum">{num(mtd.projectedReports)}</span>
                </div>
              </div>
            </div>
            {/* Running total across the month — a flat stretch is a quiet spell,
                not missing data, because every day is plotted. */}
            {mtd.cumulative?.length > 1 ? (
              <>
                <Sparkline data={mtd.cumulative} height={64} />
                <div className="flex justify-between text-[10.5px] text-ink-3 mt-1">
                  <span>1st</span>
                  <span>day {mtd.dayOfMonth}</span>
                </div>
              </>
            ) : (
              <p className="text-[12.5px] text-ink-3">Not enough of the month has passed to chart yet.</p>
            )}
          </div>

          {sitTarget != null && (
            <Gauge
              percent={sitTarget ? (mtd.projectedSits / sitTarget) * 100 : 0}
              label={num(mtd.projectedSits)}
              color={onPaceForSits ? 'var(--green)' : 'var(--amber)'}
              sub={`projected of ${sitTarget}`}
              size={104}
            />
          )}
        </CardBody>
      </Card>

      {/* Your record */}
      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card className="overflow-hidden p-0">
          <CardHeader
            icon={Armchair} title="Recent Sits"
            subtitle={sits.avgMinutes != null ? `Averaging ${duration(sits.avgMinutes)}` : 'Your sit history'}
          />
          <DataTable
            columns={sitColumns} rows={(sits.recent || []).slice(0, 5)} rowKey={(s) => s.id}
            emptyIcon={Armchair} emptyTitle="No sits recorded"
            emptyMessage="Sits you take will be listed here."
            dense
          />
        </Card>

        <Card className="overflow-hidden p-0">
          <CardHeader icon={FileText} title="Reports You Closed" subtitle="Most recent first" />
          <DataTable
            columns={reportColumns} rows={(me.closedReports || []).slice(0, 5)} rowKey={(r) => r.id}
            emptyIcon={FileText} emptyTitle="No reports closed"
            emptyMessage="Reports you resolve will be listed here."
            dense
          />
        </Card>
      </div>

      {/* Last month's KPIs */}
      <Card className="overflow-hidden p-0 mb-4">
        <CardHeader
          icon={Target} title="Last Month's KPIs"
          subtitle={kpis.month ? `Period ${kpis.month} · entered by management` : 'Entered by management at month end'}
          aside={kpis.entries?.length
            ? <Badge tone={kpisMet === kpis.entries.length ? 'success' : 'warning'}>
                {kpisMet} of {kpis.entries.length} met
              </Badge>
            : null}
        />
        {kpis.entries?.length ? (
          <CardBody className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-6">
            {kpis.entries.map((k) => (
              <div key={k.metric} className="flex flex-col items-center">
                <Gauge
                  percent={k.percent ?? 0}
                  label={k.actual ?? '—'}
                  color={k.met === false ? 'var(--amber)' : 'var(--green)'}
                  sub={k.target != null ? `of ${k.target} target` : 'no target set'}
                />
                <div className="text-[12.5px] text-ink-2 mt-2 text-center leading-snug">{k.metric}</div>
                {k.met != null && (
                  <Badge tone={k.met ? 'success' : 'danger'} className="mt-1.5">
                    {k.met ? 'Met' : 'Missed'}
                  </Badge>
                )}
              </div>
            ))}
          </CardBody>
        ) : (
          <CardBody>
            <p className="text-[13px] text-ink-3">
              Nothing recorded for {kpis.month || 'last month'} yet — management enter these at month end.
            </p>
          </CardBody>
        )}
      </Card>

      {/* Report volume — one line, not a wall of charts */}
      {has('reportStats') && (
        <Card className="overflow-hidden p-0 mb-4">
          <CardHeader
            icon={TrendingUp} title="Reports" subtitle={`Volume and close times over ${days} days`}
            aside={
              <button onClick={() => navigate('/reports')} className="text-[12px] font-medium text-accent hover:underline">
                Open reports
              </button>
            }
          />
          <CardBody className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <div className="text-[11.5px] text-ink-3">Total reports</div>
              <div className="text-[20px] font-bold tnum text-ink mt-1">{num(rs.total)}</div>
              <div className="text-[11px] text-ink-3 mt-0.5">{num(rs.thisMonth)} this month</div>
            </div>
            <div>
              <div className="text-[11.5px] text-ink-3">Average close</div>
              <div className={cn('text-[20px] font-bold tnum mt-1', PACE_TEXT_STRONG[paceTone(rs.avgCloseMinutes)])}>
                {rs.avgCloseMinutes != null ? duration(rs.avgCloseMinutes) : '—'}
              </div>
              <div className="text-[11px] text-ink-3 mt-0.5">Across all staff</div>
            </div>
            <div>
              <div className="text-[11.5px] text-ink-3">Self-closed</div>
              <div className="text-[20px] font-bold tnum text-ink mt-1">
                {rs.selfClosedPct != null ? `${rs.selfClosedPct}%` : '—'}
              </div>
              <div className="text-[11px] text-ink-3 mt-0.5">Resolved without staff</div>
            </div>
          </CardBody>
          {trend.length > 1 && (
            <div className="px-5 pb-4 border-t border-line/60 pt-3">
              <Sparkline data={trend} height={52} />
            </div>
          )}
        </Card>
      )}

      {/* Team — management only */}
      {has('team') && (
        <div className="grid lg:grid-cols-2 gap-4">
          <Card className="overflow-hidden p-0">
            <CardHeader
              icon={ShieldCheck} title="Most Active Staff"
              subtitle="By recorded panel activity"
              aside={
                <button onClick={() => navigate('/staff-report')} className="text-[12px] font-medium text-accent hover:underline">
                  Full report
                </button>
              }
            />
            {team.leaderboard?.length ? (
              <div className="divide-y divide-line/60">
                {team.leaderboard.slice(0, 5).map((s) => (
                  <div key={s.username} className="flex items-center gap-3 px-5 py-2.5">
                    <Avatar name={s.username} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] text-ink truncate">{s.username}</div>
                      <div className="text-[11px] text-ink-3">{titleCase(s.role)}</div>
                    </div>
                    {s.sits > 0 && <Badge tone="neutral">{num(s.sits)} sits</Badge>}
                  </div>
                ))}
              </div>
            ) : (
              <CardBody><p className="text-[13px] text-ink-3">No recorded activity.</p></CardBody>
            )}
          </Card>

          <Card className="overflow-hidden p-0">
            <CardHeader
              icon={UserX} tone={team.inactive?.length ? 'warning' : 'success'}
              title="No Recent Activity"
              subtitle="Staff with nothing recorded this period"
              aside={team.inactive?.length ? <Badge tone="warning">{team.inactive.length}</Badge> : null}
            />
            {team.inactive?.length ? (
              <div className="divide-y divide-line/60">
                {team.inactive.slice(0, 5).map((s) => (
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
              <CardBody><p className="text-[13px] text-ink-3">Everyone has recorded activity.</p></CardBody>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
