<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'
import { MapPinned, RefreshCw, RotateCcw, LoaderCircle, Eye, EyeOff, Search, Layers3, Info, Globe, GlobeLock, Ruler, Square, Crosshair, MapPin, Copy, Trash2, Check, X } from 'lucide-vue-next'
import { BASEMAPS, DEFAULT_BASEMAP, PANES, basemapHasSeparateLabels, createMapPanes, mountBasemap, unmountBasemap, setLabelsVisible } from '@/utils/webgisBasemaps'
import { haversineDistance, polygonArea, formatDistance, formatArea, formatLatLng, copyText } from '@/utils/webgisMapTools'

const STATUS_OPTIONS = [
  { value: 'published', label: 'Published' },
  { value: 'review', label: 'Review' },
  { value: 'draft', label: 'Draft' },
  { value: '', label: 'Semua status' },
]
const mapElement = ref(null)
const map = ref(null)
const planType = ref(null)
// Default sama dengan WebGIS publik: hanya rencana berstatus Published.
// Admin tetap bisa pindah ke status lain untuk pemeriksaan internal.
const statusFilter = ref('published')
const basemapMode = ref(DEFAULT_BASEMAP)
const labelsVisible = ref(true)
const basemapOptions = Object.values(BASEMAPS).map(({ id, label, title }) => ({ id, label, title }))
const hasSeparateLabels = computed(() => basemapHasSeparateLabels(basemapMode.value))
let mountedBasemap = null
const plans = ref([])
const activeLayers = ref({})
const loading = ref(false)
const error = ref('')
const search = ref('')
const selectedFeature = ref(null)
const layerCache = new Map()
const drawnLayers = new Map()
const loadingIds = ref([])
const layerDetails = ref({})
const visibilityPending = ref([])
let resizeObserver = null

// Tools peta: ukur jarak/luas, baca & salin koordinat, dan titik kustom.
// Sesi lokal saja (tidak disimpan ke server), sama seperti di WebGIS publik.
const measureMode = ref('')
const measurePoints = ref([])
const measureResult = ref('')
const measureLayer = ref(null)
const measureHint = computed(() => measureMode.value === 'distance' ? 'Klik titik-titik pada peta. Klik dua kali untuk menyelesaikan pengukuran.' : 'Klik titik-titik pada peta untuk membentuk poligon. Klik dua kali untuk menyelesaikan pengukuran.')
const activeTool = ref('')
const hoverCoordinate = ref(null)
const pinnedCoordinate = ref(null)
const coordinateCopied = ref(false)
const customPoints = ref([])
const customPointForm = ref({ lat: '', lng: '', label: '' })
let coordinateMarker = null
let customPointsLayer = null
let customPointSeq = 0

function rows(response) {
  const value = unwrap(response)
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(response?.data?.data)) return response.data.data
  return []
}
function collection(response) {
  const value = unwrap(response)
  if (value?.type === 'FeatureCollection') return value
  if (value?.data?.type === 'FeatureCollection') return value.data
  if (response?.data?.type === 'FeatureCollection') return response.data
  return null
}
const visiblePlans = computed(() => plans.value.filter(plan => {
  const q = search.value.trim().toLowerCase()
  return !q || `${plan.name} ${plan.code} ${plan.category} ${plan.dataset?.name || ''} ${plan.layer?.name || ''}`.toLowerCase().includes(q)
}))
const counts = computed(() => ({ total: plans.value.length, linked: plans.value.filter(p => p.layer_id || p.layer?.id).length }))

function initMap() {
  if (!mapElement.value || map.value) return
  map.value = L.map(mapElement.value, { zoomControl: false, preferCanvas: true, zoomAnimation: false, fadeAnimation: false, inertia: false, maxZoom: 19 }).setView([-0.49, 115.76], 9)
  createMapPanes(map.value)
  mountedBasemap = mountBasemap(map.value, basemapMode.value)
  L.control.zoom({ position: 'topright' }).addTo(map.value)
  map.value.on('click', handleMeasureClick)
  map.value.on('dblclick', handleMeasureDoubleClick)
  map.value.on('click', handleToolClick)
  map.value.on('mousemove', handleToolMouseMove)
  map.value.on('mouseout', () => { if (activeTool.value === 'coordinate') hoverCoordinate.value = null })
  resizeObserver = new ResizeObserver(() => map.value?.invalidateSize({ pan: false }))
  resizeObserver.observe(mapElement.value)
}

/* ---------- ukur jarak/luas ---------- */
function startMeasurement(mode) {
  clearTool()
  clearMeasurement()
  measureMode.value = mode
  map.value?.doubleClickZoom?.disable()
}
function clearMeasurement() {
  measureLayer.value?.remove()
  measureLayer.value = null
  measurePoints.value = []
  measureResult.value = ''
  measureMode.value = ''
  map.value?.doubleClickZoom?.enable()
}
function finishMeasurement() {
  const points = measurePoints.value
  if (measureMode.value === 'distance' && points.length >= 2) {
    const meters = points.slice(1).reduce((sum, point, index) => sum + haversineDistance(points[index], point), 0)
    measureResult.value = formatDistance(meters)
  } else if (measureMode.value === 'area' && points.length >= 3) {
    measureResult.value = formatArea(polygonArea(points))
  }
  if (measureLayer.value) measureLayer.value.setStyle?.({ color: '#d18b27', weight: 3, fillOpacity: .16 })
}
function handleMeasureClick(event) {
  if (!measureMode.value) return
  if (measurePoints.value.length && event.originalEvent?.detail > 1) return
  measurePoints.value = [...measurePoints.value, event.latlng]
  if (measureLayer.value) measureLayer.value.remove()
  if (measureMode.value === 'distance') {
    measureLayer.value = L.polyline(measurePoints.value, { pane: PANES.measure, interactive: false, color: '#d18b27', weight: 3, dashArray: '6 5' }).addTo(map.value)
  } else {
    measureLayer.value = L.polygon(measurePoints.value, { pane: PANES.measure, interactive: false, color: '#d18b27', weight: 3, fillOpacity: .12, dashArray: '6 5' }).addTo(map.value)
  }
}
function handleMeasureDoubleClick() {
  if (!measureMode.value) return
  finishMeasurement()
  measureMode.value = ''
  map.value?.doubleClickZoom?.enable()
}

/* ---------- koordinat & titik kustom ---------- */
function startTool(name) {
  clearMeasurement()
  if (activeTool.value === name) { clearTool(); return }
  clearTool()
  activeTool.value = name
}
function clearTool() {
  activeTool.value = ''
  hoverCoordinate.value = null
  pinnedCoordinate.value = null
  coordinateCopied.value = false
  coordinateMarker?.remove()
  coordinateMarker = null
}
function handleToolMouseMove(event) {
  if (activeTool.value !== 'coordinate') return
  hoverCoordinate.value = event.latlng
}
function handleToolClick(event) {
  if (!activeTool.value) return
  if (activeTool.value === 'coordinate') {
    pinnedCoordinate.value = event.latlng
    coordinateCopied.value = false
    coordinateMarker?.remove()
    coordinateMarker = L.circleMarker(event.latlng, {
      pane: PANES.measure, radius: 6, color: '#1d7a5f', weight: 2, fillColor: '#2fae82', fillOpacity: .9,
    }).addTo(map.value)
    return
  }
  if (activeTool.value === 'point') addCustomPointAt(event.latlng)
}
async function copyPinnedCoordinate() {
  if (!pinnedCoordinate.value) return
  coordinateCopied.value = await copyText(formatLatLng(pinnedCoordinate.value))
  if (coordinateCopied.value) window.setTimeout(() => { coordinateCopied.value = false }, 1800)
}
function renderCustomPoint(point) {
  const marker = L.marker([point.lat, point.lng], { pane: PANES.measure })
    .bindPopup(`<strong>${point.label}</strong><br>${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`)
  marker.addTo(customPointsLayer)
  point.marker = marker
}
function addCustomPointAt(latlng, label) {
  customPointSeq += 1
  const point = { id: customPointSeq, lat: latlng.lat, lng: latlng.lng, label: label || `Titik ${customPointSeq}` }
  customPointsLayer ||= L.layerGroup().addTo(map.value)
  renderCustomPoint(point)
  customPoints.value = [...customPoints.value, point]
}
function addCustomPointFromForm() {
  const lat = Number(customPointForm.value.lat)
  const lng = Number(customPointForm.value.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return
  addCustomPointAt({ lat, lng }, customPointForm.value.label.trim() || undefined)
  customPointForm.value = { lat: '', lng: '', label: '' }
}
function removeCustomPoint(id) {
  const point = customPoints.value.find(item => item.id === id)
  point?.marker?.remove()
  customPoints.value = customPoints.value.filter(item => item.id !== id)
}
function clearCustomPoints() {
  customPoints.value.forEach(point => point.marker?.remove())
  customPoints.value = []
}
function clearDrawn() {
  for (const layer of drawnLayers.values()) map.value?.removeLayer(layer)
  drawnLayers.clear()
  activeLayers.value = {}
  selectedFeature.value = null
}
async function loadPlans() {
  if (!planType.value) return
  loading.value = true
  error.value = ''
  clearDrawn()
  try {
    const response = await simtaruApi.gis.plans.list({
      plan_type: planType.value,
      status: statusFilter.value || undefined,
      per_page: 100,
    })
    plans.value = rows(response)
    if (!plans.value.length) {
      const statusLabel = STATUS_OPTIONS.find(o => o.value === statusFilter.value)?.label || 'yang cocok'
      error.value = `Belum ada data ${planType.value.toUpperCase()} berstatus ${statusLabel}.`
    }
  } catch (err) {
    plans.value = []
    error.value = apiMessage(err, 'Data rencana tata ruang gagal dimuat.')
  } finally {
    loading.value = false
    await nextTick()
    map.value?.invalidateSize({ pan: false })
  }
  loadLayerDetails()
}

// Status "tampil ke publik" (is_visible) bukan bagian dari respons daftar
// rencana (ringkas untuk publik) — ambil detail layer lengkap di latar
// belakang supaya panel admin bisa menampilkan & mengubahnya.
async function loadLayerDetails() {
  const ids = [...new Set(plans.value.map(plan => plan.layer_id || plan.layer?.id).filter(Boolean))]
  await Promise.all(ids.map(async (id) => {
    const key = String(id)
    if (layerDetails.value[key]) return
    try {
      const layer = await getLayer({ layer_id: id })
      layerDetails.value = { ...layerDetails.value, [key]: layer }
    } catch {
      // Diamkan: baris tetap tampil tanpa metadata/toggle visibilitas publik.
    }
  }))
}

async function toggleLayerVisibility(plan) {
  const id = plan.layer_id || plan.layer?.id
  if (!id) return
  const key = String(id)
  if (visibilityPending.value.includes(key)) return
  const current = layerDetails.value[key]
  const nextVisible = !(current?.is_visible ?? false)
  visibilityPending.value = [...visibilityPending.value, key]
  try {
    await simtaruApi.gis.updateLayer(id, { is_visible: nextVisible })
    layerDetails.value = { ...layerDetails.value, [key]: { ...current, is_visible: nextVisible } }
    layerCache.delete(key)
  } catch (err) {
    error.value = `${plan.name}: ${apiMessage(err, 'Status tampil publik gagal diubah.')}`
  } finally {
    visibilityPending.value = visibilityPending.value.filter(value => value !== key)
  }
}
async function getLayer(plan) {
  const id = plan.layer_id || plan.layer?.id
  if (!id) throw new Error('Data rencana ini belum terhubung ke layer geospasial.')
  if (layerCache.has(String(id))) return layerCache.get(String(id))
  const response = await simtaruApi.gis.layer(id)
  const payload = unwrap(response)
  const layer = payload?.layer || payload?.data?.layer || payload?.data || payload
  if (!layer?.id) throw new Error('Detail layer tidak ditemukan.')
  layerCache.set(String(id), layer)
  return layer
}
function drawFeatureCollection(plan, layer, geojson) {
  const cfg = layer.style || {}
  const color = cfg.color || cfg.stroke || '#527da8'
  const fillColor = cfg.fillColor || cfg.fill || color
  const resolveColor = feature => {
    const properties = feature?.properties || {}
    const candidates = cfg.attributeCandidates || Object.keys(cfg.rulesByAttribute || {})
    for (const key of candidates) {
      const actualKey = Object.keys(properties).find(name => name.toUpperCase() === String(key).toUpperCase())
      const raw = actualKey ? properties[actualKey] : properties[key]
      if (raw === undefined || raw === null) continue
      const rawValue = String(raw).trim().toUpperCase()
      const value = rawValue.replace(/[\\s_\\-\\/]+/g, ' ')
      const rules = cfg.rulesByAttribute?.[key] || cfg.rulesByAttribute?.[String(key).toUpperCase()] || {}
      const resolved = rules[rawValue] || rules[value]
        || (key === cfg.attribute ? (cfg.rules?.[rawValue] || cfg.rules?.[value]) : null)
      if (resolved) return resolved
    }
    return color
  }
  return L.geoJSON(geojson, {
    pane: PANES.thematic,
    style: feature => {
      const polygon = String(feature?.geometry?.type || '').includes('Polygon')
      const resolved = resolveColor(feature)
      return {
        color: polygon ? '#56616B' : resolved,
        weight: polygon ? 0.55 : Number(cfg.weight ?? 1.7),
        opacity: polygon ? 0.62 : Number(cfg.opacity ?? .92),
        fillColor: resolved,
        fillOpacity: polygon ? Number(cfg.fillOpacity ?? .68) : 0.12,
      }
    },
    pointToLayer: (feature, latlng) => {
      const resolved = resolveColor(feature)
      return L.circleMarker(latlng, { radius: Number(cfg.radius || 5), color: '#fff', weight: 1, fillColor: resolved, fillOpacity: .95 })
    },
    onEachFeature: (feature, featureLayer) => featureLayer.on('click', () => {
      if (measureMode.value || activeTool.value) return
      selectedFeature.value = { planName: plan.name, layerName: layer.name || plan.layer?.name, properties: feature.properties || {} }
    }),
  })
}
async function togglePlan(plan) {
  const id = String(plan.id)
  const enabling = !activeLayers.value[id]
  if (!enabling) {
    const drawn = drawnLayers.get(id)
    if (drawn) map.value?.removeLayer(drawn)
    drawnLayers.delete(id)
    activeLayers.value = { ...activeLayers.value, [id]: false }
    return
  }
  if (loadingIds.value.includes(id)) return
  loadingIds.value = [...loadingIds.value, id]
  try {
    const layer = await getLayer(plan)
    const response = await simtaruApi.gis.featuresGeoJson(layer.id, { limit: 5000 })
    const geojson = collection(response)
    if (!geojson) throw new Error('Respons GeoJSON tidak valid.')
    const drawn = drawFeatureCollection(plan, layer, geojson)
    drawn.addTo(map.value)
    drawnLayers.set(id, drawn)
    activeLayers.value = { ...activeLayers.value, [id]: true }
    const bounds = drawn.getBounds?.()
    if (bounds?.isValid()) map.value.fitBounds(bounds.pad(.1), { maxZoom: 15 })
  } catch (err) {
    error.value = `${plan.name}: ${apiMessage(err, 'Layer gagal ditampilkan.')}`
    activeLayers.value = { ...activeLayers.value, [id]: false }
  } finally {
    loadingIds.value = loadingIds.value.filter(value => value !== id)
  }
}
function setBasemapMode(mode) {
  if (!BASEMAPS[mode] || mode === basemapMode.value) return
  basemapMode.value = mode
  if (!map.value) return
  const previous = mountedBasemap
  mountedBasemap = mountBasemap(map.value, mode)
  if (previous) unmountBasemap(map.value, previous)
  setLabelsVisible(map.value, labelsVisible.value)
}
function toggleMapLabels() {
  labelsVisible.value = !labelsVisible.value
  if (map.value) setLabelsVisible(map.value, labelsVisible.value)
}
function resetView() {
  const bounds = L.latLngBounds([])
  for (const [id, layer] of drawnLayers) if (activeLayers.value[id] && layer.getBounds?.().isValid()) bounds.extend(layer.getBounds())
  if (bounds.isValid()) map.value?.fitBounds(bounds.pad(.1), { maxZoom: 15 })
  else map.value?.setView([-0.49, 115.76], 9)
}
async function refresh() { layerCache.clear(); await loadPlans() }
async function selectPlanType(type) {
  planType.value = type
  // Kanvas peta baru ada di DOM setelah gate RDTR/RTRW tertutup.
  await nextTick()
  initMap()
}
function teardownTools() {
  clearMeasurement()
  clearTool()
  clearCustomPoints()
  customPointsLayer = null
}
function resetPlanType() {
  clearDrawn()
  plans.value = []
  layerDetails.value = {}
  error.value = ''
  planType.value = null
  // Kanvas peta akan dilepas dari DOM di balik gate RDTR/RTRW; bongkar
  // instance Leaflet lama supaya selectPlanType() berikutnya bisa initMap()
  // ulang pada elemen baru, bukan diam karena map.value masih terisi.
  teardownTools()
  resizeObserver?.disconnect()
  resizeObserver = null
  if (map.value && mountedBasemap) unmountBasemap(map.value, mountedBasemap)
  mountedBasemap = null
  map.value?.remove()
  map.value = null
}
watch(planType, loadPlans)
watch(statusFilter, () => { if (planType.value) loadPlans() })
onBeforeUnmount(() => { teardownTools(); resizeObserver?.disconnect(); if (map.value && mountedBasemap) unmountBasemap(map.value, mountedBasemap); mountedBasemap = null; map.value?.remove(); map.value = null })
</script>

<template>
  <section class="admin-plan-map">
    <header class="admin-plan-map__intro">
      <div><span class="admin-plan-map__eyebrow">VISUALISASI GEOSPASIAL INTERNAL</span><h2>Peta &amp; Layer</h2><p>Pratinjau data rencana tata ruang, default hanya status Published — sama seperti yang dilihat pengguna di WebGIS publik. Status lain bisa dipilih untuk pemeriksaan internal.</p></div>
      <MapPinned :size="34"/>
    </header>
    <section class="admin-plan-map__card">
      <div v-if="!planType" class="admin-plan-type-gate">
        <span class="admin-plan-type-eyebrow">PILIH JENIS RENCANA</span>
        <h3>Jenis rencana mana yang ingin diperiksa?</h3>
        <p>Pilihan ini menentukan data rencana (Draft, Review, Published) yang dimuat ke peta internal.</p>
        <div class="admin-plan-type-options">
          <button type="button" @click="selectPlanType('rtrw')"><Layers3 :size="22"/><strong>RTRW</strong><small>Rencana Tata Ruang Wilayah Kabupaten</small></button>
          <button type="button" @click="selectPlanType('rdtr')"><MapPinned :size="22"/><strong>RDTR</strong><small>Rencana Detail Tata Ruang</small></button>
        </div>
      </div>
      <template v-else>
        <header class="admin-plan-map__toolbar">
          <div><strong><Layers3 :size="17"/> Peta Rencana Tata Ruang · {{ planType.toUpperCase() }}</strong><small>{{ counts.total }} rencana · {{ counts.linked }} terhubung ke layer</small></div>
          <div class="admin-plan-map__actions">
            <label class="admin-plan-map__status-filter">
              <span>Status</span>
              <select v-model="statusFilter">
                <option v-for="option in STATUS_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
              </select>
            </label>
            <button type="button" @click="resetPlanType"><RotateCcw :size="14"/> Ganti jenis rencana</button>
            <button type="button" @click="refresh" :disabled="loading"><RefreshCw :size="14"/> Muat ulang</button>
            <button type="button" @click="resetView"><RotateCcw :size="14"/> Reset tampilan</button>
          </div>
        </header>
        <div class="admin-plan-map__body">
          <div class="admin-plan-map__canvas-wrap">
            <div ref="mapElement" class="admin-plan-map__canvas"></div>
            <div class="admin-plan-map__basemap" role="group" aria-label="Pengaturan tampilan peta">
              <button v-for="option in basemapOptions" :key="option.id" type="button" :class="{ active: basemapMode === option.id }" :title="option.title" @click="setBasemapMode(option.id)">{{ option.label }}</button>
              <button type="button" class="is-toggle" :class="{ active: labelsVisible && hasSeparateLabels }" :disabled="!hasSeparateLabels" title="Tampilkan atau sembunyikan label jalan, sungai, dan permukiman" @click="toggleMapLabels">Label</button>
            </div>
            <div class="admin-plan-map__tools" role="group" aria-label="Tools peta">
              <button type="button" :class="{ active: measureMode === 'distance' }" title="Ukur jarak" @click="measureMode === 'distance' ? clearMeasurement() : startMeasurement('distance')"><Ruler :size="15"/></button>
              <button type="button" :class="{ active: measureMode === 'area' }" title="Ukur luas" @click="measureMode === 'area' ? clearMeasurement() : startMeasurement('area')"><Square :size="15"/></button>
              <button type="button" :class="{ active: activeTool === 'coordinate' }" title="Lihat &amp; salin koordinat" @click="startTool('coordinate')"><Crosshair :size="15"/></button>
              <button type="button" :class="{ active: activeTool === 'point' }" title="Buat titik koordinat sendiri" @click="startTool('point')"><MapPin :size="15"/></button>
              <button v-if="measurePoints.length || measureResult" type="button" title="Hapus pengukuran" @click="clearMeasurement"><X :size="15"/></button>
            </div>
            <div v-if="measureMode || measureResult" class="admin-plan-map__tool-status">
              <strong>{{ measureMode ? (measureMode === 'distance' ? 'Pengukuran jarak aktif' : 'Pengukuran luas aktif') : 'Hasil pengukuran' }}</strong>
              <span>{{ measureMode ? measureHint : measureResult }}</span>
              <small v-if="measureMode">Klik dua kali pada titik terakhir untuk selesai.</small>
            </div>
            <div v-if="activeTool === 'coordinate'" class="admin-plan-map__tool-status">
              <strong>Baca koordinat</strong>
              <span>{{ hoverCoordinate ? formatLatLng(hoverCoordinate) : 'Gerakkan kursor pada peta...' }}</span>
              <small v-if="pinnedCoordinate">Titik disematkan: {{ formatLatLng(pinnedCoordinate) }}</small>
              <button v-if="pinnedCoordinate" type="button" class="admin-plan-map__tool-copy" @click="copyPinnedCoordinate">
                <Check v-if="coordinateCopied" :size="12"/><Copy v-else :size="12"/> {{ coordinateCopied ? 'Tersalin' : 'Salin koordinat' }}
              </button>
              <small>Klik peta untuk menyematkan titik yang ingin disalin.</small>
            </div>
            <div v-if="activeTool === 'point'" class="admin-plan-map__tool-status admin-plan-map__tool-points">
              <strong>Buat titik kustom</strong>
              <span>Klik peta untuk menaruh titik, atau isi koordinat manual:</span>
              <div class="admin-plan-map__tool-point-form">
                <input v-model="customPointForm.lat" type="number" step="any" placeholder="Lintang (lat)">
                <input v-model="customPointForm.lng" type="number" step="any" placeholder="Bujur (lng)">
                <input v-model="customPointForm.label" type="text" placeholder="Label (opsional)">
                <button type="button" @click="addCustomPointFromForm">Tambah</button>
              </div>
              <ul v-if="customPoints.length" class="admin-plan-map__tool-point-list">
                <li v-for="point in customPoints" :key="point.id">
                  <span><b>{{ point.label }}</b><small>{{ point.lat.toFixed(5) }}, {{ point.lng.toFixed(5) }}</small></span>
                  <button type="button" title="Hapus titik" @click="removeCustomPoint(point.id)"><Trash2 :size="12"/></button>
                </li>
              </ul>
            </div>
          </div>
          <aside class="admin-plan-map__panel">
            <label class="admin-plan-map__search"><Search :size="15"/><input v-model="search" placeholder="Cari rencana atau layer..."/></label>
            <div class="admin-plan-map__panel-title"><strong>{{ planType.toUpperCase() }} · Daftar Rencana</strong><small>Status: {{ STATUS_OPTIONS.find(o => o.value === statusFilter)?.label || 'Semua status' }}. Ikon globe mengatur tampil-tidaknya layer di WebGIS publik.</small></div>
            <div v-if="loading" class="admin-plan-map__state"><LoaderCircle class="spin" :size="17"/> Memuat data...</div>
            <div v-for="plan in visiblePlans" :key="plan.id" class="admin-plan-map__row">
              <label class="admin-plan-map__row-check">
                <input type="checkbox" :checked="!!activeLayers[plan.id]" :disabled="!plan.layer_id && !plan.layer?.id || loadingIds.includes(String(plan.id))" @change="togglePlan(plan)"/>
                <span class="admin-plan-map__row-copy">
                  <b>{{ plan.name }}</b>
                  <small>{{ plan.category || 'Tanpa kategori' }} · {{ plan.status || 'draft' }}</small>
                  <small>{{ plan.dataset?.name || 'Dataset belum tersedia' }}</small>
                  <small>Layer: {{ plan.layer?.name || (plan.layer_id ? 'Terhubung' : 'Belum dihubungkan') }}</small>
                  <small v-if="layerDetails[String(plan.layer_id || plan.layer?.id)]" class="admin-plan-map__row-meta">
                    {{ layerDetails[String(plan.layer_id || plan.layer?.id)].geometry_type || '—' }}
                    · {{ layerDetails[String(plan.layer_id || plan.layer?.id)].feature_count ?? 0 }} fitur
                    · impor {{ layerDetails[String(plan.layer_id || plan.layer?.id)].import_status || '—' }}
                  </small>
                </span>
                <LoaderCircle v-if="loadingIds.includes(String(plan.id))" class="spin" :size="15"/>
                <Eye v-else-if="activeLayers[plan.id]" :size="15"/>
                <EyeOff v-else :size="15"/>
              </label>
              <button
                v-if="plan.layer_id || plan.layer?.id"
                type="button"
                class="admin-plan-map__row-visibility"
                :class="{ 'is-public': layerDetails[String(plan.layer_id || plan.layer?.id)]?.is_visible }"
                :disabled="visibilityPending.includes(String(plan.layer_id || plan.layer?.id))"
                :title="layerDetails[String(plan.layer_id || plan.layer?.id)]?.is_visible ? 'Tampil di WebGIS publik — klik untuk sembunyikan' : 'Tersembunyi dari WebGIS publik — klik untuk tampilkan'"
                @click="toggleLayerVisibility(plan)"
              >
                <LoaderCircle v-if="visibilityPending.includes(String(plan.layer_id || plan.layer?.id))" class="spin" :size="13"/>
                <Globe v-else-if="layerDetails[String(plan.layer_id || plan.layer?.id)]?.is_visible" :size="13"/>
                <GlobeLock v-else :size="13"/>
                {{ layerDetails[String(plan.layer_id || plan.layer?.id)]?.is_visible ? 'Publik' : 'Internal' }}
              </button>
            </div>
            <p v-if="!loading && !visiblePlans.length" class="admin-plan-map__empty">Tidak ada rencana yang cocok.</p>
            <div v-if="error" class="admin-plan-map__error"><Info :size="14"/>{{ error }}</div>
            <section v-if="selectedFeature" class="admin-plan-map__identify"><strong>Identifikasi Objek</strong><small>{{ selectedFeature.planName }} · {{ selectedFeature.layerName }}</small><div v-for="(value,key) in selectedFeature.properties" :key="key"><span>{{ key }}</span><b>{{ String(value ?? '—') }}</b></div></section>
          </aside>
        </div>
        <footer class="admin-plan-map__foot">Peta internal menampilkan seluruh rencana tanpa bergantung pada status publikasi. Tombol "Publik/Internal" mengubah apakah layer tersebut ikut tampil di WebGIS publik. Simbolisasi mengikuti standar otomatis sistem.</footer>
      </template>
    </section>
  </section>
</template>

<style scoped>
.admin-plan-map{display:grid;gap:18px;color:#31445e}.admin-plan-map__intro{display:flex;justify-content:space-between;align-items:center;padding:22px 25px;border:1px solid #e5ebf3;border-radius:15px;background:linear-gradient(120deg,#fff,#f4f7fb)}.admin-plan-map__intro h2{margin:5px 0;color:#1d385d;font-size:22px}.admin-plan-map__intro p{margin:0;color:#8290a2;font-size:12px}.admin-plan-map__intro>svg{color:#456b98}.admin-plan-map__eyebrow{color:#b08b2f;font-size:9px;font-weight:900;letter-spacing:1.5px}.admin-plan-map__card{overflow:hidden;border:1px solid #e4eaf1;border-radius:14px;background:#fff;box-shadow:0 8px 25px #1d35570a}.admin-plan-map__toolbar{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:15px 18px;border-bottom:1px solid #edf1f5}.admin-plan-map__toolbar>div:first-child{display:grid;gap:5px}.admin-plan-map__toolbar strong{display:flex;align-items:center;gap:8px;color:#304a6b;font-size:13px}.admin-plan-map__toolbar small{color:#91a0b1;font-size:10px}.admin-plan-map__actions{display:flex;align-items:center;gap:7px}.admin-plan-map__actions>button{display:flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;color:#526780;font-size:10px;cursor:pointer}.admin-plan-map__status-filter{display:flex;align-items:center;gap:6px;padding:0 4px 0 10px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;color:#8290a2;font-size:10px;font-weight:700}.admin-plan-map__status-filter select{border:0;outline:0;background:transparent;padding:8px 6px;color:#405875;font-size:10px;font-weight:800;cursor:pointer}.admin-plan-map__body{display:grid;grid-template-columns:minmax(0,1fr) 330px;min-height:610px}.admin-plan-map__canvas-wrap{position:relative;min-width:0;min-height:610px;isolation:isolate;overflow:hidden;background:#e8eef2}.admin-plan-map__canvas{position:absolute;inset:0;width:100%;height:100%;min-height:610px;background:#e8eef2}.admin-plan-map__basemap{position:absolute;z-index:500;top:14px;left:14px;display:flex;gap:3px;padding:4px;border:1px solid rgba(209,219,230,.9);border-radius:10px;background:rgba(255,255,255,.96);box-shadow:0 5px 18px rgba(20,43,73,.13)}.admin-plan-map__basemap button{border:0;border-radius:7px;padding:7px 11px;background:transparent;color:#60738a;font-size:10px;font-weight:800;cursor:pointer;white-space:nowrap}.admin-plan-map__basemap button.active{background:#173f70;color:#fff}.admin-plan-map__basemap button.is-toggle{border-left:1px solid #e3eaf1;margin-left:2px}.admin-plan-map__basemap button.is-toggle.active{background:#eaf3ff;color:#1d568d}.admin-plan-map__basemap button:disabled{opacity:.45;cursor:not-allowed}
.admin-plan-map__tools{position:absolute;z-index:500;top:70px;right:14px;display:grid;gap:5px;padding:5px;border:1px solid rgba(209,219,230,.9);border-radius:10px;background:rgba(255,255,255,.96);box-shadow:0 5px 18px rgba(20,43,73,.13)}
.admin-plan-map__tools button{display:grid;width:32px;height:32px;place-items:center;border:1px solid transparent;border-radius:6px;background:transparent;color:#71839a;cursor:pointer}
.admin-plan-map__tools button.active,.admin-plan-map__tools button:hover{background:#edf3fb;color:#244f86}
.admin-plan-map__tool-status{position:absolute;z-index:500;top:70px;right:62px;display:grid;gap:4px;max-width:230px;padding:10px 12px;border:1px solid #e3eaf2;border-radius:8px;background:#fff;box-shadow:0 5px 18px rgba(20,43,73,.12)}
.admin-plan-map__tool-status strong{font-size:10px;color:#304b6c}
.admin-plan-map__tool-status span,.admin-plan-map__tool-status small{font-size:9px;color:#7b8ba0;line-height:1.5}
.admin-plan-map__tool-copy{display:flex;align-items:center;gap:5px;width:max-content;padding:5px 9px;border:1px solid #cfe3d8;border-radius:6px;background:#eefbf2;color:#1f8c53;font-size:9px;font-weight:800;cursor:pointer}
.admin-plan-map__tool-point-form{display:grid;gap:5px;margin-top:3px}
.admin-plan-map__tool-point-form input{padding:6px 8px;border:1px solid #e3eaf2;border-radius:6px;font-size:10px;color:#3c4c63}
.admin-plan-map__tool-point-form button{padding:6px 8px;border:0;border-radius:6px;background:#244c7a;color:#fff;font-size:10px;font-weight:800;cursor:pointer}
.admin-plan-map__tool-point-list{list-style:none;display:grid;gap:5px;margin:6px 0 0;padding:0;max-height:140px;overflow:auto}
.admin-plan-map__tool-point-list li{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 7px;border:1px solid #edf1f5;border-radius:6px;background:#f9fafc}
.admin-plan-map__tool-point-list li span{display:grid;gap:1px;min-width:0}
.admin-plan-map__tool-point-list li b{font-size:10px;color:#304b6c}
.admin-plan-map__tool-point-list li small{font-size:9px;color:#8998aa}
.admin-plan-map__tool-point-list li button{flex:none;border:0;background:transparent;color:#b35b50;cursor:pointer}.admin-plan-map__panel{display:flex;flex-direction:column;gap:9px;max-height:610px;overflow:auto;padding:13px;border-left:1px solid #e9eef4}.admin-plan-map__search{display:flex;align-items:center;gap:8px;padding:9px;border:1px solid #e5ebf2;border-radius:8px;color:#8292a6}.admin-plan-map__search input{width:100%;border:0;outline:0;color:#435873;font-size:11px}.admin-plan-map__panel-title{display:grid;gap:4px;padding:6px 2px}.admin-plan-map__panel-title strong{font-size:11px;color:#344d6c}.admin-plan-map__panel-title small{font-size:9px;color:#91a0b1}.admin-plan-map__row{display:flex;align-items:center;gap:7px;padding:10px;border:1px solid #e8edf3;border-radius:9px}.admin-plan-map__row-check{display:flex;flex:1;align-items:flex-start;gap:9px;min-width:0;cursor:pointer}.admin-plan-map__row-check input{margin-top:3px;accent-color:#315d8e}.admin-plan-map__row-copy{display:grid;flex:1;gap:4px;min-width:0}.admin-plan-map__row-copy b{color:#405875;font-size:10px;line-height:1.4}.admin-plan-map__row-copy small{color:#91a0b1;font-size:9px;overflow-wrap:anywhere}.admin-plan-map__row-meta{color:#a6b2c2;font-style:italic}.admin-plan-map__row-visibility{display:flex;flex:none;align-items:center;gap:4px;padding:6px 8px;border:1px solid #e3eaf2;border-radius:999px;background:#f6f8fb;color:#8290a2;font-size:9px;font-weight:800;cursor:pointer;white-space:nowrap}.admin-plan-map__row-visibility.is-public{border-color:#bfe3cc;background:#eefbf2;color:#1f8c53}.admin-plan-map__row-visibility:disabled{opacity:.6;cursor:not-allowed}
.admin-plan-type-gate{display:grid;justify-items:center;gap:10px;padding:60px 30px;text-align:center}.admin-plan-type-eyebrow{color:#b08b2f;font-size:9px;font-weight:900;letter-spacing:1.5px}.admin-plan-type-gate h3{margin:0;color:#1d385d;font-size:19px}.admin-plan-type-gate>p{margin:0;max-width:420px;color:#8290a2;font-size:12px}.admin-plan-type-options{display:flex;gap:14px;margin-top:10px;flex-wrap:wrap;justify-content:center}.admin-plan-type-options button{display:grid;justify-items:center;gap:8px;width:190px;padding:22px 16px;border:1px solid #e3eaf2;border-radius:14px;background:#fff;color:#304a6b;cursor:pointer;transition:transform .15s,border-color .15s,box-shadow .15s}.admin-plan-type-options button:hover{transform:translateY(-2px);border-color:#244c7a;box-shadow:0 10px 25px #1d35570f}.admin-plan-type-options button strong{font-size:14px}.admin-plan-type-options button small{color:#91a0b1;font-size:10px;line-height:1.5}.admin-plan-map__state,.admin-plan-map__empty{display:flex;align-items:center;gap:7px;padding:12px;color:#8795a7;font-size:10px}.admin-plan-map__error{display:flex;gap:7px;padding:9px;border-radius:8px;background:#fff4f1;color:#b35b50;font-size:10px;line-height:1.5}.admin-plan-map__identify{display:grid;gap:7px;margin-top:5px;padding:10px;border-radius:9px;background:#f5f8fc}.admin-plan-map__identify strong{font-size:10px}.admin-plan-map__identify small{font-size:9px;color:#8998aa}.admin-plan-map__identify div{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #e7edf4;padding-top:5px;font-size:9px}.admin-plan-map__identify div span{color:#8795a7}.admin-plan-map__identify div b{max-width:60%;overflow-wrap:anywhere;text-align:right;color:#4d617b}.admin-plan-map__foot{padding:11px 16px;border-top:1px solid #edf1f5;color:#8998a9;font-size:10px}.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}@media(max-width:850px){.admin-plan-map__body{grid-template-columns:1fr}.admin-plan-map__canvas-wrap{min-height:420px}.admin-plan-map__canvas{min-height:420px}.admin-plan-map__panel{max-height:340px;border-left:0;border-top:1px solid #e9eef4}.admin-plan-map__toolbar{align-items:flex-start;flex-direction:column}.admin-plan-map__actions{flex-wrap:wrap}}
</style>
