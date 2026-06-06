import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Pencil, Trash2, BadgeCheck, Bird, Camera } from 'lucide-react'
import api, { errMsg } from '../../lib/api.js'
import { useDebounce } from '../../hooks/useDebounce.js'
import { usePermissions } from '../../hooks/usePermissions.js'
import { useToast } from '../../providers/ToastProvider.jsx'
import { num, dateOnly } from '../../lib/format.js'
import {
  PageHeader, Card, SearchInput, Tabs, DataTable, RowActions, IconButton, Badge,
  Pagination, Modal, ConfirmDialog, Field, Input, Textarea, Toggle, Button,
} from '../ui/index.js'

/**
 * Generic phone-social page: Profiles tab + Content tab (tweets/posts).
 * @param variant 'twitter' | 'instagram'
 */
export function SocialApp({ variant }) {
  const isIg = variant === 'instagram'
  const base = isIg ? '/phone-instagram' : '/phone-twitter'
  const contentPath = isIg ? `${base}/posts` : `${base}/tweets`
  const title = isIg ? 'Instapic' : 'Birdy'
  const contentLabel = isIg ? 'Posts' : 'Tweets'
  const qc = useQueryClient()
  const toast = useToast()
  const { canEdit, canDelete } = usePermissions()

  const [tab, setTab] = useState('profiles')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const debSearch = useDebounce(search, 300)
  useEffect(() => { setPage(1) }, [debSearch, tab, limit])

  const listKey = tab === 'profiles' ? base : contentPath
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['social', listKey, { search: debSearch, page, limit }],
    queryFn: () => api.get(listKey, { params: { search: debSearch, page, limit } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
  const rows = data?.rows || []
  const total = data?.total || 0

  const [editP, setEditP] = useState(null)   // profile edit { orig, ...fields }
  const [editC, setEditC] = useState(null)   // content edit
  const [delC, setDelC] = useState(null)

  const inv = () => qc.invalidateQueries({ queryKey: ['social'] })
  const profMut = useMutation({ mutationFn: (f) => api.put(`${base}/${encodeURIComponent(f.orig)}`, f), onSuccess: () => { inv(); toast.success('Profile updated'); setEditP(null) }, onError: (e) => toast.error(errMsg(e)) })
  const contMut = useMutation({
    mutationFn: (c) => api.put(`${contentPath}/${encodeURIComponent(c.id)}`, isIg ? { caption: c.caption, location: c.location } : { content: c.content, like_count: Number(c.like_count) || 0, reply_count: Number(c.reply_count) || 0, retweet_count: Number(c.retweet_count) || 0 }),
    onSuccess: () => { inv(); toast.success('Saved'); setEditC(null) }, onError: (e) => toast.error(errMsg(e)),
  })
  const delMut = useMutation({ mutationFn: (id) => api.delete(`${contentPath}/${encodeURIComponent(id)}`), onSuccess: () => { inv(); toast.success('Deleted'); setDelC(null) }, onError: (e) => toast.error(errMsg(e)) })

  const profileCols = [
    { key: 'username', header: 'Username', render: (r) => <span className="font-semibold text-ink">@{r.username}</span> },
    { key: 'display_name', header: 'Display Name', render: (r) => r.display_name || '—' },
    { key: 'phone_number', header: 'Phone', cellClass: 'mono text-[12px] text-ink-2', render: (r) => r.phone_number || '—' },
    { key: 'followers', header: 'Followers', width: 100, align: 'right', cellClass: 'tnum', render: (r) => num(r.follower_count) },
    { key: 'following', header: 'Following', width: 100, align: 'right', cellClass: 'tnum', render: (r) => num(r.following_count) },
    ...(isIg ? [{ key: 'posts', header: 'Posts', width: 80, align: 'right', cellClass: 'tnum', render: (r) => num(r.post_count) }] : []),
    { key: 'verified', header: 'Verified', width: 90, render: (r) => r.verified ? <Badge tone="accent"><BadgeCheck className="size-3" /> Verified</Badge> : <span className="text-ink-3">—</span> },
    canEdit && { key: 'a', header: '', width: 56, align: 'right', render: (r) => <RowActions><IconButton size="sm" onClick={() => setEditP({ orig: r.username, username: r.username, display_name: r.display_name || '', phone_number: r.phone_number || '', follower_count: r.follower_count ?? 0, following_count: r.following_count ?? 0, post_count: r.post_count ?? 0, verified: !!r.verified })} aria-label="Edit"><Pencil className="size-4" /></IconButton></RowActions> },
  ].filter(Boolean)

  const contentCols = [
    { key: 'username', header: 'Username', width: 140, render: (r) => <span className="font-medium text-ink">@{r.username}</span> },
    { key: 'body', header: isIg ? 'Caption' : 'Tweet', render: (r) => <span className="text-ink-2">{(isIg ? r.caption : r.content) || '—'}</span> },
    ...(isIg ? [{ key: 'location', header: 'Location', width: 140, cellClass: 'text-ink-3', render: (r) => r.location || '—' }] : []),
    { key: 'likes', header: 'Likes', width: 70, align: 'right', cellClass: 'tnum text-ink-3', render: (r) => num(r.like_count) },
    ...(isIg
      ? [{ key: 'comments', header: 'Comments', width: 90, align: 'right', cellClass: 'tnum text-ink-3', render: (r) => num(r.comment_count) }]
      : [{ key: 'replies', header: 'Replies', width: 70, align: 'right', cellClass: 'tnum text-ink-3', render: (r) => num(r.reply_count) }, { key: 'rt', header: 'Retweets', width: 80, align: 'right', cellClass: 'tnum text-ink-3', render: (r) => num(r.retweet_count) }]),
    { key: 'date', header: 'Date', width: 130, cellClass: 'text-ink-3 text-[12px]', render: (r) => dateOnly(r.created_at) },
    (canEdit || canDelete) && { key: 'a', header: '', width: 84, align: 'right', render: (r) => (
      <RowActions>
        {canEdit && <IconButton size="sm" onClick={() => setEditC(isIg ? { id: r.id, caption: r.caption || '', location: r.location || '' } : { id: r.id, content: r.content || '', like_count: r.like_count ?? 0, reply_count: r.reply_count ?? 0, retweet_count: r.retweet_count ?? 0 })} aria-label="Edit"><Pencil className="size-4" /></IconButton>}
        {canDelete && <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelC(r)} aria-label="Delete"><Trash2 className="size-4" /></IconButton>}
      </RowActions>
    ) },
  ].filter(Boolean)

  return (
    <div>
      <PageHeader title={title} subtitle={isIg ? 'Instagram-style profiles & posts' : 'Twitter-style profiles & tweets'} />
      <Tabs tabs={[{ key: 'profiles', label: 'Profiles' }, { key: 'content', label: contentLabel }]} value={tab} onChange={setTab} className="mb-4" />
      <div className="flex items-center gap-3 mb-4"><SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === 'profiles' ? 'Search username, name…' : `Search ${contentLabel.toLowerCase()}…`} /></div>

      <Card className="overflow-hidden p-0">
        <DataTable columns={tab === 'profiles' ? profileCols : contentCols} rows={rows} loading={isLoading} error={isError} onRetry={refetch} rowKey={(r) => r.id ?? r.username} emptyIcon={isIg ? Camera : Bird} emptyTitle={`No ${tab === 'profiles' ? 'profiles' : contentLabel.toLowerCase()} found`} />
        {total > 0 && <Pagination page={page} total={total} limit={limit} onPage={setPage} pageSizes={[25, 50, 100]} onLimit={setLimit} />}
      </Card>

      {/* Profile edit */}
      <Modal open={!!editP} onOpenChange={(v) => !v && setEditP(null)} title="Edit Profile" description={editP ? `@${editP.orig}` : undefined}
        footer={<><Button variant="ghost" onClick={() => setEditP(null)} disabled={profMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => profMut.mutate(editP)} disabled={profMut.isPending}>{profMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        {editP && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Username"><Input value={editP.username} onChange={(e) => setEditP({ ...editP, username: e.target.value })} /></Field>
              <Field label="Display Name"><Input value={editP.display_name} onChange={(e) => setEditP({ ...editP, display_name: e.target.value })} /></Field>
            </div>
            <Field label="Phone Number"><Input className="mono text-[12px]" value={editP.phone_number} onChange={(e) => setEditP({ ...editP, phone_number: e.target.value })} /></Field>
            <div className={`grid ${isIg ? 'grid-cols-3' : 'grid-cols-2'} gap-3`}>
              <Field label="Followers"><Input type="number" value={editP.follower_count} onChange={(e) => setEditP({ ...editP, follower_count: e.target.value })} /></Field>
              <Field label="Following"><Input type="number" value={editP.following_count} onChange={(e) => setEditP({ ...editP, following_count: e.target.value })} /></Field>
              {isIg && <Field label="Posts"><Input type="number" value={editP.post_count} onChange={(e) => setEditP({ ...editP, post_count: e.target.value })} /></Field>}
            </div>
            <div className="pt-1"><Toggle checked={!!editP.verified} onCheckedChange={(v) => setEditP({ ...editP, verified: v })} label="Verified" /></div>
          </>
        )}
      </Modal>

      {/* Content edit */}
      <Modal open={!!editC} onOpenChange={(v) => !v && setEditC(null)} title={`Edit ${isIg ? 'Post' : 'Tweet'}`}
        footer={<><Button variant="ghost" onClick={() => setEditC(null)} disabled={contMut.isPending}>Cancel</Button><Button variant="primary" onClick={() => contMut.mutate(editC)} disabled={contMut.isPending}>{contMut.isPending ? 'Saving…' : 'Save'}</Button></>}>
        {editC && (isIg ? (
          <>
            <Field label="Caption"><Textarea rows={3} value={editC.caption} onChange={(e) => setEditC({ ...editC, caption: e.target.value })} /></Field>
            <Field label="Location" className="mb-0"><Input value={editC.location} onChange={(e) => setEditC({ ...editC, location: e.target.value })} /></Field>
          </>
        ) : (
          <>
            <Field label="Tweet"><Textarea rows={3} value={editC.content} onChange={(e) => setEditC({ ...editC, content: e.target.value })} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Likes" className="mb-0"><Input type="number" value={editC.like_count} onChange={(e) => setEditC({ ...editC, like_count: e.target.value })} /></Field>
              <Field label="Replies" className="mb-0"><Input type="number" value={editC.reply_count} onChange={(e) => setEditC({ ...editC, reply_count: e.target.value })} /></Field>
              <Field label="Retweets" className="mb-0"><Input type="number" value={editC.retweet_count} onChange={(e) => setEditC({ ...editC, retweet_count: e.target.value })} /></Field>
            </div>
          </>
        ))}
      </Modal>

      <ConfirmDialog open={!!delC} onOpenChange={(v) => !v && setDelC(null)} title={`Delete ${isIg ? 'Post' : 'Tweet'}`} message="Delete this content? This cannot be undone." confirmLabel="Delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delC.id)} />
    </div>
  )
}
