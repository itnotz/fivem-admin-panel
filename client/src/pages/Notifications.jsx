import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Bell, Send, Trash2 } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateTime } from '../lib/format.js'
import { PageHeader, Card, CardHeader, Field, Input, Textarea, Select, Button, Badge, Loading, EmptyState } from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const PRIORITY = { info: { tone: 'neutral', stripe: 'bg-ink-3' }, warning: { tone: 'warning', stripe: 'bg-warning' }, urgent: { tone: 'danger', stripe: 'bg-danger' } }
const blank = { title: '', message: '', priority: 'info', target_type: 'all', target_value: '' }

export default function Notifications() {
  const qc = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState(blank)

  const { data: items = [], isLoading } = useQuery({ queryKey: ['notifications'], queryFn: () => api.get('/notifications').then((r) => r.data) })

  const sendMut = useMutation({
    mutationFn: (body) => api.post('/notifications', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); toast.success('Notification sent'); setForm(blank) },
    onError: (e) => toast.error(errMsg(e, 'Failed to send')),
  })
  const delMut = useMutation({
    mutationFn: (id) => api.delete(`/notifications/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (e) => toast.error(errMsg(e)),
  })

  const send = () => {
    if (!form.title.trim() || !form.message.trim()) return
    sendMut.mutate({
      title: form.title.trim(), message: form.message.trim(), priority: form.priority,
      target_type: form.target_type, target_value: form.target_type === 'all' ? null : form.target_value.trim() || null,
    })
  }
  const targetLabel = (n) => {
    const t = n.target_type || 'all'
    if (t === 'all') return 'All Staff'
    if (t === 'role') return `Role: ${n.target_value || '—'}`
    return n.target_value ? `@${n.target_value}` : 'All Staff'
  }

  return (
    <div>
      <PageHeader title="Notifications" subtitle="Compose and broadcast messages to staff" />
      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5 items-start">
        {/* Compose */}
        <Card className="p-0">
          <CardHeader title="Compose" />
          <div className="p-5 flex flex-col gap-4">
            <Field label="Title" className="mb-0"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={255} placeholder="e.g. Scheduled maintenance tonight" /></Field>
            <Field label="Message" className="mb-0" hint={`${form.message.length}/1000`}><Textarea rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value.slice(0, 1000) })} placeholder="Write your message…" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Priority" className="mb-0"><Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="info">Info</option><option value="warning">Warning</option><option value="urgent">Urgent</option></Select></Field>
              <Field label="Target" className="mb-0"><Select value={form.target_type} onChange={(e) => setForm({ ...form, target_type: e.target.value, target_value: '' })}><option value="all">All Staff</option><option value="role">By Role</option><option value="user">By Username</option></Select></Field>
            </div>
            {form.target_type !== 'all' && (
              <Field label={form.target_type === 'role' ? 'Role Key' : 'Username'} className="mb-0"><Input value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} placeholder={form.target_type === 'role' ? 'e.g. admin' : 'e.g. notz'} /></Field>
            )}
            <Button variant="primary" className="w-full justify-center" disabled={sendMut.isPending || !form.title.trim() || !form.message.trim()} onClick={send}>
              <Send className="size-4" /> {sendMut.isPending ? 'Sending…' : 'Send Notification'}
            </Button>
          </div>
        </Card>

        {/* History */}
        <Card className="p-0">
          <CardHeader title="Sent" aside={<span className="text-[12px] text-ink-3">{items.length}</span>} />
          {isLoading ? <Loading /> : !items.length ? <EmptyState icon={Bell} title="No notifications yet" /> : (
            <div className="flex flex-col">
              {items.map((n) => {
                const p = PRIORITY[n.priority] || PRIORITY.info
                return (
                  <div key={n.id} className="group flex items-stretch border-b border-line last:border-0 hover:bg-hover transition-colors">
                    <div className={cn('w-[3px] my-3.5 ml-3.5 rounded-full shrink-0', p.stripe)} />
                    <div className="flex-1 min-w-0 py-3 px-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[13.5px] font-semibold text-ink truncate flex-1">{n.title}</span>
                        <Badge tone={p.tone}>{n.priority}</Badge>
                      </div>
                      <p className="text-[12.5px] text-ink-2 leading-snug line-clamp-2 mb-1.5">{n.message}</p>
                      <div className="flex items-center gap-1.5 text-[11px] text-ink-3">
                        {n.created_by && <><span>{n.created_by}</span><span className="opacity-40">·</span></>}
                        <span className="text-ink-2">{targetLabel(n)}</span><span className="opacity-40">·</span>
                        <span>{dateTime(n.created_at)}</span>
                      </div>
                    </div>
                    <button onClick={() => delMut.mutate(n.id)} title="Delete" className="shrink-0 px-3.5 text-ink-3 hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
