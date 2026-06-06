<template>
  <div class="topbar">
    <div class="topbar-server">
      <span class="topbar-dot" />
      <span class="topbar-name">Apollo Networks</span>
      <span class="topbar-sep">•</span>
      <span class="topbar-sub">FiveM Server</span>
    </div>
    <div class="topbar-right">
      <button class="topbar-btn" title="Refresh" @click="$router.go(0)">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
      </button>
      <div class="topbar-clock">{{ clock }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
const clock = ref('')
let timer = null
function tick() {
  const now = new Date()
  clock.value = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
    + ' ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true })
}
onMounted(() => { tick(); timer = setInterval(tick, 10000) })
onUnmounted(() => clearInterval(timer))
</script>
