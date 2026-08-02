import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Users, ShieldCheck, MonitorSmartphone, ScrollText, Plus, Lock, Trash2, Check,
} from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useToast } from '../providers/ToastProvider.jsx'
import { dateTime, relativeTime, titleCase, initials } from '../lib/format.js'
import { sectionedNav } from '../lib/pageRegistry.js'
import {
  PageHeader, Card, CardHeader, CardBody, Tabs, Button, IconButton, Badge, Avatar,
  StatCard, DataTable, RowActions, Modal, ConfirmDialog, Field, Input, Select, Toggle, Loading,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

const TABS = [
  { key: 'overview', label: 'Overview', icon: Users },
  { key: 'accounts', label: 'Staff Accounts', icon: Users },
  { key: 'roles', label: 'Roles & Permissions', icon: ShieldCheck },
  { key: 'sessions', label: 'Sessions', icon: MonitorSmartphone },
  { key: 'activity', label: 'Activity', icon: ScrollText },
]

const PAGE_GROUPS = sectionedNav().map((g) => ({ label: g.name, pages: g.items.filter((d) => d.page).map((d) => ({ key: d.page, label: d.label })) })).filter((g) => g.pages.length)

const CAPS = [
  { key: 'canEdit', label: 'Edit records', desc: 'Modify data across permitted pages' },
  { key: 'canDelete', label: 'Delete records', desc: 'Permanently remove records', risk: 'High' },
  { key: 'canExport', label: 'Export data', desc: 'Download data as CSV/JSON' },
  { key: 'canRunSavedQueries', label: 'Run saved queries', desc: 'Execute pre-approved SQL' },
  { key: 'canRunCustomSQL', label: 'Run custom SQL', desc: 'Execute arbitrary SELECT queries', risk: 'Med' },
  { key: 'canRunWriteSQL', label: 'Run write SQL', desc: 'Execute INSERT/UPDATE/DELETE', risk: 'High' },
  { key: 'canViewAuditLogs', label: 'View audit logs', desc: 'Read the staff audit trail' },
  { key: 'canViewIPs', label: 'View IP addresses', desc: 'See player IPs', risk: 'Med' },
  { key: 'canViewSensitive', label: 'View sensitive data', desc: 'Identifiers, financials', risk: 'Med' },
]

export default function AccessControl() {
  const qc = useQueryClient()
  const toast = useToast()
  const { canEdit } = usePermissions()
  const [tab, setTab] = useState('overview')

  const staffQ = useQuery({ queryKey: ['ac-staff'], queryFn: () => api.get('/auth/staff').then((r) => r.data) })
  const loginQ = useQuery({ queryKey: ['ac-login'], queryFn: () => api.get('/access-control/login-stats').then((r) => r.data).catch(() => ({})) })
  const permsQ = useQuery({ queryKey: ['permissions'], queryFn: () => api.get('/permissions').then((r) => r.data) })
  const invitesQ = useQuery({ queryKey: ['ac-invites'], queryFn: () => api.get('/access-control/invites').then((r) => r.data).catch(() => []) })
  const sessionsQ = useQuery({ queryKey: ['ac-sessions'], queryFn: () => api.get('/access-control/sessions').then((r) => r.data).catch(() => []), enabled: tab === 'sessions' || tab === 'overview' })
  const eventsQ = useQuery({ queryKey: ['ac-events'], queryFn: () => api.get('/access-control/events').then((r) => r.data).catch(() => []), enabled: tab === 'activity' || tab === 'overview' })

  const perms = permsQ.data || {}
  const roles = useMemo(() => Object.entries(perms).map(([key, def]) => ({ key, ...def })).sort((a, b) => (a.order ?? 99) - (b.order ?? 99)), [perms])
  const loginStats = loginQ.data || {}
  const staff = (staffQ.data || []).map((s) => ({ ...s, lastLogin: loginStats[s.username]?.lastLogin, lastIp: loginStats[s.username]?.lastIp }))
  const invites = invitesQ.data || []
  const sessions = sessionsQ.data || []
  const events = eventsQ.data || []
  const roleLabel = (k) => perms[k]?.label || titleCase(k)
  const roleColor = (k) => perms[k]?.color

  return (
    <div>
      <PageHeader title="Access Control" subtitle="Staff accounts, roles & sessions" />
      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-5" />

      {tab === 'overview' && <Overview staff={staff} roles={roles} invites={invites} sessions={sessions} events={events} roleLabel={roleLabel} roleColor={roleColor} />}
      {tab === 'accounts' && <Accounts staff={staff} roles={roles} canEdit={canEdit} perms={perms} qc={qc} toast={toast} roleLabel={roleLabel} roleColor={roleColor} loading={staffQ.isLoading} />}
      {tab === 'roles' && (permsQ.isLoading ? <Loading /> : <RolesEditor perms={perms} roles={roles} staff={staff} canEdit={canEdit} qc={qc} toast={toast} />)}
      {tab === 'sessions' && <Sessions sessions={sessions} loading={sessionsQ.isLoading} canEdit={canEdit} qc={qc} toast={toast} />}
      {tab === 'activity' && <Activity events={events} loading={eventsQ.isLoading} />}
    </div>
  )
}

/* ── Overview ── */
function Overview({ staff, roles, invites, sessions, events, roleLabel, roleColor }) {
  const activeSessions = sessions.filter((s) => s.status === 'active').length
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard icon={Users} tone="accent" value={staff.length} label="Staff Accounts" sub={`${staff.filter((s) => !s.disabled).length} active`} />
        <StatCard icon={ShieldCheck} tone="accent" value={roles.length} label="Roles" sub="Configured groups" />
        <StatCard icon={MonitorSmartphone} tone="accent" value={activeSessions} label="Active Sessions" sub="Currently signed in" />
        <StatCard icon={Plus} tone="warning" value={invites.length} label="Pending Invites" sub="Awaiting signup" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-0 lg:col-span-2">
          <CardHeader title="Recent Access Events" aside={<span className="text-[12px] text-ink-3">{events.length}</span>} />
          <CardBody className="flex flex-col gap-1 max-h-[420px] overflow-y-auto">
            {!events.length && <div className="text-[13px] text-ink-3 py-6 text-center">No access events recorded yet.</div>}
            {events.map((ev, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-hover">
                <span className="size-2 rounded-full bg-accent shrink-0" />
                <div className="min-w-0 flex-1"><div className="text-[13px] font-medium text-ink truncate">{ev.action}</div><div className="text-[11.5px] text-ink-3 truncate">{[ev.performed_by, ev.target].filter(Boolean).join(' → ')}</div></div>
                <span className="text-[11px] text-ink-3 shrink-0">{relativeTime(ev.created_at)}</span>
              </div>
            ))}
          </CardBody>
        </Card>
        <Card className="p-0">
          <CardHeader title="Role Distribution" aside={<span className="text-[12px] text-ink-3">{staff.length}</span>} />
          <CardBody className="flex flex-col gap-3">
            {roles.map((r) => {
              const count = staff.filter((s) => s.role === r.key).length
              return (
                <div key={r.key}>
                  <div className="flex items-center gap-2 text-[12.5px] mb-1">
                    <span className="size-2 rounded-full" style={{ background: r.color || 'var(--ink-3)' }} />
                    <span className="text-ink flex-1 truncate">{r.label || titleCase(r.key)}</span>
                    <span className="text-ink-3 tnum">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-hover overflow-hidden"><div className="h-full rounded-full" style={{ width: staff.length ? `${(count / staff.length) * 100}%` : '0%', background: r.color || 'var(--accent)' }} /></div>
                </div>
              )
            })}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

/* ── Accounts ── */
function Accounts({ staff, roles, canEdit, perms, qc, toast, roleLabel, roleColor, loading }) {
  const [search, setSearch] = useState('')
  const [fRole, setFRole] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ username: '', password: '', role: '' })
  const [formErr, setFormErr] = useState('')
  const [roleEdit, setRoleEdit] = useState(null)
  const [roleVal, setRoleVal] = useState('')
  const [discord, setDiscord] = useState(null)
  const [discordForm, setDiscordForm] = useState({ discordId: '', discordUsername: '' })
  const [delT, setDelT] = useState(null)

  const inv = () => qc.invalidateQueries({ queryKey: ['ac-staff'] })
  const onErr = (e) => toast.error(errMsg(e))
  const createMut = useMutation({ mutationFn: (b) => api.post('/auth/staff', b), onSuccess: () => { inv(); toast.success('Account created'); setCreateOpen(false) }, onError: onErr })
  const roleMut = useMutation({ mutationFn: ({ id, role }) => api.put(`/auth/staff/${id}`, { role }), onSuccess: () => { inv(); toast.success('Role updated'); setRoleEdit(null) }, onError: onErr })
  const disableMut = useMutation({ mutationFn: (s) => api.patch(`/auth/staff/${s.id}/disable`), onSuccess: () => { inv(); toast.success('Updated') }, onError: onErr })
  const unlockMut = useMutation({ mutationFn: (s) => api.patch(`/auth/staff/${s.id}/unlock`), onSuccess: () => { inv(); toast.success('Unlocked') }, onError: onErr })
  const linkMut = useMutation({ mutationFn: ({ id, body }) => api.post(`/auth/staff/${id}/discord`, body), onSuccess: () => { inv(); toast.success('Discord linked'); setDiscord(null) }, onError: onErr })
  const unlinkMut = useMutation({ mutationFn: (id) => api.delete(`/auth/staff/${id}/discord`), onSuccess: () => { inv(); toast.success('Discord unlinked'); setDiscord(null) }, onError: onErr })
  const delMut = useMutation({ mutationFn: (id) => api.delete(`/auth/staff/${id}`), onSuccess: () => { inv(); toast.success('Account deleted'); setDelT(null) }, onError: onErr })

  const statusOf = (s) => s.disabled ? ['Disabled', 'neutral'] : (s.lockedUntil && new Date(s.lockedUntil) > new Date()) ? ['Locked', 'warning'] : ['Active', 'success']
  const filtered = staff.filter((s) => {
    if (search && !s.username?.toLowerCase().includes(search.toLowerCase())) return false
    if (fRole && s.role !== fRole) return false
    if (fStatus) { const st = statusOf(s)[0].toLowerCase(); if (st !== fStatus) return false }
    return true
  })

  const submitCreate = () => {
    setFormErr('')
    if (!form.username.trim()) return setFormErr('Username is required')
    if (!form.password.trim()) return setFormErr('Password is required')
    if (!form.role) return setFormErr('Role is required')
    createMut.mutate(form)
  }

  const columns = [
    { key: 'account', header: 'Account', render: (s) => (<div className="flex items-center gap-2.5"><Avatar name={s.username} size="sm" /><div className="font-semibold text-ink">{s.username}</div></div>) },
    { key: 'role', header: 'Role', width: 150, render: (s) => <Badge tone="neutral"><span style={{ color: roleColor(s.role) }}>{roleLabel(s.role)}</span></Badge> },
    { key: 'discord', header: 'Discord', render: (s) => s.discordUsername ? <span className="text-[12.5px] text-ink-2">{s.discordUsername}</span> : <span className="text-ink-3 text-[12px]">Not linked</span> },
    { key: 'status', header: 'Status', width: 110, render: (s) => { const [l, t] = statusOf(s); return <Badge tone={t}>{l}</Badge> } },
    { key: 'last', header: 'Last Login', width: 150, cellClass: 'text-ink-3 text-[12px]', render: (s) => s.lastLogin ? dateTime(s.lastLogin) : 'Never' },
    { key: 'created', header: 'Created', width: 140, cellClass: 'text-ink-3 text-[12px]', render: (s) => dateTime(s.createdAt) },
    canEdit && { key: 'a', header: '', width: 220, align: 'right', render: (s) => (
      <RowActions className="gap-1">
        <Button size="sm" variant="ghost" onClick={() => { setRoleVal(s.role); setRoleEdit(s) }}>Role</Button>
        <Button size="sm" variant="ghost" onClick={() => { setDiscordForm({ discordId: s.discordId || '', discordUsername: s.discordUsername || '' }); setDiscord(s) }}>Discord</Button>
        {s.lockedUntil && <Button size="sm" variant="ghost" onClick={() => unlockMut.mutate(s)}>Unlock</Button>}
        <Button size="sm" variant="ghost" onClick={() => disableMut.mutate(s)}>{s.disabled ? 'Enable' : 'Disable'}</Button>
        <IconButton size="sm" variant="ghost" className="hover:text-danger hover:bg-danger-soft" onClick={() => setDelT(s)}><Trash2 className="size-4" /></IconButton>
      </RowActions>
    ) },
  ].filter(Boolean)

  return (
    <div>
      <div className="flex items-center gap-2.5 mb-4 flex-wrap">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff…" className="max-w-[220px]" />
        <Select value={fRole} onChange={(e) => setFRole(e.target.value)} className="w-auto"><option value="">All roles</option>{roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</Select>
        <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="w-auto"><option value="">All statuses</option><option value="active">Active</option><option value="disabled">Disabled</option><option value="locked">Locked</option></Select>
        <div className="flex-1" />
        <span className="text-[12px] text-ink-3">{filtered.length} account{filtered.length !== 1 ? 's' : ''}</span>
        {canEdit && <Button variant="primary" onClick={() => { setForm({ username: '', password: '', role: roles[roles.length - 1]?.key || '' }); setFormErr(''); setCreateOpen(true) }}><Plus className="size-4" /> Add Account</Button>}
      </div>

      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={filtered} loading={loading} rowKey={(s) => s.id} emptyIcon={Users} emptyTitle="No accounts found" />
      </Card>

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Add Staff Account"
        footer={<><Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={createMut.isPending}>Cancel</Button><Button variant="primary" onClick={submitCreate} disabled={createMut.isPending}>{createMut.isPending ? 'Creating…' : 'Create'}</Button></>}>
        <Field label="Username"><Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoFocus /></Field>
        <Field label="Password"><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <Field label="Role" className="mb-0"><Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="">Select role…</option>{roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</Select></Field>
        {formErr && <p className="mt-3 text-[12.5px] text-danger">{formErr}</p>}
      </Modal>

      <Modal open={!!roleEdit} onOpenChange={(v) => !v && setRoleEdit(null)} title="Change Role" description={roleEdit?.username}
        footer={<><Button variant="ghost" onClick={() => setRoleEdit(null)}>Cancel</Button><Button variant="primary" disabled={roleMut.isPending} onClick={() => roleMut.mutate({ id: roleEdit.id, role: roleVal })}>Save</Button></>}>
        <Field label="Role" className="mb-0"><Select value={roleVal} onChange={(e) => setRoleVal(e.target.value)}>{roles.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</Select></Field>
      </Modal>

      <Modal open={!!discord} onOpenChange={(v) => !v && setDiscord(null)} title={discord?.discordId ? 'Manage Discord Link' : 'Link Discord Account'} description={discord?.username}
        footer={<><Button variant="ghost" onClick={() => setDiscord(null)}>Cancel</Button>{discord?.discordId && <Button variant="danger" onClick={() => unlinkMut.mutate(discord.id)}>Unlink</Button>}<Button variant="primary" onClick={() => linkMut.mutate({ id: discord.id, body: discordForm })}>Save</Button></>}>
        <Field label="Discord ID"><Input className="mono" value={discordForm.discordId} onChange={(e) => setDiscordForm({ ...discordForm, discordId: e.target.value })} placeholder="123456789012345678" /></Field>
        <Field label="Discord Username" className="mb-0"><Input value={discordForm.discordUsername} onChange={(e) => setDiscordForm({ ...discordForm, discordUsername: e.target.value })} placeholder="username" /></Field>
      </Modal>

      <ConfirmDialog open={!!delT} onOpenChange={(v) => !v && setDelT(null)} title="Delete Account" message={delT ? `Delete staff account "${delT.username}"? This cannot be undone.` : ''} confirmLabel="Delete" busy={delMut.isPending} onConfirm={() => delMut.mutate(delT.id)} />
    </div>
  )
}

/* ── Roles & Permissions editor ── */
function RolesEditor({ perms, roles, staff, canEdit, qc, toast }) {
  const [selected, setSelected] = useState(roles[0]?.key)
  const [draft, setDraft] = useState(null)
  const def = perms[selected]

  // The action catalogue is served by the API rather than hardcoded here, so
  // adding an action server-side makes it appear as a toggle automatically.
  const { data: actionData } = useQuery({
    queryKey: ['permission-actions'],
    queryFn: () => api.get('/permissions/actions').then((r) => r.data),
  })
  const actionGroups = actionData?.groups || []
  const allActions = actionGroups.flatMap((g) => g.actions)

  const working = draft && draft._role === selected ? draft : {
    _role: selected,
    ...def,
    pages: [...(def?.pages || [])],
    pagesWrite: [...(def?.pagesWrite || [])],
    actions: [...(def?.actions || [])],
  }

  const saveMut = useMutation({
    mutationFn: (next) => api.put('/permissions', next),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['permissions'] }); toast.success('Permissions saved'); setDraft(null) },
    onError: (e) => toast.error(errMsg(e)),
  })

  const norm = (r) => JSON.stringify({
    ...stripMeta(r),
    pages: [...(r?.pages || [])].sort(),
    pagesWrite: [...(r?.pagesWrite || [])].sort(),
    actions: [...(r?.actions || [])].sort(),
  })
  const dirty = draft && norm(def) !== norm(draft)

  const canReadPage  = (key) => working.pages.includes(key)
  const canWritePage = (key) => (working.pagesWrite || []).includes(key)

  /**
   * Revoking read has to cascade: leaving a write flag or an action behind for
   * a page the role can no longer open would be dead config that reappears the
   * moment read is granted again.
   */
  const togglePage = (key) => {
    if (canReadPage(key)) {
      setDraft({
        ...working,
        pages: working.pages.filter((p) => p !== key),
        pagesWrite: (working.pagesWrite || []).filter((p) => p !== key),
        actions: (working.actions || []).filter((a) => allActions.find((x) => x.key === a)?.page !== key),
      })
    } else {
      setDraft({ ...working, pages: [...working.pages, key] })
    }
  }

  const togglePageWrite = (key) => {
    if (canWritePage(key)) {
      setDraft({
        ...working,
        pagesWrite: working.pagesWrite.filter((p) => p !== key),
        actions: (working.actions || []).filter((a) => allActions.find((x) => x.key === a)?.page !== key),
      })
    } else {
      // Granting write implies read.
      setDraft({
        ...working,
        pages: canReadPage(key) ? working.pages : [...working.pages, key],
        pagesWrite: [...(working.pagesWrite || []), key],
      })
    }
  }

  const toggleAction = (key) => {
    const has = (working.actions || []).includes(key)
    setDraft({
      ...working,
      actions: has ? working.actions.filter((a) => a !== key) : [...(working.actions || []), key],
    })
  }

  const toggleCap = (key) => setDraft({ ...working, [key]: !working[key] })
  const setField = (k, v) => setDraft({ ...working, [k]: v })
  const save = () => { const next = { ...perms, [selected]: stripMeta(working) }; saveMut.mutate(next) }

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap mb-4">
        {roles.map((r) => (
          <button key={r.key} onClick={() => { setSelected(r.key); setDraft(null) }} className={cn('inline-flex items-center gap-2 h-8 px-3 rounded-full border text-[12.5px] font-medium transition-colors', selected === r.key ? 'bg-accent-soft border-accent/30' : 'border-line text-ink-2 hover:bg-hover')}>
            <span className="size-2 rounded-full" style={{ background: r.color || 'var(--ink-3)' }} />
            {r.label}
            <span className="text-ink-3 tnum">{staff.filter((s) => s.role === r.key).length}</span>
            {r.locked && <Lock className="size-3 text-ink-3" />}
          </button>
        ))}
        <div className="flex-1" />
        {canEdit && !def?.locked && <Button variant="primary" disabled={!dirty || saveMut.isPending} onClick={save}>{saveMut.isPending ? 'Saving…' : 'Save Changes'}</Button>}
      </div>

      {def?.locked ? (
        <Card className="p-6 flex items-start gap-4">
          <span className="grid place-items-center size-12 rounded-2xl bg-accent-soft text-accent shrink-0"><Lock className="size-6" /></span>
          <div><div className="text-[15px] font-bold text-ink">{def.label} — Locked System Role</div><p className="text-[13px] text-ink-3 mt-1">Always has full access to all pages and capabilities. Cannot be edited.</p></div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="flex flex-col gap-5">
            <Card className="p-0">
              <CardHeader title="Role Configuration" />
              <CardBody className="flex flex-col gap-3">
                <Field label="Group Name" className="mb-0"><Input value={working.label || ''} onChange={(e) => setField('label', e.target.value)} disabled={!canEdit} /></Field>
                <div className="flex items-center gap-3">
                  <Field label="Color" className="mb-0"><input type="color" value={working.color || '#0A84FF'} onChange={(e) => setField('color', e.target.value)} disabled={!canEdit} className="h-9 w-16 rounded-lg border border-line bg-elevated cursor-pointer" /></Field>
                  <Field label="Display Order" className="mb-0"><Input type="number" value={working.order ?? 10} onChange={(e) => setField('order', Number(e.target.value))} disabled={!canEdit} className="w-24" /></Field>
                </div>
              </CardBody>
            </Card>
            <Card className="p-0">
              <CardHeader
                title="Page Access"
                subtitle="View lets a role open the page; Edit lets it change what is there"
                aside={<span className="text-[12px] text-ink-3">{working.pages.length} view · {(working.pagesWrite || []).length} edit</span>}
              />
              <CardBody className="flex flex-col gap-4">
                <div className="flex items-center justify-end gap-6 pr-1 text-[10px] font-bold uppercase tracking-wide text-ink-3">
                  <span className="w-9 text-center">View</span>
                  <span className="w-9 text-center">Edit</span>
                </div>
                {PAGE_GROUPS.map((grp) => (
                  <div key={grp.label}>
                    <div className="text-[10.5px] font-bold uppercase tracking-wide text-ink-3 mb-2">{grp.label}</div>
                    <div className="flex flex-col gap-1.5">
                      {grp.pages.map((p) => (
                        <div key={p.key} className={cn('flex items-center justify-between rounded-xl border p-2.5', canReadPage(p.key) ? 'border-accent/30 bg-accent-soft/40' : 'border-line')}>
                          <span className="min-w-0">
                            <span className="text-[13px] font-medium text-ink">{p.label}</span>
                            <span className="text-[11px] text-ink-3 mono ml-2">/{p.key}</span>
                          </span>
                          <span className="flex items-center gap-6 shrink-0">
                            <span className="w-9 grid place-items-center">
                              <Toggle checked={canReadPage(p.key)} onCheckedChange={() => canEdit && togglePage(p.key)} disabled={!canEdit} />
                            </span>
                            <span className="w-9 grid place-items-center">
                              <Toggle checked={canWritePage(p.key)} onCheckedChange={() => canEdit && togglePageWrite(p.key)} disabled={!canEdit} />
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>

            {/* Fine-grained actions. Only offered for pages the role can edit —
                an action on a page it cannot write to would do nothing. */}
            <Card className="p-0">
              <CardHeader
                title="Actions"
                subtitle="Break a page down into individual operations"
                aside={<span className="text-[12px] text-ink-3">{(working.actions || []).length} on</span>}
              />
              <CardBody className="flex flex-col gap-4">
                {actionGroups.length === 0 && <p className="text-[13px] text-ink-3">Loading actions…</p>}
                {actionGroups.map((grp) => {
                  const available = grp.actions.filter((a) => canWritePage(a.page))
                  return (
                    <div key={grp.name}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wide text-ink-3">{grp.name}</span>
                        {available.length === 0 && (
                          <span className="text-[10.5px] text-ink-3">needs edit access</span>
                        )}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {grp.actions.map((a) => {
                          const usable = canWritePage(a.page)
                          const on = (working.actions || []).includes(a.key)
                          return (
                            <div
                              key={a.key}
                              className={cn(
                                'flex items-center justify-between rounded-xl border p-2.5',
                                !usable ? 'border-line opacity-40'
                                  : on ? 'border-accent/30 bg-accent-soft/40' : 'border-line'
                              )}
                            >
                              <span className="min-w-0 pr-3">
                                <span className="text-[13px] font-medium text-ink flex items-center gap-2 flex-wrap">
                                  {a.label}
                                  {a.sensitive && <Badge tone="danger">Sensitive</Badge>}
                                  {a.destructive && <Badge tone="warning">Destructive</Badge>}
                                </span>
                                <span className="block text-[11.5px] text-ink-3">{a.desc}</span>
                              </span>
                              <Toggle
                                checked={on && usable}
                                onCheckedChange={() => canEdit && usable && toggleAction(a.key)}
                                disabled={!canEdit || !usable}
                              />
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </CardBody>
            </Card>
          </div>
          <Card className="p-0 self-start">
            <CardHeader title="Capabilities" aside={<span className="text-[12px] text-ink-3">{CAPS.filter((c) => working[c.key]).length} on</span>} />
            <CardBody className="flex flex-col gap-1.5">
              {CAPS.map((cap) => (
                <label key={cap.key} className="flex items-center justify-between rounded-xl border border-line p-2.5 cursor-pointer">
                  <span className="min-w-0">
                    <span className="text-[13px] font-medium text-ink flex items-center gap-2">{cap.label}{cap.risk && <Badge tone={cap.risk === 'High' ? 'danger' : 'warning'}>{cap.risk}</Badge>}</span>
                    <span className="block text-[11.5px] text-ink-3">{cap.desc}</span>
                  </span>
                  <Toggle checked={!!working[cap.key]} onCheckedChange={() => canEdit && toggleCap(cap.key)} disabled={!canEdit} />
                </label>
              ))}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  )
}
const stripMeta = (d) => { const { _role, ...rest } = d; return rest }

/* ── Sessions ── */
function Sessions({ sessions, loading, canEdit, qc, toast }) {
  const [revokeT, setRevokeT] = useState(null)
  const revokeMut = useMutation({ mutationFn: (id) => api.post(`/access-control/sessions/${id}/revoke`), onSuccess: () => { qc.invalidateQueries({ queryKey: ['ac-sessions'] }); toast.success('Session revoked'); setRevokeT(null) }, onError: (e) => toast.error(errMsg(e)) })
  const active = sessions.filter((s) => s.status === 'active')
  const columns = [
    { key: 'user', header: 'User', render: (s) => (<div className="flex items-center gap-2.5"><Avatar name={s.username} size="sm" /><div><div className="font-semibold text-ink">{s.username}</div><div className="text-[11px] text-ink-3">{titleCase(s.role || '')}</div></div></div>) },
    { key: 'ip', header: 'IP', width: 150, cellClass: 'mono text-[12px] text-ink-2', render: (s) => s.ip || '—' },
    { key: 'started', header: 'Started', width: 160, cellClass: 'text-ink-3 text-[12px]', render: (s) => s.started ? dateTime(s.started) : '—' },
    { key: 'active', header: 'Last Active', width: 150, cellClass: 'text-ink-3 text-[12px]', render: (s) => s.lastActive ? relativeTime(s.lastActive) : '—' },
    { key: 'status', header: 'Status', width: 100, render: (s) => <Badge tone={s.status === 'active' ? 'success' : 'neutral'}>{s.status}</Badge> },
    canEdit && { key: 'a', header: '', width: 90, align: 'right', render: (s) => s.status === 'active' ? <RowActions><Button size="sm" variant="ghost" className="text-danger" onClick={() => setRevokeT(s)}>Revoke</Button></RowActions> : null },
  ].filter(Boolean)
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
        <StatCard icon={MonitorSmartphone} tone="accent" value={active.length} label="Active Sessions" sub="Currently signed in" />
        <StatCard icon={Users} tone="accent" value={new Set(active.map((s) => s.username)).size} label="Signed-in Users" sub="Unique accounts" />
        <StatCard icon={ScrollText} tone="neutral" value={sessions.length} label="Total Sessions" sub="Including revoked" />
      </div>
      <Card className="overflow-hidden p-0">
        <DataTable columns={columns} rows={sessions} loading={loading} rowKey={(s) => s.id} emptyIcon={MonitorSmartphone} emptyTitle="No sessions" />
      </Card>
      <ConfirmDialog open={!!revokeT} onOpenChange={(v) => !v && setRevokeT(null)} title="Revoke Session" message={revokeT ? `Sign out ${revokeT.username}'s session? They'll need to log in again.` : ''} confirmLabel="Revoke" busy={revokeMut.isPending} onConfirm={() => revokeMut.mutate(revokeT.id)} />
    </div>
  )
}

/* ── Activity ── */
function Activity({ events, loading }) {
  const columns = [
    { key: 'action', header: 'Event', render: (e) => <span className="font-medium text-ink">{e.action}</span> },
    { key: 'by', header: 'Performed By', width: 180, render: (e) => <span className="text-ink-2">{e.performed_by || '—'}</span> },
    { key: 'target', header: 'Target', render: (e) => <span className="text-ink-3">{e.target || '—'}</span> },
    { key: 'when', header: 'When', width: 170, cellClass: 'text-ink-3 text-[12px]', render: (e) => dateTime(e.created_at) },
  ]
  return <Card className="overflow-hidden p-0"><DataTable columns={columns} rows={events} loading={loading} rowKey={(e, i) => i} emptyIcon={ScrollText} emptyTitle="No activity recorded" /></Card>
}
