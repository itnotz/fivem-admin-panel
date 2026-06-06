<template>
  <div>
    <div class="page-header"><h2>Dashboard</h2><p>Server overview and statistics</p></div>
    <div class="page-body">
      <div v-if="loading" class="loading"><div class="spinner" /> Loading...</div>
      <template v-else>
        <div class="stat-grid">
          <div class="stat-card"><div class="label">Total Players</div><div class="value" style="color:var(--accent)">{{ stats.total_players?.toLocaleString() }}</div><div class="sub">registered characters</div></div>
          <div class="stat-card"><div class="label">Owned Vehicles</div><div class="value" style="color:var(--green)">{{ stats.total_vehicles?.toLocaleString() }}</div><div class="sub">across all players</div></div>
        </div>
      </template>
    </div>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
const stats = ref({}); const loading = ref(true)
onMounted(async () => { const { data } = await axios.get('/api/stats'); stats.value = data; loading.value = false })
</script>
