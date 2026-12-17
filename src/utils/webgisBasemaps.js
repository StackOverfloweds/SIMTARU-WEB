import L from 'leaflet'
import { createOsmLabelLayer } from './webgisOsmLabels.js'

// Urutan rendering WebGIS publik (z-index pane Leaflet):
//   200 basemap  <  400 layer tematik (canvas)  <  430 pengukuran  <  450 label (pointer-events: none)
export const PANES = {
  base: 'simtaruBase',
  thematic: 'simtaruThematic',
  measure: 'simtaruMeasure',
  labels: 'simtaruLabels',
}

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services'
// Label tile Esri hanya dipakai pada zoom kecil (ikhtisar). Di atasnya nama permukiman/jalan/sungai
// berasal dari data OpenStreetMap yang jauh lebih lengkap untuk Kalimantan.
const ESRI_LABEL_MAX_ZOOM = 11
// Tile transparan 1x1 agar tile gagal muat tidak menampilkan ikon gambar rusak.
const BLANK_TILE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

// Semua penyedia di bawah tidak memerlukan API key.
export const BASEMAPS = {
  streets: {
    id: 'streets',
    label: 'Peta Dasar',
    title: 'Peta dasar netral. Label jalan, sungai, dan permukiman berada di atas layer tata ruang.',
    attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS user community',
    base: { url: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 16 },
    labels: [{ url: `${ESRI}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 16 }],
    osmLabels: true,
    labelTheme: 'light',
  },
  imagery: {
    id: 'imagery',
    label: 'Citra Satelit',
    title: 'Citra satelit dengan label permukiman dan jaringan jalan di atas layer tata ruang.',
    attribution: 'Tiles &copy; Esri &mdash; Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    base: { url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 17 },
    labels: [
      { url: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 18 },
      { url: `${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 18 },
    ],
    osmLabels: true,
    labelTheme: 'dark',
  },
  osm: {
    id: 'osm',
    label: 'OpenStreetMap',
    title: 'OpenStreetMap: detail jalan dan tempat paling lengkap, tetapi label menyatu dengan tile sehingga tidak dapat dipisahkan dari layer.',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
    base: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19 },
    labels: [],
  },
}

export const DEFAULT_BASEMAP = 'streets'
export const basemapHasSeparateLabels = (id) => Boolean(BASEMAPS[id] && (BASEMAPS[id].labels.length > 0 || BASEMAPS[id].osmLabels))

function tileOptions(extra) {
  return {
    maxZoom: 19,
    keepBuffer: 4,
    // Desktop memuat tile saat peta digeser; perangkat mobile menunggu gerakan selesai.
    updateWhenIdle: Boolean(L.Browser.mobile),
    updateWhenZooming: false,
    updateInterval: 150,
    detectRetina: false,
    errorTileUrl: BLANK_TILE,
    ...extra,
  }
}

/** Membuat pane khusus. Pane label tidak menerima pointer sehingga klik/hover/identify/ukur tetap ke layer di bawahnya. */
export function createMapPanes(map) {
  const make = (name, zIndex, pointerEvents) => {
    const pane = map.getPane(name) || map.createPane(name)
    pane.style.zIndex = String(zIndex)
    if (pointerEvents) pane.style.pointerEvents = pointerEvents
    return pane
  }
  make(PANES.base, 200, 'none')
  make(PANES.thematic, 400)
  make(PANES.measure, 430)
  make(PANES.labels, 450, 'none')
}

export function mountBasemap(map, id) {
  const spec = BASEMAPS[id] || BASEMAPS[DEFAULT_BASEMAP]
  const base = L.tileLayer(spec.base.url, tileOptions({
    pane: PANES.base,
    attribution: spec.attribution,
    maxNativeZoom: spec.base.maxNativeZoom,
  })).addTo(map)
  const labels = spec.labels.map(item => L.tileLayer(item.url, tileOptions({
    pane: PANES.labels,
    attribution: '',
    maxNativeZoom: item.maxNativeZoom,
    maxZoom: spec.osmLabels ? ESRI_LABEL_MAX_ZOOM : 19,
    className: 'simtaru-label-tile',
  })).addTo(map))
  let osmLabels = null
  if (spec.osmLabels) {
    osmLabels = createOsmLabelLayer({ pane: PANES.labels, theme: spec.labelTheme })
    // Jika layanan label OSM tidak dapat dijangkau, label tile Esri dipakai di semua zoom.
    osmLabels.on('unavailable', () => labels.forEach(layer => {
      layer.options.maxZoom = 19
      if (map.hasLayer(layer)) layer.redraw()
    }))
    osmLabels.addTo(map)
  }
  return { spec, base, labels, osmLabels }
}

export function unmountLabels(map, mounted) {
  if (!mounted) return
  for (const layer of [...mounted.labels, mounted.osmLabels]) {
    if (layer && map.hasLayer(layer)) map.removeLayer(layer)
  }
}

export function unmountBasemap(map, mounted) {
  if (!mounted) return
  for (const layer of [mounted.base, ...mounted.labels, mounted.osmLabels]) {
    if (layer && map.hasLayer(layer)) map.removeLayer(layer)
  }
}

export function setLabelsVisible(map, visible) {
  const pane = map.getPane(PANES.labels)
  if (pane) pane.style.display = visible ? '' : 'none'
}
