<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { simtaruApi } from '../../services/simtaru'
import { unwrap, apiMessage } from '../../services/api'
import { Layers3, Search, Pencil, Trash2, Eye, CheckCircle2, BarChart3, Palette, Info, MapPinned, RotateCcw, RefreshCw, LoaderCircle, EyeOff, X, Save } from 'lucide-vue-next'

const active = ref('gis')
const adminMapElement = ref(null)
const adminMap = ref(null)
const adminDatasets = ref([])
const adminMapLayers = ref([])
const adminActiveLayers = ref({})
const adminMapLoading = ref(false)
const adminMapError = ref('')
const adminSelectedFeature = ref(null)
const adminGeoLayers = new Map()
let adminResizeObserver = null
const adminMapPalette = ['#b45d43', '#377bb4', '#c18a34', '#39967b', '#8069b5', '#2796a2', '#8b6b45']

function adminRows(response) {
  const payload = unwrap(response)
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.data?.data)) return payload.data.data
  if (Array.isArray(response?.data?.data)) return response.data.data
  return []
}
function adminFeatureCollection(response) {
  let current = response
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (current.type === 'FeatureCollection' && Array.isArray(current.features)) return current
    if (Array.isArray(current.features)) return { type: 'FeatureCollection', features: current.features }
    current = current.geojson ?? current.data ?? current.result ?? current.payload ?? null
  }
  return null
}
function adminValidFeature(feature) {
  return feature?.type === 'Feature' && feature.geometry?.type && Array.isArray(feature.geometry.coordinates)
}
async function initAdminMap() {
  await nextTick()
  if (active.value !== 'gis' || !adminMapElement.value) return
  if (!adminMap.value) {
    adminMap.value = L.map(adminMapElement.value, {
      center: [-0.49, 115.76], zoom: 10, zoomControl: false,
      preferCanvas: true, renderer: L.canvas({ padding: 0.5 }),
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors', maxZoom: 19,
      updateWhenIdle: true, keepBuffer: 2,
    }).addTo(adminMap.value)
    L.control.zoom({ position: 'topright' }).addTo(adminMap.value)
    adminResizeObserver = new ResizeObserver(() => adminMap.value?.invalidateSize({ pan: false }))
    adminResizeObserver.observe(adminMapElement.value)
  }
  adminMap.value.invalidateSize({ pan: false })
}
async function loadAdminMapLayers() {
  if (adminMapLoading.value) return
  adminMapLoading.value = true
  adminMapError.value = ''
  try {
    const datasets = adminRows(await simtaruApi.gis.datasets({ per_page: 100 }))
    adminDatasets.value = datasets
    const collected = []
    for (const dataset of datasets) {
      const rows = adminRows(await simtaruApi.gis.layers(dataset.id, { per_page: 100 }))
      for (const layer of rows) {
        let defaultStyle = null
        try {
          const styleRows = adminRows(await simtaruApi.gis.layerStyles(layer.id, { per_page: 50 }))
          defaultStyle = styleRows.find(style => style.is_default) || styleRows[0] || null
        } catch {}
        collected.push({
          ...layer,
          defaultStyle,
          name: layer.name || layer.layer_name || `Layer ${layer.id}`,
          datasetName: dataset.name || dataset.title || 'Dataset GIS',
          geojson: null, geojsonLoaded: false, geojsonLoading: false, loadError: '',
        })
      }
    }
    adminMapLayers.value = collected
    await loadLayerManagementRows()
    adminActiveLayers.value = {}
    adminSelectedFeature.value = null
    if (!collected.length) adminMapError.value = 'Belum ada dataset atau layer GIS yang tersedia.'
  } catch (error) {
    adminMapError.value = apiMessage(error, 'Gagal mengambil dataset dan layer GIS.')
  } finally {
    adminMapLoading.value = false
    await nextTick()
    adminMap.value?.invalidateSize({ pan: false })
  }
}

async function loadLayerManagementRows() {
  const rows = []
  for (const dataset of adminDatasets.value) {
    const datasetLayers = adminRows(await simtaruApi.gis.layers(dataset.id, { per_page: 100 }))
    for (const layer of datasetLayers) {
      let fields = []
      let styles = []
      try { fields = adminRows(await simtaruApi.gis.layerFields(layer.id, { per_page: 100 })) } catch {}
      try { styles = adminRows(await simtaruApi.gis.layerStyles(layer.id, { per_page: 100 })) } catch {}
      const style = styles.find(item => item.is_default) || styles[0]
      rows.push({
        ...layer,
        geometry: layer.geometry_type || '—',
        features: layer.actual_feature_count ?? layer.feature_count ?? 0,
        fields: fields.map(field => field.name),
        style: style?.name || 'Belum ada style',
        status: layer.is_active ? (layer.is_visible ? 'Aktif' : 'Tersembunyi') : 'Nonaktif',
        updated: layer.updated_at ? new Date(layer.updated_at).toLocaleDateString('id-ID') : '—',
        datasetName: dataset.name,
      })
    }
  }
  layers.value = rows
}
async function showLayerStatistics(row) {
  try {
    const response = await simtaruApi.gis.layerStatistics(row.id)
    const stats = unwrap(response)
    const data = stats?.data || stats
    const geometry = (data.geometry_types || []).map(item => `${item.geometry_type}: ${item.count}`).join(', ') || 'Tidak ada geometri'
    notify(`Fitur aktual: ${data.actual_feature_count ?? 0} · ${geometry}`)
  } catch (error) { notify(apiMessage(error, 'Gagal mengambil statistik layer.')) }
}
async function editLayerMetadata(row) {
  const nextName = window.prompt('Nama layer', row.name)
  if (nextName === null) return
  const nextDescription = window.prompt('Deskripsi layer', row.description || '')
  if (nextDescription === null) return
  layerSaving.value = true
  try {
    await simtaruApi.gis.updateLayer(row.id, { name: nextName.trim(), description: nextDescription })
    notify('Metadata layer berhasil diperbarui.')
    await loadLayerManagementRows()
    await loadAdminMapLayers()
  } catch (error) { notify(apiMessage(error, 'Gagal memperbarui metadata layer.')) }
  finally { layerSaving.value = false }
}
async function toggleLayerVisibility(row) {
  try {
    await simtaruApi.gis.updateLayer(row.id, { is_visible: !row.is_visible })
    notify('Visibilitas layer berhasil diperbarui.')
    await loadLayerManagementRows()
    await loadAdminMapLayers()
  } catch (error) { notify(apiMessage(error, 'Gagal mengubah visibilitas layer.')) }
}
async function openLayerStyle(row) {
  editing.value = row.id
  styleForm.value = { name: '', style_type: String(row.geometry || '').toLowerCase().includes('point') ? 'point' : String(row.geometry || '').toLowerCase().includes('line') ? 'line' : 'polygon', color: '#377bb4', fillColor: '#377bb4', weight: 2, fillOpacity: 0.24, radius: 5, is_default: true }
  try {
    const rows = adminRows(await simtaruApi.gis.layerStyles(row.id, { per_page: 100 }))
    layerStyles.value = rows
    const selected = rows.find(style => style.is_default) || rows[0]
    if (selected) {
      const cfg = selected.style_config || {}
      styleForm.value = { name: selected.name, style_type: selected.style_type, color: cfg.color || '#377bb4', fillColor: cfg.fillColor || cfg.color || '#377bb4', weight: cfg.weight || 2, fillOpacity: cfg.fillOpacity ?? 0.24, radius: cfg.radius || 5, is_default: selected.is_default, id: selected.id }
    }
  } catch (error) { notify(apiMessage(error, 'Gagal mengambil style layer.')); return }
  styleModal.value = true
}
async function saveLayerStyle() {
  const layerId = editing.value
  const payload = {
    name: styleForm.value.name || `Style ${styleForm.value.style_type}`,
    style_type: styleForm.value.style_type,
    style_config: { color: styleForm.value.color, fillColor: styleForm.value.fillColor, weight: Number(styleForm.value.weight), fillOpacity: Number(styleForm.value.fillOpacity), radius: Number(styleForm.value.radius) },
    is_default: !!styleForm.value.is_default,
  }
  try {
    if (styleForm.value.id) await simtaruApi.gis.updateLayerStyle(layerId, styleForm.value.id, payload)
    else await simtaruApi.gis.createLayerStyle(layerId, payload)
    styleModal.value = false
    notify('Style layer berhasil disimpan.')
    await loadLayerManagementRows()
    await loadAdminMapLayers()
  } catch (error) { notify(apiMessage(error, 'Gagal menyimpan style layer.')) }
}
async function deleteLayerStyle(style) {
  if (!confirm(`Hapus style ${style.name}?`)) return
  try {
    await simtaruApi.gis.removeLayerStyle(editing.value, style.id)
    layerStyles.value = layerStyles.value.filter(item => item.id !== style.id)
    if (styleForm.value.id === style.id) styleForm.value.id = null
    notify('Style berhasil dihapus.')
  } catch (error) { notify(apiMessage(error, 'Gagal menghapus style.')) }
}

function drawAdminLayer(layer, index) {
  const fallbackColor = adminMapPalette[index % adminMapPalette.length]
  const config = layer.defaultStyle?.style_config || {}
  const color = config.color || fallbackColor
  const fillColor = config.fillColor || config.color || fallbackColor
  const features = (layer.geojson?.features || []).filter(adminValidFeature)
  return L.geoJSON({ type: 'FeatureCollection', features }, {
    style: feature => {
      const polygon = (feature?.geometry?.type || '').includes('Polygon')
      return { color, weight: Number(config.weight ?? 2), opacity: Number(config.opacity ?? .9), fillColor, fillOpacity: polygon ? Number(config.fillOpacity ?? .24) : .12 }
    },
    pointToLayer: (_feature, latlng) => L.circleMarker(latlng, {
      radius: Number(config.radius ?? 5), color: '#fff', weight: 1, fillColor, fillOpacity: .95,
    }),
    onEachFeature: (feature, featureLayer) => featureLayer.on('click', () => {
      adminSelectedFeature.value = { layerName: layer.name, properties: feature.properties || {} }
    }),
  })
}
async function toggleAdminLayer(layer) {
  const id = String(layer.id)
  const enable = !adminActiveLayers.value[id]
  adminActiveLayers.value = { ...adminActiveLayers.value, [id]: enable }
  if (!enable) {
    const existing = adminGeoLayers.get(id)
    if (existing && adminMap.value?.hasLayer(existing)) adminMap.value.removeLayer(existing)
    return
  }
  try {
    if (!layer.geojsonLoaded) {
      layer.geojsonLoading = true
      const response = await simtaruApi.gis.featuresGeoJson(layer.id, { limit: 5000 })
      layer.geojson = adminFeatureCollection(unwrap(response)) || adminFeatureCollection(response?.data) || adminFeatureCollection(response)
      if (!layer.geojson) throw new Error('Respons API bukan GeoJSON FeatureCollection.')
      layer.geojsonLoaded = true
    }
    if (!adminMap.value || !layer.geojson) return
    let drawn = adminGeoLayers.get(id)
    if (!drawn) {
      const index = adminMapLayers.value.findIndex(item => String(item.id) === id)
      drawn = drawAdminLayer(layer, Math.max(index, 0))
      adminGeoLayers.set(id, drawn)
    }
    drawn.addTo(adminMap.value)
    const bounds = drawn.getBounds?.()
    if (bounds?.isValid()) adminMap.value.fitBounds(bounds.pad(.12), { maxZoom: 15 })
  } catch (error) {
    adminActiveLayers.value = { ...adminActiveLayers.value, [id]: false }
    adminMapError.value = `${layer.name}: ${apiMessage(error, 'GeoJSON gagal dimuat.')}`
  } finally {
    layer.geojsonLoading = false
  }
}
function resetAdminMapView() {
  if (!adminMap.value) return
  const bounds = L.latLngBounds([])
  for (const [id, layer] of adminGeoLayers) {
    if (adminActiveLayers.value[id] && layer.getBounds?.().isValid()) bounds.extend(layer.getBounds())
  }
  if (bounds.isValid()) adminMap.value.fitBounds(bounds.pad(.12), { maxZoom: 15 })
  else adminMap.value.setView([-0.49, 115.76], 10)
}
async function refreshAdminMap() {
  for (const layer of adminGeoLayers.values()) adminMap.value?.removeLayer(layer)
  adminGeoLayers.clear()
  adminMapLayers.value.forEach(layer => {
    layer.geojson = null; layer.geojsonLoaded = false; layer.geojsonLoading = false; layer.loadError = ''
  })
  adminActiveLayers.value = {}
  await loadAdminMapLayers()
}

const query = ref('')
const toast = ref('')
const layers = ref([])
const styleModal = ref(false)
// ID layer yang sedang dibuka pada editor style.
const editing = ref(null)
const styleForm = ref({ name: '', style_type: 'polygon', color: '#377bb4', fillColor: '#377bb4', weight: 2, fillOpacity: 0.24, radius: 5, is_default: true, id: null })
const layerStyles = ref([])
const layerSaving = ref(false)
const currentPage = ref(1)
const pageSize = 10
const currentRows = computed(() => {
  const needle = query.value.toLowerCase().trim()
  if (!needle) return layers.value
  return layers.value.filter(row => Object.values(row).flat().join(' ').toLowerCase().includes(needle))
})
const totalPages = computed(() => Math.max(1, Math.ceil(currentRows.value.length / pageSize)))
const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return currentRows.value.slice(start, start + pageSize)
})
const pageStart = computed(() => currentRows.value.length ? (currentPage.value - 1) * pageSize + 1 : 0)
const pageEnd = computed(() => Math.min(currentPage.value * pageSize, currentRows.value.length))
watch(query, () => { currentPage.value = 1 })
watch(totalPages, pages => { if (currentPage.value > pages) currentPage.value = pages })
function notify(message) { toast.value = message; setTimeout(() => toast.value = '', 2600) }
onMounted(async () => {
  if (active.value === 'gis') {
    await initAdminMap()
    await loadAdminMapLayers()
  }
})
onBeforeUnmount(() => {
  adminResizeObserver?.disconnect()
  adminMap.value?.remove()
  adminMap.value = null
  adminGeoLayers.clear()
})

</script>

<template>
  <section class="bf-page">
    <div class="bf-intro"><div><span class="bf-eyebrow">PENGEMBANGAN FITUR SIMTARU</span><h2>Fitur lanjutan pengelolaan</h2><p>Ruang kerja untuk fungsi backend yang belum memiliki tampilan frontend khusus.</p></div><div class="bf-intro-icon"><Layers3 :size="32"/></div></div>
    <div class="bf-panel">
      <header class="bf-panel-head"><div><span class="bf-eyebrow">PENGELOLAAN GIS</span><h3>Metadata dan konfigurasi layer</h3><p>Tinjau field atribut, jumlah fitur, kategori, dan gaya visual layer.</p></div></header>
      <section class="bf-map-preview">
        <header class="bf-map-preview-head">
          <div><span class="bf-eyebrow">VISUALISASI SPASIAL</span><h4><MapPinned :size="17"/> Pratinjau Peta & Layer</h4><p>{{ adminDatasets.length }} dataset · {{ adminMapLayers.length }} layer tersedia</p></div>
          <div class="bf-map-actions">
            <button type="button" @click="refreshAdminMap" :disabled="adminMapLoading"><RefreshCw :size="14"/> Muat ulang</button>
            <button type="button" @click="resetAdminMapView"><RotateCcw :size="14"/> Reset peta</button>
          </div>
        </header>
        <div class="bf-map-layout">
          <div ref="adminMapElement" class="bf-leaflet-map"></div>
          <aside class="bf-map-layer-panel">
            <strong>Daftar Layer</strong><small>Aktifkan layer untuk menampilkannya pada peta.</small>
            <div v-if="adminMapLoading" class="bf-map-state"><LoaderCircle :size="17" class="bf-map-spin"/> Memuat dataset dan layer...</div>
            <p v-if="adminMapError" class="bf-map-error">{{ adminMapError }}</p>
            <label v-for="layer in adminMapLayers" :key="layer.id" class="bf-map-layer-row">
              <input type="checkbox" :checked="!!adminActiveLayers[layer.id]" :disabled="layer.geojsonLoading" @change="toggleAdminLayer(layer)"/>
              <span><b>{{ layer.name }}</b><small>{{ layer.datasetName }} · {{ layer.geojsonLoaded ? `${layer.geojson.features?.length || 0} objek` : 'Belum dimuat' }}</small></span>
              <LoaderCircle v-if="layer.geojsonLoading" :size="14" class="bf-map-spin"/>
              <Eye v-else-if="adminActiveLayers[layer.id]" :size="14"/>
              <EyeOff v-else :size="14"/>
            </label>
            <div v-if="!adminMapLoading && !adminMapLayers.length" class="bf-map-empty">Belum ada layer untuk ditampilkan.</div>
            <div v-if="adminSelectedFeature" class="bf-map-identify">
              <b>Identifikasi objek</b><small>{{ adminSelectedFeature.layerName }}</small>
              <div v-for="(value, key) in adminSelectedFeature.properties" :key="key"><span>{{ key }}</span><strong>{{ String(value ?? '—') }}</strong></div>
            </div>
          </aside>
        </div>
      </section>
      <div class="bf-toolbar"><div class="bf-search"><Search :size="16"/><input v-model="query" placeholder="Cari data..."/></div><span class="bf-count">{{ currentRows.length }} data</span></div>
      <div class="bf-table-wrap"><table><thead><tr><th>Nama Layer</th><th>Geometri</th><th>Jumlah Fitur</th><th>Field Atribut</th><th>Style</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr v-for="row in paginatedRows" :key="row.id"><td><strong>{{ row.name }}</strong><small>{{ row.id }} · {{ row.updated }}</small></td><td>{{ row.geometry }}</td><td>{{ row.features }}</td><td><div class="bf-field-tags"><span v-for="field in row.fields" :key="field">{{ field }}</span></div></td><td><span class="bf-style"><Palette :size="13"/>{{ row.style }}</span></td><td><span class="bf-status" :class="row.status === 'Published' ? 'green' : 'gold'">{{ row.status }}</span></td><td><button class="bf-icon-btn" title="Ubah metadata" @click="editLayerMetadata(row)"><Pencil :size="15"/></button><button class="bf-icon-btn" title="Atur style" @click="openLayerStyle(row)"><Palette :size="15"/></button><button class="bf-icon-btn" title="Visibilitas layer" @click="toggleLayerVisibility(row)"><Eye :size="15"/></button><button class="bf-icon-btn" title="Lihat statistik" @click="showLayerStatistics(row)"><BarChart3 :size="15"/></button></td></tr><tr v-if="!currentRows.length"><td colspan="7" class="bf-empty">Tidak ada layer yang cocok.</td></tr></tbody></table></div>
      <div v-if="currentRows.length" class="bf-pagination">
        <span>Menampilkan {{ pageStart }}–{{ pageEnd }} dari {{ currentRows.length }} layer</span>
        <div class="bf-pagination-actions">
          <button type="button" class="bf-secondary" :disabled="currentPage <= 1" @click="currentPage -= 1">Sebelumnya</button>
          <span>Halaman {{ currentPage }} / {{ totalPages }}</span>
          <button type="button" class="bf-secondary" :disabled="currentPage >= totalPages" @click="currentPage += 1">Berikutnya</button>
        </div>
      </div>
      <div class="bf-note"><Info :size="16"/><span>Visualisasi peta membaca dataset, layer, dan GeoJSON dari API backend. Metadata layer, visibilitas, dan style tersimpan melalui API GIS backend.</span></div>
    </div>
    <Transition name="bf-fade"><div v-if="toast" class="bf-toast"><CheckCircle2 :size="16"/>{{ toast }}</div></Transition>
  </section>
    <Teleport to="body">
      <Transition name="bf-modal-fade">
        <div v-if="styleModal" class="bf-modal-backdrop" @click.self="styleModal = false" @keydown.esc="styleModal = false">
          <section class="bf-modal" role="dialog" aria-modal="true" aria-labelledby="bf-style-modal-title">
            <header class="bf-modal-head">
              <div><span class="bf-eyebrow">KONFIGURASI WEBGIS</span><h3 id="bf-style-modal-title">Style Layer</h3><p>Atur tampilan visual layer pada peta.</p></div>
              <button type="button" class="bf-modal-close" aria-label="Tutup konfigurasi" @click="styleModal = false"><X :size="18"/></button>
            </header>
            <div class="bf-modal-body">
              <div class="bf-form-section">
                <h4>Informasi Style</h4>
                <div class="bf-form-grid bf-form-grid-two">
                  <label class="bf-field bf-field-wide">Nama style<input v-model="styleForm.name" placeholder="Contoh: Zona Permukiman"/></label>
                  <label class="bf-field">Tipe style<select v-model="styleForm.style_type"><option value="point">Point</option><option value="line">Line</option><option value="polygon">Polygon</option><option value="mixed">Mixed</option></select></label>
                </div>
              </div>
              <div class="bf-form-section">
                <h4>Warna dan Tampilan</h4>
                <div class="bf-form-grid bf-form-grid-two">
                  <label class="bf-field bf-color-field">Warna garis<input v-model="styleForm.color" type="color"/></label>
                  <label class="bf-field bf-color-field">Warna isi<input v-model="styleForm.fillColor" type="color"/></label>
                  <label class="bf-field">Ketebalan garis<input v-model.number="styleForm.weight" type="number" min="1" max="10"/></label>
                  <label class="bf-field">Opacity isi <span class="bf-field-hint">0–1</span><input v-model.number="styleForm.fillOpacity" type="number" min="0" max="1" step=".05"/></label>
                  <label class="bf-field">Radius titik<input v-model.number="styleForm.radius" type="number" min="1" max="20"/></label>
                </div>
              </div>
              <label class="bf-check bf-default-check"><input v-model="styleForm.is_default" type="checkbox"/> <span><strong>Jadikan style default</strong><small>Style ini digunakan sebagai tampilan utama layer.</small></span></label>
              <div class="bf-style-existing" v-if="layerStyles.length">
                <div class="bf-existing-head"><h4>Style tersimpan</h4><span>{{ layerStyles.length }} style</span></div>
                <div v-for="style in layerStyles" :key="style.id" class="bf-existing-row">
                  <button type="button" class="bf-style-select" :class="{ selected: styleForm.id === style.id }" @click="styleForm = { name: style.name, style_type: style.style_type, color: style.style_config?.color || '#377bb4', fillColor: style.style_config?.fillColor || style.style_config?.color || '#377bb4', weight: style.style_config?.weight || 2, fillOpacity: style.style_config?.fillOpacity ?? .24, radius: style.style_config?.radius || 5, is_default: style.is_default, id: style.id }"><span class="bf-style-swatch" :style="{ background: style.style_config?.fillColor || style.style_config?.color || '#377bb4' }"></span><span class="bf-style-name">{{ style.name }}<small>{{ style.style_type }}{{ style.is_default ? ' · Default' : '' }}</small></span></button>
                  <button type="button" class="bf-style-delete" title="Hapus style" @click="deleteLayerStyle(style)"><Trash2 :size="14"/></button>
                </div>
                <button type="button" class="bf-secondary bf-add-style" @click="styleForm = { name: '', style_type: 'polygon', color: '#377bb4', fillColor: '#377bb4', weight: 2, fillOpacity: .24, radius: 5, is_default: true, id: null }">Tambah style baru</button>
              </div>
            </div>
            <footer class="bf-modal-footer"><button type="button" class="bf-secondary" @click="styleModal = false">Batal</button><button type="button" class="bf-primary" @click="saveLayerStyle"><Save :size="15"/> Simpan Style</button></footer>
          </section>
        </div>
      </Transition>
    </Teleport>
</template>

<style scoped>
.bf-page{display:grid;gap:18px;color:#34445e}.bf-intro{display:flex;align-items:center;justify-content:space-between;padding:22px 25px;border:1px solid #e6edf5;border-radius:14px;background:linear-gradient(110deg,#fff,#f4f7fc)}.bf-eyebrow{color:#9b843b;font-size:9px;font-weight:900;letter-spacing:1.1px}.bf-intro h2{margin:6px 0;color:#19365f;font-size:21px;font-weight:900}.bf-intro p,.bf-panel-head p{color:#8492a6;font-size:11px}.bf-intro-icon{display:grid;width:54px;height:54px;place-items:center;border-radius:14px;background:#eaf0fa;color:#315b91}.bf-panel{padding:20px;border:1px solid #e6ebf2;border-radius:13px;background:#fff;box-shadow:0 5px 20px #1a355b08}.bf-panel-head{display:flex;align-items:center;justify-content:space-between;gap:15px}.bf-panel-head h3{margin:5px 0;color:#263e60;font-size:16px;font-weight:900}.bf-primary,.bf-secondary{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:0 13px;border:0;border-radius:8px;background:#1d4779;color:#fff;font-size:10px;font-weight:800;cursor:pointer}.bf-secondary{border:1px solid #e1e7ef;background:#fff;color:#68788e}.bf-toolbar{display:flex;align-items:center;justify-content:space-between;margin:18px 0 12px}.bf-search{display:flex;align-items:center;gap:8px;width:min(360px,100%);padding:9px 11px;border:1px solid #e7ecf3;border-radius:8px;color:#9aa7b7}.bf-search input{width:100%;border:0;outline:0;color:#40516a;font:inherit;font-size:10px}.bf-count{color:#9aa6b5;font-size:9px}.bf-table-wrap{overflow-x:auto;border:1px solid #edf0f4;border-radius:9px}.bf-table-wrap table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}.bf-table-wrap th{padding:12px 13px;background:#f8fafc;color:#8b98a9;font-size:8px;letter-spacing:.5px}.bf-table-wrap td{padding:13px;border-top:1px solid #eff2f6;color:#65758b;font-size:9px;vertical-align:middle}.bf-table-wrap td strong{display:block;color:#344965;font-size:10px}.bf-table-wrap td small{display:block;margin-top:4px;color:#a0aaba;font-size:8px}.bf-field-tags{display:flex;max-width:230px;gap:4px;flex-wrap:wrap}.bf-field-tags span,.bf-style{display:inline-flex;align-items:center;gap:5px;color:#6d7d92}.bf-status{display:inline-flex;padding:5px 8px;border-radius:20px;font-size:8px;font-weight:850}.bf-status.green{background:#eaf7f0;color:#39845e}.bf-status.gold{background:#fff6e2;color:#a57c27}.bf-status.muted{background:#f0f2f5;color:#7c899a}.bf-icon-btn{display:inline-grid;width:29px;height:29px;margin-right:3px;place-items:center;border:1px solid #e8edf3;border-radius:7px;background:#fff;color:#71829a;cursor:pointer}.bf-icon-btn:hover{border-color:#c7d5e5;color:#315b91}.bf-icon-btn.danger:hover{border-color:#f2d3d1;color:#c55c56}.bf-empty{padding:30px!important;text-align:center;color:#a0aaba!important}.bf-note{display:flex;align-items:flex-start;gap:9px;margin-top:16px;padding:11px 12px;border-radius:8px;background:#f7f9fc;color:#8593a5;font-size:9px;line-height:1.6}.bf-note svg{flex-shrink:0;color:#9aabbd}.bf-toast{position:fixed;z-index:170;right:22px;bottom:22px;display:flex;align-items:center;gap:8px;padding:12px 15px;border:1px solid #d8eee2;border-radius:9px;background:#fff;color:#3c805d;font-size:10px;font-weight:800;box-shadow:0 12px 35px #142a4618}.bf-fade-enter-active,.bf-fade-leave-active{transition:opacity .18s ease}.bf-fade-enter-from,.bf-fade-leave-to{opacity:0}

.bf-pagination{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 2px;color:#8492a6;font-size:10px}.bf-pagination-actions{display:flex;align-items:center;gap:9px}.bf-pagination-actions button{min-height:30px;font-size:9px}.bf-pagination-actions button:disabled{opacity:.45;cursor:not-allowed}.bf-map-preview{margin:18px 0 20px;padding:14px;border:1px solid #e7edf4;border-radius:11px;background:#fbfcfe}
.bf-map-preview-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.bf-map-preview-head h4{display:flex;align-items:center;gap:7px;margin:5px 0;color:#294668;font-size:13px;font-weight:900}
.bf-map-preview-head h4 svg{color:#4774a5}
.bf-map-preview-head p{margin:0;color:#8c9aab;font-size:9px}
.bf-map-actions{display:flex;gap:6px;flex-wrap:wrap}
.bf-map-actions button{display:inline-flex;align-items:center;gap:5px;padding:8px 10px;border:1px solid #e1e8f0;border-radius:7px;background:#fff;color:#59718f;font-size:9px;font-weight:800;cursor:pointer}
.bf-map-actions button:disabled{opacity:.5;cursor:wait}
.bf-map-layout{display:grid;grid-template-columns:minmax(0,1fr) 255px;min-height:390px;overflow:hidden;border:1px solid #e2e9f1;border-radius:9px;background:#fff}
.bf-leaflet-map{position:relative;z-index:0;min-height:390px;background:#e8edf1}
.bf-map-layer-panel{display:flex;flex-direction:column;gap:8px;max-height:480px;overflow:auto;padding:13px;border-left:1px solid #e8edf3;background:#fff}
.bf-map-layer-panel>strong{color:#344b69;font-size:10px}
.bf-map-layer-panel>small{margin-top:-5px;color:#9aa6b4;font-size:8px;line-height:1.5}
.bf-map-layer-row{display:flex;align-items:center;gap:8px;padding:9px 7px;border:1px solid #edf1f5;border-radius:7px;color:#71829a;cursor:pointer}
.bf-map-layer-row input{accent-color:#315f91}
.bf-map-layer-row>span{display:grid;min-width:0;flex:1;gap:3px}
.bf-map-layer-row b{overflow:hidden;color:#405673;font-size:9px;text-overflow:ellipsis;white-space:nowrap}
.bf-map-layer-row small{color:#9aa6b4;font-size:8px}
.bf-map-state,.bf-map-empty{display:flex;align-items:center;gap:7px;padding:12px 4px;color:#8795a7;font-size:9px}
.bf-map-error{margin:0;padding:8px;border-radius:6px;background:#fff2f0;color:#b6534d;font-size:8px;line-height:1.5}
.bf-map-spin{animation:bf-map-rotate 1s linear infinite}
@keyframes bf-map-rotate{to{transform:rotate(360deg)}}
.bf-map-identify{display:grid;gap:7px;margin-top:7px;padding:9px;border-radius:7px;background:#f5f8fc}
.bf-map-identify>b{color:#344b69;font-size:9px}
.bf-map-identify>small{color:#8997a8;font-size:8px}
.bf-map-identify>div{display:flex;justify-content:space-between;gap:8px;border-top:1px solid #e7edf4;padding-top:5px;font-size:8px}
.bf-map-identify>div span{color:#8b99aa}.bf-map-identify>div strong{max-width:60%;overflow-wrap:anywhere;color:#50647f;text-align:right}

@media(max-width:760px){.bf-panel{padding:14px}.bf-map-layout{grid-template-columns:1fr}.bf-leaflet-map{min-height:320px}.bf-map-layer-panel{max-height:260px;border-left:0;border-top:1px solid #e8edf3}.bf-map-preview-head{align-items:flex-start;flex-direction:column}.bf-panel-head{align-items:flex-start;flex-direction:column}.bf-news-row,.bf-filter-row{align-items:flex-start;flex-wrap:wrap}.bf-news-copy,.bf-filter-copy{min-width:calc(100% - 55px)}.bf-news-actions{width:100%;padding-left:48px}.bf-form-grid{grid-template-columns:1fr}.bf-intro{padding:17px}.bf-intro-icon{display:none}}

.bf-style-existing{display:grid;gap:7px;padding:10px;border:1px solid #e5ebf2;border-radius:8px}
.bf-style-existing>strong{font-size:9px;color:#526780}
.bf-style-existing>div{display:flex;align-items:center;gap:6px}
.bf-style-select{display:flex;flex:1;justify-content:space-between;padding:7px;border:1px solid #e8edf3;border-radius:6px;background:#fff;color:#4b607c;font-size:9px;text-align:left;cursor:pointer}
.bf-style-select small{color:#9aa6b5}
.bf-style-existing>div>button:last-child{display:grid;width:28px;height:28px;place-items:center;border:1px solid #f0dddd;border-radius:6px;background:#fff;color:#b35c55;cursor:pointer}
.bf-check{display:flex;align-items:center;gap:7px;color:#64748b;font-size:9px}
.bf-check input{accent-color:#315b91}

/* Modal konfigurasi style layer */
.bf-modal-backdrop{position:fixed;inset:0;z-index:10050;display:grid;place-items:center;padding:24px;background:rgba(12,27,48,.58);backdrop-filter:blur(3px)}
.bf-modal{display:flex;flex-direction:column;width:min(620px,100%);max-height:min( min(820px, calc(100dvh - 48px)), 100%);overflow:hidden;border:1px solid #e5ebf3;border-radius:16px;background:#fff;box-shadow:0 24px 80px rgba(10,28,52,.28);color:#34445e}
.bf-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:22px 24px 17px;border-bottom:1px solid #edf1f5;background:linear-gradient(120deg,#fff,#f8fafd)}
.bf-modal-head h3{margin:5px 0 4px;color:#1e385c;font-size:18px;font-weight:850}.bf-modal-head p{margin:0;color:#8795a7;font-size:11px}
.bf-modal-close{display:grid;flex:0 0 34px;width:34px;height:34px;place-items:center;border:1px solid #e5ebf2;border-radius:9px;background:#fff;color:#71829a;cursor:pointer}.bf-modal-close:hover{background:#f5f8fc;color:#294f7d}
.bf-modal-body{display:grid;gap:17px;overflow:auto;padding:20px 24px}
.bf-form-section{display:grid;gap:11px}.bf-form-section h4,.bf-existing-head h4{margin:0;color:#405773;font-size:11px;font-weight:850}
.bf-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.bf-field{display:grid;gap:7px;min-width:0;color:#60728a;font-size:10px;font-weight:750}.bf-field input:not([type=color]),.bf-field select{width:100%;height:38px;box-sizing:border-box;padding:0 11px;border:1px solid #dfe6ef;border-radius:8px;outline:none;background:#fff;color:#344b68;font:inherit;font-size:11px}.bf-field input:focus,.bf-field select:focus{border-color:#6e91b8;box-shadow:0 0 0 3px #4775a51a}.bf-field-wide{grid-column:1/-1}.bf-color-field input[type=color]{width:100%;height:40px;padding:4px;border:1px solid #dfe6ef;border-radius:8px;background:#fff;cursor:pointer}.bf-field-hint{color:#9aa7b6;font-size:9px;font-weight:500}
.bf-default-check{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid #e5ebf2;border-radius:9px;background:#f8fafc}.bf-default-check input{width:15px;height:15px;accent-color:#315b91}.bf-default-check span{display:grid;gap:3px}.bf-default-check strong{color:#435a76;font-size:10px}.bf-default-check small{color:#8b99aa;font-size:9px}
.bf-style-existing{display:grid;gap:8px;padding:13px;border:1px solid #e5ebf2;border-radius:10px;background:#fbfcfe}.bf-existing-head{display:flex;align-items:center;justify-content:space-between}.bf-existing-head>span{color:#9aa6b5;font-size:9px}.bf-existing-row{display:flex;align-items:center;gap:7px}.bf-style-select{display:flex;flex:1;align-items:center;justify-content:flex-start;gap:10px;min-width:0;padding:9px 10px;border:1px solid #e8edf3;border-radius:8px;background:#fff;color:#4b607c;text-align:left;cursor:pointer}.bf-style-select.selected{border-color:#7596bc;background:#f4f8fd}.bf-style-swatch{width:17px;height:17px;flex:0 0 17px;border:2px solid #fff;border-radius:5px;box-shadow:0 0 0 1px #d9e1eb}.bf-style-name{display:grid;gap:3px;font-size:10px;font-weight:750}.bf-style-name small{color:#98a4b3;font-size:9px;font-weight:500}.bf-style-delete{display:grid;width:34px;height:34px;flex:0 0 34px;place-items:center;border:1px solid #f0dddd;border-radius:8px;background:#fff;color:#b35c55;cursor:pointer}.bf-add-style{justify-self:start;min-height:32px;font-size:9px}.bf-modal-footer{display:flex;justify-content:flex-end;gap:8px;padding:14px 24px 18px;border-top:1px solid #edf1f5;background:#fff}.bf-modal-footer button{min-width:94px;min-height:38px;font-size:10px}
.bf-modal-fade-enter-active,.bf-modal-fade-leave-active{transition:opacity .18s ease}.bf-modal-fade-enter-from,.bf-modal-fade-leave-to{opacity:0}
@media(max-width:600px){.bf-modal-backdrop{align-items:end;padding:10px}.bf-modal{width:100%;max-height:calc(100dvh - 20px);border-radius:15px}.bf-modal-head{padding:17px}.bf-modal-body{padding:16px;gap:14px}.bf-modal-footer{padding:12px 16px 16px}.bf-form-grid{grid-template-columns:1fr}.bf-field-wide{grid-column:auto}}

</style>
