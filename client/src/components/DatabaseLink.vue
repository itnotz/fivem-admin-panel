<template>
  <span v-if="!hasValue" class="dbl-empty">{{ emptyText }}</span>
  <span v-else class="dbl-wrap">
    <span
      class="dbl-val"
      :class="{ 'dbl-nav': to }"
      @click="to && navigate()"
      :title="to ? 'Open in related page' : undefined"
    >{{ displayVal }}</span>
    <span v-if="to" class="dbl-btn dbl-nav-btn" @click.stop="navigate()" title="Open">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
        <polyline points="15 3 21 3 21 9"/>
        <line x1="10" y1="14" x2="21" y2="3"/>
      </svg>
    </span>
    <span v-if="copyable" class="dbl-btn dbl-copy-btn" :class="{ 'dbl-ok': copied }" @click.stop="doCopy()" :title="copied ? 'Copied!' : 'Copy'">
      <svg v-if="!copied" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
      </svg>
      <svg v-else width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20 6 9 17 4 12"/>
      </svg>
    </span>
  </span>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps({
  value:     { type: [String, Number], default: null },
  to:        { type: String, default: null },
  params:    { type: Object, default: () => ({}) },
  copyable:  { type: Boolean, default: false },
  emptyText: { type: String, default: '—' },
  truncate:  { type: Number, default: 0 },
})

const router = useRouter()
const copied = ref(false)

const hasValue = computed(() =>
  props.value !== null && props.value !== undefined && String(props.value).trim() !== ''
)

const displayVal = computed(() => {
  const s = String(props.value)
  return props.truncate > 0 && s.length > props.truncate ? s.slice(0, props.truncate) + '…' : s
})

function navigate() {
  if (!props.to) return
  router.push({ path: props.to, query: props.params })
}

async function doCopy() {
  try {
    await navigator.clipboard.writeText(String(props.value))
    copied.value = true
    setTimeout(() => { copied.value = false }, 1800)
  } catch {}
}
</script>

<style scoped>
.dbl-empty { color: var(--text-muted); font-size: 12px; }

.dbl-wrap {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.dbl-val {
  font-size: 13px;
  color: var(--text-primary);
  line-height: 1.4;
}

.dbl-nav {
  cursor: pointer;
}

.dbl-nav:hover {
  text-decoration: underline;
  text-decoration-color: rgba(255, 255, 255, 0.25);
  text-underline-offset: 2px;
}

.dbl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 3px;
  color: var(--text-muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, color 0.12s, background 0.12s;
  flex-shrink: 0;
}

.dbl-wrap:hover .dbl-btn {
  opacity: 1;
}

.dbl-btn:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.08);
}

.dbl-ok {
  color: var(--text-secondary) !important;
  opacity: 1 !important;
}
</style>
