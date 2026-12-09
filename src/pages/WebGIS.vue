<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Layers3, MapPinned, RotateCcw, Maximize2, Eye, EyeOff, RefreshCw, LoaderCircle, Info } from 'lucide-vue-next'
import { simtaruApi } from '../services/simtaru'
import { unwrap, apiMessage } from '../services/api'

const mapElement = ref(null)
const map = ref(null)
const datasets = ref([])
const layerItems = ref([])
const activeLayers = ref({})
const loading = ref(false)
const loadingLayerIds = ref([])
const mapError = ref('')
const searchQuery = ref('')
const selectedFeature = ref(null)
const activePanel = ref('layers')
const defaultCenter = [-0.49, 115.76]
const canvasRenderer = ref(null)
const geoLayers = new Map()
let resizeObserver

const filteredLayers = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return layerItems.value.filter(layer => `${layer.name} ${layer.datasetName}`.toLowerCase().includes(query))
})
const totalFeatures = computed(() => layerItems.value.reduce((total, layer) => total + (layer.featureCount || 0), 0))
const loadedFeatures = computed(() => layerItems.value.reduce((total, layer) => total + (layer.geojson?.features?.length || 0), 0))
const isAnyLayerLoading = computed(() => loadingLayerIds.value.length > 0)
const palette = ['#b45d43', '#377bb4', '#c18a34', '#39967b', '#8069b5', '#2796a2', '#8b6b45']

const propertyLabels = {
  feature_code: 'Kode fitur', source_fid: 'ID sumber', name: 'Nama',
  JNSRSR: 'Jenis prasarana', NAMOBJ: 'Nama objek', ORDE01: 'Kode klasifikasi 1',
  ORDE02: 'Kode klasifikasi 2', REMARK: 'Keterangan', SBDATA: 'Sumber data',
  STSJRN: 'Status jaringan', WADMKK: 'Kabupaten/Kota', WADMPR: 'Provinsi',
  Shape_Length: 'Panjang geometri', Shape_Area: 'Luas geometri',
}
const propertyGroups = [
  { title: 'Informasi objek', keys: ['NAMOBJ', 'name', 'feature_code', 'source_fid'] },
  { title: 'Klasifikasi dan kondisi', keys: ['JNSRSR', 'ORDE01', 'ORDE02', 'STSJRN', 'REMARK'] },
  { title: 'Wilayah administratif', keys: ['WADMKK', 'WADMPR'] },
  { title: 'Sumber dan geometri', keys: ['SBDATA', 'Shape_Length', 'Shape_Area'] },
]
const identifyGroups = computed(() => {
  const properties = selectedFeature.value?.properties || {}
  const used = new Set()
  const groups = propertyGroups.map(group => ({
    ...group,
    items: group.keys
      .filter(key => Object.prototype.hasOwnProperty.call(properties, key) && properties[key] !== null && properties[key] !== '')
      .map(key => { used.add(key); return { key, label: propertyLabels[key] || key, value: formatPropertyValue(properties[key]) } }),
  })).filter(group => group.items.length)
  const otherItems = Object.entries(properties)
    .filter(([key, value]) => !used.has(key) && value !== null && value !== '')
    .map(([key, value]) => ({ key, label: propertyLabels[key] || key, value: formatPropertyValue(value) }))
  if (otherItems.length) groups.push({ title: 'Informasi lainnya', items: otherItems })
  return groups
})

function formatPropertyValue(value) {
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak'
  if (typeof value === 'number') return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 8 }).format(value)
  if (Array.isArray(value) || (value && typeof value === 'object')) return JSON.stringify(value)
  return String(value)
}

function getRows(response) {
  const payload = unwrap(response)
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.data?.data)) return payload.data.data
  if (Array.isArray(response?.data?.data)) return response.data.data
  return []
}

function normalizeFeatureCollection(response) {
  // Network response yang dikirim user adalah FeatureCollection langsung.
  let current = response
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (current.type === 'FeatureCollection' && Array.isArray(current.features)) return current
    if (Array.isArray(current.features)) return { type: 'FeatureCollection', features: current.features }
    current = current.geojson ?? current.data ?? current.result ?? current.payload ?? null
  }
  return null
}

function validFeature(feature) {
  return feature?.type === 'Feature' && feature.geometry?.type && Array.isArray(feature.geometry.coordinates)
}

function makeLeafletLayer(layer, index) {
  const color = palette[index % palette.length]
  const featureCollection = {
    type: 'FeatureCollection',
    features: (layer.geojson?.features || []).filter(validFeature),
  }
  const group = L.geoJSON(featureCollection, {
    renderer: canvasRenderer.value,
    style: feature => {
      const type = feature?.geometry?.type || ''
      const isPolygon = type.includes('Polygon')
      return {
        color,
        weight: 2,
        opacity: 0.9,
        fillColor: color,
        fillOpacity: isPolygon ? 0.24 : 0.12,
        lineCap: 'round',
        lineJoin: 'round',
      }
    },
    pointToLayer: (_feature, latlng) => L.circleMarker(latlng, {
      renderer: canvasRenderer.value,
      radius: 4,
      color: '#ffffff',
      weight: 1,
      fillColor: color,
      fillOpacity: 0.95,
    }),
    onEachFeature: (feature, featureLayer) => {
      featureLayer.on('click', () => {
        selectedFeature.value = {
          layerName: layer.name,
          geometryType: feature.geometry?.type || 'Unknown',
          properties: feature.properties || {},
        }
        activePanel.value = 'identify'
      })
    },
  })
  return group
}

async function fetchLayerGeoJson(layer) {
  if (layer.geojsonLoaded || layer.geojsonLoading) return
  layer.geojsonLoading = true
  layer.loadError = ''
  loadingLayerIds.value = [...loadingLayerIds.value, String(layer.id)]
  try {
    const response = await simtaruApi.gis.publicFeaturesGeoJson(layer.id, { limit: 5000 })
    const featureCollection = normalizeFeatureCollection(unwrap(response))
      || normalizeFeatureCollection(response?.data)
      || normalizeFeatureCollection(response)
    if (!featureCollection) {
      throw new Error('Respons endpoint bukan GeoJSON FeatureCollection yang dikenali.')
    }
    layer.geojson = featureCollection
    layer.geojsonLoaded = true
    layer.featureCount = featureCollection.features.filter(validFeature).length
    if (layer.featureCount === 0) layer.loadError = 'GeoJSON diterima, tetapi tidak berisi geometri yang dapat digambar.'
  } catch (error) {
    layer.loadError = apiMessage(error, 'GeoJSON gagal dimuat.')
    mapError.value = `${layer.name}: ${layer.loadError}`
    console.error('[SIMTARU WebGIS] GeoJSON gagal dimuat', layer.id, error)
  } finally {
    layer.geojsonLoading = false
    loadingLayerIds.value = loadingLayerIds.value.filter(id => id !== String(layer.id))
  }
}

async function showLayer(layer) {
  await fetchLayerGeoJson(layer)
  if (!map.value || !layer.geojsonLoaded || layer.loadError) return
  let leafletLayer = geoLayers.get(String(layer.id))
  if (!leafletLayer) {
    const index = layerItems.value.findIndex(item => String(item.id) === String(layer.id))
    leafletLayer = makeLeafletLayer(layer, Math.max(index, 0))
    geoLayers.set(String(layer.id), leafletLayer)
  }
  if (!map.value.hasLayer(leafletLayer)) leafletLayer.addTo(map.value)
  const bounds = leafletLayer.getBounds?.()
  if (bounds?.isValid() && !map.value._simtaruHasFocusedLayer) {
    map.value.fitBounds(bounds.pad(0.12), { maxZoom: 15, animate: false })
    map.value._simtaruHasFocusedLayer = true
  }
}

async function toggleLayer(layer) {
  const id = String(layer.id)
  const next = !activeLayers.value[id]
  activeLayers.value = { ...activeLayers.value, [id]: next }
  if (!next) {
    const existing = geoLayers.get(id)
    if (existing && map.value?.hasLayer(existing)) map.value.removeLayer(existing)
    return
  }
  await showLayer(layer)
}

async function loadGis({ refresh = false } = {}) {
  if (loading.value) return
  loading.value = true
  mapError.value = ''
  selectedFeature.value = null
  try {
    if (refresh) {
      for (const group of geoLayers.values()) map.value?.removeLayer(group)
      geoLayers.clear()
      layerItems.value.forEach(layer => {
        layer.geojson = null
        layer.geojsonLoaded = false
        layer.geojsonLoading = false
        layer.featureCount = 0
        layer.loadError = ''
      })
    }
    const datasetRows = getRows(await simtaruApi.gis.publicDatasets({ per_page: 100 }))
    datasets.value = datasetRows
    const collected = []
    for (const dataset of datasetRows) {
      const layers = getRows(await simtaruApi.gis.publicLayers(dataset.id, { per_page: 100 }))
      for (const layer of layers) {
        collected.push({
          ...layer,
          id: layer.id,
          name: layer.name || layer.layer_name || `Layer ${layer.id}`,
          datasetName: dataset.name || dataset.title || 'Dataset GIS',
          geojson: null,
          geojsonLoaded: false,
          geojsonLoading: false,
          featureCount: 0,
          loadError: '',
        })
      }
    }
    layerItems.value = collected
    const states = {}
    collected.forEach((layer, index) => { states[layer.id] = index === 0 })
    activeLayers.value = states
    await nextTick()
    if (collected.length) await showLayer(collected[0])
    if (!collected.length) mapError.value = 'Belum ada dataset atau layer GIS yang tersedia untuk publik.'
  } catch (error) {
    mapError.value = apiMessage(error, 'Gagal mengambil dataset dan layer GIS.')
    console.error('[SIMTARU WebGIS] loadGis error', error)
  } finally {
    loading.value = false
    await nextTick()
    map.value?.invalidateSize({ pan: false })
  }
}

function resetView() {
  if (!map.value) return
  const bounds = L.latLngBounds([])
  for (const [id, layer] of geoLayers) {
    if (activeLayers.value[id] && layer.getBounds?.().isValid()) bounds.extend(layer.getBounds())
  }
  if (bounds.isValid()) map.value.fitBounds(bounds.pad(0.12), { maxZoom: 15 })
  else map.value.setView(defaultCenter, 11)
}

function toggleFullscreen() {
  const shell = mapElement.value?.closest('.webgis-map-shell')
  if (!shell) return
  if (document.fullscreenElement) document.exitFullscreen?.()
  else shell.requestFullscreen?.()
  window.setTimeout(() => map.value?.invalidateSize({ pan: false }), 250)
}

onMounted(async () => {
  await nextTick()
  map.value = L.map(mapElement.value, {
    center: defaultCenter,
    zoom: 11,
    zoomControl: false,
    preferCanvas: true,
    renderer: L.canvas({ padding: 0.5 }),
    attributionControl: true,
  })
  canvasRenderer.value = L.canvas({ padding: 0.5 })
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
    updateWhenIdle: true,
    keepBuffer: 2,
  }).addTo(map.value)
  L.control.zoom({ position: 'topright' }).addTo(map.value)
  map.value.on('tileerror', event => console.warn('[SIMTARU WebGIS] Tile basemap gagal:', event?.tile?.src))
  resizeObserver = new ResizeObserver(() => map.value?.invalidateSize({ pan: false }))
  if (mapElement.value) resizeObserver.observe(mapElement.value)
  await loadGis()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (map.value) map.value.remove()
  map.value = null
  geoLayers.clear()
})
</script>

<template>
  <main class="webgis-page">
    <section class="webgis-heading">
      <div class="webgis-heading-copy">
        <div class="webgis-eyebrow"><span></span> SISTEM INFORMASI GEOGRAFIS</div>
        <h1>Jelajahi Peta <em>Kutai Barat</em></h1>
        <p>Data spasial dan layer dari backend SIMTARU.</p>
      </div>
      <div class="webgis-heading-meta"><span class="webgis-live-dot"></span><span>Data backend SIMTARU</span></div>
    </section>

    <section class="webgis-map-shell">
      <div class="webgis-map-topbar">
        <div class="webgis-map-title">
          <span class="webgis-map-title-icon"><MapPinned :size="18"/></span>
          <span><strong>WebGIS Kabupaten Kutai Barat</strong><small>{{ datasets.length }} dataset · {{ layerItems.length }} layer · {{ loadedFeatures.toLocaleString('id-ID') }} objek dimuat</small></span>
        </div>
        <div class="webgis-map-top-actions">
          <button class="webgis-icon-button" title="Muat ulang" @click="loadGis({ refresh: true })" :disabled="loading"><RefreshCw :size="16"/></button>
          <button class="webgis-icon-button" title="Atur ulang posisi" @click="resetView"><RotateCcw :size="16"/></button>
          <button class="webgis-icon-button" title="Layar penuh" @click="toggleFullscreen"><Maximize2 :size="16"/></button>
        </div>
      </div>

      <div class="webgis-map-body">
        <div class="webgis-map-canvas simtaru-leaflet-map" ref="mapElement">
          <div v-if="loading || isAnyLayerLoading" class="webgis-map-loading simtaru-loading-overlay">
            <span class="webgis-loading-spinner"></span>
            <strong>{{ loading ? 'Memuat WebGIS...' : 'Memuat layer...' }}</strong>
            <small>{{ loading ? 'Mengambil dataset dan daftar layer' : 'Mengambil dan menggambar data spasial' }}</small>
          </div>
          <div class="simtaru-map-attribution">WebGIS SIMTARU</div>
        </div>

        <aside class="webgis-panel">
          <div class="webgis-panel-tabs">
            <button :class="{ active: activePanel === 'layers' }" @click="activePanel = 'layers'"><Layers3 :size="15"/> Layer</button>
            <button :class="{ active: activePanel === 'identify' }" @click="activePanel = 'identify'"><Info :size="15"/> Identifikasi</button>
          </div>
          <div class="webgis-panel-content">
            <template v-if="activePanel === 'layers'">
              <div class="webgis-panel-heading"><div><strong>Layer Tersedia</strong><small>Aktifkan layer untuk memuat objeknya</small></div></div>
              <input v-model="searchQuery" class="webgis-search-input" placeholder="Cari layer..."/>
              <p v-if="mapError" class="webgis-error">{{ mapError }}</p>
              <div class="webgis-layer-items">
                <label v-for="layer in filteredLayers" :key="layer.id" class="webgis-layer-item">
                  <input type="checkbox" :checked="!!activeLayers[layer.id]" :disabled="layer.geojsonLoading" @change="toggleLayer(layer)"/>
                  <span class="webgis-layer-copy"><strong>{{ layer.name }}</strong><small>{{ layer.datasetName }} · {{ layer.geojsonLoaded ? `${layer.featureCount.toLocaleString('id-ID')} objek` : layer.loadError || 'Belum dimuat' }}</small></span>
                  <LoaderCircle v-if="layer.geojsonLoading" :size="14" class="simtaru-layer-spinner"/>
                  <Eye v-else-if="activeLayers[layer.id]" :size="14"/>
                  <EyeOff v-else :size="14"/>
                </label>
              </div>
            </template>
            <template v-else>
              <div class="webgis-panel-heading"><div><strong>Identifikasi Objek</strong><small>Klik objek pada peta untuk melihat atributnya</small></div></div>
              <div v-if="selectedFeature" class="webgis-feature-info">
                <div class="identify-feature-heading">
                  <div class="identify-feature-icon"><Info :size="17"/></div>
                  <div class="identify-feature-title"><strong>{{ selectedFeature.properties?.NAMOBJ || selectedFeature.properties?.name || selectedFeature.layerName }}</strong><small>{{ selectedFeature.layerName }}</small></div>
                </div>
                <div class="identify-feature-meta"><span>{{ selectedFeature.geometryType }}</span><span v-if="selectedFeature.properties?.WADMKK">{{ selectedFeature.properties.WADMKK }}</span></div>
                <section v-for="group in identifyGroups" :key="group.title" class="identify-property-group">
                  <h4>{{ group.title }}</h4>
                  <dl>
                    <div v-for="item in group.items" :key="item.key" class="identify-property-row">
                      <dt>{{ item.label }}</dt><dd>{{ item.value }}</dd>
                    </div>
                  </dl>
                </section>
                <p v-if="!identifyGroups.length" class="webgis-empty-identify">Objek ini belum memiliki atribut tambahan.</p>
              </div>
              <p v-else class="webgis-empty-identify">Belum ada objek yang dipilih.</p>
            </template>
          </div>
        </aside>
      </div>
    </section>
  </main>
</template>

<style scoped>
.simtaru-leaflet-map{position:relative;min-height:560px;height:100%;width:100%;overflow:hidden;background:#e8eef2;z-index:0}
.simtaru-leaflet-map :deep(.leaflet-container){height:100%;width:100%;font-family:inherit;background:#e8eef2;z-index:0}
.simtaru-leaflet-map :deep(.leaflet-control-attribution){font-size:10px}
.simtaru-loading-overlay{position:absolute;inset:0;z-index:800;background:rgba(240,245,249,.66);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;pointer-events:none}
.simtaru-loading-overlay strong{font-size:13px;color:#17366b}.simtaru-loading-overlay small{font-size:11px;color:#64748b}
.simtaru-layer-spinner{animation:simtaru-spin .8s linear infinite;color:#bd9b32;flex-shrink:0}
@keyframes simtaru-spin{to{transform:rotate(360deg)}}
.webgis-error{color:#b23d38;font-size:11px;margin:8px 0}.webgis-feature-info{margin-top:12px;border-top:1px solid #e8edf4;padding-top:12px;font-size:11px}.identify-feature-heading{display:flex;align-items:center;gap:10px;padding:3px 0 10px}.identify-feature-icon{display:grid;place-items:center;width:34px;height:34px;flex:none;border-radius:10px;background:#edf3fa;color:#315b91}.identify-feature-title{display:grid;gap:3px;min-width:0}.identify-feature-title strong{color:#203d63;font-size:12px;line-height:1.45}.identify-feature-title small{color:#8a98aa;font-size:9px}.identify-feature-meta{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 14px}.identify-feature-meta span{padding:5px 8px;border-radius:20px;background:#f0f4f8;color:#526984;font-size:9px;font-weight:750}.identify-property-group{margin:12px 0 0;padding-top:10px;border-top:1px solid #edf0f4}.identify-property-group h4{margin:0 0 7px;color:#a18437;font-size:9px;font-weight:900;letter-spacing:.5px;text-transform:uppercase}.identify-property-group dl{display:grid;gap:0;margin:0}.identify-property-row{display:grid;grid-template-columns:minmax(95px,.8fr) minmax(0,1.2fr);gap:10px;padding:7px 0;border-bottom:1px solid #f0f2f5}.identify-property-row dt{color:#8492a4;font-size:9px;line-height:1.55}.identify-property-row dd{margin:0;color:#344d6a;font-size:10px;font-weight:700;line-height:1.6;overflow-wrap:anywhere;text-align:right}.webgis-empty-identify{font-size:11px;color:#8491a2;margin-top:12px}
</style>
