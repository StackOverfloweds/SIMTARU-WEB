import { onMounted, onUnmounted, ref } from 'vue'

export function useScroll(threshold = 12) {
  const isScrolled = ref(false)
  const update = () => { isScrolled.value = window.scrollY > threshold }
  onMounted(() => {
    update()
    window.addEventListener('scroll', update, { passive: true })
  })
  onUnmounted(() => window.removeEventListener('scroll', update))
  return { isScrolled }
}
