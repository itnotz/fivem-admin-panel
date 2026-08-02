import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import {
  ShieldCheck, Gavel, FileText, Timer, Download, RefreshCw, UserX, Activity,
  Target, Plus, Trash2,
} from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { relativeTime, dateOnly, titleCase } from '../lib/format.js'
import {
  PageHeader, StatCard, Card, CardHeader, CardBody, Select, DataTable,
  Badge, Avatar, Button, IconButton, Modal, Loading, EmptyState, Field, Input,
} from '../components/ui/index.js'
import { Sparkline, MiniBars } from '../components/ui/charts.jsx'
import { cn } from '../lib/cn.js'

const RANGES = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
  { value: 365, label: 'Last year' },
]

/** Response-time tone — under 10 min is good, over 30 is a problem. */
function closeTone(mins) {
  if (mins == null) return 'neutral'
  if (mins <= 10) return 'success'
  if (mins <= 30) return 'warning'
  return 'danger'
}

export default function StaffReport() {
  const toast = useToast()
  const [days, setDays] = useState(30)
  const [selected, setSelected] = useState(null)
  const [exporting, setExporting] = useState(false)

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['staff-report', days],
    queryFn: () => api.get('/staff-report/overview', { params: { days } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const { data: timeline } = useQuery({
    queryKey: ['staff-report-timeline', days],
    queryFn: () => api.get('/staff-report/timeline', { params: { days } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })

  const staff = data?.staff || []
  const t = data?.totals || {}

  // The CSV endpoint needs the Bearer header, so it can't be a plain link.
  const exportCsv = async () => {
    setExporting(true)
    try {
      const res = await api.get('/staff-report/export', { params: { days }, responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `staff-report-${days}d.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('Report exported')
    } catch (e) {
      toast.error(errMsg(e, 'Export failed'))
    } finally {
      setExporting(false)
    }
  }

  const columns = [
    {
      key: 'staff', header: 'Staff Member', width: 210, render: (s) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={s.username} size="sm" />
          <div className="min-w-0">
            <div className="text-[13px] font-medium text-ink truncate">{s.username}</div>
            <div className="text-[10.5px] text-ink-3 truncate">{titleCase(s.role)}{s.disabled && ' · disabled'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'actions', header: 'Actions', width: 100, align: 'right',
      render: (s) => <span className="text-[13px] tnum text-ink">{s.actions.toLocaleString()}</span>,
    },
    {
      key: 'breakdown', header: 'Edits / Creates / Deletes', width: 190,
      render: (s) => (
        <span className="text-[12px] tnum text-ink-2">
          {s.edits} <span className="text-ink-3">/</span> {s.creates} <span className="text-ink-3">/</span>{' '}
          <span className={cn(s.deletes > 0 && 'text-danger font-semibold')}>{s.deletes}</span>
        </span>
      ),
    },
    {
      key: 'sanctions', header: 'Sanctions', width: 130, render: (s) => (
        s.sanctions > 0
          ? <span className="text-[12px] tnum text-ink-2">{s.sanctions} <span className="text-ink-3">({s.bans}b/{s.kicks}k/{s.warnings}w)</span></span>
          : <span className="text-ink-3">—</span>
      ),
    },
    {
      key: 'reports', header: 'Reports', width: 90, align: 'right',
      render: (s) => <span className="text-[13px] tnum text-ink">{s.reportsClosed || '—'}</span>,
    },
    {
      key: 'avg', header: 'Avg Response', width: 130, render: (s) => (
        s.avgCloseMinutes != null
          ? <Badge tone={closeTone(s.avgCloseMinutes)}>{s.avgCloseMinutes} min</Badge>
          : <span className="text-ink-3">—</span>
      ),
    },
    {
      key: 'last', header: 'Last Active', width: 140, render: (s) => (
        s.lastActive
          ? <span className="text-[12px] text-ink-2">{relativeTime(s.lastActive)}</span>
          : <span className="text-[12px] text-danger">Never</span>
      ),
    },
  ]

  const auditSeries = (timeline?.audit || []).map((d) => Number(d.count))
  const hourly = timeline?.hourly || []

  return (
    <div>
      <PageHeader title="Staff Report" subtitle="Accountability across the team — actions, sanctions and report response times" />

      {/* Controls */}
      <Card className="p-3 mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-auto min-w-[160px]">
            {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </Select>
          <Button size="sm" variant="ghost" onClick={() => refetch()}>
            <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin-slow')} /> Refresh
          </Button>
          <Button size="sm" variant="ghost" onClick={exportCsv} disabled={exporting}>
            <Download className="size-3.5" /> {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
          {data?.generatedAt && (
            <span className="text-[11.5px] text-ink-3 ml-auto">
              Generated {new Date(data.generatedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard icon={ShieldCheck} tone="accent" value={`${t.active ?? 0}/${t.staff ?? 0}`} label="Active Staff" sub={`${t.inactive ?? 0} with no activity`} />
        <StatCard icon={Activity} tone="accent" value={(t.actions ?? 0).toLocaleString()} label="Panel Actions" sub={`Across ${days} days`} />
        <StatCard icon={Gavel} tone="danger" value={(t.sanctions ?? 0).toLocaleString()} label="Sanctions Issued" sub="By all staff" />
        <StatCard icon={Timer} tone={closeTone(t.avgCloseMinutes)} value={t.avgCloseMinutes != null ? `${t.avgCloseMinutes}m` : '—'} label="Avg Report Response" sub={`${(t.reportsClosed ?? 0).toLocaleString()} closed`} />
      </div>

      {/* Trend */}
      {(auditSeries.length > 1 || hourly.some((h) => h.count > 0)) && (
        <div className="grid lg:grid-cols-2 gap-3 mb-5">
          {auditSeries.length > 1 && (
            <Card>
              <CardHeader title="Daily Staff Activity" subtitle={`Panel actions per day over ${days} days`} />
              <CardBody><Sparkline data={auditSeries} height={72} /></CardBody>
            </Card>
          )}
          {hourly.some((h) => h.count > 0) && (
            <Card>
              <CardHeader title="Coverage by Hour" subtitle="When staff are actually working (server time)" />
              <CardBody>
                <MiniBars
                  data={hourly.map((h) => h.count)}
                  labels={hourly.map((h) => (h.hour % 6 === 0 ? `${h.hour}h` : ''))}
                />
              </CardBody>
            </Card>
          )}
        </div>
      )}

      {/* Roster */}
      <Card className="overflow-hidden p-0">
        <DataTable
          columns={columns} rows={staff} loading={isLoading} error={isError} onRetry={refetch}
          rowKey={(s) => s.username}
          onRowClick={(s) => setSelected(s.username)}
          emptyIcon={UserX} emptyTitle="No staff accounts" emptyMessage="No staff accounts exist yet."
        />
      </Card>

      <MemberDetail username={selected} days={days} onClose={() => setSelected(null)} />

      <KpiPanel staff={staff} />
    </div>
  )
}

/* ── Monthly KPI entry ──────────────────────────────────────────────── */

/** The calendar month before now, as YYYY-MM. */
function lastMonth() {
  const d = new Date()
  const p = new Date(d.getFullYear(), d.getMonth() - 1, 1)
  return `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}`
}

/**
 * Management enters each month's KPI results here; staff see their own on the
 * dashboard. Re-entering a month corrects it rather than duplicating, because
 * the server upserts on (username, month, metric).
 */
function KpiPanel({ staff }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [month, setMonth] = useState(lastMonth())
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState([])

  const { data: metricData } = useQuery({
    queryKey: ['kpi-metrics'],
    queryFn: () => api.get('/kpis/metrics').then((r) => r.data),
  })
  const { data, isLoading } = useQuery({
    queryKey: ['kpis', month],
    queryFn: () => api.get('/kpis', { params: { month } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })

  const metrics = metricData?.metrics || []
  const entries = data?.kpis || []
  const missing = data?.missing || []

  // Seed the form with one blank row per staff member still missing figures.
  useEffect(() => {
    if (!open) return
    setRows(
      missing.length
        ? missing.map((m) => ({ username: m.username, metric: metrics[0]?.name || '', target: '', actual: '', note: '' }))
        : [{ username: staff[0]?.username || '', metric: metrics[0]?.name || '', target: '', actual: '', note: '' }]
    )
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: (body) => api.post('/kpis', body).then((r) => r.data),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['kpis'] })
      qc.invalidateQueries({ queryKey: ['dash-staff'] })
      const skipped = res.rejected?.length
      toast.success(`Saved ${res.accepted} entr${res.accepted === 1 ? 'y' : 'ies'}${skipped ? ` · ${skipped} skipped` : ''}`)
      if (skipped) res.rejected.forEach((r) => toast.error(r.why))
      setOpen(false)
    },
    onError: (e) => toast.error(errMsg(e, 'Could not save KPIs')),
  })

  const del = useMutation({
    mutationFn: (id) => api.delete(`/kpis/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['kpis'] }); toast.success('Entry removed') },
    onError: (e) => toast.error(errMsg(e)),
  })

  const setRow = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const addRow = () => setRows((rs) => [...rs, { username: staff[0]?.username || '', metric: metrics[0]?.name || '', target: '', actual: '', note: '' }])

  return (
    <>
      <Card className="overflow-hidden p-0 mt-4">
        <CardHeader
          icon={Target} title="Monthly KPIs" subtitle="Entered by management — staff see their own on the dashboard"
          aside={
            <div className="flex items-center gap-2">
              <Input
                type="month" value={month} onChange={(e) => setMonth(e.target.value)}
                className="h-8 w-[150px]"
              />
              <Button size="sm" variant="primary" onClick={() => setOpen(true)}>
                <Plus className="size-3.5" /> Enter results
              </Button>
            </div>
          }
        />
        {isLoading ? <Loading /> : entries.length === 0 ? (
          <EmptyState
            icon={Target} title={`No KPIs for ${month}`}
            message={missing.length ? `${missing.length} staff have no figures for this month.` : 'Nothing recorded for this period yet.'}
          />
        ) : (
          <>
            <DataTable
              columns={[
                { key: 'user', header: 'Staff', width: 160, render: (k) => <span className="text-[13px] text-ink">{k.username}</span> },
                { key: 'metric', header: 'Metric', render: (k) => (
                  <span className="text-[13px] text-ink-2">
                    {k.metric}
                    <span className="text-[10.5px] text-ink-3 ml-1.5">{k.direction === 'lower' ? '↓ lower is better' : '↑ higher is better'}</span>
                  </span>
                ) },
                { key: 'result', header: 'Result', width: 130, align: 'right', render: (k) => (
                  <span className="text-[13px] tnum text-ink">{k.actual ?? '—'}<span className="text-ink-3"> / {k.target ?? '—'}</span></span>
                ) },
                { key: 'met', header: 'Outcome', width: 100, render: (k) => (
                  k.met == null ? <span className="text-ink-3">—</span> : <Badge tone={k.met ? 'success' : 'danger'}>{k.met ? 'met' : 'missed'}</Badge>
                ) },
                { key: 'a', header: '', width: 50, align: 'right', render: (k) => (
                  <IconButton size="sm" variant="ghost" aria-label="Remove" onClick={() => del.mutate(k.id)}>
                    <Trash2 className="size-4" />
                  </IconButton>
                ) },
              ]}
              rows={entries} rowKey={(k) => k.id}
            />
            {missing.length > 0 && (
              <div className="px-5 py-2.5 border-t border-line text-[12px] text-ink-3">
                No figures yet for: {missing.map((m) => m.username).join(', ')}
              </div>
            )}
          </>
        )}
      </Card>

      <Modal
        open={open} onOpenChange={setOpen}
        title={`Enter KPIs — ${month}`}
        description="Re-entering a month corrects the existing figures rather than duplicating them."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
            <Button
              variant="primary" disabled={save.isPending}
              onClick={() => save.mutate({ month, entries: rows.filter((r) => r.username && r.metric) })}
            >
              {save.isPending ? 'Saving…' : 'Save results'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1.1fr_1.3fr_70px_70px] gap-2 items-end">
              <Field label={i === 0 ? 'Staff' : ''} className="mb-0">
                <Select value={r.username} onChange={(e) => setRow(i, { username: e.target.value })}>
                  {staff.map((s) => <option key={s.username} value={s.username}>{s.username}</option>)}
                </Select>
              </Field>
              <Field label={i === 0 ? 'Metric' : ''} className="mb-0">
                <Select value={r.metric} onChange={(e) => setRow(i, { metric: e.target.value })}>
                  {metrics.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
                </Select>
              </Field>
              <Field label={i === 0 ? 'Target' : ''} className="mb-0">
                <Input type="number" value={r.target} onChange={(e) => setRow(i, { target: e.target.value })} />
              </Field>
              <Field label={i === 0 ? 'Actual' : ''} className="mb-0">
                <Input type="number" value={r.actual} onChange={(e) => setRow(i, { actual: e.target.value })} />
              </Field>
            </div>
          ))}
        </div>
        <Button size="sm" variant="ghost" className="mt-3" onClick={addRow}>
          <Plus className="size-3.5" /> Add row
        </Button>
      </Modal>
    </>
  )
}

/** Drilldown for one staff member — their actions and sanctions in the window. */
function MemberDetail({ username, days, onClose }) {
  const { data, isLoading } = useQuery({
    queryKey: ['staff-report-member', username, days],
    queryFn: () => api.get(`/staff-report/member/${encodeURIComponent(username)}`, { params: { days } }).then((r) => r.data),
    enabled: !!username,
  })

  const s = data?.summary
  const actions = data?.recentActions || []
  const sanctions = data?.sanctions || []

  return (
    <Modal
      open={!!username} onOpenChange={(v) => !v && onClose()}
      title={username || ''} description={s ? `${titleCase(s.role)} · last ${days} days` : ''}
      footer={<Button variant="ghost" onClick={onClose}>Close</Button>}
    >
      {isLoading && <Loading />}

      {s && (
        <>
          <div className="grid grid-cols-4 gap-2 mb-4">
            {[
              { label: 'Actions', value: s.actions },
              { label: 'Sanctions', value: s.sanctions },
              { label: 'Reports', value: s.reportsClosed },
              { label: 'Active days', value: s.activeDays },
            ].map((m) => (
              <div key={m.label} className="rounded-lg border border-line bg-elevated px-3 py-2">
                <div className="text-[18px] font-bold tnum text-ink leading-tight">{m.value.toLocaleString()}</div>
                <div className="text-[11px] text-ink-3">{m.label}</div>
              </div>
            ))}
          </div>

          {sanctions.length > 0 && (
            <div className="mb-4">
              <div className="text-[12px] font-semibold text-ink-2 mb-2">Sanctions issued</div>
              <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
                {sanctions.map((x) => (
                  <div key={x.id} className="flex items-center gap-2 rounded-lg border border-line bg-elevated px-2.5 py-1.5">
                    <Badge tone={x.type === 'ban' ? 'danger' : x.type === 'warning' ? 'warning' : 'neutral'}>{x.type}</Badge>
                    <span className="text-[12px] text-ink truncate flex-1">{x.target_name || x.identifier} — {x.reason}</span>
                    <span className="text-[10.5px] text-ink-3 shrink-0">{dateOnly(x.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-[12px] font-semibold text-ink-2 mb-2">Recent panel actions</div>
            {actions.length === 0
              ? <EmptyState icon={FileText} title="No actions" message={`No panel activity in the last ${days} days.`} />
              : (
                <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto">
                  {actions.map((a) => (
                    <div key={a.id} className="flex items-center gap-2 rounded-lg border border-line bg-elevated px-2.5 py-1.5">
                      <span className="text-[12px] text-ink truncate flex-1">{a.action}</span>
                      {a.target_name && <span className="text-[11px] text-ink-2 truncate max-w-[140px]">{a.target_name}</span>}
                      <span className="text-[10.5px] text-ink-3 shrink-0">{relativeTime(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
          </div>
        </>
      )}
    </Modal>
  )
}
