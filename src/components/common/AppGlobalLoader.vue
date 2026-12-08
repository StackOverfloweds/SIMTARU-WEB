<script setup>
import { storeToRefs } from 'pinia'
import { useLoadingStore } from '@/stores/loading'
import AppLoader from './AppLoader.vue'
const { isRequestLoading } = storeToRefs(useLoadingStore())
</script>
<template>
  <Transition name="global-loading">
    <div v-if="isRequestLoading" class="global-loading-overlay">
      <AppLoader label="Sedang memproses permintaan..." />
    </div>
  </Transition>
</template>
<style scoped>
.global-loading-overlay { position:fixed; inset:0; z-index:1500; display:grid; place-items:center; background:rgba(16,38,75,.24); backdrop-filter:blur(3px); }
.global-loading-overlay :deep(.app-loader) { min-width:230px; border:1px solid rgba(255,255,255,.8); border-radius:18px; background:#fff; box-shadow:var(--shadow-lg); }
.global-loading-enter-active,.global-loading-leave-active { transition:opacity 180ms ease; }
.global-loading-enter-from,.global-loading-leave-to { opacity:0; }
</style>
