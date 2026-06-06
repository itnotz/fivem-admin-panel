import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { User, Lock, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react'
import { useAuth } from '../providers/AuthProvider.jsx'
import { Particles, ScrollVelocityContainer, ScrollVelocityRow } from '../components/ui/index.js'
import { errMsg } from '../lib/api.js'

const TICKER = ['Secure Access', 'All Actions Audited', 'Encrypted Session', 'Apollo Networks', 'Staff Operations Panel']

const DISCORD_ERRORS = {
  not_linked: 'Discord account not linked. Link it in Access Control.',
  disabled: 'Your account has been disabled. Contact management.',
  oauth_failed: 'Discord login failed. Please try again.',
  no_code: 'Discord login was cancelled.',
}

export default function Login() {
  const { login, setToken } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Handle Discord OAuth redirect (?discord_token / ?discord_error)
  useEffect(() => {
    const token = params.get('discord_token')
    if (token) {
      setToken(token, { username: params.get('username'), role: params.get('role') })
      window.history.replaceState(null, '', '/login')
      navigate('/dashboard', { replace: true })
      return
    }
    const derr = params.get('discord_error')
    if (derr) {
      const id = params.get('discord_id'), usr = params.get('discord_user')
      setError(derr === 'not_linked' && id ? `Discord not linked. Your ID: ${id}${usr ? ` (${usr})` : ''}.` : (DISCORD_ERRORS[derr] || 'Discord login failed.'))
      window.history.replaceState(null, '', '/login')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      await login(username, password)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(errMsg(err, 'Invalid username or password'))
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen grid place-items-center overflow-hidden bg-canvas px-4">
      {/* Ambient glow + interactive particle field */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(70% 60% at 50% 30%, var(--accent-soft) 0%, transparent 65%),' +
            'radial-gradient(50% 50% at 85% 80%, var(--purple-soft) 0%, transparent 60%)',
        }}
      />
      <Particles className="absolute inset-0" quantity={110} ease={70} size={0.5} staticity={40} />

      {/* Faint security ticker marquee */}
      <div aria-hidden className="pointer-events-none absolute bottom-0 inset-x-0 pb-6 opacity-[0.18]">
        <ScrollVelocityContainer>
          <ScrollVelocityRow baseVelocity={4} direction={1} className="text-[12px] font-semibold uppercase tracking-[0.35em] text-ink-2">
            {TICKER.map((t) => (
              <span key={t} className="mx-6 inline-flex items-center gap-6">{t}<span className="size-1 rounded-full bg-accent" /></span>
            ))}
          </ScrollVelocityRow>
        </ScrollVelocityContainer>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 26 }}
        className="relative z-10 w-full max-w-[420px]"
      >
        <div className="glass-strong rounded-[28px] shadow-lg p-8 sm:p-10">
          <div className="flex flex-col items-center text-center mb-7">
            <div className="size-16 rounded-2xl overflow-hidden bg-white/5 border border-line grid place-items-center mb-4">
              <img src="/apollo-logo.png" alt="Apollo Networks" className="size-full object-contain p-1.5" />
            </div>
            <h1 className="text-[22px] font-bold tracking-tight text-ink">Welcome back</h1>
            <p className="text-[13px] text-ink-3 mt-1">Sign in to the Apollo Networks panel</p>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-3.5" autoComplete="off">
            <label className="block">
              <span className="block text-[11px] font-bold tracking-wider uppercase text-ink-3 mb-1.5">Username</span>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-ink-3" />
                <input
                  value={username} onChange={(e) => setUsername(e.target.value)}
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-elevated border border-line text-ink text-[14px] outline-none focus:border-accent focus:ring-4 focus:ring-[var(--accent-ring)] transition"
                  placeholder="Enter your username" autoFocus autoComplete="username"
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-[11px] font-bold tracking-wider uppercase text-ink-3 mb-1.5">Password</span>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-ink-3" />
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-11 pl-9 pr-10 rounded-xl bg-elevated border border-line text-ink text-[14px] outline-none focus:border-accent focus:ring-4 focus:ring-[var(--accent-ring)] transition"
                  placeholder="Enter your password" autoComplete="current-password"
                />
                <button type="button" tabIndex={-1} onClick={() => setShowPw((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-3 hover:text-ink">
                  {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>

            {error && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                className="text-[12.5px] text-danger bg-danger-soft border border-danger/20 rounded-xl px-3 py-2.5 leading-snug">
                {error}
              </motion.div>
            )}

            <button
              type="submit" disabled={loading}
              className="mt-1 h-11 rounded-xl bg-accent text-white font-semibold text-[14px] inline-flex items-center justify-center gap-2 hover:bg-accent-hover transition-colors disabled:opacity-50 active:scale-[0.98]"
            >
              {loading ? <span className="size-4 rounded-full border-2 border-white/40 border-t-white animate-spin-slow" /> : <>Sign In <ArrowRight className="size-4" /></>}
            </button>
          </form>

          <div className="flex items-center gap-3 my-5">
            <span className="flex-1 h-px bg-line" />
            <span className="text-[10.5px] font-bold tracking-widest text-ink-3">OR</span>
            <span className="flex-1 h-px bg-line" />
          </div>

          <a
            href="/api/auth/discord"
            className="flex items-center justify-center gap-2.5 h-11 rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/10 text-ink font-semibold text-[13.5px] hover:bg-[#5865F2]/20 transition-colors"
          >
            <svg className="size-[18px]" viewBox="0 0 24 24" fill="#5865F2"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
            Continue with Discord
          </a>

          <div className="flex items-start gap-2 mt-6 text-ink-3">
            <ShieldCheck className="size-3.5 mt-0.5 shrink-0" />
            <p className="text-[11px] leading-relaxed">All actions in this panel are recorded and periodically audited. Unauthorised use is prohibited.</p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
