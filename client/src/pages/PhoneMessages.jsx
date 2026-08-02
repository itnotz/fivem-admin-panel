import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { MessageSquare, Pencil, Trash2 } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateTime } from '../lib/format.js'
import { PageHeader, Card, SearchInput, DataTable, RowActions, IconButton, Pagination, Modal, ConfirmDialog, Field, Textarea, Button } from '../components/ui/index.js'

export default function PhoneMessages() {
  const qc = useQueryClient()
  const toast = useToast()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('phone.messageEdit')
  const canDelete = can('phone.messageDelete')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, limit])

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['phone-messages', { search: debSearch, page, limit }],
    queryFn: () => api.get('/phone-messages', { params: { search: debSearch, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.rows || []
  const total = data?.total || 0

  const [editT, setEditT] = useState(null)
  const [content, setContent] = useState('')
  const [delT, setDelT] = useState(null)
  const saveMut = useMutation({ mutationFn: ({ id, body }) => api.put(`/phone-messages/${id}`, body), onSuccess: () => { qc.invalidateQueries({ queryKey: ['phone-messages'] }); toast.success('Message updated'); setEditT(null) }, onError: (e) => toast.error(errMsg(e)) })
  const delMut = useMutation({ mutationFn: (id) => api.delete(`/phone-messages/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ['phone-messages'] }); toast.success('Message deleted'); setDelT(null) }, onError: (e) => toast.error(errMsg(e)) })

  const party = (name, number) => name ? <div><div className="text-[12.5px] font-medium text-ink">{name}</div><div className="text-[10.5px] text-ink-3 mono">{number}</div></div> : <span className="mono text-[12px] text-ink-2">{number || '—'}</span>
  const columns = [
    { key: 'from', header: 'From', width: 180, render: (r) => party(r.sender_name, r.sender) },
    { key: 'to', header: 'To', width: 180, render: (r) => party(r.receiver_name, r.receiver) },
    { key: 'content', header: 'Content', render: (r) => <span className="text-ink-2">{r.content || '—'}</span> },
    { key: 'ts', header: 'Time', width: 150, cellClass: 'text-ink-3 text-[12px]', render: (r) => dateTime(r.created_at || r.timestamp) },
    (canEdit || canDelete) && { key: 'a', header: '', width: 84, align: 'right', render: (r) => (
      <RowActions>
        {canEdit && <IconButton size="sm" onClick={() => { setContent(r.content || ''); setEditT(r) }} aria-label="Edit"><Pencil className="size-4" /></IconButton>}
        {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(r)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
      </RowActions>
    ) },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title="Messages" subtitle={`${total.toLocaleString()} SMS records`} />
      <div className="flex items-center gap-3 mb-4"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search number or content…" /></div>
      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={rows} loading={isLoading} error={isError} onRetry={refetch} rowKey={(r) => r.id} emptyIcon={MessageSquare} emptyTitle="No messages found" />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      <Modal open={!!editT} onOpenChange={(v) => !v && setEditT(null)} title="Edit Message"
        footer={<><Button variant="ghost" onClick={() => setEditT(null)} disabled={saveMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => saveMut.mutate({ id: editT.id, body: { content } })} disabled={saveMut.isPending}>{saveMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        <Field label="Content" className="mb-0"><Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} /></Field>
      </Modal>
      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Delete Message" message="Delete this message? This cannot be undone." confirmLabel="Delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </div>
  )
}
