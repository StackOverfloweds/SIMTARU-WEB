<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Layers3, MapPinned, RotateCcw, Maximize2, RefreshCw, LoaderCircle, Info, Search, Ruler, Square, X } from 'lucide-vue-next'
import { simtaruApi } from '../services/simtaru'
import { unwrap, apiMessage } from '../services/api'

const mapElement = ref(null)
const map = ref(null)
const datasets = ref([])
const planItems = ref([])
const thematicItems = ref([])
const thematicLoadError = ref('')
const planCategoryFilter = ref('Semua')
const selectedPlanType = ref(null)
const fieldAliasMap = ref({})
const layerItems = ref([])
const activeLayers = ref({})
const loading = ref(false)
const loadingLayerIds = ref([])
const mapError = ref('')
const featureSearch = ref('')
const featureSearchResults = ref([])
const featureSearchLoading = ref(false)
const measureMode = ref('')
const measurePoints = ref([])
const measureResult = ref('')
const measureLayer = ref(null)
const measureHint = computed(() => measureMode.value === 'distance' ? 'Klik titik-titik pada peta. Klik dua kali untuk menyelesaikan pengukuran.' : 'Klik titik-titik pada peta untuk membentuk poligon. Klik dua kali untuk menyelesaikan pengukuran.')
const selectedFeature = ref(null)
const activePanel = ref('layers')
const defaultCenter = [-0.49, 115.76]
const canvasRenderer = ref(null)
const geoLayers = new Map()
let resizeObserver

const planCategoryOptions = computed(() => ['Semua', ...new Set(planItems.value.map(plan => plan.category).filter(Boolean))])
const filteredPlans = computed(() => planItems.value.filter(plan => {
  const typeMatch = !selectedPlanType.value || String(plan.plan_type || '').toLowerCase() === selectedPlanType.value
  const categoryMatch = planCategoryFilter.value === 'Semua' || plan.category === planCategoryFilter.value
  return typeMatch && categoryMatch
}))
const planCategoryLabel = category => ({
  'Pola Ruang': 'Pola Ruang',
  'Struktur Ruang': 'Struktur Ruang',
  'Kawasan Strategis': 'Kawasan Strategis',
}[category] || category)
const loadedFeatures = computed(() => layerItems.value.reduce((total, layer) => total + (layer.geojson?.features?.length || 0), 0))
const isAnyLayerLoading = computed(() => loadingLayerIds.value.length > 0)
const palette = ['#b45d43', '#377bb4', '#c18a34', '#39967b', '#8069b5', '#2796a2', '#8b6b45']

const propertyLabels = {
  feature_code: 'Kode fitur', source_fid: 'ID sumber', name: 'Nama',
  JNSRSR: 'Jenis prasarana', JNSRPR: 'Jenis rencana pola ruang', NAMOBJ: 'Nama objek',
  NAMZON: 'Nama zona', KODZON: 'Kode zona', NAMSZN: 'Nama subzona', KODSZN: 'Kode subzona',
  KODEWP: 'Kode wilayah perencanaan', KODSWP: 'Kode subwilayah perencanaan', KODBLK: 'Kode blok',
  ORDE01: 'Kode klasifikasi 1', ORDE02: 'Kode klasifikasi 2', REMARK: 'Keterangan', SBDATA: 'Sumber data',
  STSJRN: 'Status jaringan', WADMKK: 'Kabupaten/Kota', WADMPR: 'Provinsi',
  CAGBUD: 'Kawasan Cagar Budaya', HANKAM: 'Kawasan Pertahanan dan Keamanan',
  RESAIR: 'Kawasan Resapan Air', KSMPDN: 'Kawasan Sempadan',
  KKARST: 'Kawasan Karst', PTBGMB: 'Kawasan Pertambangan Mineral dan Batubara',
  MGRSAT: 'Kawasan Migrasi Satwa', RDBUMI: 'Ruang Dalam Bumi',
  DLKPEL: 'Daerah Lingkungan Kepentingan Pelabuhan', BPALUR: 'Bagan Pemisah Alur',
  KPEKLT: 'Kawasan Perlindungan Ekosistem Laut', APKINT: 'Area Perjanjian Kerja Sama Internasional',
  Shape_Length: 'Panjang geometri', Shape_Area: 'Luas geometri',
}
const propertyGroups = [
  { title: 'Informasi objek', keys: ['NAMOBJ', 'name', 'feature_code', 'source_fid'] },
  { title: 'Klasifikasi pola ruang', keys: ['NAMZON', 'KODEWP', 'KODSWP', 'KODBLK'] },
  { title: 'Klasifikasi struktur ruang', keys: ['JNSRSR', 'ORDE01', 'ORDE02', 'STSJRN', 'REMARK'] },
  { title: 'Wilayah administratif', keys: ['WADMKK', 'WADMPR'] },
  { title: 'Sumber dan geometri', keys: ['SBDATA', 'Shape_Length', 'Shape_Area'] },
]
const identifyGroups = computed(() => {
  const properties = selectedFeature.value?.properties || {}
  const used = new Set()
  const hiddenFields = new Set(['JNSRPR', 'KODZON', 'NAMSZN', 'KODSZN'])
  const groups = propertyGroups.map(group => ({
    ...group,
    items: group.keys
      .filter(key => Object.prototype.hasOwnProperty.call(properties, key) && properties[key] !== null && properties[key] !== '')
      .map(key => { used.add(key); return { key, label: fieldAliasMap.value[key] || propertyLabels[key] || key, value: formatPropertyValue(properties[key]) } }),
  })).filter(group => group.items.length)
  const otherItems = Object.entries(properties)
    .filter(([key, value]) => !used.has(key) && !hiddenFields.has(key) && value !== null && value !== '')
    .map(([key, value]) => ({ key, label: fieldAliasMap.value[key] || propertyLabels[key] || key, value: formatPropertyValue(value) }))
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
  const config = layer.defaultStyle?.style_config || layer.style || {}
  const color = config.color || config.strokeColor || palette[index % palette.length]
  const fillColor = config.fillColor || color
  const weight = Number(config.weight ?? config.strokeWidth ?? 2)
  const fillOpacity = Number(config.fillOpacity ?? 0.68)
  const styleForFeature = feature => {
    const properties = feature?.properties || {}
    const candidates = config.attributeCandidates || Object.keys(config.rulesByAttribute || {})
    let resolved = null
    for (const key of candidates) {
      const actualKey = Object.keys(properties).find(name => name.toUpperCase() === String(key).toUpperCase())
      const raw = actualKey ? properties[actualKey] : properties[key]
      if (raw === undefined || raw === null) continue
      const rawCode = String(raw).trim().toUpperCase()
      const code = rawCode.replace(/[\\s_\\-\\/]+/g, ' ')
      const rules = config.rulesByAttribute?.[key]
        || config.rulesByAttribute?.[String(key).toUpperCase()]
        || {}
      resolved = rules[rawCode] || rules[code]
        || (key === config.attribute ? (config.rules?.[rawCode] || config.rules?.[code]) : null)
      if (resolved) break
    }
    // If the GDB stores coded domain values, use the exact numeric code map.
    resolved = resolved || color
    return { color: resolved, weight, opacity: 0.92, fillColor: resolved, fillOpacity }
  }
  const featureCollection = {
    type: 'FeatureCollection',
    features: (layer.geojson?.features || []).filter(validFeature),
  }
  const group = L.geoJSON(featureCollection, {
    renderer: canvasRenderer.value,
    style: feature => {
      const type = feature?.geometry?.type || ''
      const isPolygon = type.includes('Polygon')
      const resolved = styleForFeature(feature)
      return {
        ...resolved,
        color: isPolygon ? '#56616B' : resolved.color,
        weight: isPolygon ? 0.55 : resolved.weight,
        opacity: isPolygon ? 0.62 : resolved.opacity,
        fillOpacity: isPolygon ? Math.min(resolved.fillOpacity, 0.68) : 0.12,
        lineCap: 'round',
        lineJoin: 'round',
      }
    },
    pointToLayer: (feature, latlng) => {
      const resolved = styleForFeature(feature)
      return L.circleMarker(latlng, { renderer: canvasRenderer.value, radius: Number(config.radius || 4), color: '#ffffff', weight: 1, fillColor: resolved.fillColor, fillOpacity: 0.95 })
    },
    onEachFeature: (feature, featureLayer) => {
      featureLayer.on('click', () => {
        selectFeature(layer, feature)
      })
    },
  })
  return group
}

async function selectFeature(layer, feature) {
  selectedFeature.value = { layerId: layer.id, layerName: layer.name, geometryType: feature.geometry?.type || 'Unknown', properties: feature.properties || {} }
  activePanel.value = 'identify'
  fieldAliasMap.value = {}
  try {
    const response = await simtaruApi.gis.publicLayerFields(layer.id, { per_page: 200 })
    const fields = getRows(response)
    fieldAliasMap.value = Object.fromEntries(fields.filter(field => field?.name && field?.alias).map(field => [field.name, field.alias]))
  } catch (error) {
    console.warn('[SIMTARU WebGIS] Alias field tidak dapat dimuat', error)
  }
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

async function toggleThematicLayer(thematic) {
  const layerId = thematic.layer?.id || thematic.layer_id
  if (!layerId) {
    mapError.value = `Data tematik ${thematic.name} belum memiliki relasi layer.`
    return
  }

  // Jangan membuat checkbox nonaktif hanya karena layer belum masuk ke katalog
  // dataset awal. Ambil detail layer publik berdasarkan relasi layer_id.
  let layer = layerItems.value.find(item => String(item.id) === String(layerId))
  if (!layer) {
    try {
      const response = await simtaruApi.gis.publicLayer(layerId)
      const payload = unwrap(response)
      // Endpoint SpatialLayerController@show mengembalikan struktur:
      // { success, data: { layer: { id, ... }, dataset: { ... } } }.
      // unwrap() sudah mengambil response.data.data, sehingga objek layer
      // berada pada payload.layer, bukan payload.data.
      const row = payload?.layer
        ?? payload?.data?.layer
        ?? payload?.data
        ?? payload
      if (!row?.id) {
        console.error('[SIMTARU WebGIS] format detail layer tidak dikenali', response)
        throw new Error('Respons detail layer publik tidak memuat objek layer.')
      }
      layer = {
        ...row,
        id: row.id,
        name: row.name || row.layer_name || thematic.layer?.name || thematic.name || `Layer ${layerId}`,
        datasetName: row.dataset?.name || thematic.dataset?.name || 'Dataset GIS',
        linkedPlans: [],
        linkedThematics: [thematic],
        geojson: null,
        geojsonLoaded: false,
        geojsonLoading: false,
        featureCount: 0,
        loadError: '',
      }
      layerItems.value = [...layerItems.value, layer]
      activeLayers.value = { ...activeLayers.value, [String(layer.id)]: false }
    } catch (error) {
      mapError.value = apiMessage(error, `Layer ${thematic.layer?.name || layerId} tidak dapat diakses melalui WebGIS publik.`)
      console.error('[SIMTARU WebGIS] detail layer tematik gagal dimuat', layerId, error)
      return
    }
  }

  await toggleLayer(layer)
  if (activeLayers.value[String(layer.id)]) {
    await nextTick()
    const drawn = geoLayers.get(String(layer.id))
    const bounds = drawn?.getBounds?.()
    if (bounds?.isValid()) map.value?.fitBounds(bounds.pad(0.12), { maxZoom: 15 })
  }
}

async function togglePlanLayer(plan) {
  const layerId = plan.layer?.id
  if (!layerId) return
  const layer = layerItems.value.find(item => String(item.id) === String(layerId))
  if (!layer) {
    mapError.value = `Layer untuk rencana ${plan.name} belum tersedia pada WebGIS publik.`
    return
  }
  await toggleLayer(layer)
  if (activeLayers.value[String(layer.id)]) {
    await nextTick()
    const drawn = geoLayers.get(String(layer.id))
    const bounds = drawn?.getBounds?.()
    if (bounds?.isValid()) map.value?.fitBounds(bounds.pad(0.12), { maxZoom: 15 })
  }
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
    const [datasetResponse, planResponse, thematicResult] = await Promise.all([
      simtaruApi.gis.publicDatasets({ per_page: 100, status: 'imported' }),
      simtaruApi.gis.publicPlans({ per_page: 100 }),
      simtaruApi.gis.publicThematicData({ per_page: 100 }).then(response => ({ response, error: null })).catch(error => ({ response: null, error })),
    ])
    const datasetRows = getRows(datasetResponse)
    datasets.value = datasetRows
    planItems.value = getRows(planResponse)
    thematicItems.value = getRows(thematicResult.response).filter(item => String(item.status || '').toLowerCase() === 'published')
    thematicLoadError.value = thematicResult.error ? apiMessage(thematicResult.error, 'Katalog Data Tematik publik belum tersedia.') : ''
    const collected = []
    for (const dataset of datasetRows) {
      const layers = getRows(await simtaruApi.gis.publicLayers(dataset.id, { per_page: 100 }))
      for (const layer of layers) {
        const linkedPlans = planItems.value.filter(plan => String(plan.layer?.id || '') === String(layer.id))
        const linkedThematics = thematicItems.value.filter(item => String(item.layer?.id || item.layer_id || '') === String(layer.id))
        // Pertahankan layer RTRW/RDTR dan tambahkan layer yang direferensikan Data Tematik Published.
        if (!linkedPlans.length && !linkedThematics.length) continue
        collected.push({
          ...layer,
          id: layer.id,
          name: layer.name || layer.layer_name || `Layer ${layer.id}`,
          datasetName: dataset.name || dataset.title || 'Dataset GIS',
          linkedPlans,
          linkedThematics,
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
    if (!collected.length) mapError.value = 'Belum ada layer rencana tata ruang atau Data Tematik Published yang tersedia untuk ditampilkan.'
  } catch (error) {
    mapError.value = apiMessage(error, 'Gagal mengambil dataset dan layer GIS.')
    console.error('[SIMTARU WebGIS] loadGis error', error)
  } finally {
    loading.value = false
    await nextTick()
    map.value?.invalidateSize({ pan: false })
  }
}


async function searchFeatures() {
  const term = featureSearch.value.trim()
  if (!term) { featureSearchResults.value = []; return }
  featureSearchLoading.value = true
  featureSearchResults.value = []
  try {
    const active = layerItems.value
    const responses = await Promise.all(active.map(async layer => {
      try {
        const response = await simtaruApi.gis.publicFeaturesGeoJson(layer.id, { search: term, limit: 100 })
        const collection = normalizeFeatureCollection(unwrap(response)) || normalizeFeatureCollection(response?.data) || normalizeFeatureCollection(response)
        return (collection?.features || []).map(feature => ({ layer, feature }))
      } catch { return [] }
    }))
    featureSearchResults.value = responses.flat().slice(0, 100)
    if (!featureSearchResults.value.length) mapError.value = 'Tidak ditemukan objek yang cocok dengan pencarian.'
    else mapError.value = ''
  } finally {
    featureSearchLoading.value = false
  }
}

async function focusSearchResult(result) {
  const feature = result.feature
  const group = L.geoJSON(feature)
  const bounds = group.getBounds()
  if (bounds.isValid()) map.value?.fitBounds(bounds.pad(0.25), { maxZoom: 16 })
  await selectFeature(result.layer, feature)
  if (activeLayers.value[result.layer.id]) {
    const drawn = geoLayers.get(String(result.layer.id))
    if (drawn && map.value?.hasLayer(drawn)) {
      drawn.eachLayer(item => {
        if (String(item.feature?.id || item.feature?.properties?.feature_code || '') === String(feature.id || feature.properties?.feature_code || '')) {
          item.setStyle?.({ color: '#e34b37', weight: 4, fillOpacity: .5 })
          item.openPopup?.()
        }
      })
    }
  }
}

function startMeasurement(mode) {
  clearMeasurement()
  measureMode.value = mode
  map.value?.doubleClickZoom?.disable()
  measureHint.value
}

function clearMeasurement() {
  measureLayer.value?.remove()
  measureLayer.value = null
  measurePoints.value = []
  measureResult.value = ''
  measureMode.value = ''
  map.value?.doubleClickZoom?.enable()
}

function haversineDistance(a, b) {
  const radius = 6371008.8
  const rad = value => value * Math.PI / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * radius * Math.asin(Math.sqrt(h))
}

function polygonArea(points) {
  const radius = 6378137
  const coordinates = points.map(point => [point.lng * Math.PI / 180, point.lat * Math.PI / 180])
  let total = 0
  for (let i = 0; i < coordinates.length; i += 1) {
    const current = coordinates[i]
    const next = coordinates[(i + 1) % coordinates.length]
    total += (next[0] - current[0]) * (2 + Math.sin(current[1]) + Math.sin(next[1]))
  }
  return Math.abs(total * radius * radius / 2)
}

function finishMeasurement() {
  const points = measurePoints.value
  if (measureMode.value === 'distance' && points.length >= 2) {
    const meters = points.slice(1).reduce((sum, point, index) => sum + haversineDistance(points[index], point), 0)
    measureResult.value = meters >= 1000 ? `${(meters / 1000).toFixed(3)} km` : `${meters.toFixed(2)} m`
  } else if (measureMode.value === 'area' && points.length >= 3) {
    const area = polygonArea(points)
    measureResult.value = area >= 1000000 ? `${(area / 1000000).toFixed(4)} km²` : `${(area / 10000).toFixed(2)} ha`
  }
  if (measureLayer.value) measureLayer.value.setStyle?.({ color: '#d18b27', weight: 3, fillOpacity: .16 })
}

function handleMeasureClick(event) {
  if (!measureMode.value) return
  if (measurePoints.value.length && event.originalEvent?.detail > 1) return
  measurePoints.value = [...measurePoints.value, event.latlng]
  if (measureLayer.value) measureLayer.value.remove()
  if (measureMode.value === 'distance') {
    measureLayer.value = L.polyline(measurePoints.value, { color: '#d18b27', weight: 3, dashArray: '6 5' }).addTo(map.value)
  } else {
    measureLayer.value = L.polygon(measurePoints.value, { color: '#d18b27', weight: 3, fillOpacity: .12, dashArray: '6 5' }).addTo(map.value)
  }
}

function handleMeasureDoubleClick() {
  if (!measureMode.value) return
  finishMeasurement()
  measureMode.value = ''
  map.value?.doubleClickZoom?.enable()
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
  map.value.on('click', handleMeasureClick)
  map.value.on('dblclick', handleMeasureDoubleClick)
  resizeObserver = new ResizeObserver(() => map.value?.invalidateSize({ pan: false }))
  if (mapElement.value) resizeObserver.observe(mapElement.value)
  await loadGis()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  clearMeasurement()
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
        <p>Jelajahi rencana tata ruang dan informasi wilayah Kabupaten Kutai Barat.</p>
      </div>
    </section>

    <section class="webgis-map-shell">
      <div class="webgis-map-topbar">
        <div class="webgis-map-title">
          <span class="webgis-map-title-icon"><MapPinned :size="18"/></span>
          <span><strong>WebGIS Kabupaten Kutai Barat</strong><small>{{ planItems.length }} rencana · {{ thematicItems.length }} data tematik · {{ loadedFeatures.toLocaleString('id-ID') }} objek dimuat</small></span>
        </div>
        <div class="webgis-map-top-actions">
          <input v-model="featureSearch" class="webgis-top-search" placeholder="Cari objek / atribut..." @keyup.enter="searchFeatures"/>
          <button class="webgis-icon-button" title="Cari objek" @click="searchFeatures" :disabled="featureSearchLoading"><LoaderCircle v-if="featureSearchLoading" :size="15"/><Search v-else :size="15"/></button>
          <button class="webgis-icon-button" title="Muat ulang" @click="loadGis({ refresh: true })" :disabled="loading"><RefreshCw :size="16"/></button>
          <button class="webgis-icon-button" title="Atur ulang posisi" @click="resetView"><RotateCcw :size="16"/></button>
          <button class="webgis-icon-button" title="Layar penuh" @click="toggleFullscreen"><Maximize2 :size="16"/></button>
        </div>
      </div>

      <div class="webgis-map-body">
        <div class="webgis-map-measure-tools">
          <button :class="{ active: measureMode === 'distance' }" title="Ukur jarak" @click="measureMode === 'distance' ? clearMeasurement() : startMeasurement('distance')"><Ruler :size="15"/></button>
          <button :class="{ active: measureMode === 'area' }" title="Ukur luas" @click="measureMode === 'area' ? clearMeasurement() : startMeasurement('area')"><Square :size="15"/></button>
          <button v-if="measurePoints.length || measureResult" title="Hapus pengukuran" @click="clearMeasurement"><X :size="15"/></button>
        </div>
        <div v-if="measureMode || measureResult" class="webgis-measure-status">
          <strong>{{ measureMode ? (measureMode === 'distance' ? 'Pengukuran jarak aktif' : 'Pengukuran luas aktif') : 'Hasil pengukuran' }}</strong>
          <span>{{ measureMode ? measureHint : measureResult }}</span>
          <small v-if="measureMode">Klik dua kali pada titik terakhir untuk selesai.</small>
        </div>
        <div class="webgis-map-canvas simtaru-leaflet-map" ref="mapElement">
          <div v-if="loading || isAnyLayerLoading" class="webgis-map-loading simtaru-loading-overlay">
            <span class="webgis-loading-spinner"></span>
            <strong>{{ loading ? 'Memuat WebGIS...' : 'Memuat layer...' }}</strong>
            <small>{{ loading ? 'Mengambil dataset dan daftar layer' : 'Mengambil dan menggambar data spasial' }}</small>
          </div>
          <div class="simtaru-map-attribution">WebGIS SIMTARU</div>
        </div>

        <div v-if="!selectedPlanType" class="webgis-plan-type-backdrop">
        <section class="webgis-plan-type-dialog" role="dialog" aria-modal="true" aria-labelledby="webgis-plan-type-title">
          <span class="webgis-plan-type-eyebrow">PILIH JENIS RENCANA</span>
          <h3 id="webgis-plan-type-title">Peta Tata Ruang Kutai Barat</h3>
          <p>Pilih jenis rencana tata ruang yang ingin Anda jelajahi.</p>
          <div class="webgis-plan-type-options">
            <button type="button" @click="selectedPlanType = 'rtrw'; planCategoryFilter = 'Semua'"><span class="webgis-plan-type-icon"><Layers3 :size="22"/></span><strong>RTRW</strong><small>Rencana Tata Ruang Wilayah Kabupaten</small></button>
            <button type="button" @click="selectedPlanType = 'rdtr'; planCategoryFilter = 'Semua'"><span class="webgis-plan-type-icon"><MapPinned :size="22"/></span><strong>RDTR</strong><small>Rencana Detail Tata Ruang</small></button>
          </div>
        </section>
      </div>
      <aside class="webgis-panel">
          <div class="webgis-panel-tabs">
            <button :class="{ active: activePanel === 'layers' }" @click="activePanel = 'layers'"><Layers3 :size="15"/> Layer</button>
          </div>
          <div class="webgis-panel-content">
            <template v-if="activePanel === 'layers'">
              <div class="webgis-panel-heading"><div><strong>{{ selectedPlanType === 'rdtr' ? 'Rencana Detail Tata Ruang (RDTR)' : 'Rencana Tata Ruang Wilayah (RTRW)' }}</strong><small>{{ filteredPlans.length }} rencana yang telah dipublikasikan</small></div></div>
              <button type="button" class="webgis-plan-switch" @click="selectedPlanType = null">Ganti jenis peta</button><div v-if="planItems.length" class="webgis-plan-filters">
                <button v-for="category in planCategoryOptions" :key="category" :class="{ active: planCategoryFilter === category }" @click="planCategoryFilter = category">{{ category === 'Semua' ? 'Semua' : planCategoryLabel(category) }}</button>
              </div>
              <div v-if="filteredPlans.length" class="webgis-plan-items">
                <label v-for="plan in filteredPlans" :key="plan.id" class="webgis-plan-item" :class="{ unavailable: !plan.layer?.id }">
                  <input type="checkbox" :checked="!!activeLayers[String(plan.layer?.id)]" :disabled="!plan.layer?.id || !layerItems.some(layer => String(layer.id) === String(plan.layer.id))" @change="togglePlanLayer(plan)"/>
                  <span><strong>{{ plan.name }}</strong><small>{{ plan.category }} · {{ plan.plan_type.toUpperCase() }}<template v-if="plan.period"> · {{ plan.period }}</template></small><small v-if="plan.layer">Layer: {{ plan.layer.name }}</small><small v-else class="webgis-plan-unlinked">Belum terhubung ke layer publik</small></span>
                </label>
              </div>
              <p v-else class="webgis-plan-empty">Belum ada rencana published untuk kategori ini.</p>

              <div class="webgis-panel-heading webgis-panel-heading--layers"><div><strong>Informasi Wilayah</strong><small>{{ thematicItems.length }} data tematik yang telah dipublikasikan</small></div></div>
              <div v-if="thematicItems.length" class="webgis-plan-items">
                <label v-for="thematic in thematicItems" :key="thematic.id" class="webgis-plan-item" :class="{ unavailable: !(thematic.layer?.id || thematic.layer_id) }">
                  <input type="checkbox" :checked="!!activeLayers[String(thematic.layer?.id || thematic.layer_id)]" :disabled="!(thematic.layer?.id || thematic.layer_id)" @change="toggleThematicLayer(thematic)"/>
                  <span><strong>{{ thematic.name }}</strong><small>{{ thematic.category }}<template v-if="thematic.year"> · {{ thematic.year }}</template></small><small v-if="thematic.source">Sumber: {{ thematic.source }}</small><small v-if="thematic.layer">Layer: {{ thematic.layer.name }}</small><small v-else class="webgis-plan-unlinked">Belum terhubung ke layer publik</small></span>
                </label>
              </div>
              <p v-else class="webgis-plan-empty">{{ thematicLoadError || 'Belum ada Data Tematik yang dipublikasikan.' }}</p>
              <div v-if="featureSearchResults.length" class="webgis-feature-search-results">
                <strong>Hasil pencarian objek ({{ featureSearchResults.length }})</strong>
                <button v-for="(result, index) in featureSearchResults" :key="`${result.layer.id}-${result.feature.id || index}`" @click="focusSearchResult(result)">
                  <span>{{ result.feature.properties?.name || result.feature.properties?.NAMOBJ || result.feature.properties?.feature_code || `Objek ${index + 1}` }}</span>
                  <small>{{ result.layer.name }}</small>
                </button>
              </div>
              <p v-if="mapError" class="webgis-error">{{ mapError }}</p>
            </template>
            <template v-else>
              <div class="webgis-panel-heading"><div><strong>Identifikasi Objek</strong><small>Informasi objek yang dipilih pada peta</small></div><button type="button" class="webgis-identify-close" @click="activePanel = 'layers'; selectedFeature = null" aria-label="Tutup identifikasi"><X :size="15"/></button></div>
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

.webgis-top-search{width:min(250px,25vw);height:32px;padding:0 10px;border:1px solid #e3eaf2;border-radius:7px;background:#fff;color:#40546f;font-size:9px;outline:none}
.webgis-map-measure-tools{position:absolute;z-index:6;top:112px;right:14px;display:grid;gap:5px;padding:5px;border:1px solid #e0e7ef;border-radius:9px;background:rgba(255,255,255,.97);box-shadow:0 5px 18px rgba(20,43,73,.12)}
.webgis-map-measure-tools button{display:grid;width:32px;height:32px;place-items:center;border:1px solid transparent;border-radius:6px;background:transparent;color:#71839a;cursor:pointer}
.webgis-map-measure-tools button.active,.webgis-map-measure-tools button:hover{background:#edf3fb;color:#244f86}
.webgis-measure-status{position:absolute;z-index:6;top:112px;right:62px;display:grid;gap:4px;max-width:290px;padding:10px 12px;border:1px solid #e3eaf2;border-radius:8px;background:#fff;box-shadow:0 5px 18px rgba(20,43,73,.12)}
.webgis-measure-status strong{font-size:9px;color:#304b6c}.webgis-measure-status span,.webgis-measure-status small{font-size:8px;color:#7b8ba0;line-height:1.5}
.webgis-feature-search-results{display:grid;gap:4px;margin:9px 0;padding:9px;border:1px solid #e6edf5;border-radius:8px;background:#f9fbfd}
.webgis-feature-search-results>strong{font-size:8px;color:#3f5877}
.webgis-feature-search-results button{display:grid;gap:3px;padding:7px;border:0;border-radius:5px;background:#fff;text-align:left;cursor:pointer}
.webgis-feature-search-results button:hover{background:#edf3fb}
.webgis-feature-search-results button span{font-size:8px;color:#405673;font-weight:800}
.webgis-feature-search-results button small{font-size:7px;color:#95a2b1}
.webgis-plan-filters{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}.webgis-plan-filters button{border:1px solid #e2e9f1;border-radius:20px;background:#fff;color:#718198;padding:5px 8px;font-size:8px;font-weight:750;cursor:pointer}.webgis-plan-filters button.active{background:#eaf1fa;border-color:#b9cce2;color:#244f86}.webgis-plan-items{display:grid;gap:6px;margin-bottom:12px}.webgis-plan-item{display:flex;align-items:flex-start;gap:8px;padding:9px;border:1px solid #e8edf3;border-radius:8px;background:#fff;cursor:pointer}.webgis-plan-item input{margin:2px 0 0;accent-color:#315f94}.webgis-plan-item>span{display:grid;gap:3px;min-width:0}.webgis-plan-item strong{font-size:9px;color:#405875;line-height:1.45}.webgis-plan-item small{font-size:8px;color:#8795a6;line-height:1.4}.webgis-plan-item .webgis-plan-unlinked{color:#b27b34}.webgis-plan-item.unavailable{background:#fafbfc}.webgis-plan-empty{margin:6px 0 12px;color:#8996a6;font-size:9px}.webgis-panel-heading--layers{margin-top:10px;padding-top:12px;border-top:1px solid #e9eef4}
@media(max-width:700px){.webgis-top-search{width:130px}.webgis-measure-status{right:55px;max-width:220px}}

.webgis-map-body{position:relative}
.webgis-plan-type-backdrop{position:absolute;inset:0;z-index:1200;display:grid;place-items:center;background:rgba(16,35,61,.34);backdrop-filter:blur(3px);padding:18px}
.webgis-plan-type-dialog{width:min(430px,calc(100% - 24px));padding:24px;border:1px solid #e4eaf1;border-radius:18px;background:#fff;box-shadow:0 24px 70px rgba(20,43,73,.24)}
.webgis-plan-type-eyebrow{font-size:9px;font-weight:900;letter-spacing:1.2px;color:#b08d2e}
.webgis-plan-type-dialog h3{margin:8px 0;color:#1c3b68;font-size:20px}
.webgis-plan-type-dialog p{margin:0 0 18px;color:#8190a3;font-size:12px;line-height:1.6}
.webgis-plan-type-options{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.webgis-plan-type-options button{display:grid;justify-items:start;gap:8px;padding:16px;border:1px solid #e3eaf2;border-radius:12px;background:#fbfcfe;text-align:left;cursor:pointer;transition:.2s}
.webgis-plan-type-options button:hover{border-color:#c6a13b;background:#fffdf7;transform:translateY(-2px)}
.webgis-plan-type-icon{display:grid;place-items:center;width:38px;height:38px;border-radius:10px;background:#eef3fa;color:#315b91}
.webgis-plan-type-options strong{font-size:15px;color:#1d3b65}
.webgis-plan-type-options small{font-size:10px;line-height:1.5;color:#8391a2}
.webgis-identify-close{display:grid;place-items:center;width:28px;height:28px;border:1px solid #e5ebf2;border-radius:7px;background:#fff;color:#64748b;cursor:pointer}
.webgis-identify-close{display:grid;place-items:center;width:28px;height:28px;border:1px solid #e5ebf2;border-radius:7px;background:#fff;color:#64748b;cursor:pointer}
.webgis-plan-switch{margin:0 0 10px;padding:6px 9px;border:1px solid #e3eaf2;border-radius:7px;background:#fff;color:#49627f;font-size:10px;font-weight:700;cursor:pointer}

</style>
