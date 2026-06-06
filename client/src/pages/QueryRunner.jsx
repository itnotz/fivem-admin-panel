import { useMemo, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Play, Terminal, X, History, Database } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { num, duration, relativeTime } from '../lib/format.js'
import { PageHeader, Card, CardHeader, Textarea, Button, Badge, FilterChips, Loading, EmptyState } from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const fmtCell = (v) => { if (v == null) return '—'; const s = String(v); return s.length > 64 ? s.slice(0, 61) + '…' : s }

export default function QueryRunner() {
  const qc = useQueryClient()
  const { roleDef, isLocked } = usePermissions()
  const canSaved = isLocked || !!roleDef?.canRunSavedQueries
  const canCustom = isLocked || !!roleDef?.canRunCustomSQL

  const [category, setCategory] = useState('All')
  const [customSQL, setCustomSQL] = useState('')
  const [results, setResults] = useState(null)
  const [running, setRunning] = useState(null)
  const resultsRef = useRef(null)

  const savedQ = useQuery({ queryKey: ['qr-saved'], queryFn: () => api.get('/query-runner/saved').then((r) => r.data) })
  const historyQ = useQuery({ queryKey: ['qr-history'], queryFn: () => api.get('/query-runner/history').then((r) => r.data), refetchOnWindowFocus: false })
  const saved = savedQ.data || []
  const categories = useMemo(() => ['All', ...new Set(saved.map((q) => q.category).filter(Boolean))], [saved])
  const filtered = category === 'All' ? saved : saved.filter((q) => q.category === category)
  const resultColumns = results?.rows?.length ? Object.keys(results.rows[0]) : []

  const run = async (kind, q) => {
    if (running) return
    setRunning(kind === 'custom' ? 'custom' : q.key); setResults(null)
    try {
      const { data } = kind === 'custom'
        ? await api.post('/query-runner/custom', { sql: customSQL.trim() })
        : await api.post(`/query-runner/saved/${q.key}`)
      setResults({ ...data, error: null })
    } catch (err) {
      setResults({ title: kind === 'custom' ? 'Custom Query' : q.title, rows: [], rowCount: 0, execMs: 0, error: errMsg(err) })
    } finally {
      setRunning(null)
      qc.invalidateQueries({ queryKey: ['qr-history'] })
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50)
    }
  }

  return (
    <div>
      <PageHeader title="Query Runner" subtitle="Run saved database checks or execute custom SQL" />
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
        <div className="flex flex-col gap-5">
          {/* Saved queries */}
          <Card className="p-0">
            <CardHeader title="Saved Queries" aside={<span className="text-[12px] text-ink-3">{saved.length}</span>} />
            <div className="px-5 pt-3">{categories.length > 1 && <FilterChips chips={categories.map((c) => ({ key: c, label: c }))} value={category} onChange={setCategory} />}</div>
            <div className="p-5 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {savedQ.isLoading ? <Loading /> : !filtered.length ? <div className="text-[13px] text-ink-3 col-span-2 py-4 text-center">No saved queries.</div> : filtered.map((q) => (
                <div key={q.key} className="rounded-xl border border-line p-3 flex flex-col gap-2">
                  <div><div className="text-[13px] font-semibold text-ink">{q.title}</div>{q.description && <div className="text-[11.5px] text-ink-3 mt-0.5 line-clamp-2">{q.description}</div>}</div>
                  <Button size="sm" variant="secondary" className="self-start" disabled={!canSaved || !!running} onClick={() => run('saved', q)}>
                    {running === q.key ? <span className="size-3 rounded-full border-2 border-current border-t-transparent animate-spin-slow" /> : <Play className="size-3.5" />}
                    {running === q.key ? 'Running…' : 'Run'}
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          {/* Custom SQL */}
          <Card className="p-0">
            <CardHeader title="Custom SQL" aside={!canCustom && <Badge tone="warning">Not permitted</Badge>} />
            <div className="p-5 flex flex-col gap-3">
              <Textarea value={customSQL} onChange={(e) => setCustomSQL(e.target.value)} placeholder="SELECT * FROM users LIMIT 50;" rows={5} className="mono text-[12.5px]" disabled={!canCustom} />
              <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={!customSQL} onClick={() => setCustomSQL('')}>Clear</Button>
                <Button variant="primary" className="ml-auto" disabled={!canCustom || !customSQL.trim() || !!running} onClick={() => run('custom')}>
                  {running === 'custom' ? <span className="size-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin-slow" /> : <Terminal className="size-4" />}
                  {running === 'custom' ? 'Running…' : 'Run Query'}
                </Button>
              </div>
            </div>
          </Card>

          {/* Results */}
          {results && (
            <Card className="p-0" ref={resultsRef}>
              <CardHeader title={results.title || 'Results'} aside={
                <div className="flex items-center gap-2">
                  {!results.error && <><Badge tone="neutral">{num(results.rowCount)} rows</Badge>{results.execMs != null && <Badge tone="accent">{results.execMs} ms</Badge>}</>}
                  <button onClick={() => setResults(null)} className="text-ink-3 hover:text-ink"><X className="size-4" /></button>
                </div>} />
              {results.error ? (
                <div className="p-5"><div className="rounded-xl bg-danger-soft border border-danger/20 text-danger text-[12.5px] mono p-3 whitespace-pre-wrap">{results.error}</div></div>
              ) : !results.rows?.length ? (
                <EmptyState title="Query returned no rows" />
              ) : (
                <div className="overflow-x-auto max-h-[55vh]">
                  <table className="w-full text-[12.5px]">
                    <thead><tr>
                      <th className="sticky top-0 bg-elevated/90 backdrop-blur text-left text-[10px] font-bold uppercase text-ink-3 px-3 py-2 border-b border-line w-10">#</th>
                      {resultColumns.map((c) => <th key={c} className="sticky top-0 bg-elevated/90 backdrop-blur text-left text-[10px] font-bold uppercase text-ink-3 px-3 py-2 border-b border-line whitespace-nowrap">{c}</th>)}
                    </tr></thead>
                    <tbody>
                      {results.rows.map((row, ri) => (
                        <tr key={ri} className="border-b border-line/60 hover:bg-hover">
                          <td className="px-3 py-1.5 text-ink-3 tnum">{ri + 1}</td>
                          {resultColumns.map((c) => <td key={c} className="px-3 py-1.5 text-ink-2 max-w-[280px] truncate" title={row[c] == null ? '' : String(row[c])}>{fmtCell(row[c])}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* History */}
        <Card className="p-0">
          <CardHeader title="Recent Runs" aside={<button onClick={() => historyQ.refetch()} className="text-[12px] text-accent hover:underline">Refresh</button>} />
          <div className="max-h-[70vh] overflow-y-auto">
            {historyQ.isLoading ? <Loading /> : !(historyQ.data || []).length ? <div className="py-8 text-center text-[12.5px] text-ink-3">No queries run yet</div> : (historyQ.data || []).map((h, i) => (
              <div key={i} className="px-4 py-2.5 border-b border-line/60 flex items-start gap-2.5">
                <History className="size-3.5 text-ink-3 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] text-ink truncate">{h.title || h.action || 'Query'}</div>
                  <div className="text-[11px] text-ink-3">{h.performed_by ? `${h.performed_by} · ` : ''}{relativeTime(h.created_at || h.ranAt)}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
