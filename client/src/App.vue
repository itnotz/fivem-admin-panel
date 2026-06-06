<template>
  <div>
    <template v-if="route.meta.public">
      <RouterView />
    </template>
    <template v-else>
      <div class="app-layout">
        <Sidebar />
        <div class="main-content">
          <Topbar v-if="!route.meta.hideTopbar" />
          <RouterView />
        </div>
      </div>
    </template>
  </div>
</template>
<script setup>
import { useRoute } from 'vue-router'
import Sidebar from './components/Sidebar.vue'
import Topbar from './components/Topbar.vue'
const route = useRoute()
</script>
