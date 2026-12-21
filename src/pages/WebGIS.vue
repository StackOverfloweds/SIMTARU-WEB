<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Layers3, MapPinned, RotateCcw, Maximize2, RefreshCw, LoaderCircle, Info, Search, Ruler, Square, X, Crosshair, MapPin, Copy, Trash2, Check } from 'lucide-vue-next'
import { simtaruApi } from '../services/simtaru'
import { unwrap, apiMessage } from '../services/api'
import { validFeature, featuresBounds, darkenColor } from '../utils/webgisGeometry'
import '../utils/leafletCanvasGuard'
import { createIncrementalBuilder, runWithLimit } from '../utils/webgisBuilder'
import { BASEMAPS, DEFAULT_BASEMAP, PANES, basemapHasSeparateLabels, createMapPanes, mountBasemap, unmountBasemap, unmountLabels, setLabelsVisible } from '../utils/webgisBasemaps'
import { haversineDistance, polygonArea, formatDistance, formatArea, formatLatLng, copyText } from '../utils/webgisMapTools'

const mapElement = ref(null)
// Instance Leaflet wajib shallowRef: ref() biasa membungkusnya dengan reactive proxy
// sehingga setiap akses properti peta ikut dilacak Vue dan memperlambat render.
const map = shallowRef(null)
const basemapMode = ref(DEFAULT_BASEMAP)
const labelsVisible = ref(true)
const basemapOptions = Object.values(BASEMAPS).map(({ id, label, title }) => ({ id, label, title }))
const labelStatus = ref('idle') // status lapisan nama permukiman/jalan: idle | loading | ready | error
const hasSeparateLabels = computed(() => basemapHasSeparateLabels(basemapMode.value))
const datasets = ref([])
const planItems = ref([])
const planCategoryFilter = ref('Semua')
const selectedPlanType = ref(null)
const fieldAliasMap = ref({})
const layerItems = ref([])
const activeLayers = ref({})
const loading = ref(false)
const loadingLayerIds = ref([])
const mapError = ref('')
const featureSearch = ref('')
const layerSearch = ref('')
const featureSearchResults = ref([])
const featureSearchLoading = ref(false)
const measureMode = ref('')
const measurePoints = ref([])
const measureResult = ref('')
const measureLayer = ref(null)
const measureHint = computed(() => measureMode.value === 'distance' ? 'Klik titik-titik pada peta. Klik dua kali untuk menyelesaikan pengukuran.' : 'Klik titik-titik pada peta untuk membentuk poligon. Klik dua kali untuk menyelesaikan pengukuran.')

// Tool koordinat: baca posisi kursor secara langsung, lalu "tarik" (pin) satu
// titik untuk disalin. Tool titik kustom: buat penanda sendiri di peta atau
// lewat input lat/lng manual. Keduanya hanya berlaku untuk sesi ini (tidak
// disimpan ke server) dan saling eksklusif dengan measureMode di atas.
const activeTool = ref('')
const hoverCoordinate = ref(null)
const pinnedCoordinate = ref(null)
const coordinateCopied = ref(false)
const customPoints = ref([])
const customPointForm = ref({ lat: '', lng: '', label: '' })
let coordinateMarker = null
let customPointsLayer = null
let customPointSeq = 0
const selectedFeature = ref(null)
const activePanel = ref('layers')
const defaultCenter = [-0.49, 115.76]
let resizeObserver

const planCategoryOptions = computed(() => ['Semua', ...new Set(planItems.value.map(plan => plan.category).filter(Boolean))])
const filteredPlans = computed(() => planItems.value.filter(plan => {
  const typeMatch = !selectedPlanType.value || String(plan.plan_type || '').toLowerCase() === selectedPlanType.value
  const categoryMatch = planCategoryFilter.value === 'Semua' || plan.category === planCategoryFilter.value
  const needle = layerSearch.value.trim().toLocaleLowerCase('id-ID')
  const searchable = [plan.name, plan.category, plan.plan_type, plan.period, plan.layer?.name]
    .filter(Boolean).join(' ').toLocaleLowerCase('id-ID')
  return typeMatch && categoryMatch && (!needle || searchable.includes(needle))
}))
const selectablePlanLayerIds = computed(() => [...new Set(filteredPlans.value
  .filter(plan => plan.layer?.id && layerItems.value.some(layer => String(layer.id) === String(plan.layer.id)))
  .map(plan => String(plan.layer.id)))])
const allFilteredLayersSelected = computed(() => selectablePlanLayerIds.value.length > 0
  && selectablePlanLayerIds.value.every(id => !!activeLayers.value[id]))
const someFilteredLayersSelected = computed(() => selectablePlanLayerIds.value.some(id => !!activeLayers.value[id]))
const planCategoryLabel = category => ({
  'Pola Ruang': 'Pola Ruang',
  'Struktur Ruang': 'Struktur Ruang',
  'Kawasan Strategis': 'Kawasan Strategis',
}[category] || category)
const loadedFeatures = computed(() => layerItems.value.reduce((total, layer) => total + (layer.featureCount || 0), 0))
const activeLegendEntries = computed(() => {
  const entries = []
  const seen = new Set()
  layerItems.value.forEach((layer, index) => {
    if (!activeLayers.value[String(layer.id)]) return
    const config = layer.defaultStyle?.style_config || layer.style || {}
    const fallback = config.fillColor || config.color || palette[index % palette.length]
    const rulesByAttribute = config.rulesByAttribute || {}
    const rules = Object.values(rulesByAttribute).find(value => value && typeof value === 'object' && !Array.isArray(value)) || {}
    const ruleEntries = Object.entries(rules)
    if (ruleEntries.length) {
      ruleEntries.forEach(([label, style]) => {
        const color = typeof style === 'string' ? style : (style?.fillColor || style?.color || fallback)
        const key = `${layer.id}:${label}`
        if (!seen.has(key)) { seen.add(key); entries.push({ key, label, color, layerName: layer.name }) }
      })
    } else {
      const key = `${layer.id}:default`
      if (!seen.has(key)) { seen.add(key); entries.push({ key, label: layer.name, color: fallback, layerName: layer.name }) }
    }
  })
  return entries
})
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

// ---------------------------------------------------------------------------
// State non-reaktif untuk rendering peta.
// Data GeoJSON dan objek Leaflet sengaja TIDAK disimpan di ref()/reactive():
// proxy Vue pada ribuan feature adalah sumber lag utama sebelumnya.
// ---------------------------------------------------------------------------
const FEATURE_LIMIT = 5000
const MAX_PARALLEL_LAYER_REQUESTS = 3
const FILL_CAP_SEPARATE_LABELS = 0.42 // label berada di pane atas, fill boleh lebih terlihat
const FILL_CAP_BAKED_LABELS = 0.12 // label menyatu dengan tile basemap: fill tetap tipis
const POLYGON_OUTLINE_WEIGHT = 1.3
let currentFillCap = basemapHasSeparateLabels(DEFAULT_BASEMAP) ? FILL_CAP_SEPARATE_LABELS : FILL_CAP_BAKED_LABELS
let thematicRenderer = null
let mountedBasemap = null
let retiredBase = null
let hasFocusedLayer = false
let highlighted = []
const geojsonCache = new Map() // id layer -> { features, bounds, rawCount }
const inflightLoads = new Map() // id layer -> Promise (hindari request ganda)
const layerStates = new Map() // id layer -> { group, builder }
const fieldAliasCache = new Map() // id layer -> { nama field: alias }

function createStyleFn(layer, index) {
  const config = layer.defaultStyle?.style_config || layer.style || {}
  const color = config.color || config.strokeColor || palette[index % palette.length]
  const weight = Number(config.weight ?? config.strokeWidth ?? 2)
  const fillOpacity = Number(config.fillOpacity ?? 0.68)
  const candidates = config.attributeCandidates || Object.keys(config.rulesByAttribute || {})
  // Klasifikasi warna mengikuti konfigurasi backend (tidak diubah).
  const colorFn = feature => {
    const properties = feature?.properties || {}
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
    return resolved || color
  }
  const styleFn = feature => {
    const type = feature?.geometry?.type || ''
    const resolved = colorFn(feature)
    if (type.includes('Polygon')) {
      // Fill tipis dan proporsional; outline lebih gelap dari warna kelas agar batas tegas.
      return {
        color: darkenColor(resolved), weight: POLYGON_OUTLINE_WEIGHT, opacity: 0.95,
        fillColor: resolved, fillOpacity: Math.min(fillOpacity, currentFillCap),
        lineCap: 'round', lineJoin: 'round',
      }
    }
    if (type.includes('Point')) {
      return { color: '#ffffff', weight: 1, opacity: 1, fillColor: resolved, fillOpacity: 0.95 }
    }
    return {
      color: resolved, weight: Math.min(Math.max(weight, 1.5), 4), opacity: 0.92,
      fillColor: resolved, fillOpacity: 0.12, lineCap: 'round', lineJoin: 'round',
    }
  }
  return { styleFn, colorFn, radius: Number(config.radius || 4) }
}

function createLayerState(layer, entry) {
  const id = String(layer.id)
  const index = Math.max(layerItems.value.findIndex(item => String(item.id) === id), 0)
  const { styleFn, colorFn, radius } = createStyleFn(layer, index)
  const identity = { id: layer.id, name: layer.name }
  const group = L.geoJSON(null, {
    pane: PANES.thematic,
    renderer: thematicRenderer,
    // Leaflet menyederhanakan vertex pada skala layar saat menggambar; data GeoJSON asli tidak diubah.
    smoothFactor: 1.5,
    style: styleFn,
    pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
      pane: PANES.thematic, renderer: thematicRenderer, radius, color: '#ffffff', weight: 1, fillColor: colorFn(feature), fillOpacity: 0.95,
    }),
  })
  // Satu listener pada grup (event delegation), bukan satu listener per feature.
  group.on('click', event => {
    if (measureMode.value || activeTool.value) return
    const feature = (event.propagatedFrom || event.layer)?.feature
    if (feature) selectFeature(identity, feature)
  })
  const builder = createIncrementalBuilder({
    items: entry.features,
    addItem: feature => group.addData(feature),
    shouldContinue: () => Boolean(map.value) && Boolean(activeLayers.value[id]),
    onError: error => console.warn('[SIMTARU WebGIS] Satu objek dilewati karena geometri tidak dapat digambar', id, error),
  })
  return { group, builder }
}

async function selectFeature(layer, feature) {
  selectedFeature.value = { layerId: layer.id, layerName: layer.name, geometryType: feature.geometry?.type || 'Unknown', properties: feature.properties || {} }
  activePanel.value = 'identify'
  const key = String(layer.id)
  if (fieldAliasCache.has(key)) { fieldAliasMap.value = fieldAliasCache.get(key); return }
  fieldAliasMap.value = {}
  try {
    const response = await simtaruApi.gis.publicLayerFields(layer.id, { per_page: 200 })
    const fields = getRows(response)
    const aliases = Object.fromEntries(fields.filter(field => field?.name && field?.alias).map(field => [field.name, field.alias]))
    fieldAliasCache.set(key, aliases)
    fieldAliasMap.value = aliases
  } catch (error) {
    console.warn('[SIMTARU WebGIS] Alias field tidak dapat dimuat', error)
  }
}

function markBusy(id) { loadingLayerIds.value = [...loadingLayerIds.value, id] }
function unmarkBusy(id) {
  const next = [...loadingLayerIds.value]
  const at = next.indexOf(id)
  if (at >= 0) next.splice(at, 1)
  loadingLayerIds.value = next
}

// Data layer dimuat sekali dan di-cache. Request yang sedang berjalan dipakai bersama.
function loadLayerData(layer) {
  const id = String(layer.id)
  if (geojsonCache.has(id)) return Promise.resolve(geojsonCache.get(id))
  if (inflightLoads.has(id)) return inflightLoads.get(id)
  const task = (async () => {
    layer.loadError = ''
    try {
      const response = await simtaruApi.gis.publicFeaturesGeoJson(layer.id, { limit: FEATURE_LIMIT })
      const collection = normalizeFeatureCollection(unwrap(response))
        || normalizeFeatureCollection(response?.data)
        || normalizeFeatureCollection(response)
      if (!collection) throw new Error('Respons endpoint bukan GeoJSON FeatureCollection yang dikenali.')
      const features = collection.features.filter(validFeature)
      const entry = { features, bounds: featuresBounds(features), rawCount: collection.features.length }
      geojsonCache.set(id, entry)
      layer.geojsonLoaded = true
      layer.featureCount = features.length
      if (!features.length) layer.loadError = 'GeoJSON diterima, tetapi tidak berisi geometri yang dapat digambar.'
      if (collection.features.length >= FEATURE_LIMIT) {
        console.warn(`[SIMTARU WebGIS] Layer ${id} mencapai batas ${FEATURE_LIMIT} objek per permintaan; kemungkinan ada objek yang belum dimuat.`)
      }
      return entry
    } catch (error) {
      layer.loadError = apiMessage(error, 'GeoJSON gagal dimuat.')
      mapError.value = `${layer.name}: ${layer.loadError}`
      console.error('[SIMTARU WebGIS] GeoJSON gagal dimuat', layer.id, error)
      return null
    }
  })().finally(() => inflightLoads.delete(id))
  inflightLoads.set(id, task)
  return task
}

function boundsForIds(ids) {
  const bounds = L.latLngBounds([])
  ids.forEach(id => {
    const box = geojsonCache.get(String(id))?.bounds
    if (box) bounds.extend(L.latLngBounds([box[0], box[1]], [box[2], box[3]]))
  })
  return bounds
}

function removeGroup(id) {
  const state = layerStates.get(String(id))
  if (state && map.value?.hasLayer(state.group)) map.value.removeLayer(state.group)
}

async function showLayer(layer) {
  const id = String(layer.id)
  markBusy(id)
  try {
    const entry = await loadLayerData(layer)
    // Pengguna bisa mematikan layer saat data masih diunduh: jangan menampilkan layer "hantu".
    if (!entry || layer.loadError || !map.value || !activeLayers.value[id]) return
    let state = layerStates.get(id)
    if (!state) { state = createLayerState(layer, entry); layerStates.set(id, state) }
    if (!map.value.hasLayer(state.group)) state.group.addTo(map.value)
    if (!hasFocusedLayer) {
      const bounds = boundsForIds([id])
      if (bounds.isValid()) { map.value.fitBounds(bounds.pad(0.12), { maxZoom: 15, animate: false }); hasFocusedLayer = true }
    }
    // Feature ditambahkan bertahap (time-sliced) sehingga drag/zoom tetap responsif.
    await state.builder.run()
  } finally {
    unmarkBusy(id)
  }
}

async function toggleLayer(layer) {
  const id = String(layer.id)
  const next = !activeLayers.value[id]
  activeLayers.value = { ...activeLayers.value, [id]: next }
  if (!next) { removeGroup(id); return }
  await showLayer(layer)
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
    const bounds = boundsForIds([layer.id])
    if (bounds.isValid()) map.value?.fitBounds(bounds.pad(0.12), { maxZoom: 15 })
  }
}

// ---------------------------------------------------------------------------
// Basemap + label (basemap di pane bawah, label di pane atas)
// ---------------------------------------------------------------------------
function restyleThematic() {
  for (const state of layerStates.values()) state.group.resetStyle()
}

function applyBasemapSideEffects() {
  if (!map.value) return
  setLabelsVisible(map.value, labelsVisible.value)
  const nextCap = basemapHasSeparateLabels(basemapMode.value) ? FILL_CAP_SEPARATE_LABELS : FILL_CAP_BAKED_LABELS
  if (nextCap !== currentFillCap) { currentFillCap = nextCap; restyleThematic() }
}

function flushRetiredBase() {
  retiredBase?.remove()
  retiredBase = null
}

// Basemap lama dipertahankan sampai basemap baru selesai dimuat agar tidak berkedip.
function retireBase(oldBase, newBase) {
  flushRetiredBase()
  if (!oldBase) return
  let timer = null
  const remove = () => {
    clearTimeout(timer)
    newBase.off('load', remove)
    if (map.value?.hasLayer(oldBase)) map.value.removeLayer(oldBase)
    if (retiredBase?.layer === oldBase) retiredBase = null
  }
  timer = setTimeout(remove, 2000)
  newBase.on('load', remove)
  retiredBase = { layer: oldBase, remove }
}

function setBasemapMode(mode) {
  if (!BASEMAPS[mode]) return
  basemapMode.value = mode
  if (!map.value || !selectedPlanType.value) return
  const previous = mountedBasemap
  flushRetiredBase()
  mountedBasemap = mountBasemap(map.value, mode)
  watchLabelStatus(mountedBasemap)
  if (previous) {
    unmountLabels(map.value, previous)
    retireBase(previous.base, mountedBasemap.base)
  }
  applyBasemapSideEffects() // layer tematik tidak dilepas saat basemap diganti
}

// Status pemuatan nama permukiman/jalan ditampilkan di peta agar kegagalan tidak diam-diam.
function watchLabelStatus(mounted) {
  const layer = mounted?.osmLabels
  labelStatus.value = layer ? layer.getStatus() : 'idle'
  layer?.on('status', event => { labelStatus.value = event.status })
}

function retryLabels() {
  mountedBasemap?.osmLabels?.retry()
}

function toggleMapLabels() {
  labelsVisible.value = !labelsVisible.value
  if (map.value) setLabelsVisible(map.value, labelsVisible.value)
}

function enableBaseMap() {
  if (!map.value || !selectedPlanType.value || mountedBasemap) return
  mountedBasemap = mountBasemap(map.value, basemapMode.value)
  watchLabelStatus(mountedBasemap)
  applyBasemapSideEffects()
}

function disableBaseMap() {
  flushRetiredBase()
  if (map.value && mountedBasemap) unmountBasemap(map.value, mountedBasemap)
  mountedBasemap = null
  labelStatus.value = 'idle'
}

// ---------------------------------------------------------------------------
// Pemilihan jenis rencana, pemuatan awal, dan layer massal
// ---------------------------------------------------------------------------
function clearHighlight() {
  highlighted.forEach(({ group, item }) => { try { group.resetStyle(item) } catch { /* layer sudah dilepas */ } })
  highlighted = []
}

function clearAllThematic() {
  for (const id of layerStates.keys()) removeGroup(id)
  activeLayers.value = Object.fromEntries(layerItems.value.map(layer => [String(layer.id), false]))
  clearHighlight()
  selectedFeature.value = null
  featureSearchResults.value = []
  layerSearch.value = ''
  planCategoryFilter.value = 'Semua'
  mapError.value = ''
  hasFocusedLayer = false
}

function resetPlanType() {
  clearAllThematic()
  selectedPlanType.value = null
  disableBaseMap()
  if (map.value) map.value.setView(defaultCenter, 11)
}

async function selectPlanType(type) {
  // Pastikan pergantian RTRW/RDTR tidak meninggalkan fitur tipe sebelumnya di peta.
  clearAllThematic()
  if (map.value) map.value.setView(defaultCenter, 11)
  selectedPlanType.value = type
  await nextTick()
  enableBaseMap()
  map.value?.invalidateSize({ pan: false })
}

async function toggleAllFilteredLayers() {
  const ids = selectablePlanLayerIds.value
  if (!ids.length) return
  const shouldEnable = !allFilteredLayersSelected.value
  const nextState = { ...activeLayers.value }
  ids.forEach(id => { nextState[id] = shouldEnable })
  activeLayers.value = nextState

  if (!shouldEnable) { ids.forEach(removeGroup); return }

  const layers = ids.map(id => layerItems.value.find(item => String(item.id) === id)).filter(Boolean)
  // Unduh paralel dengan batas konkurensi, lalu bangun layer bertahap.
  ids.forEach(markBusy)
  try { await runWithLimit(layers, MAX_PARALLEL_LAYER_REQUESTS, layer => loadLayerData(layer)) }
  finally { ids.forEach(unmarkBusy) }
  if (!ids.some(id => activeLayers.value[id])) return
  const bounds = boundsForIds(ids)
  if (bounds.isValid()) { map.value?.fitBounds(bounds.pad(0.12), { maxZoom: 15 }); hasFocusedLayer = true }
  await Promise.all(layers.map(layer => showLayer(layer)))
}

async function loadGis({ refresh = false } = {}) {
  if (loading.value) return
  loading.value = true
  mapError.value = ''
  selectedFeature.value = null
  try {
    if (refresh) {
      for (const id of [...layerStates.keys()]) removeGroup(id)
      layerStates.clear()
      geojsonCache.clear()
      fieldAliasCache.clear()
      clearHighlight()
      hasFocusedLayer = false
    }
    const [datasetResponse, planResponse] = await Promise.all([
      // Jangan saring dataset lewat status 'imported' saja: satu layer lain
      // yang gagal diimpor bisa menandai seluruh dataset 'import_failed'
      // walau layer lain di dalamnya sukses. Endpoint publicLayers() di
      // bawah sudah memfilter per-layer (import_status) dengan benar,
      // jadi penyaringan di level dataset di sini cukup dilonggarkan.
      simtaruApi.gis.publicDatasets({ per_page: 100 }),
      simtaruApi.gis.publicPlans({ per_page: 100 }),
    ])
    const datasetRows = getRows(datasetResponse)
    datasets.value = datasetRows
    planItems.value = getRows(planResponse)
    // Daftar layer tiap dataset diminta paralel (sebelumnya berurutan satu per satu).
    // Dataset tidak lagi disaring status 'imported' di atas, jadi dataset yang
    // belum selesai diproses (pending/importing) bisa saja ada di sini dan
    // endpoint ini akan menolaknya (404) — tangkap per-dataset supaya satu
    // dataset yang belum siap tidak menggagalkan seluruh Promise.all.
    const layerGroups = await Promise.all(datasetRows.map(dataset =>
      simtaruApi.gis.publicLayers(dataset.id, { per_page: 100 }).then(getRows).catch(() => [])))
    const collected = []
    datasetRows.forEach((dataset, datasetIndex) => {
      for (const layer of layerGroups[datasetIndex]) {
        const linkedPlans = planItems.value.filter(plan => String(plan.layer?.id || '') === String(layer.id))
        if (!linkedPlans.length) continue
        collected.push({
          ...layer,
          id: layer.id,
          name: layer.name || layer.layer_name || `Layer ${layer.id}`,
          datasetName: dataset.name || dataset.title || 'Dataset GIS',
          linkedPlans,
          geojsonLoaded: false,
          featureCount: 0,
          loadError: '',
        })
      }
    })
    layerItems.value = collected
    const states = {}
    collected.forEach(layer => { states[layer.id] = false })
    activeLayers.value = states
    // Jangan gambar layer apa pun sebelum pengguna memilih RTRW/RDTR dan mengaktifkan layer.
    if (!collected.length) mapError.value = 'Belum ada layer rencana tata ruang yang tersedia untuk ditampilkan.'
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
  clearHighlight()
  const state = layerStates.get(String(result.layer.id))
  const key = String(feature.id || feature.properties?.feature_code || '')
  if (key && state && activeLayers.value[result.layer.id] && map.value?.hasLayer(state.group)) {
    state.group.eachLayer(item => {
      if (String(item.feature?.id || item.feature?.properties?.feature_code || '') === key) {
        item.setStyle?.({ color: '#e34b37', weight: 4, fillOpacity: .5 })
        highlighted.push({ group: state.group, item })
      }
    })
  }
}

function startMeasurement(mode) {
  clearTool()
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

function resetView() {
  if (!map.value) return
  const activeIds = Object.keys(activeLayers.value).filter(id => activeLayers.value[id])
  const bounds = boundsForIds(activeIds)
  if (bounds.isValid()) map.value.fitBounds(bounds.pad(0.12), { maxZoom: 15 })
  else map.value.setView(defaultCenter, 11)
}

function toggleFullscreen() {
  const shell = mapElement.value?.closest('.webgis-map-shell')
  if (!shell) return
  if (document.fullscreenElement) document.exitFullscreen?.()
  else shell.requestFullscreen?.()
  window.setTimeout(() => {
    map.value?.invalidateSize({ pan: false })
  }, 250)
}

onMounted(async () => {
  await nextTick()
  map.value = L.map(mapElement.value, {
    center: defaultCenter,
    zoom: 11,
    maxZoom: 19,
    zoomControl: false,
    preferCanvas: true,
    renderer: L.canvas({ padding: 0.25 }),
    attributionControl: true,
    zoomAnimation: false,
    fadeAnimation: false,
    inertia: false,
    worldCopyJump: false,
    wheelDebounceTime: 80,
    wheelPxPerZoomLevel: 120,
  })
  // Urutan: basemap (200) < layer tematik (400) < pengukuran (430) < label (450).
  createMapPanes(map.value)
  thematicRenderer = L.canvas({ pane: PANES.thematic, padding: 0.25, tolerance: 3 })
  L.control.zoom({ position: 'topright' }).addTo(map.value)
  map.value.on('click', handleMeasureClick)
  map.value.on('dblclick', handleMeasureDoubleClick)
  map.value.on('click', handleToolClick)
  map.value.on('mousemove', handleToolMouseMove)
  map.value.on('mouseout', () => { if (activeTool.value === 'coordinate') hoverCoordinate.value = null })

  resizeObserver = new ResizeObserver(() => {
    map.value?.invalidateSize({ pan: false })
  })
  if (mapElement.value) resizeObserver.observe(mapElement.value)
  await loadGis()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  clearMeasurement()
  clearTool()
  clearCustomPoints()
  customPointsLayer?.remove()
  customPointsLayer = null
  disableBaseMap()
  layerStates.clear()
  geojsonCache.clear()
  fieldAliasCache.clear()
  if (map.value) {
    // Leaflet tidak membatalkan redraw canvas yang tertunda saat map.remove(); tanpa ini
    // muncul "Cannot read properties of undefined (reading 'save')" di konsol saat pindah halaman.
    const renderers = [map.value._renderer, thematicRenderer, ...Object.values(map.value._paneRenderers || {})].filter(Boolean)
    map.value.remove()
    renderers.forEach(renderer => {
      if (renderer._redrawRequest) { L.Util.cancelAnimFrame(renderer._redrawRequest); renderer._redrawRequest = null }
    })
  }
  thematicRenderer = null
  map.value = null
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
          <span><strong>WebGIS Kabupaten Kutai Barat</strong><small>{{ planItems.length }} rencana · {{ loadedFeatures.toLocaleString('id-ID') }} objek dimuat</small></span>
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
          <button :class="{ active: activeTool === 'coordinate' }" title="Lihat &amp; salin koordinat" @click="startTool('coordinate')"><Crosshair :size="15"/></button>
          <button :class="{ active: activeTool === 'point' }" title="Buat titik koordinat sendiri" @click="startTool('point')"><MapPin :size="15"/></button>
          <button v-if="measurePoints.length || measureResult" title="Hapus pengukuran" @click="clearMeasurement"><X :size="15"/></button>
        </div>
        <div v-if="measureMode || measureResult" class="webgis-measure-status">
          <strong>{{ measureMode ? (measureMode === 'distance' ? 'Pengukuran jarak aktif' : 'Pengukuran luas aktif') : 'Hasil pengukuran' }}</strong>
          <span>{{ measureMode ? measureHint : measureResult }}</span>
          <small v-if="measureMode">Klik dua kali pada titik terakhir untuk selesai.</small>
        </div>
        <div v-if="activeTool === 'coordinate'" class="webgis-measure-status">
          <strong>Baca koordinat</strong>
          <span>{{ hoverCoordinate ? formatLatLng(hoverCoordinate) : 'Gerakkan kursor pada peta...' }}</span>
          <small v-if="pinnedCoordinate">Titik disematkan: {{ formatLatLng(pinnedCoordinate) }}</small>
          <button v-if="pinnedCoordinate" type="button" class="webgis-coord-copy" @click="copyPinnedCoordinate">
            <Check v-if="coordinateCopied" :size="12"/><Copy v-else :size="12"/> {{ coordinateCopied ? 'Tersalin' : 'Salin koordinat' }}
          </button>
          <small>Klik peta untuk menyematkan titik yang ingin disalin.</small>
        </div>
        <div v-if="activeTool === 'point'" class="webgis-measure-status webgis-point-panel">
          <strong>Buat titik kustom</strong>
          <span>Klik peta untuk menaruh titik, atau isi koordinat manual:</span>
          <div class="webgis-point-form">
            <input v-model="customPointForm.lat" type="number" step="any" placeholder="Lintang (lat)">
            <input v-model="customPointForm.lng" type="number" step="any" placeholder="Bujur (lng)">
            <input v-model="customPointForm.label" type="text" placeholder="Label (opsional)">
            <button type="button" @click="addCustomPointFromForm">Tambah</button>
          </div>
          <ul v-if="customPoints.length" class="webgis-point-list">
            <li v-for="point in customPoints" :key="point.id">
              <span><b>{{ point.label }}</b><small>{{ point.lat.toFixed(5) }}, {{ point.lng.toFixed(5) }}</small></span>
              <button type="button" title="Hapus titik" @click="removeCustomPoint(point.id)"><Trash2 :size="12"/></button>
            </li>
          </ul>
        </div>
        <div class="webgis-map-canvas simtaru-map-stack">
          <div ref="mapElement" class="simtaru-leaflet-map"></div>
          <div v-if="selectedPlanType" class="simtaru-basemap-switch" role="group" aria-label="Pengaturan tampilan peta">
            <button v-for="option in basemapOptions" :key="option.id" type="button" :class="{ active: basemapMode === option.id }" :title="option.title" @click="setBasemapMode(option.id)">{{ option.label }}</button>
            <button type="button" class="is-toggle" :class="{ active: labelsVisible && hasSeparateLabels }" :disabled="!hasSeparateLabels" :aria-pressed="String(labelsVisible && hasSeparateLabels)" :title="hasSeparateLabels ? 'Tampilkan atau sembunyikan label jalan, sungai, dan permukiman' : 'Label OpenStreetMap menyatu dengan peta dasar'" @click="toggleMapLabels">Label</button>
          </div>
          <div v-if="selectedPlanType && hasSeparateLabels && labelsVisible && (labelStatus === 'loading' || labelStatus === 'error')" class="simtaru-label-status" :class="`is-${labelStatus}`" role="status">
            <span v-if="labelStatus === 'loading'">Memuat nama permukiman dan jalan…</span>
            <template v-else><span>Nama permukiman dan jalan belum dapat dimuat.</span><button type="button" @click="retryLabels">Coba lagi</button></template>
          </div>
          <div v-if="activeLegendEntries.length && selectedPlanType" class="simtaru-map-legend">
            <strong>Legenda layer aktif</strong>
            <div v-for="entry in activeLegendEntries.slice(0, 8)" :key="entry.key" class="simtaru-legend-item">
              <span :style="{ background: entry.color }"></span><small>{{ entry.label }}</small>
            </div>
            <small v-if="activeLegendEntries.length > 8" class="simtaru-legend-more">+{{ activeLegendEntries.length - 8 }} kelas lainnya</small>
          </div>
<div v-if="loading || isAnyLayerLoading" class="webgis-map-loading simtaru-loading-overlay">
            <span class="webgis-loading-spinner"></span>
            <strong>{{ loading ? 'Memuat WebGIS...' : 'Memuat layer...' }}</strong>
            <small>{{ loading ? 'Mengambil dataset dan daftar layer' : 'Mengambil dan menggambar data spasial' }}</small>
          </div>
        </div>

        <div v-if="!selectedPlanType" class="webgis-plan-type-backdrop">
        <section class="webgis-plan-type-dialog" role="dialog" aria-modal="true" aria-labelledby="webgis-plan-type-title">
          <span class="webgis-plan-type-eyebrow">PILIH JENIS RENCANA</span>
          <h3 id="webgis-plan-type-title">Peta Tata Ruang Kutai Barat</h3>
          <p>Pilih jenis rencana tata ruang yang ingin Anda jelajahi.</p>
          <div class="webgis-plan-type-options">
            <button type="button" @click="selectPlanType('rtrw')"><span class="webgis-plan-type-icon"><Layers3 :size="22"/></span><strong>RTRW</strong><small>Rencana Tata Ruang Wilayah Kabupaten</small></button>
            <button type="button" @click="selectPlanType('rdtr')"><span class="webgis-plan-type-icon"><MapPinned :size="22"/></span><strong>RDTR</strong><small>Rencana Detail Tata Ruang</small></button>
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
              <button type="button" class="webgis-plan-switch" @click="resetPlanType">Ganti jenis peta</button>
              <label class="webgis-layer-search"><Search :size="14"/><input v-model="layerSearch" type="search" placeholder="Cari layer / rencana..." aria-label="Cari layer atau rencana"/><button v-if="layerSearch" type="button" aria-label="Hapus pencarian" @click="layerSearch = ''"><X :size="13"/></button></label>
              <label class="webgis-select-all" :class="{ active: allFilteredLayersSelected }"><input type="checkbox" :checked="allFilteredLayersSelected" :indeterminate="someFilteredLayersSelected && !allFilteredLayersSelected" :disabled="!selectablePlanLayerIds.length" @change="toggleAllFilteredLayers"/><span><strong>Centang semua layer</strong><small>{{ selectablePlanLayerIds.length }} layer tersedia pada hasil filter</small></span></label>
              <div v-if="planItems.length" class="webgis-plan-filters">
                <button v-for="category in planCategoryOptions" :key="category" :class="{ active: planCategoryFilter === category }" @click="planCategoryFilter = category">{{ category === 'Semua' ? 'Semua' : planCategoryLabel(category) }}</button>
              </div>
              <div v-if="filteredPlans.length" class="webgis-plan-items">
                <label v-for="plan in filteredPlans" :key="plan.id" class="webgis-plan-item" :class="{ unavailable: !plan.layer?.id, active: !!activeLayers[String(plan.layer?.id)] }">
                  <input type="checkbox" :checked="!!activeLayers[String(plan.layer?.id)]" :disabled="!plan.layer?.id || !layerItems.some(layer => String(layer.id) === String(plan.layer.id))" @change="togglePlanLayer(plan)"/>
                  <span><strong>{{ plan.name }}</strong><small>{{ plan.category }} · {{ plan.plan_type.toUpperCase() }}<template v-if="plan.period"> · {{ plan.period }}</template></small><small v-if="plan.layer">Layer: {{ plan.layer.name }}</small><small v-else class="webgis-plan-unlinked">Belum terhubung ke layer publik</small></span>
                </label>
              </div>
              <p v-else class="webgis-plan-empty">Tidak ada layer atau rencana yang cocok dengan pencarian dan filter ini.</p>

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
.simtaru-map-stack{position:relative;isolation:isolate;min-height:560px;height:100%;width:100%;overflow:hidden;background:#e8eef2;z-index:0}
.simtaru-leaflet-map{position:absolute;inset:0;z-index:0;width:100%;height:100%;background:#e8eef2}
.simtaru-leaflet-map :deep(.leaflet-container){width:100%;height:100%;font-family:inherit;background:#e8eef2}
.simtaru-leaflet-map :deep(.leaflet-control-attribution){font-size:9px;line-height:1.35;background:rgba(255,255,255,.9);padding:3px 6px}
.simtaru-leaflet-map :deep(.leaflet-control-zoom){border:1px solid #dbe4ed!important;border-radius:8px;overflow:hidden;box-shadow:0 4px 14px rgba(20,43,73,.12)}
.simtaru-leaflet-map :deep(.leaflet-control-zoom a){color:#294e75}
.simtaru-label-status{position:absolute;z-index:20;top:62px;left:314px;display:flex;align-items:center;gap:10px;padding:7px 12px;border:1px solid rgba(209,219,230,.9);border-radius:9px;background:rgba(255,255,255,.97);box-shadow:0 4px 14px rgba(20,43,73,.12);color:#46678f;font-size:11px;font-weight:700}
.simtaru-label-status.is-error{border-color:#f0c9c4;color:#a23b32}
.simtaru-label-status button{border:0;border-radius:6px;padding:4px 9px;background:#173f70;color:#fff;font-size:10px;font-weight:800;cursor:pointer}
/* Label OSM (nama permukiman, jalan, sungai) di pane label; tidak menangkap klik. */
.simtaru-leaflet-map :deep(.simtaru-osm-label){pointer-events:none;background:none;border:0}
.simtaru-leaflet-map :deep(.simtaru-osm-label span){position:absolute;left:0;top:0;transform:translate(-50%,-50%);white-space:nowrap;line-height:1;font-family:inherit;font-weight:700;letter-spacing:.01em}
.simtaru-leaflet-map :deep(.simtaru-osm-label.is-light span){color:#1f2d3d;text-shadow:-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff,0 0 3px #fff,0 0 5px #fff}
.simtaru-leaflet-map :deep(.simtaru-osm-label.is-light.is-road span){color:#3b4754;font-weight:600}
.simtaru-leaflet-map :deep(.simtaru-osm-label.is-light.is-water span){color:#1d6aa5;font-style:italic;font-weight:600}
.simtaru-leaflet-map :deep(.simtaru-osm-label.is-dark span){color:#fff;text-shadow:-1px -1px 0 #0b1623,1px -1px 0 #0b1623,-1px 1px 0 #0b1623,1px 1px 0 #0b1623,0 0 4px #0b1623}
.simtaru-leaflet-map :deep(.simtaru-osm-label.is-dark.is-road span){color:#ffe9a8;font-weight:600}
.simtaru-leaflet-map :deep(.simtaru-osm-label.is-dark.is-water span){color:#a8d8ff;font-style:italic;font-weight:600}
/* Tanpa CSS filter pada tile: filter per tile memaksa komposit GPU dan memperlambat drag/zoom. */
.simtaru-leaflet-map :deep(.leaflet-pane.leaflet-simtaruLabels-pane){pointer-events:none}
/* Panel layer menempati 14px + 286px dari kiri; kontrol peta digeser agar tidak tertutup. */
.simtaru-basemap-switch{position:absolute;z-index:20;top:14px;left:314px;display:flex;gap:3px;padding:4px;border:1px solid rgba(209,219,230,.9);border-radius:10px;background:rgba(255,255,255,.96);box-shadow:0 5px 18px rgba(20,43,73,.13)}
.simtaru-basemap-switch button{border:0;border-radius:7px;padding:7px 11px;background:transparent;color:#60738a;font-size:10px;font-weight:800;cursor:pointer;white-space:nowrap}
.simtaru-basemap-switch button.active{background:#173f70;color:#fff;box-shadow:0 2px 6px rgba(23,63,112,.2)}
.simtaru-basemap-switch button.is-toggle{border-left:1px solid #e3eaf1;margin-left:2px;padding-left:10px}.simtaru-basemap-switch button.is-toggle.active{background:#eaf3ff;color:#1d568d;box-shadow:none}.simtaru-basemap-switch button:disabled{opacity:.45;cursor:not-allowed}
.simtaru-map-legend{position:absolute;z-index:20;left:314px;bottom:14px;display:grid;gap:6px;min-width:150px;max-width:220px;max-height:220px;overflow:auto;padding:11px 12px;border:1px solid rgba(211,220,230,.9);border-radius:10px;background:rgba(255,255,255,.96);box-shadow:0 5px 18px rgba(20,43,73,.13)}
.simtaru-map-legend>strong{font-size:10px;color:#243e5e}
.simtaru-legend-item{display:flex;align-items:center;gap:7px;min-width:0}
.simtaru-legend-item>span{width:12px;height:12px;flex:none;border:1px solid rgba(40,55,70,.35);border-radius:3px}
.simtaru-legend-item small,.simtaru-legend-more{font-size:9px;line-height:1.3;color:#586b80;overflow-wrap:anywhere}
.simtaru-loading-overlay{position:absolute;inset:0;z-index:800;background:rgba(240,245,249,.66);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;pointer-events:none}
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
.webgis-coord-copy{display:flex;align-items:center;gap:5px;width:max-content;padding:5px 9px;border:1px solid #cfe3d8;border-radius:6px;background:#eefbf2;color:#1f8c53;font-size:8px;font-weight:800;cursor:pointer}
.webgis-point-panel{max-width:230px}
.webgis-point-form{display:grid;gap:5px;margin-top:3px}
.webgis-point-form input{padding:6px 8px;border:1px solid #e3eaf2;border-radius:6px;font-size:9px;color:#3c4c63}
.webgis-point-form button{padding:6px 8px;border:0;border-radius:6px;background:#244f86;color:#fff;font-size:9px;font-weight:800;cursor:pointer}
.webgis-point-list{list-style:none;display:grid;gap:5px;margin:6px 0 0;padding:0;max-height:140px;overflow:auto}
.webgis-point-list li{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 7px;border:1px solid #edf1f5;border-radius:6px;background:#f9fafc}
.webgis-point-list li span{display:grid;gap:1px;min-width:0}
.webgis-point-list li b{font-size:9px;color:#304b6c}
.webgis-point-list li small{font-size:8px;color:#8998aa}
.webgis-point-list li button{flex:none;border:0;background:transparent;color:#b35b50;cursor:pointer}
.webgis-feature-search-results{display:grid;gap:4px;margin:9px 0;padding:9px;border:1px solid #e6edf5;border-radius:8px;background:#f9fbfd}
.webgis-feature-search-results>strong{font-size:8px;color:#3f5877}
.webgis-feature-search-results button{display:grid;gap:3px;padding:7px;border:0;border-radius:5px;background:#fff;text-align:left;cursor:pointer}
.webgis-feature-search-results button:hover{background:#edf3fb}
.webgis-feature-search-results button span{font-size:8px;color:#405673;font-weight:800}
.webgis-feature-search-results button small{font-size:7px;color:#95a2b1}
.webgis-plan-filters{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0}.webgis-plan-filters button{border:1px solid #e2e9f1;border-radius:20px;background:#fff;color:#718198;padding:5px 8px;font-size:8px;font-weight:750;cursor:pointer}.webgis-plan-filters button.active{background:#eaf1fa;border-color:#b9cce2;color:#244f86}.webgis-plan-items{display:grid;gap:6px;margin-bottom:12px}.webgis-plan-item{display:flex;align-items:flex-start;gap:8px;padding:9px;border:1px solid #e8edf3;border-radius:8px;background:#fff;cursor:pointer}.webgis-plan-item input{margin:2px 0 0;accent-color:#315f94}.webgis-plan-item>span{display:grid;gap:3px;min-width:0}.webgis-plan-item strong{font-size:9px;color:#405875;line-height:1.45}.webgis-plan-item small{font-size:8px;color:#8795a6;line-height:1.4}.webgis-plan-item .webgis-plan-unlinked{color:#b27b34}.webgis-plan-item.unavailable{background:#fafbfc}.webgis-panel{border:1px solid rgba(211,222,234,.95);border-radius:14px;background:rgba(255,255,255,.97);box-shadow:0 12px 34px rgba(28,49,75,.13);backdrop-filter:blur(12px)}
.webgis-panel-tabs{padding:0 12px;border-bottom:1px solid #e8eef5}
.webgis-panel-tabs button{display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:0 5px;border:0;border-bottom:2px solid transparent;background:transparent;color:#71839a;font-size:10px;font-weight:800;cursor:pointer}
.webgis-panel-tabs button.active{border-bottom-color:#c49a2d;color:#244d78}
.webgis-panel-content{padding:12px}
.webgis-panel-heading strong{font-size:12px;line-height:1.4;color:#213d5c}
.webgis-panel-heading small{font-size:9px;color:#8291a3}
.webgis-plan-item{transition:border-color .16s ease,background .16s ease,box-shadow .16s ease}
.webgis-plan-item:hover{border-color:#bdcfe1;background:#f8fbff}
.webgis-plan-item.active{border-color:#8eabc9;background:#eff5fb;box-shadow:inset 3px 0 #315f91}
.webgis-plan-item.active strong{color:#234c78}
.webgis-panel-heading--layers{margin-top:10px;padding-top:12px;border-top:1px solid #e9eef4}
@media(max-width:700px){.webgis-top-search{width:130px}.webgis-measure-status{right:55px;max-width:220px}.simtaru-map-legend{left:8px;bottom:8px;max-width:160px;max-height:150px;padding:8px}.simtaru-basemap-switch{top:8px;left:8px}.simtaru-basemap-switch button{padding:6px 8px;font-size:9px}}
@media(max-width:640px){.simtaru-map-legend{bottom:270px}.simtaru-label-status{left:8px;top:54px}}

.webgis-map-body{position:relative}
.webgis-layer-search{display:flex;align-items:center;gap:8px;margin:10px 0 8px;padding:0 10px;height:36px;border:1px solid #e2e8f0;border-radius:9px;background:#fff;color:#8492a5}.webgis-layer-search:focus-within{border-color:#b89a42;box-shadow:0 0 0 3px rgba(184,154,66,.1)}.webgis-layer-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#334155;font:inherit;font-size:11px}.webgis-layer-search button{display:grid;place-items:center;border:0;background:transparent;color:#8492a5;cursor:pointer}.webgis-select-all{display:flex;align-items:center;gap:9px;margin:0 0 10px;padding:10px;border:1px solid #e4eaf1;border-radius:9px;background:#f8fafc;cursor:pointer}.webgis-select-all.active{border-color:#b9c9dc;background:#f1f6fc}.webgis-select-all input{accent-color:#315f91}.webgis-select-all span{display:grid;gap:2px}.webgis-select-all strong{font-size:11px;color:#334b68}.webgis-select-all small{font-size:9px;color:#8996a6}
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

