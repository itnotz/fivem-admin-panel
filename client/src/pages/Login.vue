<template>
  <div class="login-page">
    <!-- Background blobs matching logo -->
    <div class="blob blob-tl" />
    <div class="blob blob-br" />
    <div class="blob blob-mid" />

    <!-- Success transition overlay -->
    <Transition name="splash">
      <div v-if="splashVisible" class="login-splash">
        <div class="splash-blob splash-blob-tl" />
        <div class="splash-blob splash-blob-br" />
        <div class="splash-inner">
          <div class="splash-logo-ring">
            <div class="splash-logo-wrap">
              <img src="/logo.png" alt="Apollo Networks" />
            </div>
          </div>
          <div class="splash-text">
            <div class="splash-welcome">Welcome back</div>
            <div class="splash-name">{{ splashUsername }}</div>
          </div>
          <div class="splash-bar-wrap">
            <div class="splash-bar" />
          </div>
        </div>
      </div>
    </Transition>

    <div class="login-card">

      <!-- Brand -->
      <div class="login-brand">
        <div class="login-logo-wrap">
          <img src="/logo.png" alt="Apollo Networks" />
        </div>
        <h1>Apollo Networks</h1>
        <p>Sign in to the Staff Database</p>
      </div>

      <!-- Form -->
      <form @submit.prevent="submit" autocomplete="off">
        <div class="form-group">
          <label>Username</label>
          <input v-model="username" type="text" placeholder="your username" autofocus autocomplete="username" />
        </div>
        <div class="form-group">
          <label>Password</label>
          <input v-model="password" type="password" placeholder="••••••••" autocomplete="current-password" />
        </div>
        <div v-if="error" class="error-msg" style="margin-top:12px">{{ error }}</div>
        <button class="login-submit-btn" type="submit" :disabled="loading">
          <span v-if="!loading">Sign in</span>
          <span v-else class="login-spinner" />
          <span v-if="loading">Signing in...</span>
        </button>
      </form>

      <div class="login-or">
        <span class="login-or-line" /><span class="login-or-text">or</span><span class="login-or-line" />
      </div>

      <a class="discord-btn" href="/api/auth/discord">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.032.054a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
        Continue with Discord
      </a>

      <!-- Security Notice -->
      <div class="security-notice">
        <div class="security-notice-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <span>Security Notice</span>
        </div>
        <ul class="security-notice-list">
          <li>Access is monitored and frequently audited.</li>
          <li>Authorized staff access only. Unauthorized access is prohibited and may result in disciplinary action.</li>
          <li>By signing in, you acknowledge that system activity may be logged and reviewed.</li>
        </ul>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuth } from '../context/useAuth.js'

const router = useRouter()
const route = useRoute()
const { login, setToken } = useAuth()
const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const splashVisible = ref(false)
const splashUsername = ref('')

onMounted(() => {
  const q = route.query
  if (q.discord_token) {
    const user = { username: q.username, role: q.role }
    setToken(q.discord_token, user)
    splashUsername.value = q.username
    splashVisible.value = true
    router.replace({ query: {} })
    setTimeout(() => router.push('/'), 2200)
    return
  }
  if (q.discord_error) {
    if (q.discord_error === 'not_linked') {
      error.value = `Discord account not linked. Your Discord ID is: ${q.discord_id} (${q.discord_user}) — go to Account Management and link this ID.`
    } else if (q.discord_error === 'disabled') {
      error.value = 'Your account has been disabled. Contact management.'
    } else if (q.discord_error === 'oauth_failed') {
      error.value = 'Discord login failed. Please try again.'
    } else if (q.discord_error === 'no_code') {
      error.value = 'Discord login was cancelled.'
    } else {
      error.value = 'Discord login failed.'
    }
    router.replace({ query: {} })
  }
})

async function submit() {
  loading.value = true
  error.value = ''
  try {
    await login(username.value, password.value)
    splashUsername.value = username.value
    splashVisible.value = true
    setTimeout(() => router.push('/'), 2200)
  } catch (err) {
    error.value = err.response?.data?.error || 'Invalid username or password'
    loading.value = false
  }
}
</script>

<style scoped>
/* ── Page ── */
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #08081c;
  position: relative;
  overflow: hidden;
}

/* ── Blobs (match logo color palette exactly) ── */
.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  pointer-events: none;
}
/* top-left: purple → hot pink, same as logo corner */
.blob-tl {
  width: 700px;
  height: 700px;
  top: -280px;
  left: -220px;
  background: radial-gradient(circle at 40% 40%, #9333ea 0%, #db2777 55%, transparent 75%);
  opacity: 0.75;
}
/* bottom-right: purple → coral, same as logo corner */
.blob-br {
  width: 600px;
  height: 600px;
  bottom: -220px;
  right: -180px;
  background: radial-gradient(circle at 60% 60%, #7c3aed 0%, #f43f5e 55%, transparent 75%);
  opacity: 0.65;
}
/* subtle center-right depth layer */
.blob-mid {
  width: 400px;
  height: 400px;
  top: 40%;
  right: -100px;
  background: radial-gradient(circle, #4c1d95 0%, transparent 70%);
  opacity: 0.4;
}

/* ── Card ── */
.login-card {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 440px;
  background: rgba(13, 13, 30, 0.75);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid rgba(139, 92, 246, 0.3);
  border-radius: 20px;
  padding: 40px 36px 32px;
  box-shadow:
    0 0 0 1px rgba(255,255,255,0.06) inset,
    0 32px 80px rgba(0,0,0,0.7),
    0 0 80px rgba(109,40,217,0.2);
}

/* ── Brand ── */
.login-brand {
  text-align: center;
  margin-bottom: 32px;
}
.login-logo-wrap {
  width: 92px;
  height: 92px;
  border-radius: 22px;
  border: 1px solid rgba(139,92,246,0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 18px;
  overflow: hidden;
  box-shadow:
    0 0 0 4px rgba(109,40,217,0.2),
    0 12px 36px rgba(109,40,217,0.45);
}
.login-logo-wrap img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.login-brand h1 {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #ffffff;
  line-height: 1.1;
}
.login-brand p {
  font-size: 13px;
  color: rgba(255,255,255,0.45);
  margin-top: 6px;
}

/* ── Submit button ── */
.login-submit-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: 20px;
  padding: 12px;
  border-radius: var(--radius);
  font-size: 14px;
  font-weight: 700;
  font-family: inherit;
  background: #e2e8f0;
  color: #0f172a;
  border: none;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s;
  letter-spacing: 0.01em;
}
.login-submit-btn:hover:not(:disabled) {
  background: #f8fafc;
}
.login-submit-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.login-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(0,0,0,0.15);
  border-top-color: #0f172a;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ── Or divider ── */
.login-or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 16px 0;
}
.login-or-line {
  flex: 1;
  height: 1px;
  background: var(--border);
}
.login-or-text {
  font-size: 11.5px;
  color: var(--text-muted);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

/* ── Discord button ── */
.discord-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  padding: 11px;
  border-radius: var(--radius);
  font-size: 13.5px;
  font-weight: 700;
  font-family: inherit;
  background: #5865F2;
  color: #ffffff;
  border: none;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s;
  text-decoration: none;
  letter-spacing: 0.01em;
}
.discord-btn:hover {
  background: #4752c4;
}

/* ── Security Notice ── */
.security-notice {
  margin-top: 20px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  padding: 14px 16px;
}
.security-notice-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 700;
  color: rgba(255,255,255,0.55);
  margin-bottom: 10px;
}
.security-notice-header svg {
  flex-shrink: 0;
  color: rgba(139,92,246,0.8);
}
.security-notice-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.security-notice-list li {
  font-size: 11.5px;
  color: rgba(255,255,255,0.3);
  padding-left: 14px;
  position: relative;
  line-height: 1.55;
}
.security-notice-list li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 7px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(139,92,246,0.6);
}

/* ── Login success splash ── */
.login-splash {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #08081c;
  overflow: hidden;
}
.splash-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  pointer-events: none;
}
.splash-blob-tl {
  width: 800px; height: 800px;
  top: -320px; left: -260px;
  background: radial-gradient(circle at 40% 40%, #9333ea 0%, #db2777 55%, transparent 75%);
  opacity: 0.8;
  animation: blob-pulse 2s ease-in-out infinite alternate;
}
.splash-blob-br {
  width: 700px; height: 700px;
  bottom: -260px; right: -220px;
  background: radial-gradient(circle at 60% 60%, #7c3aed 0%, #f43f5e 55%, transparent 75%);
  opacity: 0.7;
  animation: blob-pulse 2s ease-in-out 0.4s infinite alternate;
}
@keyframes blob-pulse {
  from { transform: scale(1); }
  to   { transform: scale(1.08); }
}

.splash-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  animation: splash-rise 0.6s cubic-bezier(0.22,1,0.36,1) both;
}
@keyframes splash-rise {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}

.splash-logo-ring {
  padding: 6px;
  border-radius: 28px;
  background: linear-gradient(135deg, rgba(147,51,234,0.6), rgba(219,39,119,0.6));
  box-shadow: 0 0 0 1px rgba(255,255,255,0.1), 0 16px 48px rgba(109,40,217,0.5);
  animation: ring-pulse 1.6s ease-in-out infinite;
}
@keyframes ring-pulse {
  0%, 100% { box-shadow: 0 0 0 1px rgba(255,255,255,0.1), 0 16px 48px rgba(109,40,217,0.5); }
  50%       { box-shadow: 0 0 0 8px rgba(147,51,234,0.15), 0 16px 64px rgba(109,40,217,0.7); }
}
.splash-logo-wrap {
  width: 100px;
  height: 100px;
  border-radius: 22px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.splash-logo-wrap img { width: 100%; height: 100%; object-fit: contain; }

.splash-text { text-align: center; }
.splash-welcome {
  font-size: 14px;
  font-weight: 500;
  color: rgba(255,255,255,0.45);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 6px;
}
.splash-name {
  font-size: 28px;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.02em;
}

.splash-bar-wrap {
  width: 200px;
  height: 3px;
  background: rgba(255,255,255,0.1);
  border-radius: 99px;
  overflow: hidden;
}
.splash-bar {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #9333ea, #db2777, #f43f5e);
  animation: bar-fill 1.8s cubic-bezier(0.4,0,0.2,1) forwards;
}
@keyframes bar-fill {
  from { width: 0%; }
  to   { width: 100%; }
}

/* Splash transition */
.splash-enter-active { transition: opacity 0.35s ease; }
.splash-leave-active { transition: opacity 0.4s ease; }
.splash-enter-from, .splash-leave-to { opacity: 0; }
</style>
