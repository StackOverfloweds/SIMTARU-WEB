<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useLoadingStore } from '@/stores/loading'
import AppLoader from './AppLoader.vue'

const loadingStore = useLoadingStore()
const { isRequestLoading, pendingRequests } = storeToRefs(loadingStore)
const visible = ref(false)
let showTimer

watch(isRequestLoading, (loading) => {
  window.clearTimeout(showTimer)
  if (loading) {
    // Hindari overlay berkedip untuk request yang selesai sangat cepat.
    showTimer = window.setTimeout(() => { visible.value = true }, 180)
  } else {
    visible.value = false
  }
}, { immediate: true })

onUnmounted(() => window.clearTimeout(showTimer))
</script>

<template>
  <Transition name="global-loading">
    <div v-if="visible" class="global-loading-overlay" role="status" aria-live="polite">
      <AppLoader
        :label="pendingRequests > 1
          ? `Memproses ${pendingRequests} permintaan...`
          : 'Mengambil data dari server...'"
      />
    </div>
  </Transition>
</template>

<style scoped>
.global-loading-overlay {
  position: fixed;
  inset: 0;
  z-index: 1500;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(16, 38, 75, .28);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.global-loading-overlay :deep(.app-loader) {
  width: min(100%, 310px);
  min-width: 230px;
  border: 1px solid rgba(255,255,255,.85);
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 22px 70px rgba(9, 26, 55, .2);
}
.global-loading-enter-active, .global-loading-leave-active { transition: opacity 180ms ease; }
.global-loading-enter-from, .global-loading-leave-to { opacity: 0; }
</style>
