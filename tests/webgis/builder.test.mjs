import test from 'node:test'
import assert from 'node:assert/strict'
import { createIncrementalBuilder, runWithLimit } from '../../src/utils/webgisBuilder.js'

// Jam palsu: setiap pembacaan menambah 5 ms, anggaran 10 ms -> ~2 item per slice.
function fakeClock() { let t = 0; return () => { t += 5; return t } }

test('semua item ditambahkan tepat satu kali dan thread diberi kesempatan (yield)', async () => {
  const added = []
  let yields = 0
  const builder = createIncrementalBuilder({
    items: Array.from({ length: 20 }, (_, i) => i),
    addItem: item => added.push(item),
    budgetMs: 10, now: fakeClock(), yieldFn: async () => { yields += 1 },
  })
  await builder.run()
  assert.deepEqual(added, Array.from({ length: 20 }, (_, i) => i))
  assert.ok(builder.done)
  assert.equal(builder.progress, 1)
  assert.ok(yields >= 5, `harus yield beberapa kali, yield=${yields}`)
})

test('dapat dijeda lalu dilanjutkan tanpa duplikasi', async () => {
  const added = []
  let allowed = true
  let yields = 0
  const builder = createIncrementalBuilder({
    items: Array.from({ length: 30 }, (_, i) => i),
    addItem: item => added.push(item),
    shouldContinue: () => allowed,
    budgetMs: 10, now: fakeClock(),
    yieldFn: async () => { yields += 1; if (yields === 3) allowed = false },
  })
  await builder.run()
  assert.ok(!builder.done)
  const pausedAt = added.length
  assert.ok(pausedAt > 0 && pausedAt < 30)
  allowed = true
  await builder.run()
  assert.equal(added.length, 30)
  assert.equal(new Set(added).size, 30)
  assert.ok(builder.done)
})

test('run() ganda saat masih berjalan memakai promise yang sama (tidak ada pembangunan ganda)', async () => {
  const added = []
  const builder = createIncrementalBuilder({
    items: [1, 2, 3, 4, 5, 6], addItem: item => added.push(item),
    budgetMs: 10, now: fakeClock(), yieldFn: async () => {},
  })
  const a = builder.run()
  const b = builder.run()
  assert.equal(a, b)
  await Promise.all([a, b])
  assert.deepEqual(added, [1, 2, 3, 4, 5, 6])
})

test('item yang gagal dilewati dan dilaporkan, layer tetap selesai', async () => {
  const added = []
  const errors = []
  const builder = createIncrementalBuilder({
    items: [1, 2, 3, 4], addItem: item => { if (item === 2) throw new Error('geometri rusak'); added.push(item) },
    onError: (error, item) => errors.push(item), yieldFn: async () => {},
  })
  await builder.run()
  assert.deepEqual(added, [1, 3, 4])
  assert.deepEqual(errors, [2])
  assert.ok(builder.done)
})

test('daftar kosong langsung selesai', async () => {
  const builder = createIncrementalBuilder({ items: [], addItem: () => { throw new Error('tidak boleh dipanggil') } })
  await builder.run()
  assert.ok(builder.done)
  assert.equal(builder.progress, 1)
})

test('runWithLimit membatasi konkurensi dan memproses semua item', async () => {
  let active = 0
  let maxActive = 0
  const seen = []
  await runWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async item => {
    active += 1; maxActive = Math.max(maxActive, active)
    await new Promise(resolve => setTimeout(resolve, 5))
    seen.push(item); active -= 1
  })
  assert.equal(maxActive, 3)
  assert.deepEqual(seen.sort(), [1, 2, 3, 4, 5, 6, 7])
})
