import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Sun, Moon, Monitor, Check, Palette, User, Info, Lock, ShieldCheck } from 'lucide-react'
import api, { errMsg } from '../lib/api.js'
import { useAuth } from '../providers/AuthProvider.jsx'
import { usePermissions } from '../hooks/usePermissions.js'
import { useTheme, ACCENT_OPTIONS, SURFACE_OPTIONS } from '../providers/ThemeProvider.jsx'
import { useToast } from '../providers/ToastProvider.jsx'
import { titleCase, dateTime, initials } from '../lib/format.js'
import { PageHeader, Card, CardHeader, CardBody, Tabs, Field, Input, Button, Badge, Avatar } from '../components/ui/index.js'
import { BrandMark, APP_NAME, APP_TAGLINE } from '../components/shell/BrandMark.jsx'
import { cn } from '../lib/cn.js'

const TABS = [
  { key: 'appearance', label: 'Appearance', icon: Palette },
  { key: 'account', label: 'Account', icon: User },
  { key: 'about', label: 'About', icon: Info },
]
const MODES = [{ key: 'light', label: 'Light', icon: Sun }, { key: 'dark', label: 'Dark', icon: Moon }, { key: 'system', label: 'System', icon: Monitor }]

export default function Settings() {
  const [tab, setTab] = useState('appearance')
  return (
    <div>
      <PageHeader title="Settings" subtitle="Personalize your panel and manage your account" />
      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-5" />
      {tab === 'appearance' && <Appearance />}
      {tab === 'account' && <Account />}
      {tab === 'about' && <About />}
    </div>
  )
}

function Appearance() {
  const { theme, accent, surface, setTheme, setAccent, setSurface } = useTheme()
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-4xl">
      <Card className="p-0">
        <CardHeader title="Theme" subtitle="Choose light, dark, or follow your system" />
        <CardBody>
          <div className="grid grid-cols-3 gap-3">
            {MODES.map((m) => (
              <button key={m.key} onClick={() => setTheme(m.key)} className={cn('flex flex-col items-center gap-2 py-5 rounded-2xl border transition-colors', theme === m.key ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line text-ink-2 hover:bg-hover')}>
                <m.icon className="size-6" /><span className="text-[13px] font-medium">{m.label}</span>
              </button>
            ))}
          </div>
        </CardBody>
      </Card>
      <Card className="p-0">
        <CardHeader title="Accent Color" subtitle="Used for highlights, buttons and links" />
        <CardBody>
          <div className="flex flex-wrap gap-3">
            {ACCENT_OPTIONS.map((a) => (
              <button key={a.key} onClick={() => setAccent(a.key)} aria-label={a.label} className={cn('grid place-items-center size-10 rounded-full transition-transform hover:scale-110', accent === a.key && 'ring-2 ring-offset-2 ring-offset-[var(--canvas)]')} style={{ background: a.color, '--tw-ring-color': a.color }}>
                {accent === a.key && <Check className="size-5 text-white" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card className="p-0">
        <CardHeader
          title="Surface Tone"
          subtitle="The greys everything sits on. Dark mode only — the light palette is already neutral."
        />
        <CardBody>
          <div className="grid sm:grid-cols-3 gap-3">
            {SURFACE_OPTIONS.map((s) => (
              <button
                key={s.key}
                onClick={() => setSurface(s.key)}
                className={cn(
                  'rounded-xl border p-3 text-left transition-colors',
                  surface === s.key ? 'border-accent/40 bg-accent-soft' : 'border-line hover:bg-hover'
                )}
              >
                {/* Miniature of the tone: page colour behind, panel colour on top. */}
                <span
                  className="block h-12 rounded-lg border border-line mb-2.5 relative overflow-hidden"
                  style={{ background: s.key === 'navy' ? '#0A0D14' : s.key === 'slate' ? '#0F1113' : '#08090B' }}
                >
                  <span
                    className="absolute left-2 right-2 bottom-2 top-3 rounded-md border"
                    style={{ background: s.swatch, borderColor: 'rgba(255,255,255,.10)' }}
                  />
                </span>
                <span className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                  {s.label}
                  {surface === s.key && <Check className="size-3.5 text-accent" strokeWidth={3} />}
                </span>
                <span className="block text-[11.5px] text-ink-3 mt-0.5 leading-snug">{s.desc}</span>
              </button>
            ))}
          </div>
          <p className="text-[12.5px] text-ink-3 mt-4">Preferences are saved to this browser and apply instantly.</p>
        </CardBody>
      </Card>
    </div>
  )
}

function Account() {
  const { user } = useAuth()
  const { roleDef } = usePermissions()
  const toast = useToast()
  const [form, setForm] = useState({ current: '', newPw: '', confirm: '' })
  const [err, setErr] = useState('')

  const pwMut = useMutation({
    mutationFn: () => api.put('/auth/password', { currentPassword: form.current, newPassword: form.newPw }),
    onSuccess: () => { toast.success('Password changed'); setForm({ current: '', newPw: '', confirm: '' }); setErr('') },
    onError: (e) => setErr(errMsg(e, 'Failed to change password')),
  })
  const submit = () => {
    setErr('')
    if (!form.current) return setErr('Enter your current password')
    if (form.newPw.length < 8) return setErr('New password must be at least 8 characters')
    if (form.newPw !== form.confirm) return setErr('New passwords do not match')
    pwMut.mutate()
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-4xl">
      <Card className="p-0">
        <CardHeader title="Profile" />
        <CardBody className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Avatar name={user?.username} size="lg" />
            <div>
              <div className="text-[16px] font-bold text-ink">{user?.username}</div>
              <div className="text-[12.5px] font-medium" style={roleDef?.color ? { color: roleDef.color } : { color: 'var(--ink-3)' }}>{roleDef?.label || titleCase(user?.role || '')}</div>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 text-[13px]">
            <Row label="Username" value={user?.username} />
            <Row label="Role" value={roleDef?.label || titleCase(user?.role || '')} />
            <Row label="Discord" value={user?.discordUsername || 'Not linked'} />
            <Row label="Member Since" value={user?.createdAt ? dateTime(user.createdAt) : '—'} />
          </div>
        </CardBody>
      </Card>

      <Card className="p-0">
        <CardHeader title="Change Password" />
        <CardBody className="flex flex-col gap-1">
          <Field label="Current Password"><Input type="password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} autoComplete="current-password" /></Field>
          <Field label="New Password" hint="At least 8 characters"><Input type="password" value={form.newPw} onChange={(e) => setForm({ ...form, newPw: e.target.value })} autoComplete="new-password" /></Field>
          <Field label="Confirm New Password"><Input type="password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} autoComplete="new-password" /></Field>
          {err && <p className="text-[12.5px] text-danger mb-2">{err}</p>}
          <Button variant="primary" className="self-start" disabled={pwMut.isPending} onClick={submit}><Lock className="size-4" /> {pwMut.isPending ? 'Changing…' : 'Change Password'}</Button>
        </CardBody>
      </Card>
    </div>
  )
}
const Row = ({ label, value }) => (<div className="flex items-center justify-between"><span className="text-ink-3">{label}</span><span className="font-medium text-ink">{value}</span></div>)

function About() {
  return (
    <Card className="p-0 max-w-2xl">
      <CardHeader title="About" />
      <CardBody className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <BrandMark size="md" />
          <div><div className="text-[16px] font-bold text-ink">{APP_NAME}</div><div className="text-[12.5px] text-ink-3">{APP_TAGLINE}</div></div>
        </div>
        <div className="flex flex-col gap-2.5 text-[13px]">
          <Row label="Interface" value="React · Apple-style rebuild" />
          <Row label="Version" value="2.0.0" />
        </div>
        <div className="flex items-start gap-2 text-ink-3 pt-2 border-t border-line">
          <ShieldCheck className="size-4 mt-0.5 shrink-0" />
          <p className="text-[12px] leading-relaxed">All actions in this panel are recorded and periodically audited. Access is governed by your role's permissions.</p>
        </div>
      </CardBody>
    </Card>
  )
}
