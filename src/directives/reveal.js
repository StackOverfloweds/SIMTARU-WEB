export default {
  mounted(el, binding) {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      el.classList.add('reveal-visible')
      return
    }

    el.classList.add('reveal-hidden')
    const options = {
      threshold: 0.12,
      rootMargin: '0px 0px -36px 0px',
      ...binding.value,
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        el.classList.add('reveal-visible')
        el.classList.remove('reveal-hidden')
      } else {
        el.classList.remove('reveal-visible')
        el.classList.add('reveal-hidden')
      }
    }, options)

    observer.observe(el)
    el._revealObserver = observer
  },

  unmounted(el) {
    el._revealObserver?.disconnect()
  },
}
