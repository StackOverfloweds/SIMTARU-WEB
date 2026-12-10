import { useAuthStore } from '@/stores/auth'
export default {
  mounted(el, binding) {
    const auth = useAuthStore()
    const allowed = Array.isArray(binding.value) ? auth.canAny(binding.value) : auth.can(binding.value)
    if (!allowed) el.remove()
  },
}
