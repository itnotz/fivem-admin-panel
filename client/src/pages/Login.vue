<template>
  <div class="login-page">

    <!-- Splash -->
    <Transition name="splash">
      <div v-if="splashVisible" class="login-splash" :style="{ '--rc': splashRoleColor }">
        <div class="sp-glow-tl" />
        <div class="sp-arc" />
        <div class="sp-inner">
          <div class="sp-logo"><img src="/apollo-logo.png" alt="" /></div>
          <div class="sp-greet">{{ timeGreeting }}</div>
          <div class="sp-name">{{ splashUsername }}</div>
          <div v-if="splashRoleKey" class="sp-badge"
            :style="{ background: splashRoleColor + '18', color: splashRoleColor, borderColor: splashRoleColor + '44' }">
            {{ splashRoleLabel }}
          </div>
          <div class="sp-bar-track"><div class="sp-bar" /></div>
          <div class="sp-notice">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            <div>
              <div class="sp-notice-label">Activity Notice</div>
              <div class="sp-notice-body">All actions performed in this panel are recorded and periodically audited. Unauthorised use is prohibited.</div>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <div class="split" :style="splashLeaving ? 'opacity:0;pointer-events:none' : ''">

      <!-- LEFT -->
      <div class="left" ref="leftPanel" @mousemove="onMouseMove" @mouseleave="onMouseLeave">
        <canvas ref="particleCanvas" class="particle-canvas" />
        <div class="left-glow-wrap"
          :style="`transform:translate(${(mouseX-0.5)*40}px,${(mouseY-0.5)*40}px)`">
          <div class="left-glow left-glow-tl" />
        </div>
        <div class="left-glow-wrap"
          :style="`transform:translate(${(mouseX-0.5)*-25}px,${(mouseY-0.5)*-25}px)`">
          <div class="left-glow left-glow-br" />
        </div>
        <div class="left-arc" />

        <div class="left-inner">
          <div class="left-logo">
            <img src="/apollo-logo.png" alt="Apollo Networks" />
          </div>
          <div class="left-wordmark">
            <div class="wm-top">{{ apolloText }}<span class="wm-cursor" v-if="typingPhase === 0">|</span></div>
            <div class="wm-bot">{{ networksText }}<span class="wm-cursor wm-cursor-sm" v-if="typingPhase === 1">|</span></div>
          </div>
          <div class="left-rule" />
          <div class="left-sub">Staff Administration Portal</div>
        </div>
      </div>

      <!-- RIGHT -->
      <div class="right">
        <div class="card">
          <div class="card-top">
            <h2 class="card-heading">Welcome back</h2>
            <p class="card-sub">Sign in to your account</p>
          </div>

          <form @submit.prevent="submit" autocomplete="off" class="card-form">
            <div class="field f-1">
              <label>USERNAME</label>
              <div class="field-wrap">
                <svg class="field-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <input v-model="username" type="text" placeholder="Enter your username" autofocus autocomplete="username" />
              </div>
            </div>

            <div class="field f-2">
              <label>PASSWORD</label>
              <div class="field-wrap">
                <svg class="field-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                <input v-model="password" :type="showPw ? 'text' : 'password'" placeholder="Enter your password" autocomplete="current-password" />
                <button type="button" class="eye-btn" @click="showPw = !showPw" tabindex="-1">
                  <svg v-if="!showPw" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                </button>
              </div>
            </div>

            <Transition name="err">
              <div v-if="error" class="error-msg">{{ error }}</div>
            </Transition>

            <button class="sign-btn f-3" type="submit" :disabled="loading" @click="onRipple">
              <span v-if="!loading" class="sign-btn-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              </span>
              <span v-if="loading" class="sign-spinner" />
              {{ loading ? 'Signing in…' : 'Sign In' }}
            </button>
          </form>

          <div class="or-row f-4">
            <span class="or-line" /><span class="or-text">OR</span><span class="or-line" />
          </div>

          <a class="discord-btn f-5" href="/api/auth/discord">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
            Continue with Discord
          </a>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import axios from 'axios'
import { useAuth } from '../context/useAuth.js'

const router = useRouter()
const route  = useRoute()
const { login, setToken, user } = useAuth()

const username = ref('')
const password = ref('')
const error    = ref('')
const loading  = ref(false)
const showPw   = ref(false)

const splashVisible   = ref(false)
const splashLeaving   = ref(false)
const splashUsername  = ref('')
const splashRoleKey   = ref('')
const splashRoleLabel = ref('')
const splashRoleColor = ref('#8b5cf6')

// Mouse parallax
const leftPanel = ref(null)
const mouseX    = ref(0.5)
const mouseY    = ref(0.5)

function onMouseMove(e) {
  const rect = leftPanel.value?.getBoundingClientRect()
  if (!rect) return
  mouseX.value = (e.clientX - rect.left) / rect.width
  mouseY.value = (e.clientY - rect.top)  / rect.height
}
function onMouseLeave() {
  mouseX.value = 0.5
  mouseY.value = 0.5
}

// Typewriter — 0=typing APOLLO, 1=typing NETWORKS, 2=done, -1=not started
const apolloText   = ref('')
const networksText = ref('')
const typingPhase  = ref(-1)

function startTypewriter() {
  typingPhase.value = 0
  const w1 = 'APOLLO'
  const w2 = 'NETWORKS'
  let i = 0
  const t1 = setInterval(() => {
    apolloText.value = w1.slice(0, ++i)
    if (i >= w1.length) {
      clearInterval(t1)
      setTimeout(() => {
        typingPhase.value = 1
        let j = 0
        const t2 = setInterval(() => {
          networksText.value = w2.slice(0, ++j)
          if (j >= w2.length) { clearInterval(t2); typingPhase.value = 2 }
        }, 90)
      }, 250)
    }
  }, 120)
}

// Particle canvas
const particleCanvas = ref(null)
let animFrame = null

function initParticles() {
  const canvas = particleCanvas.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')

  const resize = () => {
    canvas.width  = canvas.offsetWidth
    canvas.height = canvas.offsetHeight
  }
  resize()
  window.addEventListener('resize', resize)

  const particles = Array.from({ length: 75 }, () => ({
    x:     Math.random() * canvas.width,
    y:     Math.random() * canvas.height,
    r:     Math.random() * 1.5 + 0.25,
    dx:    (Math.random() - 0.5) * 0.3,
    dy:    -Math.random() * 0.4 - 0.06,
    alpha: Math.random() * 0.4 + 0.07,
    hue:   Math.random() > 0.55 ? 270 : 330,
  }))

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const p of particles) {
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fillStyle = `hsla(${p.hue},85%,78%,${p.alpha})`
      ctx.fill()
      p.x += p.dx
      p.y += p.dy
      if (p.y < -4)               { p.y = canvas.height + 4; p.x = Math.random() * canvas.width }
      if (p.x < -4)                 p.x = canvas.width + 4
      if (p.x > canvas.width + 4)   p.x = -4
    }
    animFrame = requestAnimationFrame(draw)
  }
  draw()
}

// Button ripple — styles must be fully inline; scoped CSS doesn't apply to dynamically created elements
function onRipple(e) {
  if (loading.value) return
  const btn  = e.currentTarget
  const rect = btn.getBoundingClientRect()
  const size = Math.max(rect.width, rect.height) * 2.4
  const el   = document.createElement('span')
  el.style.cssText = `position:absolute;pointer-events:none;border-radius:50%;width:${size}px;height:${size}px;left:${e.clientX - rect.left - size / 2}px;top:${e.clientY - rect.top - size / 2}px;background:rgba(255,255,255,0.22);transform:scale(0);animation:ripple-grow 0.65s ease-out forwards;`
  btn.appendChild(el)
  setTimeout(() => el.remove(), 700)
}

const timeGreeting = computed(() => {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
})

async function fetchRoleData(roleKey) {
  if (!roleKey) return
  splashRoleLabel.value = roleKey.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  try {
    const { data } = await axios.get('/api/permissions')
    const role = data[roleKey]
    if (role) {
      splashRoleColor.value = role.color || '#8b5cf6'
      splashRoleLabel.value = role.label || splashRoleLabel.value
    }
  } catch {}
}

async function showSplash(uname, roleKey) {
  splashUsername.value = uname
  splashRoleKey.value  = roleKey
  await fetchRoleData(roleKey)
  splashVisible.value  = true
  setTimeout(() => { splashVisible.value = false; splashLeaving.value = true }, 3350)
  setTimeout(() => router.push('/'), 4050)
}

onMounted(() => {
  initParticles()
  setTimeout(startTypewriter, 950)

  const q = route.query
  if (q.discord_token) {
    setToken(q.discord_token, { username: q.username, role: q.role })
    window.history.replaceState(null, '', '/login')
    showSplash(q.username, q.role || '')
    return
  }
  if (q.discord_error) {
    if (q.discord_error === 'not_linked')        error.value = `Discord not linked. Your ID: ${q.discord_id} (${q.discord_user}) — link it in Account Management.`
    else if (q.discord_error === 'disabled')     error.value = 'Your account has been disabled. Contact management.'
    else if (q.discord_error === 'oauth_failed') error.value = 'Discord login failed. Please try again.'
    else if (q.discord_error === 'no_code')      error.value = 'Discord login was cancelled.'
    else                                         error.value = 'Discord login failed.'
    window.history.replaceState(null, '', '/login')
  }
})

onUnmounted(() => {
  if (animFrame) cancelAnimationFrame(animFrame)
})

async function submit() {
  loading.value = true
  error.value   = ''
  try {
    await login(username.value, password.value)
    showSplash(username.value, user.value?.role || '')
  } catch (e) {
    error.value   = e.response?.data?.error || 'Invalid username or password'
    loading.value = false
  }
}
</script>

<style scoped>
/* ════════════════════════════════════
   PAGE & SPLIT  —  Apollo brand palette
   bg: #0e0c2a  purple: #8b5cf6/#a855f7  pink: #e879f9/#db2777  coral: #fb7185
════════════════════════════════════ */
.login-page { min-height: 100vh; background: #0e0c2a; overflow: hidden; }

.split {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 1fr 1fr;
  transition: opacity 0.65s ease;
}

/* ════════════════════════════════════
   LEFT PANEL
════════════════════════════════════ */
.left {
  position: relative;
  background: linear-gradient(145deg, #110f2e 0%, #16103a 60%, #0e0c2a 100%);
  display: flex; align-items: center; justify-content: center;
  overflow: hidden;
  border-right: 1px solid rgba(168,85,247,0.18);
}

/* Particle canvas */
.particle-canvas {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  pointer-events: none; z-index: 3;
}

/* Glow wrapper — receives mouse parallax transform */
.left-glow-wrap {
  position: absolute; inset: 0;
  pointer-events: none;
  transition: transform 1.6s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  overflow: visible; z-index: 1;
}

/* Large vivid corner shapes */
.left-glow { position: absolute; border-radius: 50%; pointer-events: none; }
.left-glow-tl {
  width: 700px; height: 700px; top: -280px; left: -280px;
  background: radial-gradient(circle at 40% 40%, #9333ea 0%, #6d28d9 40%, transparent 70%);
  filter: blur(80px); opacity: 0.85;
  animation: glow-drift-tl 11s ease-in-out infinite;
}
.left-glow-br {
  width: 560px; height: 560px; bottom: -220px; right: -180px;
  background: radial-gradient(circle at 55% 55%, #fb7185 0%, #e11d48 40%, transparent 70%);
  filter: blur(90px); opacity: 0.55;
  animation: glow-drift-br 13s ease-in-out infinite;
}
@keyframes glow-drift-tl {
  0%,100% { transform: translate(0,0) scale(1); }
  35%      { transform: translate(28px,20px) scale(1.06); }
  70%      { transform: translate(-12px,26px) scale(0.96); }
}
@keyframes glow-drift-br {
  0%,100% { transform: translate(0,0) scale(1); }
  40%      { transform: translate(-20px,-16px) scale(1.09); }
  75%      { transform: translate(14px,-8px) scale(0.94); }
}

/* Planet arc */
.left-arc {
  position: absolute; bottom: -500px; left: -140px; z-index: 2;
  width: 800px; height: 800px; border-radius: 50%;
  border: 1px solid rgba(168,85,247,0.4);
  box-shadow:
    0 0 70px rgba(139,92,246,0.3),
    0 0 150px rgba(168,85,247,0.18),
    0 0 250px rgba(232,121,249,0.1);
  animation: arc-breathe 6s ease-in-out infinite alternate;
  pointer-events: none;
}
@keyframes arc-breathe {
  from { border-color: rgba(168,85,247,0.4); box-shadow: 0 0 70px rgba(139,92,246,0.3), 0 0 150px rgba(168,85,247,0.18); }
  to   { border-color: rgba(232,121,249,0.65); box-shadow: 0 0 100px rgba(139,92,246,0.55), 0 0 200px rgba(168,85,247,0.35), 0 0 300px rgba(251,113,133,0.18); }
}

/* Left content */
.left-inner {
  position: relative; z-index: 10;
  display: flex; flex-direction: column; align-items: center; text-align: center;
}

.left-logo {
  position: relative;
  width: 160px; height: 160px; margin-bottom: 26px;
  animation: logo-enter 0.9s cubic-bezier(0.22,1,0.36,1) 0.1s both,
             logo-float 6s ease-in-out 1s infinite;
  filter:
    drop-shadow(0 0 28px rgba(168,85,247,0.7))
    drop-shadow(0 16px 56px rgba(251,113,133,0.45))
    drop-shadow(0 4px 14px rgba(0,0,0,0.7));
}
.left-logo::before {
  content: ''; position: absolute; inset: -34px; border-radius: 50%;
  background: radial-gradient(circle, rgba(168,85,247,0.18) 0%, rgba(251,113,133,0.08) 55%, transparent 70%);
  animation: halo-pulse 3.5s ease-in-out infinite; pointer-events: none;
}
.left-logo img { width: 100%; height: 100%; object-fit: contain; }

@keyframes logo-enter {
  from { opacity: 0; transform: scale(0.8) translateY(14px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}
@keyframes logo-float {
  0%,100% { transform: translateY(0); }
  50%      { transform: translateY(-10px); }
}
@keyframes halo-pulse {
  0%,100% { opacity: 0.4; transform: scale(0.88); }
  50%      { opacity: 1;   transform: scale(1.14); }
}

/* Wordmark — text is filled by typewriter JS */
.left-wordmark {
  margin-bottom: 14px;
  animation: side-enter 0.7s cubic-bezier(0.22,1,0.36,1) 0.38s both;
}
.wm-top {
  font-size: 54px; font-weight: 900; letter-spacing: 0.26em; line-height: 1;
  color: #ffffff;
  text-shadow: 0 0 60px rgba(168,85,247,0.5), 0 0 120px rgba(232,121,249,0.2);
  min-height: 1.1em;
}
.wm-bot {
  font-size: 15px; font-weight: 500; letter-spacing: 0.5em;
  color: rgba(255,255,255,0.38); margin-top: 7px; padding-left: 0.5em;
  min-height: 1.4em;
}
.wm-cursor {
  display: inline-block;
  color: #a855f7;
  font-weight: 300;
  animation: cursor-blink 0.8s step-end infinite;
}
.wm-cursor-sm { font-size: 15px; vertical-align: middle; }
@keyframes cursor-blink {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0; }
}

.left-rule {
  position: relative; overflow: hidden;
  width: 200px; height: 2px; margin: 18px auto;
  background: linear-gradient(90deg, transparent, #a855f7, #e879f9, #fb7185, transparent);
  border-radius: 99px;
  animation: side-enter 0.6s cubic-bezier(0.22,1,0.36,1) 0.56s both;
}
.left-rule::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent);
  animation: rule-shimmer 3.5s ease-in-out infinite; transform: translateX(-100%);
}
@keyframes rule-shimmer {
  0%,40%   { transform: translateX(-100%); }
  75%,100% { transform: translateX(220%); }
}

.left-sub {
  font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; font-weight: 600;
  color: rgba(255,255,255,0.25);
  animation: side-enter 0.6s cubic-bezier(0.22,1,0.36,1) 0.7s both;
}
@keyframes side-enter {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
}

/* ════════════════════════════════════
   RIGHT PANEL
════════════════════════════════════ */
.right {
  background: #0c0a26;
  display: flex; align-items: center; justify-content: center;
  padding: 40px; position: relative; overflow: hidden;
}
.right::after {
  content: ''; position: absolute; pointer-events: none;
  width: 500px; height: 500px; top: -200px; right: -180px;
  border-radius: 50%;
  background: radial-gradient(circle, #fb7185 0%, #e11d48 45%, transparent 70%);
  filter: blur(90px); opacity: 0.3;
  animation: right-glow-pulse 8s ease-in-out infinite alternate;
}
@keyframes right-glow-pulse {
  from { opacity: 0.22; transform: scale(1); }
  to   { opacity: 0.38; transform: scale(1.1); }
}

.card {
  position: relative; z-index: 1;
  width: 100%; max-width: 480px;
  background: rgba(255,255,255,0.04);
  backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
  border: 1px solid rgba(168,85,247,0.25);
  border-radius: 20px; padding: 48px 48px 40px;
  box-shadow: 0 28px 72px rgba(0,0,0,0.5), 0 0 60px rgba(139,92,246,0.12), inset 0 1px 0 rgba(255,255,255,0.06);
  animation: card-enter 0.7s cubic-bezier(0.22,1,0.36,1) 0.15s both,
             card-glow 6s ease-in-out 1s infinite;
}
@keyframes card-enter {
  from { opacity: 0; transform: translateY(20px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes card-glow {
  0%   { box-shadow: 0 28px 72px rgba(0,0,0,0.5), 0 0 60px rgba(139,92,246,0.12), inset 0 1px 0 rgba(255,255,255,0.06); border-color: rgba(168,85,247,0.28); }
  33%  { box-shadow: 0 28px 72px rgba(0,0,0,0.5), 0 0 90px rgba(139,92,246,0.28), 0 0 140px rgba(232,121,249,0.1), inset 0 1px 0 rgba(255,255,255,0.08); border-color: rgba(232,121,249,0.45); }
  66%  { box-shadow: 0 28px 72px rgba(0,0,0,0.5), 0 0 80px rgba(139,92,246,0.2), 0 0 130px rgba(251,113,133,0.12), inset 0 1px 0 rgba(255,255,255,0.07); border-color: rgba(251,113,133,0.38); }
  100% { box-shadow: 0 28px 72px rgba(0,0,0,0.5), 0 0 60px rgba(139,92,246,0.12), inset 0 1px 0 rgba(255,255,255,0.06); border-color: rgba(168,85,247,0.28); }
}

/* Staggered form entry */
@keyframes field-enter {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}
.card-top  { animation: field-enter 0.5s cubic-bezier(0.22,1,0.36,1) 0.3s  both; }
.f-1       { animation: field-enter 0.5s cubic-bezier(0.22,1,0.36,1) 0.45s both; }
.f-2       { animation: field-enter 0.5s cubic-bezier(0.22,1,0.36,1) 0.6s  both; }
.f-3       { animation: field-enter 0.5s cubic-bezier(0.22,1,0.36,1) 0.75s both; }
.f-4       { animation: field-enter 0.5s cubic-bezier(0.22,1,0.36,1) 0.88s both; }
.f-5       { animation: field-enter 0.5s cubic-bezier(0.22,1,0.36,1) 1.0s  both; }

.card-top { text-align: center; margin-bottom: 26px; }
.card-heading { font-size: 27px; font-weight: 800; letter-spacing: -0.02em; color: #fff; margin: 0 0 6px; }
.card-sub { font-size: 13.5px; color: rgba(255,255,255,0.3); margin: 0; }

/* Fields */
.card-form { display: flex; flex-direction: column; gap: 14px; }
.field { display: flex; flex-direction: column; gap: 6px; }
.field label { font-size: 10px; font-weight: 700; letter-spacing: 0.12em; color: rgba(255,255,255,0.28); }
.field-wrap {
  position: relative; display: flex; align-items: center;
  overflow: hidden;
}
/* Input shimmer on focus */
.field-wrap::after {
  content: ''; position: absolute; inset: 0; border-radius: 10px;
  background: linear-gradient(90deg, transparent, rgba(192,132,252,0.12), transparent);
  transform: translateX(-100%); pointer-events: none;
}
.field-wrap:focus-within::after { animation: input-shimmer 0.55s ease-out forwards; }
@keyframes input-shimmer {
  from { transform: translateX(-100%); }
  to   { transform: translateX(220%); }
}
.field-icon { position: absolute; left: 13px; color: rgba(255,255,255,0.2); pointer-events: none; transition: color 0.2s; }
.field-wrap:focus-within .field-icon { color: #c084fc; }
.field-wrap input {
  width: 100%; padding: 12px 12px 12px 40px;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.09);
  border-radius: 10px; color: #fff; font-size: 13.5px; font-family: inherit;
  outline: none; box-sizing: border-box;
  transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
}
.field-wrap input::placeholder { color: rgba(255,255,255,0.14); }
.field-wrap input:focus {
  border-color: rgba(192,132,252,0.55); background: rgba(139,92,246,0.1);
  box-shadow: 0 0 0 3px rgba(139,92,246,0.16);
}
.eye-btn {
  position: absolute; right: 12px; background: none; border: none; cursor: pointer;
  padding: 3px; color: rgba(255,255,255,0.2); display: flex; align-items: center;
  transition: color 0.15s;
}
.eye-btn:hover { color: rgba(255,255,255,0.6); }

/* Sign-in button */
.sign-btn {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  width: 100%; padding: 13px; margin-top: 4px;
  border-radius: 10px; border: none; cursor: pointer;
  font-size: 14px; font-weight: 700; font-family: inherit; color: #fff;
  background: linear-gradient(135deg, #9333ea 0%, #c026d3 50%, #e11d48 100%);
  box-shadow: 0 4px 28px rgba(192,38,211,0.55);
  transition: box-shadow 0.2s, transform 0.15s;
  overflow: hidden; position: relative;
}
/* Hover shimmer */
.sign-btn::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
  transform: translateX(-100%); transition: transform 0.5s ease;
}
.sign-btn:hover:not(:disabled)::after { transform: translateX(100%); }
.sign-btn:hover:not(:disabled) { box-shadow: 0 6px 40px rgba(192,38,211,0.75); transform: translateY(-1px); }
.sign-btn:active:not(:disabled) { transform: translateY(0) scale(0.98); }
.sign-btn:disabled { opacity: 0.35; cursor: not-allowed; transform: none; }
.sign-btn-icon { display: flex; align-items: center; }
.sign-spinner {
  width: 14px; height: 14px; flex-shrink: 0;
  border: 2px solid rgba(255,255,255,0.28); border-top-color: #fff;
  border-radius: 50%; animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Ripple element — injected by JS on click */
.ripple-el {
  position: absolute; border-radius: 50%;
  background: rgba(255,255,255,0.22);
  transform: scale(0); pointer-events: none;
  animation: ripple-grow 0.65s ease-out forwards;
}
@keyframes ripple-grow {
  to { transform: scale(1); opacity: 0; }
}

/* OR / Discord */
.or-row { display: flex; align-items: center; gap: 12px; margin: 18px 0; }
.or-line { flex: 1; height: 1px; background: rgba(255,255,255,0.08); }
.or-text { font-size: 10px; font-weight: 700; color: rgba(255,255,255,0.18); letter-spacing: 0.12em; }
.discord-btn {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  width: 100%; padding: 12px; border-radius: 10px;
  border: 1px solid rgba(88,101,242,0.35); background: rgba(88,101,242,0.1);
  color: rgba(255,255,255,0.6); font-size: 13.5px; font-weight: 600;
  font-family: inherit; text-decoration: none;
  transition: background 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}
.discord-btn:hover {
  background: rgba(88,101,242,0.22); border-color: rgba(88,101,242,0.55);
  color: #fff; box-shadow: 0 4px 24px rgba(88,101,242,0.3);
}

/* Error message */
.error-msg {
  font-size: 12.5px; color: #fb7185; background: rgba(251,113,133,0.08);
  border: 1px solid rgba(251,113,133,0.2); border-radius: 8px;
  padding: 9px 12px; line-height: 1.45;
}
.err-enter-active { animation: field-enter 0.3s ease both; }
.err-leave-active { transition: opacity 0.2s; }
.err-leave-to     { opacity: 0; }

/* ════════════════════════════════════
   SPLASH
════════════════════════════════════ */
.login-splash {
  position: fixed; inset: 0; z-index: 200;
  display: flex; align-items: center; justify-content: center;
  background: #07071a; overflow: hidden;
}

.sp-glow-tl {
  position: absolute; border-radius: 50%; pointer-events: none;
  width: 640px; height: 640px; top: -220px; left: -220px;
  background: radial-gradient(circle, #4c1d95 0%, transparent 65%);
  filter: blur(130px); opacity: 0.55;
}

.sp-arc {
  position: absolute;
  bottom: -520px; left: -160px;
  width: 820px; height: 820px;
  border-radius: 50%;
  border: 1px solid rgba(139,92,246,0.25);
  box-shadow: 0 0 50px rgba(139,92,246,0.18), 0 0 100px rgba(168,85,247,0.08);
  animation: arc-breathe 6s ease-in-out infinite alternate;
  pointer-events: none;
}

.sp-inner {
  position: relative; z-index: 1;
  display: flex; flex-direction: column; align-items: center;
  width: 100%; max-width: 400px; padding: 0 32px;
  text-align: center;
}

.sp-logo {
  width: 96px; height: 96px; margin-bottom: 28px;
  filter:
    drop-shadow(0 12px 40px rgba(139,92,246,0.55))
    drop-shadow(0 4px 12px rgba(0,0,0,0.6));
  animation: logo-float 6s ease-in-out infinite, sp-up 0.5s cubic-bezier(0.22,1,0.36,1) both;
}
.sp-logo img { width: 100%; height: 100%; object-fit: contain; }

.sp-greet {
  font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.28);
  letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 10px;
  animation: sp-up 0.5s cubic-bezier(0.22,1,0.36,1) 0.15s both;
}
.sp-name {
  font-size: 46px; font-weight: 800; letter-spacing: -0.03em;
  color: #fff; line-height: 1; margin-bottom: 16px;
  text-shadow: 0 0 60px var(--rc, #7c3aed);
  animation: sp-up 0.5s cubic-bezier(0.22,1,0.36,1) 0.25s both;
}
.sp-badge {
  display: inline-block; padding: 5px 18px; margin-bottom: 34px;
  border-radius: 20px; border: 1px solid;
  font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;
  animation: sp-up 0.5s cubic-bezier(0.22,1,0.36,1) 0.35s both;
}

.sp-bar-track {
  width: 100%; height: 2px; background: rgba(255,255,255,0.06);
  border-radius: 99px; overflow: hidden; margin-bottom: 22px;
  animation: sp-up 0.4s cubic-bezier(0.22,1,0.36,1) 0.42s both;
}
.sp-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--rc, #7c3aed), var(--rc, #a855f7));
  animation: bar-fill 3.6s cubic-bezier(0.4,0,0.2,1) 0.44s both;
}
@keyframes bar-fill { from { width: 0; } to { width: 100%; } }

.sp-notice {
  display: flex; align-items: flex-start; gap: 11px; width: 100%;
  background: rgba(251,191,36,0.03); border: 1px solid rgba(251,191,36,0.12);
  border-radius: 11px; padding: 13px 15px; text-align: left;
  animation: sp-up 0.4s cubic-bezier(0.22,1,0.36,1) 0.9s both;
}
.sp-notice svg { color: rgba(251,191,36,0.55); margin-top: 1px; flex-shrink: 0; }
.sp-notice-label {
  font-size: 10px; font-weight: 700; color: rgba(251,191,36,0.65);
  letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 4px;
}
.sp-notice-body { font-size: 11.5px; color: rgba(255,255,255,0.22); line-height: 1.55; }

@keyframes sp-up {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}

.splash-enter-active { transition: opacity 0.35s ease; }
.splash-leave-active { transition: opacity 0.65s ease, transform 0.65s cubic-bezier(0.4,0,0.2,1); }
.splash-enter-from  { opacity: 0; }
.splash-leave-to    { opacity: 0; transform: scale(1.04); }
</style>

