import { useEffect, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Phone, ArrowRight, Lock } from 'lucide-react'
import api from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { dateTime } from '../lib/format.js'
import { PageHeader, Card, SearchInput, DataTable, Badge, Pagination } from '../components/ui/index.js'

const dur = (s) => { if (s == null) return '—'; const n = parseInt(s) || 0; return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` }

export default function PhoneCalls() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['phone-calls', { search: debSearch, page, limit }],
    queryFn: () => api.get('/phone-calls', { params: { search: debSearch, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.rows || []
  const total = data?.total || 0

  const party = (name, number, hidden) => (
    <div className="flex flex-col">
      {name && <span className="text-[13px] font-semibold text-ink">{name}</span>}
      <span className={`mono ${name ? 'text-[11px] text-ink-3' : 'text-[13px] text-ink-2'}`}>{hidden ? <span className="inline-flex items-center gap-1"><Lock className="size-3" /> Hidden</span> : (number || '—')}</span>
    </div>
  )

  const columns = [
    { key: 'caller', header: 'Caller', render: (r) => party(r.caller_name, r.caller, r.hide_caller_id) },
    { key: 'arrow', header: '', width: 32, render: (r) => <ArrowRight className={`size-3.5 ${r.answered ? 'text-ink-2' : 'text-ink-3 opacity-40'}`} /> },
    { key: 'callee', header: 'Callee', render: (r) => party(r.callee_name, r.callee) },
    { key: 'duration', header: 'Duration', width: 90, cellClass: 'mono text-[12px] text-ink-2', render: (r) => dur(r.duration) },
    { key: 'status', header: 'Status', width: 100, render: (r) => <Badge tone={r.answered ? 'success' : 'neutral'}>{r.answered ? 'Answered' : 'Missed'}</Badge> },
    { key: 'ts', header: 'Time', width: 160, cellClass: 'text-ink-3 text-[12px]', render: (r) => (r.timestamp ? dateTime(r.timestamp) : '—') },
  ]

  return (
    <div>
      <PageHeader title="Phone Calls" subtitle={`${total.toLocaleString()} calls logged`} />
      <div className="flex items-center gap-3 mb-4"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search caller or callee number…" /></div>
      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch} rowKey={(r) => r.id} emptyIcon={Phone} emptyTitle="No calls found" />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>
    </div>
  )
}
