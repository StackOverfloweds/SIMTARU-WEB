// Menguji sumber utama label (tile vektor OpenMapTiles) dan fallback ke Overpass. Semua dengan fetch palsu.
import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' })
globalThis.window = dom.window
globalThis.document = dom.window.document
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
for (const k of ['HTMLElement', 'Element', 'Node']) globalThis[k] = dom.window[k]
globalThis.localStorage = dom.window.localStorage
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get: () => 800 })
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get: () => 600 })
globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }

const { default: L } = await import('leaflet')
const { createOsmLabelLayer } = await import('../../src/utils/webgisOsmLabels.js')
const { decodeLabelTile, tilesForBounds, lineMidpoint } = await import('../../src/utils/webgisVectorTiles.js')
const { createMapPanes, PANES } = await import('../../src/utils/webgisBasemaps.js')
const { encodeTile, sampleLayers, createTileFetch, lonToX, latToY } = await import('./helpers/makeTile.mjs')

const LAT = -0.2; const LNG = 115.7
const FAST = { debounceMs: 0, minGapMs: 0, staticUrl: null, pane: PANES.labels }
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function until(cond, ms = 2000) { const t = Date.now(); while (Date.now() - t < ms) { if (cond()) return true; await sleep(10) } return cond() }
function newMap(zoom = 15) {
  const el = document.createElement('div'); document.body.appendChild(el)
  const map = L.map(el, { center: [LAT, LNG], zoom, zoomControl: false, zoomAnimation: false, fadeAnimation: false })
  createMapPanes(map); return map
}
const names = map => [...map.getPane(PANES.labels).querySelectorAll('.simtaru-osm-label')].map(n => n.textContent)
beforeEach(() => dom.window.localStorage.clear())

test('decodeLabelTile: permukiman, jalan, sungai, danau terbaca; tanpa nama / kelas tak relevan dilewati', () => {
  const z = 14; const x = lonToX(LNG, z); const y = latToY(LAT, z)
  // pusat tile ini, agar semua titik contoh berada dalam satu tile
  const n = 2 ** z
  const cLng = ((x + 0.5) / n) * 360 - 180
  const cLat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / n))) * 180) / Math.PI
  const out = decodeLabelTile(encodeTile(sampleLayers(cLat, cLng), z, x, y), z, x, y)
  const byName = Object.fromEntries(out.map(e => [e.name, e]))
  assert.deepEqual(Object.keys(byName).sort(), ['Danau Jempang', 'Dusun Mawar', 'Jalan Gang Mawar', 'Jalan Poros Barong', 'Kampung Sendawar', 'Sungai Nyuatan'])
  assert.equal(byName['Kampung Sendawar'].kind, 'place')
  assert.equal(byName['Jalan Gang Mawar'].cls, 'residential') // kelas "minor" OpenMapTiles
  assert.equal(byName['Sungai Nyuatan'].kind, 'water')
  assert.equal(byName['Danau Jempang'].cls, 'lake')
  assert.ok(Math.abs(byName['Kampung Sendawar'].lat - cLat) < 1e-3 && Math.abs(byName['Kampung Sendawar'].lng - cLng) < 1e-3)
  assert.ok(Math.abs(byName['Jalan Poros Barong'].lng - cLng) < 2e-3, 'label jalan di tengah ruas')
})

test('tilesForBounds dan lineMidpoint', () => {
  const tiles = tilesForBounds({ south: LAT - 0.01, west: LNG - 0.01, north: LAT + 0.01, east: LNG + 0.01 }, 14)
  assert.ok(tiles.length >= 1 && tiles.length <= 9)
  assert.ok(tiles.some(t => t.x === lonToX(LNG, 14) && t.y === latToY(LAT, 14)))
  assert.equal(tilesForBounds({ south: -2, west: 113, north: 1, east: 117 }, 14, 40).length, 40)
  assert.deepEqual(lineMidpoint({ type: 'LineString', coordinates: [[0, 0], [10, 0]] }), { lng: 5, lat: 0 })
  assert.deepEqual(lineMidpoint({ type: 'MultiLineString', coordinates: [[[0, 0], [1, 0]], [[0, 0], [0, 10]]] }), { lng: 0, lat: 5 })
})

test('layer: label tampil dari tile vektor tanpa memanggil Overpass; tile tidak diunduh ulang', async () => {
  const map = newMap(15)
  const { impl, calls } = createTileFetch({ lat: LAT, lng: LNG, other: async () => { throw new Error('Overpass tidak boleh dipanggil') } })
  const layer = createOsmLabelLayer({ ...FAST, fetchImpl: impl }).addTo(map)
  assert.ok(await until(() => names(map).includes('Kampung Sendawar')))
  assert.ok(names(map).includes('Sungai Nyuatan'))
  assert.equal(calls.tileJson, 1)
  assert.ok(calls.tiles.length >= 1 && calls.tiles.every(t => t.startsWith('14/')), 'zoom peta 15 memakai tile zoom 14 (maks. data)')
  const before = calls.tiles.length
  map.fire('moveend'); await sleep(60)
  assert.equal(calls.tiles.length, before)
  assert.equal(layer.getStatus(), 'ready')
  map.removeLayer(layer)
})

test('jalan lingkungan hanya tampil pada zoom detail', async () => {
  const map = newMap(13)
  const { impl } = createTileFetch({ lat: LAT, lng: LNG })
  const layer = createOsmLabelLayer({ ...FAST, fetchImpl: impl }).addTo(map)
  assert.ok(await until(() => names(map).includes('Kampung Sendawar')))
  assert.ok(!names(map).includes('Jalan Gang Mawar'))
  map.setView([LAT, LNG], 16, { animate: false })
  assert.ok(await until(() => names(map).includes('Jalan Gang Mawar')))
  map.removeLayer(layer)
})

test('TileJSON gagal -> langsung beralih ke Overpass (log pengguna: 502 / ERR_NAME_NOT_RESOLVED)', async () => {
  const map = newMap(15)
  const warn = console.warn; console.warn = () => {}
  const used = []
  const layer = createOsmLabelLayer({ ...FAST, endpoints: ['https://op1', 'https://op2'], fetchImpl: async url => {
    used.push(String(url))
    if (String(url).includes('openfreemap')) throw new TypeError('Failed to fetch')
    return { ok: true, json: async () => ({ elements: [{ type: 'node', id: 1, lat: LAT, lon: LNG, tags: { name: 'Desa Overpass', place: 'village' } }] }) }
  } }).addTo(map)
  assert.ok(await until(() => names(map).includes('Desa Overpass')))
  console.warn = warn
  assert.ok(used.some(u => u === 'https://op1'))
  map.removeLayer(layer)
})

test('Overpass: 502 + halaman XML, domain tak ditemukan, dan "runtime error" ditangani; endpoint mati dilewati; hasil error tidak di-cache', async () => {
  const map = newMap(15)
  const calls = []
  let healthy = false
  const fetchImpl = async url => {
    calls.push(String(url))
    if (String(url).includes('openfreemap')) throw new TypeError('Failed to fetch')
    if (url === 'https://dead') throw new TypeError('ERR_NAME_NOT_RESOLVED')
    if (url === 'https://bad-gateway') return { ok: false, status: 502, json: async () => { throw new SyntaxError('Unexpected token <') } }
    if (url === 'https://html200') return { ok: true, json: async () => { throw new SyntaxError('Unexpected token <, "<?xml vers"...') } }
    if (url === 'https://timeout') return { ok: true, json: async () => ({ elements: [], remark: 'runtime error: Query timed out in "query" at line 1' }) }
    return healthy ? { ok: true, json: async () => ({ elements: [{ type: 'node', id: 1, lat: LAT, lon: LNG, tags: { name: 'Desa Sehat', place: 'village' } }] }) } : { ok: false, status: 503, json: async () => ({}) }
  }
  const warn = console.warn; console.warn = () => {}
  const layer = createOsmLabelLayer({ ...FAST, failureLimit: 99, endpoints: ['https://dead', 'https://bad-gateway', 'https://html200', 'https://timeout', 'https://ok'], fetchImpl }).addTo(map)
  assert.ok(await until(() => layer.getStatus() === 'error'))
  assert.equal(calls.filter(u => u === 'https://dead').length, 1, 'endpoint yang domainnya tak ditemukan tidak dicoba berulang')
  assert.equal(Object.keys(dom.window.localStorage).filter(k => k.startsWith('simtaru:osmlabels')).length, 0, 'hasil gagal / runtime error tidak boleh di-cache')
  healthy = true
  layer.retry()
  assert.ok(await until(() => names(map).includes('Desa Sehat')))
  console.warn = warn
  map.removeLayer(layer)
})

test('tile gagal berulang sebelum pernah berhasil -> beralih ke Overpass', async () => {
  const map = newMap(15)
  const warn = console.warn; console.warn = () => {}
  const layer = createOsmLabelLayer({ ...FAST, endpoints: ['https://op'], fetchImpl: async url => {
    const u = String(url)
    if (u.includes('openfreemap')) return { ok: true, json: async () => ({ tiles: ['https://tiles.test/planet/{z}/{x}/{y}.pbf'] }) }
    if (u.includes('tiles.test')) return { ok: false, status: 500 }
    return { ok: true, json: async () => ({ elements: [{ type: 'node', id: 1, lat: LAT, lon: LNG, tags: { name: 'Desa Cadangan', place: 'village' } }] }) }
  } }).addTo(map)
  assert.ok(await until(() => names(map).includes('Desa Cadangan')))
  console.warn = warn
  map.removeLayer(layer)
})
