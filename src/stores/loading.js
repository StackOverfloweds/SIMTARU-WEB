import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const useLoadingStore = defineStore('loading', () => {
  const isBooting = ref(true)
  const pendingRequests = ref(0)
  const manualLoading = ref(false)
  const isLoading = computed(() => isBooting.value || pendingRequests.value > 0 || manualLoading.value)
  const isRequestLoading = computed(() => pendingRequests.value > 0 || manualLoading.value)

  function finishBoot() { isBooting.value = false }
  function startRequest() { pendingRequests.value += 1 }
  function finishRequest() { pendingRequests.value = Math.max(0, pendingRequests.value - 1) }
  function setManualLoading(value) { manualLoading.value = Boolean(value) }

  return { isBooting, pendingRequests, manualLoading, isLoading, isRequestLoading, finishBoot, startRequest, finishRequest, setManualLoading }
})
