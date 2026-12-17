<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'
import { MapPinned, RefreshCw, RotateCcw, LoaderCircle, Eye, EyeOff, Search, Layers3, Info } from 'lucide-vue-next'
import { BASEMAPS, DEFAULT_BASEMAP, PANES, basemapHasSeparateLabels, createMapPanes, mountBasemap, unmountBasemap, setLabelsVisible } from '@/utils/webgisBasemaps'

const mapElement = ref(null)
const map = ref(null)
const planType = ref('rtrw')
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
let resizeObserver = null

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
  resizeObserver = new ResizeObserver(() => map.value?.invalidateSize({ pan: false }))
  resizeObserver.observe(mapElement.value)
}
function clearDrawn() {
  for (const layer of drawnLayers.values()) map.value?.removeLayer(layer)
  drawnLayers.clear()
  activeLayers.value = {}
  selectedFeature.value = null
}
async function loadPlans() {
  loading.value = true
  error.value = ''
  clearDrawn()
  try {
    // Endpoint admin sengaja tanpa filter status: Draft, Review, dan Published terlihat.
    const response = await simtaruApi.gis.plans.list({ plan_type: planType.value, per_page: 100 })
    plans.value = rows(response)
    if (!plans.value.length) error.value = `Belum ada data ${planType.value.toUpperCase()} yang terdaftar.`
  } catch (err) {
    plans.value = []
    error.value = apiMessage(err, 'Data rencana tata ruang gagal dimuat.')
  } finally {
    loading.value = false
    await nextTick()
    map.value?.invalidateSize({ pan: false })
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
watch(planType, loadPlans)
onMounted(async () => { initMap(); await loadPlans() })
onBeforeUnmount(() => { resizeObserver?.disconnect(); if (map.value && mountedBasemap) unmountBasemap(map.value, mountedBasemap); mountedBasemap = null; map.value?.remove(); map.value = null })
</script>

<template>
  <section class="admin-plan-map">
    <header class="admin-plan-map__intro">
      <div><span class="admin-plan-map__eyebrow">VISUALISASI GEOSPASIAL INTERNAL</span><h2>Peta &amp; Layer</h2><p>Pratinjau seluruh data rencana tata ruang, termasuk Draft, Review, dan Published.</p></div>
      <MapPinned :size="34"/>
    </header>
    <section class="admin-plan-map__card">
      <header class="admin-plan-map__toolbar">
        <div><strong><Layers3 :size="17"/> Peta Rencana Tata Ruang</strong><small>{{ counts.total }} rencana · {{ counts.linked }} terhubung ke layer</small></div>
        <div class="admin-plan-map__actions">
          <div class="admin-plan-map__switch"><button :class="{active: planType === 'rtrw'}" @click="planType = 'rtrw'">RTRW</button><button :class="{active: planType === 'rdtr'}" @click="planType = 'rdtr'">RDTR</button></div>
          <button type="button" @click="refresh" :disabled="loading"><RefreshCw :size="14"/> Muat ulang</button>
          <button type="button" @click="resetView"><RotateCcw :size="14"/> Reset</button>
        </div>
      </header>
      <div class="admin-plan-map__body">
        <div class="admin-plan-map__canvas-wrap">
          <div ref="mapElement" class="admin-plan-map__canvas"></div>
          <div class="admin-plan-map__basemap" role="group" aria-label="Pengaturan tampilan peta">
            <button v-for="option in basemapOptions" :key="option.id" type="button" :class="{ active: basemapMode === option.id }" :title="option.title" @click="setBasemapMode(option.id)">{{ option.label }}</button>
            <button type="button" class="is-toggle" :class="{ active: labelsVisible && hasSeparateLabels }" :disabled="!hasSeparateLabels" title="Tampilkan atau sembunyikan label jalan, sungai, dan permukiman" @click="toggleMapLabels">Label</button>
          </div>
        </div>
        <aside class="admin-plan-map__panel">
          <label class="admin-plan-map__search"><Search :size="15"/><input v-model="search" placeholder="Cari rencana atau layer..."/></label>
          <div class="admin-plan-map__panel-title"><strong>{{ planType.toUpperCase() }} · Daftar Rencana</strong><small>Semua status ditampilkan untuk pemeriksaan internal.</small></div>
          <div v-if="loading" class="admin-plan-map__state"><LoaderCircle class="spin" :size="17"/> Memuat data...</div>
          <label v-for="plan in visiblePlans" :key="plan.id" class="admin-plan-map__row">
            <input type="checkbox" :checked="!!activeLayers[plan.id]" :disabled="!plan.layer_id && !plan.layer?.id || loadingIds.includes(String(plan.id))" @change="togglePlan(plan)"/>
            <span class="admin-plan-map__row-copy"><b>{{ plan.name }}</b><small>{{ plan.category || 'Tanpa kategori' }} · {{ plan.status || 'draft' }}</small><small>{{ plan.dataset?.name || 'Dataset belum tersedia' }}</small><small>Layer: {{ plan.layer?.name || (plan.layer_id ? 'Terhubung' : 'Belum dihubungkan') }}</small></span>
            <LoaderCircle v-if="loadingIds.includes(String(plan.id))" class="spin" :size="15"/>
            <Eye v-else-if="activeLayers[plan.id]" :size="15"/>
            <EyeOff v-else :size="15"/>
          </label>
          <p v-if="!loading && !visiblePlans.length" class="admin-plan-map__empty">Tidak ada rencana yang cocok.</p>
          <div v-if="error" class="admin-plan-map__error"><Info :size="14"/>{{ error }}</div>
          <section v-if="selectedFeature" class="admin-plan-map__identify"><strong>Identifikasi Objek</strong><small>{{ selectedFeature.planName }} · {{ selectedFeature.layerName }}</small><div v-for="(value,key) in selectedFeature.properties" :key="key"><span>{{ key }}</span><b>{{ String(value ?? '—') }}</b></div></section>
        </aside>
      </div>
      <footer class="admin-plan-map__foot">Peta internal menampilkan seluruh rencana tanpa bergantung pada status publikasi. Simbolisasi mengikuti standar otomatis sistem.</footer>
    </section>
  </section>
</template>

<style scoped>
.admin-plan-map{display:grid;gap:18px;color:#31445e}.admin-plan-map__intro{display:flex;justify-content:space-between;align-items:center;padding:22px 25px;border:1px solid #e5ebf3;border-radius:15px;background:linear-gradient(120deg,#fff,#f4f7fb)}.admin-plan-map__intro h2{margin:5px 0;color:#1d385d;font-size:22px}.admin-plan-map__intro p{margin:0;color:#8290a2;font-size:12px}.admin-plan-map__intro>svg{color:#456b98}.admin-plan-map__eyebrow{color:#b08b2f;font-size:9px;font-weight:900;letter-spacing:1.5px}.admin-plan-map__card{overflow:hidden;border:1px solid #e4eaf1;border-radius:14px;background:#fff;box-shadow:0 8px 25px #1d35570a}.admin-plan-map__toolbar{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:15px 18px;border-bottom:1px solid #edf1f5}.admin-plan-map__toolbar>div:first-child{display:grid;gap:5px}.admin-plan-map__toolbar strong{display:flex;align-items:center;gap:8px;color:#304a6b;font-size:13px}.admin-plan-map__toolbar small{color:#91a0b1;font-size:10px}.admin-plan-map__actions{display:flex;align-items:center;gap:7px}.admin-plan-map__actions>button{display:flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;color:#526780;font-size:10px;cursor:pointer}.admin-plan-map__switch{display:flex;padding:3px;border:1px solid #e3eaf2;border-radius:9px;background:#f5f8fb}.admin-plan-map__switch button{padding:6px 12px;border:0;border-radius:6px;background:transparent;color:#71839a;font-size:10px;font-weight:800;cursor:pointer}.admin-plan-map__switch button.active{background:#244c7a;color:#fff}.admin-plan-map__body{display:grid;grid-template-columns:minmax(0,1fr) 330px;min-height:610px}.admin-plan-map__canvas-wrap{position:relative;min-width:0;min-height:610px;isolation:isolate;overflow:hidden;background:#e8eef2}.admin-plan-map__canvas{position:absolute;inset:0;width:100%;height:100%;min-height:610px;background:#e8eef2}.admin-plan-map__basemap{position:absolute;z-index:500;top:14px;left:14px;display:flex;gap:3px;padding:4px;border:1px solid rgba(209,219,230,.9);border-radius:10px;background:rgba(255,255,255,.96);box-shadow:0 5px 18px rgba(20,43,73,.13)}.admin-plan-map__basemap button{border:0;border-radius:7px;padding:7px 11px;background:transparent;color:#60738a;font-size:10px;font-weight:800;cursor:pointer;white-space:nowrap}.admin-plan-map__basemap button.active{background:#173f70;color:#fff}.admin-plan-map__basemap button.is-toggle{border-left:1px solid #e3eaf1;margin-left:2px}.admin-plan-map__basemap button.is-toggle.active{background:#eaf3ff;color:#1d568d}.admin-plan-map__basemap button:disabled{opacity:.45;cursor:not-allowed}.admin-plan-map__panel{display:flex;flex-direction:column;gap:9px;max-height:610px;overflow:auto;padding:13px;border-left:1px solid #e9eef4}.admin-plan-map__search{display:flex;align-items:center;gap:8px;padding:9px;border:1px solid #e5ebf2;border-radius:8px;color:#8292a6}.admin-plan-map__search input{width:100%;border:0;outline:0;color:#435873;font-size:11px}.admin-plan-map__panel-title{display:grid;gap:4px;padding:6px 2px}.admin-plan-map__panel-title strong{font-size:11px;color:#344d6c}.admin-plan-map__panel-title small{font-size:9px;color:#91a0b1}.admin-plan-map__row{display:flex;align-items:flex-start;gap:9px;padding:10px;border:1px solid #e8edf3;border-radius:9px;cursor:pointer}.admin-plan-map__row input{margin-top:3px;accent-color:#315d8e}.admin-plan-map__row-copy{display:grid;flex:1;gap:4px;min-width:0}.admin-plan-map__row-copy b{color:#405875;font-size:10px;line-height:1.4}.admin-plan-map__row-copy small{color:#91a0b1;font-size:9px;overflow-wrap:anywhere}.admin-plan-map__state,.admin-plan-map__empty{display:flex;align-items:center;gap:7px;padding:12px;color:#8795a7;font-size:10px}.admin-plan-map__error{display:flex;gap:7px;padding:9px;border-radius:8px;background:#fff4f1;color:#b35b50;font-size:10px;line-height:1.5}.admin-plan-map__identify{display:grid;gap:7px;margin-top:5px;padding:10px;border-radius:9px;background:#f5f8fc}.admin-plan-map__identify strong{font-size:10px}.admin-plan-map__identify small{font-size:9px;color:#8998aa}.admin-plan-map__identify div{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #e7edf4;padding-top:5px;font-size:9px}.admin-plan-map__identify div span{color:#8795a7}.admin-plan-map__identify div b{max-width:60%;overflow-wrap:anywhere;text-align:right;color:#4d617b}.admin-plan-map__foot{padding:11px 16px;border-top:1px solid #edf1f5;color:#8998a9;font-size:10px}.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}@media(max-width:850px){.admin-plan-map__body{grid-template-columns:1fr}.admin-plan-map__canvas-wrap{min-height:420px}.admin-plan-map__canvas{min-height:420px}.admin-plan-map__panel{max-height:340px;border-left:0;border-top:1px solid #e9eef4}.admin-plan-map__toolbar{align-items:flex-start;flex-direction:column}.admin-plan-map__actions{flex-wrap:wrap}}
</style>
