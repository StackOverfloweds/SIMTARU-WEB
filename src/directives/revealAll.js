const REVEAL_SELECTOR = [
  'section',
  'section h1',
  'section h2',
  'section h3',
  'section p',
  'section .grid > *',
  'section .flex > *',
  'section .hero-visual',
  'section .eyebrow',
  'section .hero-kicker',
  'section .scroll-button',
  'footer > div > *',
].join(',')

export default {
  mounted(root) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion || !('IntersectionObserver' in window)) return

    let previousY = window.scrollY
    let direction = 'down'
    let directionTick = false

    const onScroll = () => {
      if (directionTick) return
      directionTick = true
      window.requestAnimationFrame(() => {
        const currentY = window.scrollY
        if (Math.abs(currentY - previousY) >= 2) {
          direction = currentY > previousY ? 'down' : 'up'
          previousY = currentY
        }
        directionTick = false
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })

    const elements = [...new Set(root.querySelectorAll(REVEAL_SELECTOR))]
      .filter((element) => !element.closest(
        '.splash-screen, .app-navbar, [data-reveal-ignore]'
      ))

    elements.forEach((element, index) => {
      element.classList.add('scroll-reveal')
      element.style.setProperty('--reveal-order', String(index % 5))
      element.dataset.revealState = 'hidden'
    })

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const element = entry.target
        element.dataset.revealDirection = direction

        if (entry.isIntersecting) {
          element.dataset.revealState = 'visible'
          element.classList.add('is-revealed')
        } else {
          element.dataset.revealState = 'hidden'
          element.classList.remove('is-revealed')
        }
      })
    }, {
      threshold: 0.01,
      rootMargin: '-4% 0px -8% 0px',
    })

    elements.forEach((element) => observer.observe(element))

    root._scrollRevealObserver = observer
    root._scrollRevealElements = elements
    root._scrollRevealOnScroll = onScroll
  },

  unmounted(root) {
    root._scrollRevealObserver?.disconnect()
    if (root._scrollRevealOnScroll) {
      window.removeEventListener('scroll', root._scrollRevealOnScroll)
    }
    root._scrollRevealElements?.forEach((element) => {
      element.classList.remove('scroll-reveal', 'is-revealed')
      element.removeAttribute('data-reveal-state')
      element.removeAttribute('data-reveal-direction')
      element.style.removeProperty('--reveal-order')
    })
  },
}
