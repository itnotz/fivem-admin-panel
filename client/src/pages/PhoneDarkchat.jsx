import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Lock, Pencil, Trash2, Hash } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateTime, num } from '../lib/format.js'
import {
  PageHeader, Card, SearchInput, Tabs, DataTable, RowActions, IconButton, Badge,
  Pagination, Modal, ConfirmDialog, Field, Input, Textarea, Button, Loading, EmptyState,
} from '../components/ui/index.js'

export default function PhoneDarkchat() {
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()
  const { can } = usePermissions()
  // Controls ask for the exact action they perform, so they hide for roles
  // whose permissions no longer cover it.
  const canEdit = can('phone.messageEdit')
  const canDelete = can('phone.messageDelete')
  const [tab, setTab] = useState('messages')
  const [search, setSearch] = useState('')
  const [channel, setChannel] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, tab, channel, limit])

  const msgQ = useQuery({ queryKey: ['dc-messages', { search: debSearch, channel, page, limit }], queryFn: () => api.get('/phone-darkchat/messages', { params: { search: debSearch, channel, page, limit } }).then((r) => r.data), enabled: tab === 'messages', placeholderData: keepPreviousData })
  const accQ = useQuery({ queryKey: ['dc-accounts', { search: debSearch, page, limit }], queryFn: () => api.get('/phone-darkchat', { params: { search: debSearch, page, limit } }).then((r) => r.data), enabled: tab === 'accounts', placeholderData: keepPreviousData })
  const chanQ = useQuery({ queryKey: ['dc-channels'], queryFn: () => api.get('/phone-darkchat/channels').then((r) => r.data), enabled: tab === 'channels' })

  const [editAcc, setEditAcc] = useState(null)
  const [editMsg, setEditMsg] = useState(null)
  const [msgContent, setMsgContent] = useState('')
  const [delMsg, setDelMsg] = useState(null)
  const accMut = useMutation({ mutationFn: (a) => api.put(`/phone-darkchat/${encodeURIComponent(a.orig)}`, a), onSuccess: () => { qc.invalidateQueries({ queryKey: ['dc-accounts'] }); toast.success('Account updated'); setEditAcc(null) }, onError: (e) => toast.error(errMsg(e)) })
  const msgMut = useMutation({ mutationFn: ({ id, content }) => api.put(`/phone-darkchat/messages/${id}`, { content }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['dc-messages'] }); toast.success('Message updated'); setEditMsg(null) }, onError: (e) => toast.error(errMsg(e)) })
  const delMut = useMutation({ mutationFn: (id) => api.delete(`/phone-darkchat/messages/${id}`), onSuccess: () => { qc.invalidateQueries({ queryKey: ['dc-messages'] }); toast.success('Message deleted'); setDelMsg(null) }, onError: (e) => toast.error(errMsg(e)) })

  const msgCols = [
    { key: 'sender', header: 'Sender', width: 200, render: (r) => <div>{r.sender_name && <div className="text-[12.5px] font-medium text-ink">{r.sender_name}</div>}<div className="mono text-[11px] text-ink-3">{r.sender}</div></div> },
    { key: 'content', header: 'Message', render: (r) => <span className="text-ink-2">{r.content || '—'}</span> },
    { key: 'channel', header: 'Channel', width: 140, render: (r) => r.channel ? <Badge tone="neutral"># {r.channel}</Badge> : <span className="text-ink-3">—</span> },
    { key: 'time', header: 'Time', width: 150, cellClass: 'text-ink-3 text-[12px]', render: (r) => dateTime(r.created_at || r.timestamp) },
    (canEdit || canDelete) && { key: 'a', header: '', width: 84, align: 'right', render: (r) => <RowActions>{canEdit && <IconButton size="sm" onClick={() => { setMsgContent(r.content || ''); setEditMsg(r) }}><Pencil className="size-4" /></IconButton>}{canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelMsg(r)}><Trash2 className="size-4" /></IconButton>}</RowActions> },
  ].filter(Boolean)
  const accCols = [
    { key: 'username', header: 'Username', render: (r) => <span className="font-semibold text-ink">{r.username}</span> },
    { key: 'phone', header: 'Phone', width: 160, cellClass: 'mono text-[12px] text-ink-2', render: (r) => r.phone_number || '—' },
    { key: 'owner', header: 'Owner', render: (r) => r.owner_name ? <button className="font-medium text-ink hover:text-accent hover:underline" onClick={() => r.owner_id && navigate(`/players/${encodeURIComponent(r.owner_id)}`)}>{r.owner_name}</button> : <span className="text-[11px] text-ink-3 mono">{r.owner_id || '—'}</span> },
    canEdit && { key: 'a', header: '', width: 56, align: 'right', render: (r) => <RowActions><IconButton size="sm" onClick={() => setEditAcc({ orig: r.username, username: r.username, phone_number: r.phone_number || '' })}><Pencil className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title="Darkchat" subtitle="Encrypted chat — accounts, channels & messages" />
      <Tabs tabs={[{ key: 'messages', label: 'Messages', count: msgQ.data?.total }, { key: 'accounts', label: 'Accounts', count: accQ.data?.total }, { key: 'channels', label: 'Channels' }]} value={tab} onChange={setTab} className="mb-4" />

      {tab !== 'channels' && (
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === 'messages' ? 'Search message or sender…' : 'Search username, owner…'} />
          {tab === 'messages' && channel && <Badge tone="accent"># {channel}<button onClick={() => setChannel('')} className="ml-1 text-ink-3 hover:text-ink">✕</button></Badge>}
        </div>
      )}

      {tab === 'messages' && (
        <Card className="overflow-hidden p-0">
          <DataTable columns={msgCols} rows={msgQ.data?.rows || []} loading={msgQ.isLoading} error={msgQ.isError} onRetry={msgQ.refetch} rowKey={(r) => r.id} emptyIcon={Lock} emptyTitle="No messages found" />
          {(msgQ.data?.total || 0) > 0 && <Pagination page={page} total={msgQ.data.total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
        </Card>
      )}
      {tab === 'accounts' && (
        <Card className="overflow-hidden p-0">
          <DataTable columns={accCols} rows={accQ.data?.rows || []} loading={accQ.isLoading} error={accQ.isError} onRetry={accQ.refetch} rowKey={(r) => r.username} emptyIcon={Lock} emptyTitle="No accounts found" />
          {(accQ.data?.total || 0) > 0 && <Pagination page={page} total={accQ.data.total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
        </Card>
      )}
      {tab === 'channels' && (
        <Card className="p-5">
          {chanQ.isLoading ? <Loading /> : !(chanQ.data?.rows || []).length ? <EmptyState icon={Hash} title="No channels found" /> : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {(chanQ.data.rows || []).map((c) => (
                <button key={c.name} onClick={() => { setChannel(c.name); setTab('messages') }} className="rounded-xl border border-line p-3 text-left hover:bg-hover hover:border-line-strong transition-colors">
                  <div className="flex items-center gap-2"><Hash className="size-4 text-accent shrink-0" /><span className="font-semibold text-ink truncate">{c.name}</span></div>
                  {(c.message_count != null || c.msg_count != null) && <div className="text-[11.5px] text-ink-3 mt-1">{num(c.message_count ?? c.msg_count)} messages</div>}
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal open={!!editAcc} onOpenChange={(v) => !v && setEditAcc(null)} title="Edit Darkchat Account"
        footer={<><Button variant="ghost" onClick={() => setEditAcc(null)} disabled={accMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => accMut.mutate(editAcc)} disabled={accMut.isPending}>{accMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        {editAcc && (<>
          <Field label="Username"><Input value={editAcc.username} onChange={(e) => setEditAcc({ ...editAcc, username: e.target.value })} /></Field>
          <Field label="Phone Number" className="mb-0"><Input className="mono text-[12px]" value={editAcc.phone_number} onChange={(e) => setEditAcc({ ...editAcc, phone_number: e.target.value })} /></Field>
        </>)}
      </Modal>
      <Modal open={!!editMsg} onOpenChange={(v) => !v && setEditMsg(null)} title="Edit Message"
        footer={<><Button variant="ghost" onClick={() => setEditMsg(null)} disabled={msgMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => msgMut.mutate({ id: editMsg.id, content: msgContent })} disabled={msgMut.isPending}>{msgMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        <Field label="Content" className="mb-0"><Textarea rows={4} value={msgContent} onChange={(e) => setMsgContent(e.target.value)} /></Field>
      </Modal>
      <ConfirmDialog open={!!delMsg} onOpenChange={(v) => !v && setDelMsg(null)} title="Delete Message" message="Delete this message? This cannot be undone." confirmLabel="Delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delMsg.id)} />
    </div>
  )
}
