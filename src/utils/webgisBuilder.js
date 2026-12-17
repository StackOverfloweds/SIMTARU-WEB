// Pembangunan layer bertahap agar main thread tidak freeze saat ribuan feature ditambahkan.

export const nextTask = () => new Promise(resolve => setTimeout(resolve, 0))

/**
 * Menambahkan item sedikit demi sedikit dengan anggaran waktu per slice.
 * - Dapat dijeda (shouldContinue mengembalikan false) lalu dilanjutkan tanpa duplikasi.
 * - Pemanggilan run() berulang saat masih berjalan memakai promise yang sama.
 * - Item yang gagal dilewati dan dilaporkan lewat onError, tidak menghentikan layer.
 */
export function createIncrementalBuilder({
  items,
  addItem,
  shouldContinue = () => true,
  onError = () => {},
  budgetMs = 10,
  yieldFn = nextTask,
  now = () => performance.now(),
}) {
  let next = 0
  let running = null
  const total = items.length

  async function pump() {
    while (next < total) {
      if (!shouldContinue()) return
      const startedAt = now()
      while (next < total && now() - startedAt < budgetMs) {
        const item = items[next]
        next += 1
        try { addItem(item) } catch (error) { onError(error, item) }
      }
      if (next < total) await yieldFn()
    }
  }

  return {
    get done() { return next >= total },
    get progress() { return total ? next / total : 1 },
    run() {
      if (next >= total) return Promise.resolve()
      if (!running) running = pump().finally(() => { running = null })
      return running
    },
  }
}

/** Menjalankan worker(item) dengan batas konkurensi (mis. 3 request GeoJSON sekaligus). */
export async function runWithLimit(items, limit, worker) {
  const queue = [...items]
  const runners = Array.from({ length: Math.min(Math.max(limit, 1), queue.length) }, async () => {
    while (queue.length) await worker(queue.shift())
  })
  await Promise.all(runners)
}
