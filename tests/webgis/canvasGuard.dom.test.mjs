import test from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' })
globalThis.window = dom.window
globalThis.document = dom.window.document
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
for (const k of ['HTMLElement', 'Element', 'Node']) globalThis[k] = dom.window[k]
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientWidth', { get: () => 800 })
Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { get: () => 600 })
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true } })
dom.window.HTMLCanvasElement.prototype.getContext = () => ctx

const { default: L } = await import('leaflet')
await import('../../src/utils/leafletCanvasGuard.js')

test('menghapus peta saat redraw canvas tertunda tidak melempar error', async () => {
  const errors = []
  dom.window.addEventListener('error', event => { errors.push(event.message); event.preventDefault() })
  for (let round = 0; round < 25; round += 1) {
    const el = document.createElement('div'); document.body.appendChild(el)
    const map = L.map(el, { center: [-0.2, 115.7], zoom: 12, preferCanvas: true, zoomAnimation: false })
    for (let i = 0; i < 20; i += 1) L.polygon([[-0.2 + i * 0.001, 115.7], [-0.2 + i * 0.001, 115.71], [-0.19 + i * 0.001, 115.7]]).addTo(map)
    map.setView([-0.21, 115.71], 13, { animate: false }) // memicu redraw tertunda
    map.remove() // dihapus sebelum frame animasi berikutnya
  }
  await new Promise(resolve => setTimeout(resolve, 150))
  assert.deepEqual(errors, [])
})

test('pengaman idempoten dan tidak mengubah perilaku renderer yang aktif', async () => {
  const mod = await import('../../src/utils/leafletCanvasGuard.js')
  mod.guardLeafletCanvas(); mod.guardLeafletCanvas()
  const el = document.createElement('div'); document.body.appendChild(el)
  const map = L.map(el, { center: [-0.2, 115.7], zoom: 12, preferCanvas: true })
  const calls = []
  ctx.beginPath = () => calls.push('beginPath')
  L.polygon([[-0.2, 115.7], [-0.2, 115.71], [-0.19, 115.7]]).addTo(map)
  await new Promise(resolve => setTimeout(resolve, 80))
  assert.ok(calls.length > 0, 'renderer aktif tetap menggambar')
  map.remove()
})
