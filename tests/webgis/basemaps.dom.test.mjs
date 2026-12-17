// Menguji pengkabelan pane/basemap Leaflet di jsdom. jsdom tidak punya canvas/jaringan,
// jadi ini memeriksa STRUKTUR (urutan pane, pane tile, pointer-events), bukan tampilan visual.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><div id="map" style="width:800px;height:600px"></div>', { pretendToBeVisual: true })
globalThis.window = dom.window
globalThis.document = dom.window.document
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
globalThis.HTMLElement = dom.window.HTMLElement
globalThis.Element = dom.window.Element
globalThis.Node = dom.window.Node
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get: () => 800 })
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get: () => 600 })
dom.window.SVGElement.prototype.createSVGRect = () => ({})

console.warn = () => {} // peringatan fallback label tidak relevan di uji ini
globalThis.fetch = async url => (String(url).includes('openfreemap') ? { ok: false, status: 503 } : { ok: true, json: async () => ({ elements: [] }) })
const { default: L } = await import('leaflet')
const { PANES, BASEMAPS, DEFAULT_BASEMAP, createMapPanes, mountBasemap, unmountBasemap, setLabelsVisible, basemapHasSeparateLabels } =
  await import('../../src/utils/webgisBasemaps.js')

function newMap() {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const map = L.map(el, { center: [-0.49, 115.76], zoom: 11, zoomControl: false, zoomAnimation: false, fadeAnimation: false })
  createMapPanes(map)
  return map
}
const z = (map, name) => Number(map.getPane(name).style.zIndex)

test('urutan pane: basemap < tematik < pengukuran < label', () => {
  const map = newMap()
  assert.ok(z(map, PANES.base) < z(map, PANES.thematic))
  assert.ok(z(map, PANES.thematic) < z(map, PANES.measure))
  assert.ok(z(map, PANES.measure) < z(map, PANES.labels))
  // z-index pane bawaan Leaflet ada di leaflet.css (tidak dimuat jsdom), jadi dibaca dari file CSS-nya.
  const css = readFileSync(new URL('../../node_modules/leaflet/dist/leaflet.css', import.meta.url), 'utf8')
  const defaultZ = name => Number(new RegExp(`\\.leaflet-${name}-pane\\s*\\{\\s*z-index:\\s*(\\d+)`).exec(css)[1])
  assert.equal(defaultZ('overlay'), 400)
  assert.ok(z(map, PANES.labels) < defaultZ('marker'), 'label harus di bawah marker/tooltip/popup bawaan Leaflet')
  assert.ok(z(map, PANES.labels) < defaultZ('popup'))
  assert.ok(z(map, PANES.base) <= defaultZ('tile'))
})

test('pane label dan basemap tidak menerima pointer; pane tematik menerima', () => {
  const map = newMap()
  assert.equal(map.getPane(PANES.labels).style.pointerEvents, 'none')
  assert.equal(map.getPane(PANES.base).style.pointerEvents, 'none')
  assert.notEqual(map.getPane(PANES.thematic).style.pointerEvents, 'none')
})

test('basemap masuk pane basemap dan label masuk pane label', () => {
  const map = newMap()
  const mounted = mountBasemap(map, 'imagery')
  assert.equal(mounted.labels.length, 2)
  assert.ok(map.getPane(PANES.base).querySelector('.leaflet-layer'))
  assert.equal(map.getPane(PANES.labels).querySelectorAll('.leaflet-layer').length, 2)
  assert.equal(mounted.base.options.pane, PANES.base)
  mounted.labels.forEach(layer => assert.equal(layer.options.pane, PANES.labels))
})

test('mode OSM tidak punya layer label terpisah; mode lain punya (tile Esri + label OSM)', () => {
  assert.equal(basemapHasSeparateLabels('osm'), false)
  assert.equal(basemapHasSeparateLabels('streets'), true)
  assert.equal(basemapHasSeparateLabels('imagery'), true)
  const map = newMap()
  const osm = mountBasemap(map, 'osm')
  assert.equal(osm.labels.length, 0)
  assert.equal(osm.osmLabels, null)
  const streets = mountBasemap(map, 'streets')
  assert.ok(streets.osmLabels, 'Peta Dasar memakai label OSM untuk nama permukiman dan jalan')
  assert.equal(streets.labels[0].options.maxZoom, 11, 'label Esri hanya untuk zoom ikhtisar')
  assert.equal(streets.osmLabels.options.pane, PANES.labels)
})

test('mode tidak dikenal jatuh ke basemap default', () => {
  const map = newMap()
  const mounted = mountBasemap(map, 'tidak-ada')
  assert.equal(mounted.spec.id, DEFAULT_BASEMAP)
})

test('mengganti basemap tidak melepas layer tematik; menyembunyikan label hanya menyembunyikan pane label', () => {
  const map = newMap()
  const thematic = L.geoJSON({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[115.7, -0.5], [115.8, -0.5], [115.8, -0.4], [115.7, -0.5]]] } }] }, { pane: PANES.thematic, renderer: L.svg({ pane: PANES.thematic }) }).addTo(map)
  let mounted = mountBasemap(map, 'streets')
  for (const id of ['imagery', 'osm', 'streets']) {
    unmountBasemap(map, mounted)
    mounted = mountBasemap(map, id)
    assert.ok(map.hasLayer(thematic), `layer tematik harus tetap ada setelah pindah ke ${id}`)
  }
  assert.ok(map.getPane(PANES.thematic).querySelector('path'), 'polygon tergambar di pane tematik')
  setLabelsVisible(map, false)
  assert.equal(map.getPane(PANES.labels).style.display, 'none')
  assert.notEqual(map.getPane(PANES.thematic).style.display, 'none')
  setLabelsVisible(map, true)
  assert.equal(map.getPane(PANES.labels).style.display, '')
})

test('konfigurasi tile: tanpa API key/token, ada {z}{x}{y}, tanpa subdomain {s}', () => {
  for (const spec of Object.values(BASEMAPS)) {
    for (const tile of [spec.base, ...spec.labels]) {
      assert.match(tile.url, /^https:\/\//)
      for (const token of ['{z}', '{x}', '{y}']) assert.ok(tile.url.includes(token), `${tile.url} harus memuat ${token}`)
      assert.ok(!/key|token|apikey|access_token|\{s\}/i.test(tile.url), `${tile.url} tidak boleh memakai API key atau subdomain`)
      assert.ok(tile.maxNativeZoom >= 14 && tile.maxNativeZoom <= 19)
    }
  }
})
