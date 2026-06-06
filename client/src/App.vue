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
          <RouterView v-slot="{ Component }">
            <Transition name="page" mode="out-in">
              <component :is="Component" :key="route.path" />
            </Transition>
          </RouterView>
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

<style>
.page-enter-active { transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.22,1,0.36,1); }
.page-leave-active { transition: opacity 0.13s ease; }
.page-enter-from  { opacity: 0; transform: translateY(10px); }
.page-leave-to    { opacity: 0; }
</style>
