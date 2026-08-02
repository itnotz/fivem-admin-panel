import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Pencil, Wallet } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { money } from '../lib/format.js'
import {
  PageHeader, Card, SearchInput, DataTable, RowActions, IconButton,
  Pagination, Modal, Field, Input, Button,
} from '../components/ui/index.js'

export default function AddonAccounts() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('society.balance')

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['addon-accounts', { search: debSearch, page, limit }],
    queryFn: () => api.get('/addon-accounts', { params: { search: debSearch, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.rows || []
  const total = data?.total || 0

  const [editT, setEditT] = useState(null)
  const [form, setForm] = useState({})
  const saveMut = useMutation({
    mutationFn: ({ id, body }) => api.put(`/addon-accounts/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['addon-accounts'] }); toast.success('Account updated'); setEditT(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const columns = [
    { key: 'account_name', header: 'Account', render: (r) => <span className="mono font-semibold text-ink">{r.account_name}</span> },
    {
      key: 'owner', header: 'Owner', render: (r) => r.owner
        ? <button className="font-medium text-ink hover:text-accent hover:underline" onClick={(e) => { e.stopPropagation(); navigate(`/players/${encodeURIComponent(r.owner)}`) }}>{r.owner_name || r.owner}</button>
        : <span className="text-ink-3">—</span>,
    },
    { key: 'money', header: 'Balance', width: 160, render: (r) => <span className="font-semibold text-ink tnum">{money(r.money)}</span> },
    { key: 'id', header: 'ID', width: 80, cellClass: 'text-ink-3 mono text-[11px]', render: (r) => r.id },
    canEdit && { key: 'a', header: '', width: 56, align: 'right', render: (r) => <RowActions><IconButton size="sm" onClick={() => { setForm({ account_name: r.account_name, money: r.money, owner: r.owner || '' }); setEditT(r) }} aria-label="Edit"><Pencil className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title="Addon Accounts" subtitle={`${total.toLocaleString()} job/society accounts`} />
      <div className="flex items-center gap-3 mb-4"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search account, owner…" /></div>

      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch} rowKey={(r) => r.id} emptyIcon={Wallet} emptyTitle="No accounts found" />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      <Modal open={!!editT} onOpenChange={(v) => !v && setEditT(null)} title="Edit Addon Account" description={editT ? `ID ${editT.id}` : undefined}
        footer={<><Button variant="ghost" onClick={() => setEditT(null)} disabled={saveMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => saveMut.mutate({ id: editT.id, body: { ...form, money: Number(form.money) || 0 } })} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        <Field label="Account Name"><Input className="mono" value={form.account_name || ''} onChange={(e) => setForm({ ...form, account_name: e.target.value })} /></Field>
        <Field label="Owner Identifier"><Input className="mono text-[12px]" value={form.owner || ''} onChange={(e) => setForm({ ...form, owner: e.target.value })} placeholder="char1:… (optional)" /></Field>
        <Field label="Balance" className="mb-0"><Input type="number" min="0" value={form.money ?? 0} onChange={(e) => setForm({ ...form, money: e.target.value })} /></Field>
      </Modal>
    </div>
  )
}
