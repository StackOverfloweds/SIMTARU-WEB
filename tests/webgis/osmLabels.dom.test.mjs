// Menguji lapisan label OSM (nama permukiman/jalan/sungai) dengan fetch yang di-mock. Tanpa jaringan.
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' })
globalThis.window = dom.window
globalThis.document = dom.window.document
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
for (const k of ['HTMLElement', 'Element', 'Node']) globalThis[k] = dom.window[k]
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get: () => 800 })
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get: () => 600 })
globalThis.fetch = async () => { throw new Error('jaringan tidak tersedia di uji') }
globalThis.localStorage = dom.window.localStorage

const { default: L } = await import('leaflet')
const labels = await import('../../src/utils/webgisOsmLabels.js')
const { createMapPanes, PANES } = await import('../../src/utils/webgisBasemaps.js')
const { classifyTags, buildQuery, cellsForBounds, fetchPlan, normalizeElements, selectLabels, escapeHtml, createOsmLabelLayer, toCompact, fromCompact } = labels
const FAST = { debounceMs: 0, minGapMs: 0, staticUrl: null, vectorTiles: false } // jalur Overpass; tile vektor diuji terpisah

beforeEach(() => dom.window.localStorage.clear())
const CENTER = [-0.2, 115.7]
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function until(cond, ms = 1500) { const t = Date.now(); while (Date.now() - t < ms) { if (cond()) return true; await sleep(10) } return cond() }
function newMap(zoom = 15) {
  const el = document.createElement('div'); document.body.appendChild(el)
  const map = L.map(el, { center: CENTER, zoom, zoomControl: false, zoomAnimation: false, fadeAnimation: false })
  createMapPanes(map); return map
}
const el = (type, id, lat, lon, tags) => ({ type, id, lat, lon, tags })
const way = (id, lat, lon, tags) => ({ type: 'way', id, center: { lat, lon }, tags })
const okResponse = elements => async () => ({ ok: true, json: async () => ({ elements }) })

test('classifyTags: permukiman, jalan, sungai; tanpa nama atau tag lain diabaikan', () => {
  assert.equal(classifyTags({ name: 'Barong Tongkok', place: 'village' }).kind, 'place')
  assert.equal(classifyTags({ name: 'Dusun A', place: 'hamlet' }).kind, 'place')
  assert.equal(classifyTags({ name: 'Jl. Sendawar', highway: 'residential' }).kind, 'road')
  assert.equal(classifyTags({ name: 'Sungai Mahakam', waterway: 'river' }).kind, 'water')
  assert.equal(classifyTags({ name: 'Danau Jempang', natural: 'water' }).kind, 'water')
  assert.equal(classifyTags({ name: 'Perumahan X', landuse: 'residential' }).kind, 'place')
  assert.equal(classifyTags({ place: 'village' }), null)
  assert.equal(classifyTags({ name: 'Toko', shop: 'convenience' }), null)
  assert.equal(classifyTags({ name: 'Jalan setapak', highway: 'footway' }), null)
})

test('fetchPlan menaikkan detail seiring zoom', () => {
  assert.deepEqual(fetchPlan(10), [])
  assert.deepEqual(fetchPlan(11).map(p => p.kind), ['places'])
  assert.deepEqual(fetchPlan(12).map(p => p.kind), ['places', 'water'])
  assert.deepEqual(fetchPlan(14).map(p => p.kind), ['places', 'water', 'roadsMajor'])
  assert.deepEqual(fetchPlan(16).map(p => p.kind), ['places', 'water', 'roadsAll'])
})

test('cellsForBounds menutup seluruh area dan membatasi jumlah sel', () => {
  const cells = cellsForBounds({ south: -0.21, west: 115.69, north: -0.19, east: 115.71 }, 0.05)
  assert.ok(cells.length >= 1)
  assert.ok(cells.some(c => c.j * 0.05 <= -0.2 && (c.j + 1) * 0.05 >= -0.2))
  assert.equal(cellsForBounds({ south: -3, west: 113, north: 1, east: 118 }, 0.05, 30).length, 30)
  assert.deepEqual(fetchPlan(12).map(p => p.cell), [0.5, 0.5], 'sel besar: sedikit permintaan')
})

test('buildQuery: urutan bbox s,w,n,e dan kelas yang benar', () => {
  const q = buildQuery('places', { i: 578, j: -1, size: 0.2 })
  assert.ok(q.includes('(-0.2,115.6,0,115.8)'))
  assert.ok(q.includes('village') && q.includes('hamlet') && q.includes('out tags center'))
  assert.ok(buildQuery('roadsMajor', { i: 1, j: 1, size: 0.05 }).includes('primary'))
  assert.ok(!buildQuery('roadsMajor', { i: 1, j: 1, size: 0.05 }).includes('residential'))
  assert.ok(buildQuery('roadsAll', { i: 1, j: 1, size: 0.05 }).includes('residential'))
})

test('normalizeElements: node dan way (center), data rusak dilewati', () => {
  const out = normalizeElements([
    el('node', 1, -0.2, 115.7, { name: 'Desa A', place: 'village' }),
    way(2, -0.21, 115.71, { name: 'Jl. B', highway: 'tertiary' }),
    way(3, NaN, 115.71, { name: 'Rusak', highway: 'tertiary' }),
    el('node', 4, -0.2, 115.7, { place: 'village' }),
  ])
  assert.deepEqual(out.map(o => o.name), ['Desa A', 'Jl. B'])
  assert.equal(out[1].lat, -0.21)
})

test('selectLabels: prioritas permukiman, tanpa tumpang tindih, nama jalan sama tidak diulang berdekatan', () => {
  const mk = (key, name, rank, kind, x, y) => ({ key, name, rank, kind, size: 12, x, y })
  const project = e => ({ x: e.x, y: e.y })
  const chosen = selectLabels([
    mk('r1', 'Jl. Utama', 6, 'road', 100, 100),
    mk('p1', 'Desa Makmur', 3, 'place', 105, 102), // menimpa jalan -> desa menang
    mk('r2', 'Jl. Utama', 6, 'road', 400, 100), // nama sama, 300 px -> boleh
    mk('r3', 'Jl. Utama', 6, 'road', 500, 100), // nama sama, 100 px dari r2 -> dibuang
    mk('x', 'Di luar', 1, 'place', 5000, 5000),
  ], { project, width: 800, height: 600 })
  assert.deepEqual(chosen.map(c => c.entry.key).sort(), ['p1', 'r2'])
  assert.equal(selectLabels(Array.from({ length: 50 }, (_, i) => mk(`k${i}`, `N${i}`, 3, 'place', i * 90 % 700, Math.floor(i / 8) * 40)), { project, width: 800, height: 600, max: 5 }).length, 5)
})

test('escapeHtml menetralkan markup', () => {
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>"\''), '&lt;img src=x onerror=alert(1)&gt;&quot;&#39;')
})

test('layer di peta: label tampil di pane label, non-interaktif, di-cache, dan teks OSM tidak dieksekusi', async () => {
  const map = newMap(15)
  let calls = 0
  const data = [
    el('node', 1, -0.2, 115.7, { name: 'Desa Sendawar', place: 'village' }),
    way(2, -0.203, 115.7, { name: 'Jl. Merdeka', highway: 'residential' }),
    el('node', 3, -0.197, 115.7, { name: '<img src=x onerror="window.pwned=1">', place: 'hamlet' }),
  ]
  const layer = createOsmLabelLayer({ ...FAST, pane: PANES.labels, theme: 'light', fetchImpl: async (...a) => { calls += 1; return okResponse(data)(...a) } })
  layer.addTo(map)
  assert.ok(await until(() => map.getPane(PANES.labels).querySelectorAll('.simtaru-osm-label').length >= 3))
  const texts = [...map.getPane(PANES.labels).querySelectorAll('.simtaru-osm-label')].map(n => n.textContent)
  assert.ok(texts.includes('Desa Sendawar'))
  assert.ok(texts.includes('Jl. Merdeka'))
  assert.ok(texts.includes('<img src=x onerror="window.pwned=1">'), 'nama berisi markup ditampilkan sebagai teks biasa')
  assert.equal(map.getPane(PANES.labels).querySelectorAll('img').length, 0, 'markup dari OSM tidak boleh menjadi elemen')
  assert.equal(globalThis.window.pwned, undefined)
  assert.ok(![...map.getPane(PANES.labels).querySelectorAll('.simtaru-osm-label')].some(n => n.classList.contains('leaflet-interactive')))

  const callsAfterLoad = calls
  map.panBy([5, 5], { animate: false }); map.fire('moveend')
  await sleep(60)
  assert.equal(calls, callsAfterLoad, 'area yang sama tidak diunduh ulang')

  map.removeLayer(layer)
  assert.equal(map.getPane(PANES.labels).querySelectorAll('.simtaru-osm-label').length, 0)
})

test('label muncul sesuai zoom: jalan lingkungan baru tampil di zoom detail', async () => {
  const map = newMap(13)
  const data = [
    el('node', 1, -0.2, 115.7, { name: 'Desa Sendawar', place: 'village' }),
    way(2, -0.003 - 0.2, 115.7, { name: 'Jl. Gang Mawar', highway: 'residential' }),
  ]
  const layer = createOsmLabelLayer({ ...FAST, pane: PANES.labels, fetchImpl: okResponse(data) }).addTo(map)
  const names = () => [...map.getPane(PANES.labels).querySelectorAll('.simtaru-osm-label')].map(n => n.textContent)
  assert.ok(await until(() => names().includes('Desa Sendawar')))
  assert.ok(!names().includes('Jl. Gang Mawar'))
  map.setView(CENTER, 16, { animate: false })
  assert.ok(await until(() => names().includes('Jl. Gang Mawar')))
  map.removeLayer(layer)
})

test('failover ke endpoint cadangan; semua gagal -> event "unavailable" sekali', async () => {
  const map = newMap(15)
  const used = []
  const flaky = async url => { used.push(url); if (url === 'https://a') throw new Error('down'); return okResponse([el('node', 1, -0.2, 115.7, { name: 'Desa B', place: 'village' })])() }
  const ok = createOsmLabelLayer({ ...FAST, pane: PANES.labels, endpoints: ['https://a', 'https://b'], fetchImpl: flaky }).addTo(map)
  assert.ok(await until(() => map.getPane(PANES.labels).textContent.includes('Desa B')))
  assert.ok(used.includes('https://a') && used.includes('https://b'))
  map.removeLayer(ok)

  dom.window.localStorage.clear() // separuh pertama sudah menyimpan sel ke cache
  const map2 = newMap(15)
  let unavailable = 0
  const bad = createOsmLabelLayer({ ...FAST, pane: PANES.labels, failureLimit: 2, endpoints: ['https://a'], fetchImpl: async () => { throw new Error('down') } })
  bad.on('unavailable', () => { unavailable += 1 })
  const warn = console.warn; console.warn = () => {}
  bad.addTo(map2)
  assert.ok(await until(() => unavailable >= 1))
  await sleep(50)
  console.warn = warn
  assert.equal(unavailable, 1)
  map2.removeLayer(bad)
})

test('format ringkas: bolak-balik tanpa kehilangan data; baris rusak ditolak', () => {
  const [entry] = normalizeElements([el('node', 1, -0.2, 115.7, { name: 'Desa A', place: 'village' })])
  const back = fromCompact(toCompact(entry))
  assert.equal(back.name, 'Desa A'); assert.equal(back.kind, 'place'); assert.equal(back.min, 11)
  assert.equal(fromCompact(['x']), null)
  assert.equal(fromCompact([0, 0, 'N', 'z', 'village']), null)
})

test('file statis: label langsung tampil dan Overpass tidak dipanggil di area yang tercakup', async () => {
  const map = newMap(15)
  let overpass = 0
  const staticData = { version: 1, bbox: [-1.7, 113.6, 0.8, 116.8], items: [
    toCompact(normalizeElements([el('node', 1, -0.2, 115.7, { name: 'Kampung Statis', place: 'village' })])[0]),
    toCompact(normalizeElements([way(2, -0.203, 115.7, { name: 'Jl. Statis', highway: 'residential' })])[0]),
  ] }
  const layer = createOsmLabelLayer({ ...FAST, staticUrl: '/data/x.json', pane: PANES.labels, fetchImpl: async url => {
    if (url === '/data/x.json') return { ok: true, json: async () => staticData }
    overpass += 1; return okResponse([])()
  } }).addTo(map)
  assert.ok(await until(() => map.getPane(PANES.labels).textContent.includes('Kampung Statis')))
  assert.ok(map.getPane(PANES.labels).textContent.includes('Jl. Statis'))
  await sleep(80)
  assert.equal(overpass, 0)
  map.removeLayer(layer)
})

test('file statis tidak ada / berupa HTML (fallback SPA): diabaikan, Overpass dipakai', async () => {
  const map = newMap(15)
  const layer = createOsmLabelLayer({ ...FAST, staticUrl: '/data/x.json', pane: PANES.labels, fetchImpl: async url => (
    url === '/data/x.json' ? { ok: true, json: async () => { throw new SyntaxError('Unexpected token <') } }
      : okResponse([el('node', 1, -0.2, 115.7, { name: 'Desa Overpass', place: 'village' })])()) }).addTo(map)
  assert.ok(await until(() => map.getPane(PANES.labels).textContent.includes('Desa Overpass')))
  map.removeLayer(layer)
})

test('cache browser: instance baru memakai cache tanpa memanggil Overpass', async () => {
  dom.window.localStorage.clear()
  const data = [el('node', 1, -0.2, 115.7, { name: 'Desa Cache', place: 'village' })]
  const first = newMap(15)
  const a = createOsmLabelLayer({ ...FAST, pane: PANES.labels, fetchImpl: okResponse(data) }).addTo(first)
  assert.ok(await until(() => first.getPane(PANES.labels).textContent.includes('Desa Cache')))
  first.removeLayer(a)
  assert.ok(Object.keys(dom.window.localStorage).some(k => k.startsWith('simtaru:osmlabels:v2:')))

  let calls = 0
  const second = newMap(15)
  const b = createOsmLabelLayer({ ...FAST, pane: PANES.labels, fetchImpl: async () => { calls += 1; throw new Error('tidak boleh') } }).addTo(second)
  assert.ok(await until(() => second.getPane(PANES.labels).textContent.includes('Desa Cache')))
  assert.equal(calls, 0)
  second.removeLayer(b)
})

test('status: loading -> ready; gagal -> error; retry() memulihkan', async () => {
  dom.window.localStorage.clear()
  const map = newMap(15)
  let healthy = false
  const statuses = []
  const layer = createOsmLabelLayer({ ...FAST, pane: PANES.labels, failureLimit: 99, endpoints: ['https://a'], fetchImpl: async () => {
    if (!healthy) throw new Error('down')
    return okResponse([el('node', 1, -0.2, 115.7, { name: 'Desa Pulih', place: 'village' })])()
  } })
  layer.on('status', e => statuses.push(e.status))
  layer.addTo(map)
  assert.ok(await until(() => layer.getStatus() === 'error'), `status akhir: ${layer.getStatus()}`)
  assert.ok(statuses.includes('loading'))
  healthy = true
  layer.retry()
  assert.ok(await until(() => layer.getStatus() === 'ready'))
  assert.ok(await until(() => map.getPane(PANES.labels).textContent.includes('Desa Pulih')))
  map.removeLayer(layer)
})


test('URL label statis default nonaktif; tidak meminta file yang belum tersedia', async () => {
  assert.equal(labels.DEFAULT_STATIC_LABELS_URL, null)
})
