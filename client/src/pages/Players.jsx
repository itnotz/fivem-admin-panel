import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Users, ShieldAlert, Flag, Activity, Eye, Package, Car } from 'lucide-react'
import api from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { relativeTime } from '../lib/format.js'
import {
  PageHeader, StatCard, SearchInput, Select, FilterChips, DataTable, RowActions,
  IconButton, Avatar, Badge, Pagination, Card,
} from '../components/ui/index.js'

const ADMIN_GROUPS = ['admin', 'superadmin', 'management', 'owner']
const roleOf = (p) => {
  const g = p.group_name
  if (g === 'admin' || g === 'superadmin') return { label: 'Admin', tone: 'danger' }
  if (g === 'management' || g === 'owner') return { label: 'Management', tone: 'purple' }
  return { label: 'User', tone: 'neutral' }
}
const isRecent = (d) => { const t = d ? new Date(String(d).replace(' ', 'T')).getTime() : NaN; return !isNaN(t) && Date.now() - t < 86400_000 }

const CHIP_FILTER = { all: '', active: 'active', admins: 'admins', flagged: 'flagged', recent: 'recent' }

export default function Players() {
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [search, setSearch] = useState(params.get('search') || '')
  const [role, setRole] = useState('')
  const [sort, setSort] = useState('name')
  const [chip, setChip] = useState('all')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, role, sort, chip, limit])

  const { data: stats } = useQuery({ queryKey: ['players-stats'], queryFn: () => api.get('/players/stats').then((r) => r.data) })
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['players', { search: debSearch, role, sort, filter: CHIP_FILTER[chip], page, limit }],
    queryFn: () => api.get('/players', { params: { search: debSearch, role, sort, filter: CHIP_FILTER[chip], page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const players = data?.players || []
  const total = data?.total || 0
  const s = stats || {}

  const go = (id, tab) => navigate(`/players/${encodeURIComponent(id)}${tab ? `?tab=${tab}` : ''}`)

  const chips = [
    { key: 'all', label: 'All', count: s.total || 0 },
    { key: 'active', label: 'Active', dot: 'bg-success', count: s.active || 0 },
    { key: 'admins', label: 'Admins', icon: ShieldAlert, count: s.admins || 0 },
    { key: 'flagged', label: 'Flagged', icon: Flag, count: s.flagged || 0 },
    { key: 'recent', label: 'Recently Active', icon: Activity, count: s.recently_active || 0 },
  ]

  const columns = [
    {
      key: 'character', header: 'Character', render: (p) => (
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={`${p.firstname} ${p.lastname}`} src={p.photoId || undefined} />
          <div className="min-w-0">
            <div className="font-semibold text-ink truncate">{p.firstname} {p.lastname}</div>
            <div className="text-[11px] text-ink-3 mono truncate max-w-[280px]">{p.identifier}</div>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', width: 120, render: (p) => { const r = roleOf(p); return <Badge tone={r.tone}>{r.label}</Badge> } },
    {
      key: 'last', header: 'Last Active', width: 160, render: (p) => (
        <span className="inline-flex items-center gap-2 text-ink-2 text-[12.5px]">
          {relativeTime(p.last_seen)}
          {isRecent(p.last_seen) && <span className="size-1.5 rounded-full bg-success" />}
        </span>
      ),
    },
    {
      key: 'actions', header: '', width: 120, align: 'right', render: (p) => (
        <RowActions>
          <IconButton size="sm" onClick={() => go(p.identifier)} aria-label="Profile"><Eye className="size-4" /></IconButton>
          <IconButton size="sm" onClick={() => go(p.identifier, 'inventory')} aria-label="Inventory"><Package className="size-4" /></IconButton>
          <IconButton size="sm" onClick={() => go(p.identifier, 'vehicles')} aria-label="Vehicles"><Car className="size-4" /></IconButton>
        </RowActions>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Characters" subtitle={`${(s.total || 0).toLocaleString()} total registered characters`} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard icon={Users} tone="accent" value={(s.total || 0).toLocaleString()} label="Total Characters" sub="All registered characters" />
        <StatCard icon={ShieldAlert} tone="danger" value={s.admins || 0} label="Admins" sub="With elevated access" />
        <StatCard icon={Flag} tone="warning" value={s.flagged || 0} label="Flagged" sub="Requires attention" />
        <StatCard icon={Activity} tone="success" value={s.recently_active || 0} label="Recently Active" sub="Last 7 days" />
      </div>

      <div className="flex items-center gap-2.5 mb-3 flex-wrap">
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or identifier…" />
        <Select value={role} onChange={(e) => setRole(e.target.value)} className="w-auto min-w-[120px]">
          <option value="">All Roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-auto min-w-[150px]">
          <option value="name">Name (A–Z)</option>
          <option value="recent">Recently Active</option>
        </Select>
      </div>
      <FilterChips chips={chips} value={chip} onChange={setChip} className="mb-4" />

      <Card className="overflow-hidden p-0">
        <DataTable
          columns={columns} rows={players} loading={isLoading} error={isError} onRetry={refetch}
          rowKey={(p) => p.identifier} onRowClick={(p) => go(p.identifier)}
          rowClass={(p) => (p.flag_count > 0 ? 'border-l-2 border-l-warning' : '')}
          emptyIcon={Users} emptyTitle="No characters found" emptyMessage="No characters match your filters."
        />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[10, 25, 50]} onLimit={setLimit} />}
      </Card>
    </div>
  )
}
