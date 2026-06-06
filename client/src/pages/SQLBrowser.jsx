import { useEffect, useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Database, Search, RefreshCw, Pencil, ChevronLeft, ChevronRight } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { num } from '../lib/format.js'
import { PageHeader, Card, Input, Button, Badge, Modal, Field, Loading, EmptyState } from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const LIMIT = 50
const fmtBytes = (b) => { if (!b) return ''; const u = ['B', 'KB', 'MB', 'GB']; let i = 0, n = b; while (n >= 1024 && i < 3) { n /= 1024; i++ } return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${u[i]}` }

export default function SQLBrowser() {
  const qc = useQueryClient()
  const toast = useToast()
  const { canEdit } = usePermissions()

  const [tableFilter, setTableFilter] = useState('')
  const [selected, setSelected] = useState(null)
  const [searchCol, setSearchCol] = useState('')
  const [rowSearch, setRowSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editCell, setEditCell] = useState(null) // {ri, field, value}
  const [editRow, setEditRow] = useState(null)    // {fields, original}
  const debSearch = useDebounce(rowSearch, 350)
  useEffect(() => { setPage(1) }, [debSearch, searchCol, selected])

  const tablesQ = useQuery({ queryKey: ['sql-tables'], queryFn: () => api.get('/sql-browser/tables').then((r) => r.data) })
  const tables = tablesQ.data || []
  const filteredTables = useMemo(() => tableFilter ? tables.filter((t) => t.name.toLowerCase().includes(tableFilter.toLowerCase())) : tables, [tables, tableFilter])

  const tableQ = useQuery({
    queryKey: ['sql-table', selected, { search: debSearch, col: searchCol, page }],
    queryFn: () => api.get(`/sql-browser/table/${selected}`, { params: { page, limit: LIMIT, search: debSearch, col: searchCol } }).then((r) => r.data),
    enabled: !!selected,
    placeholderData: keepPreviousData,
  })
  const columns = tableQ.data?.columns || []
  const rows = tableQ.data?.rows || []
  const total = tableQ.data?.total || 0
  const pages = Math.max(1, Math.ceil(total / LIMIT))
  const pk = columns.find((c) => c.Key === 'PRI')?.Field

  const cellMut = useMutation({
    mutationFn: ({ pkVal, field, value }) => api.put(`/sql-browser/table/${selected}/row`, { pk, pkVal, field, value }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['sql-table', selected] }); toast.success('Saved') },
    onError: (e) => toast.error(errMsg(e)),
  })
  const saveCell = () => {
    if (!editCell || !pk) { setEditCell(null); return }
    const row = rows[editCell.ri]
    cellMut.mutate({ pkVal: row[pk], field: editCell.field, value: editCell.value })
    setEditCell(null)
  }
  const saveRow = async () => {
    if (!pk || !editRow) return
    const changed = columns.filter((c) => String(editRow.fields[c.Field] ?? '') !== String(editRow.original[c.Field] ?? ''))
    try {
      for (const c of changed) {
        const pkVal = c.Field === pk ? editRow.original[pk] : editRow.fields[pk]
        await api.put(`/sql-browser/table/${selected}/row`, { pk, pkVal, field: c.Field, value: editRow.fields[c.Field] })
      }
      qc.invalidateQueries({ queryKey: ['sql-table', selected] })
      toast.success(`Saved ${changed.length} field${changed.length !== 1 ? 's' : ''}`)
      setEditRow(null)
    } catch (e) { toast.error(errMsg(e)) }
  }

  const selectTable = (name) => { setSelected(name); setSearchCol(''); setRowSearch(''); setPage(1) }

  return (
    <div>
      <PageHeader title="SQL Browser" subtitle="Browse and edit database tables directly" />
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
        {/* Sidebar */}
        <Card className="p-0 overflow-hidden">
          <div className="p-2.5 border-b border-line">
            <div className="relative"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-ink-3" /><Input value={tableFilter} onChange={(e) => setTableFilter(e.target.value)} placeholder="Filter tables…" className="h-8 pl-8 text-[12.5px]" /></div>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {tablesQ.isLoading ? <Loading /> : !filteredTables.length ? <div className="py-8 text-center text-[12px] text-ink-3">No tables found</div> : filteredTables.map((t) => (
              <button key={t.name} onClick={() => selectTable(t.name)} className={cn('w-full flex items-center justify-between gap-2 px-3.5 py-2 border-b border-line/60 text-left transition-colors', selected === t.name ? 'bg-accent-soft' : 'hover:bg-hover')}>
                <span className={cn('text-[12.5px] font-medium truncate', selected === t.name ? 'text-accent' : 'text-ink')}>{t.name}</span>
                <span className="text-[10.5px] text-ink-3 tnum shrink-0">{num(t.row_count)}</span>
              </button>
            ))}
          </div>
        </Card>

        {/* Main */}
        <Card className="p-0 overflow-hidden min-h-[400px]">
          {!selected ? <EmptyState icon={Database} title="Select a table" message="Choose a table from the left to browse its rows." />
            : (
              <>
                <div className="flex items-center gap-2.5 px-4 py-3 border-b border-line flex-wrap">
                  <div><div className="text-[15px] font-bold text-ink">{selected}</div><div className="text-[12px] text-ink-3">{num(total)} rows</div></div>
                  <div className="ml-auto flex items-center gap-2">
                    <select value={searchCol} onChange={(e) => setSearchCol(e.target.value)} className="h-8 rounded-lg bg-elevated border border-line text-[12px] text-ink px-2 outline-none focus:border-accent cursor-pointer">
                      <option value="">Search column…</option>
                      {columns.map((c) => <option key={c.Field} value={c.Field}>{c.Field}</option>)}
                    </select>
                    <Input value={rowSearch} onChange={(e) => setRowSearch(e.target.value)} placeholder="Search…" className="h-8 w-44 text-[12.5px]" disabled={!searchCol} />
                    <Button size="sm" variant="ghost" onClick={() => tableQ.refetch()}><RefreshCw className={cn('size-3.5', tableQ.isFetching && 'animate-spin-slow')} /></Button>
                  </div>
                </div>
                {tableQ.isLoading ? <Loading /> : !rows.length ? <EmptyState title="No rows" /> : (
                  <div className="overflow-x-auto max-h-[62vh]">
                    <table className="w-full text-[12.5px]">
                      <thead><tr>
                        {columns.map((c) => <th key={c.Field} className="sticky top-0 z-10 bg-elevated/90 backdrop-blur text-left font-bold uppercase tracking-wide text-[10px] text-ink-3 px-3 py-2 border-b border-line whitespace-nowrap" title={c.Type}>{c.Field}{c.Key === 'PRI' && <span className="text-accent ml-1">★</span>}</th>)}
                        {canEdit && <th className="sticky top-0 z-10 bg-elevated/90 border-b border-line w-10" />}
                      </tr></thead>
                      <tbody>
                        {rows.map((row, ri) => (
                          <tr key={ri} className="border-b border-line/60 hover:bg-hover">
                            {columns.map((c) => {
                              const editing = editCell && editCell.ri === ri && editCell.field === c.Field
                              const v = row[c.Field]
                              return (
                                <td key={c.Field} className="px-3 py-1.5 align-middle max-w-[280px]" onDoubleClick={() => canEdit && setEditCell({ ri, field: c.Field, value: v ?? '' })}>
                                  {editing
                                    ? <Input autoFocus value={editCell.value} onChange={(e) => setEditCell({ ...editCell, value: e.target.value })} onBlur={saveCell} onKeyDown={(e) => { if (e.key === 'Enter') saveCell(); if (e.key === 'Escape') setEditCell(null) }} className="h-7 text-[12px]" />
                                    : <span className="block truncate text-ink-2" title={v == null ? 'NULL' : String(v)}>{v == null ? <span className="text-ink-3 italic">NULL</span> : String(v)}</span>}
                                </td>
                              )
                            })}
                            {canEdit && <td className="px-2"><button onClick={() => setEditRow({ fields: { ...row }, original: row })} className="grid place-items-center size-7 rounded-md text-ink-3 hover:text-ink hover:bg-hover" title="Edit row"><Pencil className="size-3.5" /></button></td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {total > 0 && (
                  <div className="flex items-center gap-3 px-4 py-2.5 border-t border-line">
                    <span className="text-[12px] text-ink-3 tnum">Page {page} / {pages}</span>
                    {!pk && <Badge tone="warning">No primary key — editing disabled</Badge>}
                    <div className="ml-auto flex items-center gap-1">
                      <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></Button>
                      <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></Button>
                    </div>
                  </div>
                )}
              </>
            )}
        </Card>
      </div>

      <Modal open={!!editRow} onOpenChange={(v) => !v && setEditRow(null)} size="lg" title={`Edit Row — ${selected}`}
        footer={<><Button variant="ghost" onClick={() => setEditRow(null)}>Cancel</Button><Button variant="primary" disabled={!pk} onClick={saveRow}>Save Changes</Button></>}>
        {editRow && (
          <div className="max-h-[60vh] overflow-y-auto pr-1">
            {columns.map((c) => (
              <Field key={c.Field} label={<span>{c.Field} {c.Key === 'PRI' && <span className="text-accent">★ PK</span>} <span className="text-ink-3 font-normal lowercase">{c.Type}</span></span>}>
                <Input value={editRow.fields[c.Field] ?? ''} onChange={(e) => setEditRow({ ...editRow, fields: { ...editRow.fields, [c.Field]: e.target.value } })} className="mono text-[12px]" placeholder={c.Type} />
              </Field>
            ))}
          </div>
        )}
      </Modal>
    </div>
  )
}
