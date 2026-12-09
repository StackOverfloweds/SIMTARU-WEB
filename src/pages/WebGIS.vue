<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { Map as MapLibreMap, NavigationControl, AttributionControl } from 'maplibre-gl'
import {
  Search, Layers3, Map as MapIcon, MapPinned, LocateFixed, Plus, Minus,
  Maximize2, Compass, ChevronDown, ChevronRight, X, Info, Eye, EyeOff,
  SlidersHorizontal, Navigation, Crosshair, PanelLeftClose, PanelLeftOpen,
  Trees, Building2, Route, Landmark, Map as MapSymbol, RotateCcw,
} from 'lucide-vue-next'
import 'maplibre-gl/dist/maplibre-gl.css'

const mapElement = ref(null)
const mapReady = ref(false)
const mapError = ref('')
const map = ref(null)
const activePanel = ref('layers')
const panelOpen = ref(true)
const searchQuery = ref('')
const selectedFeature = ref(null)
const activeBasemap = ref('osm')
const showLegend = ref(true)
const activeLayers = ref({ boundary: true, landuse: true, structure: true, roads: true, points: true })
const expandedGroups = ref({ administration: true, rtrw: true, rdtr: true, reference: true })
const toastMessage = ref('')
let toastTimer

const layerGroups = [
  { id: 'administration', title: 'Administrasi Wilayah', items: [
    { id: 'boundary', label: 'Batas wilayah (contoh)', color: '#496f9f', type: 'line', count: 'Ilustrasi' },
  ]},
  { id: 'rtrw', title: 'Rencana Tata Ruang (RTRW)', items: [
    { id: 'landuse', label: 'Pola ruang (contoh)', color: '#6da887', type: 'fill', count: '3 area' },
    { id: 'structure', label: 'Struktur ruang (contoh)', color: '#d69a42', type: 'line', count: '2 koridor' },
  ]},
  { id: 'rdtr', title: 'Rencana Detail (RDTR)', items: [
    { id: 'roads', label: 'Jaringan jalan (contoh)', color: '#d08b55', type: 'line', count: '2 ruas' },
  ]},
  { id: 'reference', title: 'Informasi Referensi', items: [
    { id: 'points', label: 'Titik informasi (contoh)', color: '#17366b', type: 'point', count: '3 titik' },
  ]},
]

const demoLocations = [
  { name: 'Pusat peta demonstrasi', subtitle: 'Area Sendawar · titik awal peta', center: [115.70, -0.52], zoom: 11 },
  { name: 'Area simulasi pola ruang A', subtitle: 'Contoh objek RTRW', center: [115.69, -0.50], zoom: 13 },
  { name: 'Area simulasi pola ruang B', subtitle: 'Contoh objek RTRW', center: [115.73, -0.54], zoom: 13 },
  { name: 'Titik informasi 01', subtitle: 'Contoh titik referensi', center: [115.68, -0.53], zoom: 14 },
]
const filteredLocations = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return demoLocations.slice(0, 3)
  return demoLocations.filter((item) => `${item.name} ${item.subtitle}`.toLowerCase().includes(q))
})

const demoBoundary = {
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: { name: 'Batas area demonstrasi', category: 'Administrasi', description: 'Garis batas ilustratif untuk demonstrasi antarmuka. Bukan batas administrasi resmi.' }, geometry: { type: 'Polygon', coordinates: [[[115.63,-0.59],[115.77,-0.59],[115.79,-0.48],[115.65,-0.45],[115.63,-0.59]]] } }],
}
const demoLanduse = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'Area simulasi permukiman', category: 'Pola ruang', zone: 'Permukiman', description: 'Objek contoh untuk memperlihatkan identifikasi pola ruang.' }, geometry: { type: 'Polygon', coordinates: [[[115.665,-0.535],[115.694,-0.535],[115.696,-0.512],[115.668,-0.508],[115.665,-0.535]]] } },
    { type: 'Feature', properties: { name: 'Area simulasi ruang terbuka', category: 'Pola ruang', zone: 'Ruang terbuka hijau', description: 'Objek contoh untuk memperlihatkan identifikasi pola ruang.' }, geometry: { type: 'Polygon', coordinates: [[[115.704,-0.565],[115.733,-0.562],[115.729,-0.539],[115.701,-0.541],[115.704,-0.565]]] } },
    { type: 'Feature', properties: { name: 'Area simulasi lindung', category: 'Pola ruang', zone: 'Kawasan lindung', description: 'Objek contoh untuk memperlihatkan identifikasi pola ruang.' }, geometry: { type: 'Polygon', coordinates: [[[115.72,-0.505],[115.75,-0.501],[115.746,-0.48],[115.718,-0.484],[115.72,-0.505]]] } },
  ],
}
const demoStructure = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'Koridor struktur ruang A', category: 'Struktur ruang', description: 'Garis koridor ilustratif, bukan jaringan resmi.' }, geometry: { type: 'LineString', coordinates: [[115.65,-0.57],[115.68,-0.54],[115.71,-0.52],[115.75,-0.49]] } },
    { type: 'Feature', properties: { name: 'Koridor struktur ruang B', category: 'Struktur ruang', description: 'Garis koridor ilustratif, bukan jaringan resmi.' }, geometry: { type: 'LineString', coordinates: [[115.67,-0.48],[115.69,-0.51],[115.72,-0.54],[115.75,-0.56]] } },
  ],
}
const demoRoads = {
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: { name: 'Ruas jalan demonstrasi', category: 'Jaringan jalan', description: 'Ruas garis ilustratif untuk uji interaksi peta.' }, geometry: { type: 'LineString', coordinates: [[115.64,-0.55],[115.67,-0.535],[115.70,-0.53],[115.73,-0.52],[115.77,-0.515]] } }],
}
const demoPoints = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'Titik informasi 01', category: 'Titik referensi', description: 'Titik contoh untuk demonstrasi fitur identifikasi objek.' }, geometry: { type: 'Point', coordinates: [115.68,-0.53] } },
    { type: 'Feature', properties: { name: 'Titik informasi 02', category: 'Titik referensi', description: 'Titik contoh untuk demonstrasi fitur identifikasi objek.' }, geometry: { type: 'Point', coordinates: [115.715,-0.515] } },
    { type: 'Feature', properties: { name: 'Titik informasi 03', category: 'Titik referensi', description: 'Titik contoh untuk demonstrasi fitur identifikasi objek.' }, geometry: { type: 'Point', coordinates: [115.74,-0.55] } },
  ],
}

function showToast(message) {
  toastMessage.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toastMessage.value = '' }, 2600)
}
function addGeoJsonSource(id, data) {
  if (!map.value.getSource(id)) map.value.addSource(id, { type: 'geojson', data })
}
function addDemoLayers() {
  const m = map.value
  addGeoJsonSource('sim-boundary', demoBoundary)
  addGeoJsonSource('sim-landuse', demoLanduse)
  addGeoJsonSource('sim-structure', demoStructure)
  addGeoJsonSource('sim-roads', demoRoads)
  addGeoJsonSource('sim-points', demoPoints)
  m.addLayer({ id: 'sim-boundary-line', type: 'line', source: 'sim-boundary', paint: { 'line-color': '#496f9f', 'line-width': 2.2, 'line-dasharray': [2, 1.5] } })
  m.addLayer({ id: 'sim-landuse-fill', type: 'fill', source: 'sim-landuse', paint: { 'fill-color': ['match', ['get', 'zone'], 'Permukiman', '#e6bd72', 'Ruang terbuka hijau', '#75ad8c', 'Kawasan lindung', '#7ca6b7', '#8ba2b7'], 'fill-opacity': 0.38, 'fill-outline-color': '#ffffff' } })
  m.addLayer({ id: 'sim-landuse-outline', type: 'line', source: 'sim-landuse', paint: { 'line-color': '#ffffff', 'line-width': 1.4 } })
  m.addLayer({ id: 'sim-structure-line', type: 'line', source: 'sim-structure', paint: { 'line-color': '#d69a42', 'line-width': 3.5, 'line-dasharray': [1.5, 1] } })
  m.addLayer({ id: 'sim-roads-line', type: 'line', source: 'sim-roads', paint: { 'line-color': '#b66e48', 'line-width': 2.8 } })
  m.addLayer({ id: 'sim-points-circle', type: 'circle', source: 'sim-points', paint: { 'circle-radius': 7, 'circle-color': '#17366b', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5 } })
  m.addLayer({ id: 'sim-points-label', type: 'symbol', source: 'sim-points', layout: { 'text-field': ['get', 'name'], 'text-size': 10, 'text-offset': [0, 1.45], 'text-anchor': 'top', 'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'] }, paint: { 'text-color': '#233c5f', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } })
  syncLayerVisibility()
}
function syncLayerVisibility() {
  if (!map.value || !mapReady.value) return
  const mapping = {
    boundary: ['sim-boundary-line'], landuse: ['sim-landuse-fill', 'sim-landuse-outline'],
    structure: ['sim-structure-line'], roads: ['sim-roads-line'], points: ['sim-points-circle', 'sim-points-label'],
  }
  Object.entries(mapping).forEach(([key, ids]) => ids.forEach((id) => {
    if (map.value.getLayer(id)) map.value.setLayoutProperty(id, 'visibility', activeLayers.value[key] ? 'visible' : 'none')
  }))
}
function toggleLayer(id) { activeLayers.value[id] = !activeLayers.value[id]; syncLayerVisibility() }
function toggleGroup(id) { expandedGroups.value[id] = !expandedGroups.value[id] }
function setBasemap(type) {
  activeBasemap.value = type
  if (!map.value || !mapReady.value) return
  map.value.setLayoutProperty('basemap-osm', 'visibility', type === 'osm' ? 'visible' : 'none')
  map.value.setLayoutProperty('basemap-cartolight', 'visibility', type === 'light' ? 'visible' : 'none')
}
function flyToLocation(location) {
  if (!map.value) return
  map.value.flyTo({ center: location.center, zoom: location.zoom, speed: 0.85, curve: 1.35, essential: true })
  searchQuery.value = location.name
  showToast(`Berpindah ke ${location.name}`)
}
function runSearch() {
  const match = filteredLocations.value[0]
  if (match) flyToLocation(match)
  else showToast('Lokasi tidak ditemukan pada data demonstrasi')
}
function resetView() {
  map.value?.flyTo({ center: [115.70, -0.52], zoom: 10.5, bearing: 0, pitch: 0, speed: 0.8 })
  selectedFeature.value = null
}
function locateUser() {
  if (!navigator.geolocation) { showToast('Browser tidak mendukung lokasi perangkat'); return }
  navigator.geolocation.getCurrentPosition((position) => {
    map.value?.flyTo({ center: [position.coords.longitude, position.coords.latitude], zoom: 14, speed: 0.9 })
    showToast('Peta diarahkan ke lokasi perangkat')
  }, () => showToast('Izin lokasi tidak tersedia atau ditolak'), { enableHighAccuracy: true, timeout: 8000 })
}
function identifyFeature(event) {
  const features = map.value.queryRenderedFeatures(event.point, { layers: ['sim-landuse-fill', 'sim-structure-line', 'sim-roads-line', 'sim-points-circle', 'sim-boundary-line'] })
  if (!features.length) { selectedFeature.value = null; return }
  const feature = features[0]
  selectedFeature.value = { ...feature.properties, geometryType: feature.geometry?.type || 'Objek spasial' }
  activePanel.value = 'details'
  panelOpen.value = true
}
function toggleFullscreen() {
  const target = mapElement.value?.closest('.webgis-map-shell')
  if (!target) return
  if (!document.fullscreenElement) target.requestFullscreen?.()
  else document.exitFullscreen?.()
}

onMounted(async () => {
  await nextTick()
  if (!mapElement.value) return
  try {
    map.value = new MapLibreMap({
      container: mapElement.value,
      center: [115.70, -0.52],
      zoom: 10.5,
      minZoom: 5,
      maxZoom: 18,
      pitch: 0,
      style: {
        version: 8,
        sources: {
          osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' },
          cartolight: { type: 'raster', tiles: ['https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap © CARTO' },
        },
        layers: [
          { id: 'basemap-osm', type: 'raster', source: 'osm', layout: { visibility: 'visible' } },
          { id: 'basemap-cartolight', type: 'raster', source: 'cartolight', layout: { visibility: 'none' } },
        ],
      },
      attributionControl: false,
    })
    map.value.addControl(new NavigationControl({ showCompass: true, showZoom: false }), 'bottom-right')
    map.value.addControl(new AttributionControl({ compact: true }), 'bottom-left')
    map.value.on('load', () => {
      mapReady.value = true
      addDemoLayers()
      map.value.resize()
    })
    map.value.on('click', identifyFeature)
    ;['sim-landuse-fill', 'sim-structure-line', 'sim-roads-line', 'sim-points-circle', 'sim-boundary-line'].forEach((layerId) => {
      map.value.on('mouseenter', layerId, () => { map.value.getCanvas().style.cursor = 'pointer' })
      map.value.on('mouseleave', layerId, () => { map.value.getCanvas().style.cursor = '' })
    })
    map.value.on('error', (event) => {
      if (event?.error?.message && !mapReady.value) mapError.value = 'Basemap belum dapat dimuat. Periksa koneksi internet lalu muat ulang halaman.'
    })
  } catch (error) {
    mapError.value = 'Peta gagal diinisialisasi pada browser ini.'
  }
})
onBeforeUnmount(() => {
  window.clearTimeout(toastTimer)
  map.value?.remove()
  map.value = null
})
</script>

<template>
  <main class="webgis-page">
    <section class="webgis-heading">
      <div class="webgis-heading-copy">
        <div class="webgis-eyebrow"><span></span> SISTEM INFORMASI GEOGRAFIS</div>
        <h1>Jelajahi Peta <em>Kutai Barat</em></h1>
        <p>Temukan informasi wilayah dan rencana tata ruang melalui peta interaktif SIMTARU.</p>
      </div>
      <div class="webgis-heading-meta"><span class="webgis-live-dot"></span><span>Peta interaktif</span><i></i><span>Mode demonstrasi</span></div>
    </section>

    <section class="webgis-map-shell" aria-label="Peta interaktif SIMTARU">
      <div class="webgis-map-topbar">
        <div class="webgis-map-title"><span class="webgis-map-title-icon"><MapPinned :size="18"/></span><span><strong>WebGIS Kabupaten Kutai Barat</strong><small>Eksplorasi informasi geospasial</small></span></div>
        <div class="webgis-map-top-actions">
          <div class="webgis-basemap-switch"><button :class="{ active: activeBasemap === 'osm' }" @click="setBasemap('osm')"><MapIcon :size="14"/> OSM</button><button :class="{ active: activeBasemap === 'light' }" @click="setBasemap('light')">Light</button></div>
          <button class="webgis-icon-button" title="Reset tampilan" aria-label="Reset tampilan" @click="resetView"><RotateCcw :size="16"/></button>
          <button class="webgis-icon-button" title="Layar penuh" aria-label="Layar penuh" @click="toggleFullscreen"><Maximize2 :size="16"/></button>
        </div>
      </div>

      <div class="webgis-map-body">
        <aside class="webgis-panel" :class="{ 'webgis-panel--closed': !panelOpen }">
          <div class="webgis-panel-tabs">
            <button :class="{ active: activePanel === 'layers' }" @click="activePanel = 'layers'"><Layers3 :size="15"/> Layer</button>
            <button :class="{ active: activePanel === 'details' }" @click="activePanel = 'details'"><Info :size="15"/> Identifikasi</button>
            <button class="webgis-panel-close" aria-label="Tutup panel" @click="panelOpen = false"><X :size="16"/></button>
          </div>
          <div v-if="activePanel === 'layers'" class="webgis-panel-content">
            <div class="webgis-panel-heading"><div><strong>Daftar Layer</strong><small>Atur informasi yang ditampilkan</small></div><SlidersHorizontal :size="16"/></div>
            <div class="webgis-layer-groups">
              <section v-for="group in layerGroups" :key="group.id" class="webgis-layer-group">
                <button class="webgis-group-heading" @click="toggleGroup(group.id)"><ChevronDown v-if="expandedGroups[group.id]" :size="15"/><ChevronRight v-else :size="15"/><strong>{{ group.title }}</strong><span>{{ group.items.length }}</span></button>
                <div v-if="expandedGroups[group.id]" class="webgis-layer-items">
                  <label v-for="layer in group.items" :key="layer.id" class="webgis-layer-item">
                    <input type="checkbox" :checked="activeLayers[layer.id]" @change="toggleLayer(layer.id)"/>
                    <span class="webgis-layer-symbol" :class="`is-${layer.type}`" :style="{ '--layer-color': layer.color }"><i></i></span>
                    <span class="webgis-layer-copy"><strong>{{ layer.label }}</strong><small>{{ layer.count }}</small></span>
                    <Eye v-if="activeLayers[layer.id]" :size="14" class="webgis-eye"/><EyeOff v-else :size="14" class="webgis-eye is-off"/>
                  </label>
                </div>
              </section>
            </div>
            <div class="webgis-panel-note"><Info :size="14"/><span>Layer saat ini berisi data ilustrasi untuk demonstrasi antarmuka, bukan data tata ruang resmi.</span></div>
          </div>
          <div v-else class="webgis-panel-content webgis-identify-content">
            <div class="webgis-panel-heading"><div><strong>Informasi Objek</strong><small>Hasil identifikasi dari peta</small></div><Crosshair :size="16"/></div>
            <div v-if="selectedFeature" class="webgis-feature-card">
              <span class="webgis-feature-type">{{ selectedFeature.category || 'Objek peta' }}</span>
              <h3>{{ selectedFeature.name || 'Objek tanpa nama' }}</h3>
              <div class="webgis-feature-row"><span>Tipe geometri</span><strong>{{ selectedFeature.geometryType }}</strong></div>
              <div v-if="selectedFeature.zone" class="webgis-feature-row"><span>Klasifikasi</span><strong>{{ selectedFeature.zone }}</strong></div>
              <p>{{ selectedFeature.description || 'Tidak ada deskripsi tambahan.' }}</p>
              <div class="webgis-demo-warning"><Info :size="13"/> Informasi contoh, bukan data resmi.</div>
            </div>
            <div v-else class="webgis-identify-empty"><span><Crosshair :size="24"/></span><strong>Belum ada objek dipilih</strong><p>Klik area, garis, atau titik pada peta untuk melihat informasi objek.</p><button @click="activePanel = 'layers'">Lihat daftar layer <ChevronRight :size="14"/></button></div>
          </div>
        </aside>

        <button v-if="!panelOpen" class="webgis-panel-reopen" @click="panelOpen = true" aria-label="Buka panel layer"><PanelLeftOpen :size="17"/> Layer</button>
        <div ref="mapElement" class="webgis-map-canvas"></div>

        <div class="webgis-map-search">
          <Search :size="17"/>
          <input v-model="searchQuery" type="search" placeholder="Cari lokasi atau objek peta..." @keydown.enter="runSearch"/>
          <button @click="runSearch">Cari</button>
          <div v-if="searchQuery && filteredLocations.length" class="webgis-search-results">
            <button v-for="item in filteredLocations" :key="item.name" @click="flyToLocation(item)"><MapPinned :size="15"/><span><strong>{{ item.name }}</strong><small>{{ item.subtitle }}</small></span></button>
          </div>
        </div>

        <div class="webgis-map-tools">
          <button title="Buka/tutup layer" aria-label="Buka/tutup layer" @click="panelOpen = !panelOpen"><PanelLeftClose :size="17"/></button>
          <button title="Lokasi saya" aria-label="Lokasi saya" @click="locateUser"><LocateFixed :size="17"/></button>
          <button title="Perbesar" aria-label="Perbesar" @click="map?.zoomIn()"><Plus :size="17"/></button>
          <button title="Perkecil" aria-label="Perkecil" @click="map?.zoomOut()"><Minus :size="17"/></button>
          <button title="Arah utara" aria-label="Arah utara" @click="map?.easeTo({ bearing: 0, pitch: 0 })"><Compass :size="17"/></button>
        </div>

        <div v-if="!mapReady" class="webgis-map-loading"><span class="webgis-loading-spinner"></span><strong>Menyiapkan peta interaktif</strong><small>{{ mapError || 'Menghubungkan ke layanan basemap...' }}</small></div>
        <div class="webgis-map-attribution-note">Data layer ilustratif · Basemap © OpenStreetMap</div>
        <div v-if="showLegend" class="webgis-legend"><div><strong>Legenda</strong><button aria-label="Tutup legenda" @click="showLegend = false"><X :size="13"/></button></div><span><i class="legend-fill legend-green"></i>Pola ruang contoh</span><span><i class="legend-line legend-gold"></i>Struktur ruang contoh</span><span><i class="legend-dot"></i>Titik informasi</span></div>
        <button v-else class="webgis-legend-reopen" @click="showLegend = true"><Layers3 :size="14"/> Legenda</button>
      </div>
      <div class="webgis-map-footer"><span><span class="webgis-live-dot"></span> {{ mapReady ? 'Peta siap digunakan' : 'Memuat peta...' }}</span><span>Koordinat dan layer contoh · Belum terhubung ke API SIMTARU</span></div>
    </section>

    <section class="webgis-bottom-info">
      <div><span class="webgis-bottom-icon"><Layers3 :size="19"/></span><div><strong>Informasi Tata Ruang dalam Satu Peta</strong><p>Jelajahi layer rencana tata ruang, informasi wilayah, dan referensi geospasial melalui satu antarmuka.</p></div></div>
      <div class="webgis-bottom-stats"><span><strong>5</strong><small>Layer contoh</small></span><i></i><span><strong>3</strong><small>Kelompok data</small></span><i></i><span><strong>Live</strong><small>Interaksi peta</small></span></div>
    </section>
    <Transition name="webgis-toast"><div v-if="toastMessage" class="webgis-toast"><Navigation :size="15"/> {{ toastMessage }}</div></Transition>
  </main>
</template>
