import { useEffect, useMemo, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { ChevronRight, ChevronLeft, RefreshCw, ScrollText } from 'lucide-react'
import api from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { dateTime } from '../lib/format.js'
import {
  logType, logTypeLabel, TYPE_TONE, getDiff, getChangedFields, getBody, getQuery, fmtVal, fieldLabel,
} from '../lib/auditFormat.js'
import { PageHeader, Card, Input, Button, Badge, Avatar, Loading, EmptyState } from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const LIMIT = 50
const FILTERS = [
  { key: '', label: 'All' }, { key: 'edit', label: 'Edits' }, { key: 'create', label: 'Creates' },
  { key: 'delete', label: 'Deletes' }, { key: 'view', label: 'Views' }, { key: 'login', label: 'Logins' },
]
const STRIPE = { accent: 'bg-accent', success: 'bg-success', danger: 'bg-danger', purple: 'bg-purple', neutral: 'bg-ink-3' }

export default function Logs() {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const debSearch = useDebounce(search, 350)
  useEffect(() => { setPage(1) }, [debSearch, type])

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['logs', { search: debSearch, type, page }],
    queryFn: () => api.get('/logs', { params: { search: debSearch, type, page, limit: LIMIT } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const logs = data?.logs || []
  const total = data?.total || 0
  const pages = Math.max(1, Math.ceil(total / LIMIT))

  const stats = useMemo(() => {
    const todayKey = new Date().toLocaleDateString('en-CA')
    const today = logs.filter((l) => new Date(l.created_at).toLocaleDateString('en-CA') === todayKey).length
    const actors = new Set(logs.map((l) => l.performed_by))
    const counts = {}
    logs.forEach((l) => { counts[l.performed_by] = (counts[l.performed_by] || 0) + 1 })
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]
    return { today, actors: actors.size, top }
  }, [logs])

  const toggle = (id) => { setExpanded((p) => (p === id ? null : id)); setShowAll(false) }

  return (
    <div>
      <PageHeader title="Audit Logs" subtitle="Complete trail of every staff action" />

      <Card className="flex items-center gap-0 mb-4 p-0 overflow-hidden">
        <Stat value={total.toLocaleString()} label="Total Actions" />
        <Div />
        <Stat value={stats.today} label="Today" />
        <Div />
        <Stat value={stats.actors} label="Staff Active" />
        <Div />
        <Stat value={stats.top || '—'} label="Most Active" tone="text-accent" />
      </Card>

      <div className="flex items-center gap-2.5 mb-4 flex-wrap">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by staff, action or target…" className="max-w-[320px]" />
        <div className="flex items-center gap-1.5 flex-wrap">
          {FILTERS.map((f) => (
            <button key={f.key} onClick={() => setType(f.key)} className={cn('h-7 px-3 rounded-full border text-[12px] font-medium transition-colors', type === f.key ? 'bg-accent-soft border-accent/30 text-accent' : 'border-line text-ink-3 hover:bg-hover hover:text-ink-2')}>{f.label}</button>
          ))}
        </div>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => refetch()}><RefreshCw className={cn('size-3.5', isFetching && 'animate-spin-slow')} /> Refresh</Button>
      </div>

      <Card className="overflow-hidden p-0">
        {isLoading ? <Loading /> : isError ? <EmptyState icon={ScrollText} title="Failed to load logs" /> : !logs.length ? <EmptyState icon={ScrollText} title="No log entries found" /> : (
          <div className="flex flex-col">
            {logs.map((log) => {
              const t = logType(log)
              const tone = TYPE_TONE[t]
              const open = expanded === log.id
              const changed = getChangedFields(log)
              const diff = getDiff(log)
              const body = getBody(log)
              const query = getQuery(log)
              return (
                <div key={log.id} className="border-b border-line last:border-0">
                  <button onClick={() => toggle(log.id)} className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-hover transition-colors">
                    <span className={cn('w-[3px] self-stretch my-0.5 rounded-full shrink-0', STRIPE[tone])} />
                    <span className="w-16 shrink-0">
                      <span className="block text-[12px] text-ink-2">{new Date(log.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
                      <span className="block text-[10.5px] text-ink-3 mono">{new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </span>
                    <span className="flex items-center gap-2 w-40 shrink-0 min-w-0">
                      <Avatar name={log.performed_by} size="sm" />
                      <span className="text-[13px] font-medium text-ink truncate">{log.performed_by}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] text-ink truncate">{log.action || '—'}</span>
                      {changed.length > 0 && <span className="block text-[11.5px] text-ink-3 truncate">{changed.slice(0, 4).join(', ')}{changed.length > 4 ? ` +${changed.length - 4} more` : ''}</span>}
                    </span>
                    <span className="hidden md:flex items-center gap-2 shrink-0 max-w-[260px]">
                      {(log.target_name && log.target_name.trim() !== '') ? <Badge tone="neutral">{log.target_name}</Badge> : log.target ? <span className="text-[11px] text-ink-3 mono truncate max-w-[180px]">{log.target}</span> : null}
                      {log.ip && <span className="text-[11px] text-ink-3 mono">{log.ip}</span>}
                    </span>
                    <Badge tone={tone}>{logTypeLabel(log)}</Badge>
                    <ChevronRight className={cn('size-4 text-ink-3 shrink-0 transition-transform', open && 'rotate-90')} />
                  </button>

                  {open && (
                    <div className="px-12 pb-4 pt-1 bg-black/10">
                      {log.target && (
                        <div className="mb-3">{(log.target_name && log.target_name.trim() !== '') && <div className="text-[13px] font-semibold text-ink">{log.target_name}</div>}<div className="text-[11.5px] text-ink-3 mono break-all">{log.target}</div></div>
                      )}
                      {diff ? (
                        <>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[12px] text-ink-2">{diff.filter((r) => r.changed).length} field{diff.filter((r) => r.changed).length !== 1 ? 's' : ''} changed</span>
                            <label className="flex items-center gap-1.5 text-[12px] text-ink-3 cursor-pointer"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="size-3.5" /> Show unchanged</label>
                          </div>
                          <div className="flex flex-col gap-1">
                            {diff.filter((r) => r.changed || showAll).map((r) => (
                              <div key={r.key} className={cn('flex items-center gap-3 text-[12.5px] rounded-lg px-2.5 py-1.5', r.changed && 'bg-hover')}>
                                <span className="w-36 shrink-0 text-ink-3">{r.label}</span>
                                <span className="text-danger/80 line-through truncate max-w-[200px]">{fmtVal(r.before)}</span>
                                <span className="text-ink-3">→</span>
                                <span className="text-success font-medium truncate max-w-[200px]">{fmtVal(r.after)}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : body ? (
                        <DataDump label={t === 'delete' ? 'Removed' : 'Created'} obj={body} />
                      ) : query ? (
                        <DataDump label="Search parameters" obj={query} />
                      ) : !log.target ? <div className="text-[12px] text-ink-3">No detail recorded</div> : null}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        {total > 0 && (
          <div className="flex items-center gap-3 px-4 py-3 border-t border-line">
            <span className="text-[12px] text-ink-3 tnum">Page {page} of {pages} · {total.toLocaleString()} entries</span>
            <div className="ml-auto flex items-center gap-1">
              <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></Button>
              <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}

const Stat = ({ value, label, tone }) => (
  <div className="px-5 py-3.5"><div className={cn('text-[20px] font-bold tnum', tone || 'text-ink')}>{value}</div><div className="text-[11.5px] text-ink-3">{label}</div></div>
)
const Div = () => <div className="w-px self-stretch bg-line my-2.5" />
function DataDump({ label, obj }) {
  return (
    <>
      <div className="text-[12px] text-ink-2 mb-2">{label}</div>
      <div className="flex flex-col gap-1">
        {Object.entries(obj).map(([k, v]) => (
          <div key={k} className="flex items-start gap-3 text-[12.5px] rounded-lg px-2.5 py-1.5">
            <span className="w-36 shrink-0 text-ink-3">{fieldLabel(k)}</span>
            <span className="text-ink-2 break-all">{fmtVal(v)}</span>
          </div>
        ))}
      </div>
    </>
  )
}
