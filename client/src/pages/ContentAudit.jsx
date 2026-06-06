import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { ScanSearch, X, Plus, Download, Pencil, Copy, ChevronDown, ExternalLink } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { PageHeader, Card, Input, Button, Badge, Modal, Textarea, Field, Loading, EmptyState } from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const PRESETS = [
  { id: 'slurs', label: 'Racial Slurs', tone: 'danger', terms: ['nigger', 'nigga', 'chink', 'spic', 'kike', 'gook', 'coon', 'paki', 'wetback', 'beaner'] },
  { id: 'homophobic', label: 'Homophobic', tone: 'warning', terms: ['faggot', 'fag', 'dyke', 'tranny', 'shemale'] },
  { id: 'threats', label: 'Threats', tone: 'purple', terms: ['kill yourself', 'kys', 'doxx', 'swat', 'ddos', 'find your address'] },
]
const ID_COLS = ['citizenid', 'name', 'identifier', 'license', 'steam', 'discord', 'firstname', 'lastname', 'username', 'player_name', 'owner', 'source']
const PLAYER_ID_COLS = ['citizenid', 'identifier', 'license', 'steam']
const PK_COLS = ['id', 'identifier', 'citizenid', 'charidentifier', 'license', 'steam', 'owner']
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function renderCell(val, terms, isMatch) {
  if (val == null) return '<span class="opacity-40 italic">null</span>'
  let str = String(val)
  if (isMatch && str.length > 200) {
    const lower = str.toLowerCase()
    for (const t of terms) { const idx = lower.indexOf(t.toLowerCase()); if (idx !== -1) { const s = Math.max(0, idx - 50), e = Math.min(str.length, idx + t.length + 50); str = (s > 0 ? '…' : '') + str.slice(s, e) + (e < str.length ? '…' : ''); break } }
  } else if (!isMatch && str.length > 80) str = str.slice(0, 80) + '…'
  str = esc(str)
  if (isMatch && terms.length) {
    const pat = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
    str = str.replace(new RegExp(`(${pat})`, 'gi'), '<mark class="bg-danger-soft text-danger rounded px-0.5">$1</mark>')
  }
  return str
}
const isMatchCol = (col, row, terms) => terms.some((t) => String(row[col] ?? '').toLowerCase().includes(t.toLowerCase()))
const getPlayerId = (row) => { for (const c of PLAYER_ID_COLS) if (row[c]) return row[c]; return null }
const findPk = (row) => { for (const c of PK_COLS) if (row[c] != null) return { pkColumn: c, pkValue: row[c] }; const f = Object.keys(row)[0]; return f ? { pkColumn: f, pkValue: row[f] } : null }
function displayCols(r) {
  if (!r.rows.length) return r.searchedColumns.slice(0, 6)
  const all = Object.keys(r.rows[0])
  return [...new Set([...ID_COLS.filter((c) => all.includes(c)), ...r.searchedColumns.filter((c) => all.includes(c))])].slice(0, 8)
}

export default function ContentAudit() {
  const navigate = useNavigate()
  const toast = useToast()
  const { canEdit } = usePermissions()

  const [terms, setTerms] = useState([])
  const [termDraft, setTermDraft] = useState('')
  const [selected, setSelected] = useState(new Set())
  const [tableFilter, setTableFilter] = useState('')
  const [results, setResults] = useState(null)
  const [collapsed, setCollapsed] = useState(new Set())
  const [edit, setEdit] = useState(null)
  const [editVal, setEditVal] = useState('')

  const tablesQ = useQuery({ queryKey: ['ca-tables'], queryFn: () => api.get('/content-audit/tables').then((r) => r.data) })
  const allTables = tablesQ.data || {}
  const visibleTables = useMemo(() => {
    const names = Object.keys(allTables)
    return tableFilter.trim() ? names.filter((t) => t.toLowerCase().includes(tableFilter.toLowerCase())) : names
  }, [allTables, tableFilter])

  const scanMut = useMutation({
    mutationFn: () => api.post('/content-audit/search', { terms, selections: [...selected].map((table) => ({ table, columns: allTables[table] || [] })) }).then((r) => r.data),
    onSuccess: (data) => { setResults(data); setCollapsed(new Set()) },
    onError: (e) => setResults({ error: errMsg(e, 'Scan failed'), results: [], totalMatches: 0, terms: [], scannedAt: new Date().toISOString() }),
  })
  const fixMut = useMutation({
    mutationFn: ({ isDelete }) => api.post('/content-audit/apply-fix', { table: edit.table, column: edit.column, newValue: isDelete ? null : editVal, pkColumn: edit.pkColumn, pkValue: edit.pkValue }),
    onSuccess: (_d, { isDelete }) => { toast.success(isDelete ? 'Row deleted' : 'Value updated'); setEdit(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const addTerm = () => { const v = termDraft.trim().toLowerCase(); if (v && !terms.includes(v)) setTerms([...terms, v]); setTermDraft('') }
  const addPreset = (p) => setTerms([...new Set([...terms, ...p.terms])])
  const toggleTable = (t) => setSelected((prev) => { const s = new Set(prev); s.has(t) ? s.delete(t) : s.add(t); return s })
  const toggleCollapse = (t) => setCollapsed((prev) => { const s = new Set(prev); s.has(t) ? s.delete(t) : s.add(t); return s })
  const openEdit = (r, row) => {
    const col = r.searchedColumns.filter((c) => isMatchCol(c, row, results.terms))[0] ?? r.searchedColumns[0]
    const pk = findPk(row); if (!col || !pk) return
    setEdit({ table: r.table, column: col, value: row[col], ...pk }); setEditVal(String(row[col] ?? ''))
  }

  return (
    <div>
      <PageHeader title="Content Audit" subtitle="Scan the database for flagged terms across tables" />
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
        {/* LEFT config */}
        <div className="flex flex-col gap-5">
          <Card className="p-0">
            <div className="px-5 py-3 border-b border-line text-[13px] font-semibold text-ink">Search Terms</div>
            <div className="p-5 flex flex-col gap-3">
              <div className="flex gap-2"><Input value={termDraft} onChange={(e) => setTermDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTerm() } }} placeholder="Add a term…" /><Button variant="secondary" onClick={addTerm}><Plus className="size-4" /></Button></div>
              {terms.length > 0 && <div className="flex flex-wrap gap-1.5">{terms.map((t) => <span key={t} className="inline-flex items-center gap-1 rounded-full bg-hover border border-line px-2.5 py-0.5 text-[12px]">{t}<button onClick={() => setTerms(terms.filter((x) => x !== t))} className="text-ink-3 hover:text-danger"><X className="size-3" /></button></span>)}</div>}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[11px] text-ink-3 self-center mr-1">Presets:</span>
                {PRESETS.map((p) => <button key={p.id} onClick={() => addPreset(p)} className="inline-flex items-center"><Badge tone={p.tone} className="cursor-pointer hover:opacity-80">+ {p.label}</Badge></button>)}
              </div>
            </div>
          </Card>

          <Card className="p-0">
            <div className="px-5 py-3 border-b border-line flex items-center justify-between">
              <span className="text-[13px] font-semibold text-ink">Tables</span>
              <span className="flex items-center gap-2 text-[12px]"><button onClick={() => setSelected(new Set(visibleTables))} className="text-accent hover:underline">All</button><button onClick={() => setSelected(new Set())} className="text-ink-3 hover:text-ink">None</button></span>
            </div>
            <div className="p-3 border-b border-line"><Input value={tableFilter} onChange={(e) => setTableFilter(e.target.value)} placeholder="Filter tables…" className="h-8 text-[12.5px]" /></div>
            <div className="max-h-[42vh] overflow-y-auto">
              {tablesQ.isLoading ? <Loading /> : !visibleTables.length ? <div className="py-6 text-center text-[12px] text-ink-3">No tables</div> : visibleTables.map((t) => (
                <label key={t} className={cn('flex items-center gap-2.5 px-4 py-2 border-b border-line/60 cursor-pointer text-[12.5px]', selected.has(t) ? 'bg-accent-soft/40' : 'hover:bg-hover')}>
                  <input type="checkbox" checked={selected.has(t)} onChange={() => toggleTable(t)} className="size-3.5 accent-[var(--accent)]" />
                  <span className="flex-1 text-ink truncate">{t}</span>
                  <span className="text-[10.5px] text-ink-3">{(allTables[t] || []).length} col</span>
                </label>
              ))}
            </div>
            <div className="px-4 py-2 text-[11.5px] text-ink-3 border-t border-line">{selected.size} table{selected.size !== 1 ? 's' : ''} selected</div>
          </Card>

          <Button variant="primary" className="w-full justify-center" disabled={!terms.length || !selected.size || scanMut.isPending} onClick={() => scanMut.mutate()}>
            {scanMut.isPending ? <span className="size-4 rounded-full border-2 border-white/40 border-t-white animate-spin-slow" /> : <ScanSearch className="size-4" />}
            {scanMut.isPending ? `Scanning ${selected.size} tables…` : 'Run Scan'}
          </Button>
        </div>

        {/* RIGHT results */}
        <div>
          {!results && !scanMut.isPending ? (
            <Card><EmptyState icon={ScanSearch} title="Configure your search" message="Pick terms and tables on the left, then Run Scan." /></Card>
          ) : scanMut.isPending ? (
            <Card><Loading label={`Scanning ${selected.size} tables`} /></Card>
          ) : results?.error ? (
            <Card className="p-5"><div className="rounded-xl bg-danger-soft border border-danger/20 text-danger text-[13px] p-3">{results.error}</div></Card>
          ) : results ? (
            <div className="flex flex-col gap-4">
              <Card className="p-4 flex items-center gap-5 flex-wrap">
                <div><div className={cn('text-[24px] font-bold tnum', results.totalMatches ? 'text-danger' : 'text-success')}>{results.totalMatches.toLocaleString()}</div><div className="text-[11.5px] text-ink-3">total matches</div></div>
                <div><div className="text-[24px] font-bold tnum text-ink">{results.results.filter((r) => r.count > 0).length}</div><div className="text-[11.5px] text-ink-3">tables with hits</div></div>
                <div><div className="text-[24px] font-bold tnum text-ink">{results.results.length}</div><div className="text-[11.5px] text-ink-3">tables scanned</div></div>
                <div className="flex flex-wrap gap-1 max-w-[280px]">{results.terms.map((t) => <Badge key={t} tone="danger">{t}</Badge>)}</div>
                {results.totalMatches > 0 && <Button size="sm" variant="secondary" className="ml-auto" onClick={() => exportCSV(results)}><Download className="size-3.5" /> Export CSV</Button>}
              </Card>

              {!results.totalMatches && <Card><EmptyState title={`No matches across ${results.results.length} tables`} /></Card>}

              {results.results.filter((r) => r.count > 0).map((r) => {
                const cols = displayCols(r)
                const open = !collapsed.has(r.table)
                return (
                  <Card key={r.table} className="p-0 overflow-hidden">
                    <button onClick={() => toggleCollapse(r.table)} className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-hover transition-colors">
                      <span className="flex items-center gap-2.5"><span className="font-semibold text-ink">{r.table}</span><Badge tone="danger">{r.count} match{r.count !== 1 ? 'es' : ''}</Badge>{r.capped && <Badge tone="warning">capped 500</Badge>}</span>
                      <span className="flex items-center gap-2 text-[11.5px] text-ink-3"><span className="hidden md:inline">{r.searchedColumns.join(', ')}</span><ChevronDown className={cn('size-4 transition-transform', !open && '-rotate-90')} /></span>
                    </button>
                    {open && (r.error ? <div className="px-4 py-3 text-[12.5px] text-danger">Error: {r.error}</div> : (
                      <div className="overflow-x-auto border-t border-line">
                        <table className="w-full text-[12.5px]">
                          <thead><tr>{cols.map((c) => <th key={c} className="text-left text-[10px] font-bold uppercase text-ink-3 px-3 py-2 border-b border-line whitespace-nowrap">{c}</th>)}<th className="border-b border-line w-px" /></tr></thead>
                          <tbody>
                            {r.rows.map((row, i) => (
                              <tr key={i} className="border-b border-line/60 hover:bg-hover">
                                {cols.map((c) => { const m = isMatchCol(c, row, results.terms); return <td key={c} className={cn('px-3 py-1.5 max-w-[320px] align-middle', m && 'font-medium')} dangerouslySetInnerHTML={{ __html: renderCell(row[c], results.terms, m) }} /> })}
                                <td className="px-3 py-1.5 whitespace-nowrap">
                                  <div className="flex items-center gap-1 justify-end" onClick={(e) => e.stopPropagation()}>
                                    {getPlayerId(row) && <button onClick={() => navigate(`/players/${encodeURIComponent(getPlayerId(row))}`)} className="text-[11px] text-accent hover:underline inline-flex items-center gap-0.5"><ExternalLink className="size-3" /> View</button>}
                                    {canEdit && <button onClick={() => openEdit(r, row)} className="grid place-items-center size-6 rounded-md text-ink-3 hover:text-ink hover:bg-hover" title="Edit / delete"><Pencil className="size-3.5" /></button>}
                                    <button onClick={() => { const mc = r.searchedColumns.filter((c) => isMatchCol(c, row, results.terms)); navigator.clipboard?.writeText(mc.map((c) => `[${c}] ${row[c]}`).join('\n')); toast.success('Copied') }} className="grid place-items-center size-6 rounded-md text-ink-3 hover:text-ink hover:bg-hover" title="Copy flagged content"><Copy className="size-3.5" /></button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </Card>
                )
              })}
            </div>
          ) : null}
        </div>
      </div>

      <Modal open={!!edit} onOpenChange={(v) => !v && setEdit(null)} title="Edit Flagged Content"
        footer={<><Button variant="danger" disabled={fixMut.isPending} onClick={() => fixMut.mutate({ isDelete: true })}>{fixMut.isPending ? 'Working…' : 'Delete Row'}</Button><div className="flex-1" /><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button variant="primary" disabled={fixMut.isPending || !editVal.trim()} onClick={() => fixMut.mutate({ isDelete: false })}>Save Edit</Button></>}>
        {edit && (
          <>
            <Field label="Table / Column"><div className="mono text-[12.5px] text-ink rounded-lg bg-elevated border border-line px-3 py-2">{edit.table}.{edit.column}</div></Field>
            <Field label="Current Value"><div className="text-[12.5px] text-ink-2 rounded-lg bg-elevated border border-line px-3 py-2 max-h-32 overflow-y-auto break-words">{String(edit.value)}</div></Field>
            <Field label="Replacement" className="mb-0"><Textarea rows={3} value={editVal} onChange={(e) => setEditVal(e.target.value)} placeholder="Enter replacement text…" /></Field>
          </>
        )}
      </Modal>
    </div>
  )
}

function exportCSV(results) {
  const esc2 = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = []
  for (const r of results.results.filter((x) => x.count > 0)) {
    const cols = displayCols(r)
    lines.push(['table', ...cols, 'terms'].map(esc2).join(','))
    for (const row of r.rows) lines.push([r.table, ...cols.map((c) => row[c] ?? ''), results.terms.join('|')].map(esc2).join(','))
    lines.push('')
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: `content-audit-${results.scannedAt.slice(0, 10)}.csv` })
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url)
}
