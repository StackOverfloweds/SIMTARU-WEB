// Uji integrasi WebGIS publik: komponen asli + Leaflet asli di jsdom, API di-mock.
// Catatan: jsdom tidak merender piksel; canvas diganti stub. Yang diuji adalah perilaku
// (cache, layer di pane yang benar, basemap, identify, pengukuran), bukan tampilan visual.
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createTileFetch } from './helpers/makeTile.mjs'

const hits = { datasets: 0, plans: 0, layers: 0, features: [], fields: 0 }
const square = (x, y) => [[[x, y], [x + 0.01, y], [x + 0.01, y + 0.01], [x, y + 0.01], [x, y]]]
const collection = (n, offset) => ({
  type: 'FeatureCollection',
  features: Array.from({ length: n }, (_, i) => ({
    type: 'Feature', id: `${offset}-${i}`,
    properties: { NAMOBJ: `Objek ${offset}-${i}`, NAMZON: i % 2 ? 'Zona A' : 'Zona B' },
    geometry: { type: 'Polygon', coordinates: square(115.7 + i * 0.012, -0.5 + offset * 0.02) },
  })),
})
const ok = data => ({ data: { data } })

vi.mock('../../src/services/simtaru', () => ({
  simtaruApi: {
    gis: {
      publicDatasets: async () => { hits.datasets += 1; return ok([{ id: 1, name: 'Dataset RDTR' }, { id: 2, name: 'Dataset RTRW' }]) },
      publicPlans: async () => {
        hits.plans += 1
        return ok([
          { id: 10, name: 'RDTR Pola Ruang', plan_type: 'rdtr', category: 'Pola Ruang', layer: { id: 100, name: 'Pola Ruang' } },
          { id: 11, name: 'RDTR Jaringan Jalan', plan_type: 'rdtr', category: 'Struktur Ruang', layer: { id: 101, name: 'Jaringan Jalan' } },
        ])
      },
      publicLayers: async (datasetId) => {
        hits.layers += 1
        return datasetId === 1 ? ok([
          { id: 100, name: 'Pola Ruang', defaultStyle: { style_config: { attributeCandidates: ['NAMZON'], rulesByAttribute: { NAMZON: { 'ZONA A': '#2e8b57', 'ZONA B': '#c0392b' } } } } },
          { id: 101, name: 'Jaringan Jalan', defaultStyle: { style_config: { color: '#1f4e9c' } } },
        ]) : ok([])
      },
      publicFeaturesGeoJson: async (layerId) => {
        hits.features.push(String(layerId))
        await new Promise(resolve => setTimeout(resolve, 15))
        return { data: collection(layerId === 100 ? 120 : 40, layerId === 100 ? 0 : 5) }
      },
      publicLayerFields: async () => { hits.fields += 1; return ok([{ name: 'NAMOBJ', alias: 'Nama Objek' }]) },
    },
  },
}))

const ctxStub = new Proxy({}, { get: (target, key) => (key in target ? target[key] : () => ({ width: 0 })), set: (target, key, value) => { target[key] = value; return true } })

// Layanan label OSM (Overpass) di-mock; elemen ditaruh relatif terhadap pusat peta aktif.
let osmFeed = () => []
let osmFail = false
let vtImpl = null // fetch palsu tile vektor (OpenFreeMap); null = layanan tidak terjangkau
beforeAll(() => {
  globalThis.fetch = async (url, init) => {
    const u = String(url)
    if (vtImpl && (u.includes('openfreemap') || u.includes('tiles.test'))) return vtImpl(u, init)
    if (u.includes('/data/osm-labels')) return { ok: false, status: 404 } // file label statis belum dibuat
    if (u.includes('openfreemap')) return { ok: false, status: 503 }
    if (osmFail) throw new Error('jaringan putus')
    return { ok: true, json: async () => ({ elements: osmFeed() }) }
  }
  HTMLCanvasElement.prototype.getContext = () => ctxStub
  globalThis.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} }
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 900 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 600 })
})

let wrapper
let errorSpy
const PANE = { base: 'simtaruBase', thematic: 'simtaruThematic', measure: 'simtaruMeasure', labels: 'simtaruLabels' }

async function openMap(type = 'rdtr') {
  const { default: WebGIS } = await import('../../src/pages/WebGIS.vue')
  wrapper = mount(WebGIS, { attachTo: document.body })
  await flushPromises()
  const button = wrapper.findAll('.webgis-plan-type-options button')[type === 'rdtr' ? 1 : 0]
  await button.trigger('click')
  await flushPromises()
  return wrapper.vm.map
}
const thematicChildren = map => { const out = []; map.eachLayer(l => { if (l.feature && l.options.pane === PANE.thematic) out.push(l) }); return out }
const planCheckbox = index => wrapper.findAll('.webgis-plan-item input')[index]
async function toggle(index) { await planCheckbox(index).trigger('change'); await flushPromises() }
const settle = () => vi.waitFor(() => expect(wrapper.vm.loadingLayerIds.length).toBe(0), { timeout: 4000 })

beforeEach(() => {
  localStorage.clear() // cache label OSM tidak boleh bocor antar-uji
  osmFail = false
  vtImpl = null
  vi.spyOn(console, 'warn').mockImplementation(() => {}) // peringatan fallback label diharapkan di uji ini
  setActivePinia(createPinia())
  Object.assign(hits, { datasets: 0, plans: 0, layers: 0, features: [], fields: 0 })
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { wrapper?.unmount(); wrapper = null; document.body.innerHTML = '' })

describe('WebGIS publik', () => {
  it('memuat tanpa error; daftar layer diminta paralel (1 dataset call, 2 layer call)', async () => {
    await openMap()
    expect(hits.datasets).toBe(1)
    expect(hits.layers).toBe(2)
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('pane basemap/tematik/label ada, label di atas tematik, basemap memuat tile + label terpisah', async () => {
    const map = await openMap()
    const z = name => Number(map.getPane(name).style.zIndex)
    expect(z(PANE.base)).toBeLessThan(z(PANE.thematic))
    expect(z(PANE.thematic)).toBeLessThan(z(PANE.labels))
    expect(map.getPane(PANE.labels).style.pointerEvents).toBe('none')
    expect(map.getPane(PANE.base).querySelectorAll('.leaflet-layer').length).toBe(1)
    expect(map.getPane(PANE.labels).querySelectorAll('.leaflet-layer').length).toBe(1)
  })

  it('layer digambar bertahap di pane tematik dan di-cache: toggle ulang/ganda tidak memanggil API lagi', async () => {
    const map = await openMap()
    await toggle(0)
    await settle()
    expect(thematicChildren(map).length).toBe(120)
    expect(thematicChildren(map).every(l => l.options.pane === PANE.thematic)).toBe(true)

    await toggle(0) // matikan
    expect(thematicChildren(map).length).toBe(0)
    await toggle(0) // nyalakan lagi
    await settle()
    expect(thematicChildren(map).length).toBe(120)
    expect(hits.features.filter(id => id === '100').length).toBe(1)

    // toggle cepat dua kali sebelum data selesai: tidak boleh ada duplikasi request/objek
    await toggle(1); await toggle(1); await toggle(1)
    await settle()
    expect(hits.features.filter(id => id === '101').length).toBe(1)
    expect(thematicChildren(map).filter(l => String(l.feature.id).startsWith('5-')).length).toBe(40)
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('mematikan layer saat data masih diunduh tidak memunculkan layer "hantu"', async () => {
    const map = await openMap()
    const pending = planCheckbox(0).trigger('change') // mulai memuat
    await Promise.resolve()
    await planCheckbox(0).trigger('change') // langsung dimatikan
    await pending
    await settle()
    expect(thematicChildren(map).length).toBe(0)
  })

  it('pergantian basemap tidak melepas layer tematik; fill menyesuaikan mode label', async () => {
    const map = await openMap()
    await toggle(0); await settle()
    const sample = () => thematicChildren(map)[0].options
    expect(sample().fillOpacity).toBeGreaterThan(0.12)
    expect(sample().fillOpacity).toBeLessThanOrEqual(0.42)
    expect(sample().weight).toBeGreaterThan(1)

    const buttons = () => wrapper.findAll('.simtaru-basemap-switch button')
    await buttons().find(b => b.text() === 'Citra Satelit').trigger('click')
    expect(thematicChildren(map).length).toBe(120)
    expect(map.getPane(PANE.labels).querySelectorAll('.leaflet-layer').length).toBe(2)

    await buttons().find(b => b.text() === 'OpenStreetMap').trigger('click')
    expect(thematicChildren(map).length).toBe(120)
    expect(map.getPane(PANE.labels).querySelectorAll('.leaflet-layer').length).toBe(0)
    expect(sample().fillOpacity).toBeLessThanOrEqual(0.12) // label menyatu dengan tile: fill dikurangi
    expect(buttons().find(b => b.text() === 'Label').attributes('disabled')).toBeDefined()

    await buttons().find(b => b.text() === 'Peta Dasar').trigger('click')
    expect(sample().fillOpacity).toBeGreaterThan(0.12)
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('warna fill mengikuti klasifikasi backend dan outline lebih gelap dari fill', async () => {
    const map = await openMap()
    await toggle(0); await settle()
    const a = thematicChildren(map).find(l => l.feature.properties.NAMZON === 'Zona A').options
    const b = thematicChildren(map).find(l => l.feature.properties.NAMZON === 'Zona B').options
    expect(a.fillColor).toBe('#2e8b57')
    expect(b.fillColor).toBe('#c0392b')
    expect(a.color).not.toBe(a.fillColor)
  })

  it('identify: klik feature membuka panel; alias field hanya diminta sekali per layer', async () => {
    const map = await openMap()
    await toggle(0); await settle()
    const [first, second] = thematicChildren(map)
    first.fire('click', { latlng: map.getCenter() }, true)
    await flushPromises()
    expect(wrapper.vm.selectedFeature.properties.NAMOBJ).toBe(first.feature.properties.NAMOBJ)
    expect(wrapper.vm.activePanel).toBe('identify')
    second.fire('click', { latlng: map.getCenter() }, true)
    await flushPromises()
    expect(wrapper.vm.selectedFeature.properties.NAMOBJ).toBe(second.feature.properties.NAMOBJ)
    expect(hits.fields).toBe(1)
  })

  it('pengukuran aktif: klik polygon tidak membuka identify, garis ukur berada di pane pengukuran', async () => {
    const map = await openMap()
    await toggle(0); await settle()
    wrapper.vm.startMeasurement('distance')
    const target = thematicChildren(map)[0]
    target.fire('click', { latlng: map.getCenter() }, true)
    await flushPromises()
    expect(wrapper.vm.selectedFeature).toBeNull()
    map.fire('click', { latlng: L_latLng(map, 0) })
    map.fire('click', { latlng: L_latLng(map, 1) })
    let measureLayer = null
    map.eachLayer(l => { if (l.options?.pane === PANE.measure) measureLayer = l })
    expect(measureLayer).not.toBeNull()
    expect(measureLayer.options.interactive).toBe(false)
  })

  it('"centang semua": unduh paralel, semua layer tampil, tanpa request ganda', async () => {
    const map = await openMap()
    await wrapper.find('.webgis-select-all input').trigger('change')
    await flushPromises(); await settle()
    expect(thematicChildren(map).length).toBe(160)
    expect([...hits.features].sort()).toEqual(['100', '101'])
    await wrapper.find('.webgis-select-all input').trigger('change') // matikan semua
    await flushPromises()
    expect(thematicChildren(map).length).toBe(0)
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('refresh membersihkan cache dan memuat ulang data', async () => {
    const map = await openMap()
    await toggle(0); await settle()
    await wrapper.vm.loadGis({ refresh: true })
    await flushPromises()
    expect(thematicChildren(map).length).toBe(0)
    await toggle(0); await settle()
    expect(hits.features.filter(id => id === '100').length).toBe(2)
    expect(thematicChildren(map).length).toBe(120)
  })

  it('nama permukiman, jalan, dan sungai tampil di pane label; ikut mode basemap dan tombol Label', async () => {
    const map = await openMap()
    const c = map.getCenter()
    osmFeed = () => [
      { type: 'node', id: 1, lat: c.lat, lon: c.lng, tags: { name: 'Kampung Sendawar', place: 'village' } },
      { type: 'way', id: 2, center: { lat: c.lat - 0.003, lon: c.lng }, tags: { name: 'Jalan Poros Barong Tongkok', highway: 'tertiary' } },
      { type: 'way', id: 3, center: { lat: c.lat + 0.003, lon: c.lng }, tags: { name: 'Sungai Nyuatan', waterway: 'river' } },
    ]
    map.setView(c, 15, { animate: false })
    const pane = map.getPane(PANE.labels)
    const names = () => [...pane.querySelectorAll('.simtaru-osm-label')].map(n => n.textContent)
    await vi.waitFor(() => expect(names().sort()).toEqual(['Jalan Poros Barong Tongkok', 'Kampung Sendawar', 'Sungai Nyuatan']), { timeout: 4000 })
    expect(pane.querySelector('.is-light')).not.toBeNull()
    expect(pane.style.pointerEvents).toBe('none')

    const buttons = () => wrapper.findAll('.simtaru-basemap-switch button')
    await buttons().find(b => b.text() === 'Label').trigger('click')
    expect(pane.style.display).toBe('none')
    await buttons().find(b => b.text() === 'Label').trigger('click')
    expect(pane.style.display).toBe('')

    await buttons().find(b => b.text() === 'Citra Satelit').trigger('click')
    await vi.waitFor(() => expect(pane.querySelector('.simtaru-osm-label.is-dark')).not.toBeNull(), { timeout: 4000 })

    await buttons().find(b => b.text() === 'OpenStreetMap').trigger('click')
    expect(pane.querySelectorAll('.simtaru-osm-label').length).toBe(0)
    osmFeed = () => []
  })

  it('label gagal dimuat: status terlihat di peta dan "Coba lagi" memulihkan', async () => {
    osmFail = true
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const map = await openMap()
    await vi.waitFor(() => expect(wrapper.find('.simtaru-label-status').text()).toContain('belum dapat dimuat'), { timeout: 8000 })
    const c = map.getCenter()
    osmFail = false
    osmFeed = () => [{ type: 'node', id: 1, lat: c.lat, lon: c.lng, tags: { name: 'Kampung Pulih', place: 'village' } }]
    await wrapper.find('.simtaru-label-status button').trigger('click')
    await vi.waitFor(() => expect(map.getPane(PANE.labels).textContent).toContain('Kampung Pulih'), { timeout: 8000 })
    await vi.waitFor(() => expect(wrapper.find('.simtaru-label-status').exists()).toBe(false), { timeout: 8000 })
    osmFeed = () => []
    warn.mockRestore()
  }, 20000)

  it('nama tempat dari tile vektor (sumber utama) tampil tanpa memanggil Overpass', async () => {
    let overpassCalled = false
    osmFeed = () => { overpassCalled = true; return [] }
    const center = [-0.49, 115.76] // sama dengan defaultCenter komponen
    const tiles = createTileFetch({ lat: center[0], lng: center[1] })
    vtImpl = tiles.impl
    const map = await openMap()
    map.setView(center, 15, { animate: false })
    const pane = map.getPane(PANE.labels)
    await vi.waitFor(() => {
      const text = pane.textContent
      expect(text).toContain('Kampung Sendawar')
      expect(text).toContain('Sungai Nyuatan')
    }, { timeout: 5000 })
    expect(tiles.calls.tileJson).toBe(1)
    expect(overpassCalled, 'Overpass tidak boleh dipanggil bila tile vektor tersedia').toBe(false)
    await vi.waitFor(() => expect(wrapper.find('.simtaru-label-status').exists(), 'indikator memuat harus hilang setelah selesai').toBe(false), { timeout: 5000 })
    osmFeed = () => []
  })

  it('unmount tidak menimbulkan error', async () => {
    await openMap()
    expect(() => wrapper.unmount()).not.toThrow()
    wrapper = null
    expect(errorSpy).not.toHaveBeenCalled()
  })
})

function L_latLng(map, i) { const c = map.getCenter(); return { lat: c.lat + i * 0.01, lng: c.lng + i * 0.01 } }
