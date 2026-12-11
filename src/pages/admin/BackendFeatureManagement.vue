<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { simtaruApi } from '../../services/simtaru'
import { unwrap, apiMessage } from '../../services/api'
import { useRoute } from 'vue-router'
import { Layers3, FileClock, ShieldAlert, Newspaper, FileText, Search, Plus, Pencil, Trash2, Eye, CheckCircle2, Clock3, BarChart3, Palette, ListFilter, X, Save, Info, ChevronRight, MapPinned, RotateCcw, RefreshCw, LoaderCircle, EyeOff } from 'lucide-vue-next'

const route = useRoute()

const active = ref(route.query.tab || 'gis')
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
      const rows = adminRows(await simtaruApi.gis.layers(dataset.id))
      rows.forEach(layer => collected.push({
        ...layer,
        name: layer.name || layer.layer_name || `Layer ${layer.id}`,
        datasetName: dataset.name || dataset.title || 'Dataset GIS',
        geojson: null, geojsonLoaded: false, geojsonLoading: false, loadError: '',
      }))
    }
    adminMapLayers.value = collected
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
function drawAdminLayer(layer, index) {
  const color = adminMapPalette[index % adminMapPalette.length]
  const features = (layer.geojson?.features || []).filter(adminValidFeature)
  return L.geoJSON({ type: 'FeatureCollection', features }, {
    style: feature => {
      const polygon = (feature?.geometry?.type || '').includes('Polygon')
      return { color, weight: 2, opacity: .9, fillColor: color, fillOpacity: polygon ? .24 : .12 }
    },
    pointToLayer: (_feature, latlng) => L.circleMarker(latlng, {
      radius: 5, color: '#fff', weight: 1, fillColor: color, fillOpacity: .95,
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
const modal = ref(false)
const editing = ref(null)
const form = ref({})
const tabs = [
  { id: 'gis', label: 'Detail Layer GIS', icon: Layers3 },
  { id: 'news', label: 'Alur Berita', icon: Newspaper },
  { id: 'versions', label: 'Versi Dokumen', icon: FileClock },
  { id: 'filters', label: 'Filter Pengaduan', icon: ShieldAlert },
]
const layers = ref([
  { id: 'LYR-001', name: 'Batas Administrasi Kecamatan', geometry: 'Polygon', features: 16, fields: ['kode_kec','nama_kecamatan','luas_km2','geom'], style: 'Administrasi Biru', status: 'Published', updated: '08 Des 2026' },
  { id: 'LYR-002', name: 'Jaringan Jalan Kabupaten', geometry: 'LineString', features: 248, fields: ['kode_ruas','nama_jalan','status_jalan','panjang_km','geom'], style: 'Jalan Emas', status: 'Published', updated: '07 Des 2026' },
  { id: 'LYR-003', name: 'Pola Ruang RTRW', geometry: 'Polygon', features: 42, fields: ['kode_zona','nama_zona','peruntukan','luas_ha','geom'], style: 'Pola Ruang', status: 'Draft', updated: '05 Des 2026' },
])
const news = ref([
  { id: 1, title: 'Pemkab Kutai Barat Perkuat Penataan Ruang Wilayah', author: 'Admin SIMTARU', status: 'Published', date: '08 Des 2026', revision: '—' },
  { id: 2, title: 'Konsultasi Publik Rencana Tata Ruang', author: 'Humas', status: 'Menunggu Review', date: '09 Des 2026', revision: '—' },
  { id: 3, title: 'Pembaruan Informasi RDTR Wilayah Perkotaan', author: 'Operator', status: 'Revisi', date: '09 Des 2026', revision: 'Lengkapi sumber data dan tanggal kegiatan' },
  { id: 4, title: 'Sosialisasi Kebijakan Pemanfaatan Ruang', author: 'Tim Tata Ruang', status: 'Draft', date: '09 Des 2026', revision: '—' },
])
const versions = ref([
  { id: 1, document: 'Perda RTRW Kabupaten Kutai Barat 2021–2041', version: 'v2.0', file: 'perda-rtrw-revisi.pdf', size: '14,2 MB', date: '08 Des 2026', note: 'Pembaruan lampiran peta' },
  { id: 2, document: 'Materi Teknis Rencana Tata Ruang', version: 'v1.1', file: 'materi-teknis.pdf', size: '8,6 MB', date: '06 Des 2026', note: 'Perbaikan metadata' },
  { id: 3, document: 'Peta Rencana Struktur Ruang', version: 'v1.0', file: 'peta-struktur.pdf', size: '22,1 MB', date: '04 Des 2026', note: 'Versi awal' },
])
const filters = ref([
  { id: 1, word: 'kata-contoh', reason: 'Kata uji untuk demonstrasi', active: true, created: '08 Des 2026' },
  { id: 2, word: 'spam-link', reason: 'Pola tautan spam', active: true, created: '08 Des 2026' },
  { id: 3, word: 'ujaran-tidak-pantas', reason: 'Kata tidak pantas', active: false, created: '07 Des 2026' },
])
const currentRows = computed(() => {
  const source = active.value === 'gis' ? layers.value : active.value === 'news' ? news.value : active.value === 'versions' ? versions.value : filters.value
  const needle = query.value.toLowerCase().trim()
  if (!needle) return source
  return source.filter(row => Object.values(row).flat().join(' ').toLowerCase().includes(needle))
})
const activeTab = computed(() => tabs.find(t => t.id === active.value) || tabs[0])
function notify(message) { toast.value = message; setTimeout(() => toast.value = '', 2600) }
function openCreate() {
  editing.value = null
  form.value = active.value === 'filters' ? { word: '', reason: '', active: true } : active.value === 'versions' ? { document: '', version: 'v1.0', file: '', size: '', note: '' } : { name: '', geometry: 'Polygon', features: 0, fields: '', style: '', status: 'Draft' }
  modal.value = true
}
function openEdit(row) { editing.value = row.id; form.value = { ...row, fields: Array.isArray(row.fields) ? row.fields.join(', ') : row.fields }; modal.value = true }
function save() {
  const id = editing.value
  if (active.value === 'filters') {
    if (!form.value.word?.trim()) return notify('Kata atau frasa wajib diisi.')
    const row = { id: id || Date.now(), word: form.value.word.trim(), reason: form.value.reason || '—', active: form.value.active !== false, created: id ? filters.value.find(x => x.id === id)?.created : '09 Des 2026' }
    filters.value = id ? filters.value.map(x => x.id === id ? row : x) : [row, ...filters.value]
  } else if (active.value === 'versions') {
    if (!form.value.document?.trim() || !form.value.version?.trim()) return notify('Nama dokumen dan versi wajib diisi.')
    const row = { id: id || Date.now(), ...form.value, date: '09 Des 2026' }
    versions.value = id ? versions.value.map(x => x.id === id ? row : x) : [row, ...versions.value]
  } else if (active.value === 'gis') {
    if (!form.value.name?.trim()) return notify('Nama layer wajib diisi.')
    const row = { id: id || `LYR-${String(layers.value.length + 1).padStart(3,'0')}`, ...form.value, fields: String(form.value.fields || '').split(',').map(x => x.trim()).filter(Boolean), updated: '09 Des 2026' }
    layers.value = id ? layers.value.map(x => x.id === id ? row : x) : [row, ...layers.value]
  }
  modal.value = false
  notify(id ? 'Perubahan simulasi disimpan.' : 'Data simulasi ditambahkan.')
}
function remove(row) {
  if (!confirm(`Hapus ${row.word || row.document || row.name || row.title}?`)) return
  if (active.value === 'filters') filters.value = filters.value.filter(x => x.id !== row.id)
  if (active.value === 'versions') versions.value = versions.value.filter(x => x.id !== row.id)
  if (active.value === 'gis') layers.value = layers.value.filter(x => x.id !== row.id)
  notify('Data simulasi dihapus.')
}
function changeNews(row, status) { row.status = status; notify(`Status berita menjadi ${status}.`) }
function toggleFilter(row) { row.active = !row.active; notify(row.active ? 'Filter diaktifkan.' : 'Filter dinonaktifkan.') }
watch(active, async value => {
  if (value === 'gis') {
    await initAdminMap()
    if (!adminMapLayers.value.length) await loadAdminMapLayers()
  }
})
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
    <div class="bf-tabs"><button v-for="tab in tabs" :key="tab.id" :class="{ active: active === tab.id }" @click="active = tab.id; query = ''"><component :is="tab.icon" :size="16"/>{{ tab.label }}<ChevronRight :size="14"/></button></div>
    <div class="bf-panel">
      <header class="bf-panel-head"><div><span class="bf-eyebrow">{{ activeTab.label.toUpperCase() }}</span><h3>{{ active === 'gis' ? 'Metadata dan konfigurasi layer' : active === 'news' ? 'Moderasi dan publikasi berita' : active === 'versions' ? 'Riwayat versi dokumen' : 'Kamus filter kata pengaduan' }}</h3><p>{{ active === 'gis' ? 'Tinjau field atribut, jumlah fitur, kategori, dan gaya visual layer.' : active === 'news' ? 'Simulasikan alur submit, review, revisi, persetujuan, publikasi, dan arsip.' : active === 'versions' ? 'Catat versi file dan perubahan dokumen dari waktu ke waktu.' : 'Kelola kata atau frasa yang perlu ditandai pada pengaduan publik.' }}</p></div><button v-if="active === 'filters' || active === 'versions'" class="bf-primary" @click="openCreate"><Plus :size="16"/>{{ active === 'filters' ? 'Tambah Filter' : 'Tambah Versi' }}</button></header>
      <section v-show="active === 'gis'" class="bf-map-preview">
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
      <div v-if="active === 'gis'" class="bf-table-wrap"><table><thead><tr><th>Nama Layer</th><th>Geometri</th><th>Jumlah Fitur</th><th>Field Atribut</th><th>Style</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr v-for="row in currentRows" :key="row.id"><td><strong>{{ row.name }}</strong><small>{{ row.id }} · {{ row.updated }}</small></td><td>{{ row.geometry }}</td><td>{{ row.features }}</td><td><div class="bf-field-tags"><span v-for="field in row.fields" :key="field">{{ field }}</span></div></td><td><span class="bf-style"><Palette :size="13"/>{{ row.style }}</span></td><td><span class="bf-status" :class="row.status === 'Published' ? 'green' : 'gold'">{{ row.status }}</span></td><td><button class="bf-icon-btn" title="Lihat statistik" @click="notify(`Statistik ${row.name}: ${row.features} fitur · ${row.fields.length} field`)" ><BarChart3 :size="15"/></button></td></tr><tr v-if="!currentRows.length"><td colspan="7" class="bf-empty">Tidak ada layer yang cocok.</td></tr></tbody></table></div>
      <div v-else-if="active === 'news'" class="bf-news-list"><article v-for="row in currentRows" :key="row.id" class="bf-news-row"><div class="bf-news-icon"><Newspaper :size="18"/></div><div class="bf-news-copy"><strong>{{ row.title }}</strong><small>{{ row.author }} · {{ row.date }}</small><p v-if="row.revision !== '—'">Catatan revisi: {{ row.revision }}</p></div><span class="bf-status" :class="row.status === 'Published' ? 'green' : row.status === 'Menunggu Review' ? 'gold' : 'muted'">{{ row.status }}</span><div class="bf-news-actions"><button v-if="row.status === 'Draft' || row.status === 'Revisi'" @click="changeNews(row, 'Menunggu Review')"><Clock3 :size="14"/> Ajukan</button><button v-if="row.status === 'Menunggu Review'" @click="changeNews(row, 'Disetujui')"><CheckCircle2 :size="14"/> Setujui</button><button v-if="row.status === 'Menunggu Review'" @click="changeNews(row, 'Revisi')"><Pencil :size="14"/> Revisi</button><button v-if="row.status === 'Disetujui'" @click="changeNews(row, 'Published')"><Eye :size="14"/> Terbitkan</button><button v-if="row.status === 'Published'" @click="changeNews(row, 'Archived')">Arsipkan</button></div></article></div>
      <div v-else-if="active === 'versions'" class="bf-table-wrap"><table><thead><tr><th>Dokumen</th><th>Versi</th><th>Nama File</th><th>Ukuran</th><th>Tanggal</th><th>Catatan Perubahan</th><th>Aksi</th></tr></thead><tbody><tr v-for="row in currentRows" :key="row.id"><td><strong>{{ row.document }}</strong></td><td><span class="bf-version">{{ row.version }}</span></td><td>{{ row.file || '—' }}</td><td>{{ row.size || '—' }}</td><td>{{ row.date }}</td><td>{{ row.note || '—' }}</td><td><button class="bf-icon-btn" @click="openEdit(row)"><Pencil :size="15"/></button><button class="bf-icon-btn danger" @click="remove(row)"><Trash2 :size="15"/></button></td></tr><tr v-if="!currentRows.length"><td colspan="7" class="bf-empty">Belum ada versi dokumen.</td></tr></tbody></table></div>
      <div v-else class="bf-filter-list"><article v-for="row in currentRows" :key="row.id" class="bf-filter-row"><div class="bf-filter-icon"><ListFilter :size="18"/></div><div class="bf-filter-copy"><strong>{{ row.word }}</strong><small>{{ row.reason }} · Dibuat {{ row.created }}</small></div><button class="bf-toggle" :class="{ on: row.active }" @click="toggleFilter(row)"><i></i>{{ row.active ? 'Aktif' : 'Nonaktif' }}</button><button class="bf-icon-btn" @click="openEdit(row)"><Pencil :size="15"/></button><button class="bf-icon-btn danger" @click="remove(row)"><Trash2 :size="15"/></button></article><div v-if="!currentRows.length" class="bf-empty">Belum ada filter yang cocok.</div></div>
      <div class="bf-note"><Info :size="16"/><span>Visualisasi peta membaca dataset, layer, dan GeoJSON dari API backend. Tabel metadata serta aksi pengelolaan pada halaman ini masih berupa simulasi lokal dan belum disimpan ke database.</span></div>
    </div>
    <Transition name="bf-fade"><div v-if="modal" class="bf-modal-backdrop" @click.self="modal = false"><form class="bf-modal" @submit.prevent="save"><header><div><span class="bf-eyebrow">SIMTARU · FORM DATA</span><h3>{{ editing ? 'Edit' : 'Tambah' }} {{ active === 'gis' ? 'Layer' : active === 'versions' ? 'Versi Dokumen' : 'Filter Pengaduan' }}</h3></div><button type="button" class="bf-icon-btn" @click="modal = false"><X :size="18"/></button></header><label v-show="active === 'gis'" class="bf-field">Nama Layer<input v-model="form.name" required placeholder="Nama layer"/></label><template v-if="active === 'gis'"><div class="bf-form-grid"><label class="bf-field">Tipe Geometri<select v-model="form.geometry"><option>Polygon</option><option>Point</option><option>LineString</option><option>MultiPolygon</option></select></label><label class="bf-field">Jumlah Fitur<input v-model.number="form.features" type="number" min="0"/></label><label class="bf-field">Style Visual<input v-model="form.style" placeholder="Nama style"/></label><label class="bf-field">Status<select v-model="form.status"><option>Draft</option><option>Published</option></select></label></div><label class="bf-field">Field Atribut <small>Pisahkan dengan koma</small><textarea v-model="form.fields" rows="3" placeholder="kode, nama, luas, geom"/></label></template><template v-else-if="active === 'versions'"><label class="bf-field">Nama Dokumen<input v-model="form.document" required/></label><div class="bf-form-grid"><label class="bf-field">Versi<input v-model="form.version" required placeholder="v1.0"/></label><label class="bf-field">Ukuran File<input v-model="form.size" placeholder="2,4 MB"/></label></div><label class="bf-field">Nama File<input v-model="form.file" placeholder="dokumen.pdf"/></label><label class="bf-field">Catatan Perubahan<textarea v-model="form.note" rows="3"/></label></template><template v-else><label class="bf-field">Kata / Frasa<input v-model="form.word" required placeholder="Masukkan kata atau frasa"/></label><label class="bf-field">Alasan / Keterangan<textarea v-model="form.reason" rows="3" placeholder="Keterangan filter"/></label><label class="bf-check"><input v-model="form.active" type="checkbox"/> Aktifkan filter ini</label></template><footer><button type="button" class="bf-secondary" @click="modal = false">Batal</button><button type="submit" class="bf-primary"><Save :size="15"/> Simpan</button></footer></form></div></Transition>
    <Transition name="bf-fade"><div v-if="toast" class="bf-toast"><CheckCircle2 :size="16"/>{{ toast }}</div></Transition>
  </section>
</template>

<style scoped>
.bf-page{display:grid;gap:18px;color:#34445e}.bf-intro{display:flex;align-items:center;justify-content:space-between;padding:22px 25px;border:1px solid #e6edf5;border-radius:14px;background:linear-gradient(110deg,#fff,#f4f7fc)}.bf-eyebrow{color:#9b843b;font-size:9px;font-weight:900;letter-spacing:1.1px}.bf-intro h2{margin:6px 0;color:#19365f;font-size:21px;font-weight:900}.bf-intro p,.bf-panel-head p{color:#8492a6;font-size:11px}.bf-intro-icon{display:grid;width:54px;height:54px;place-items:center;border-radius:14px;background:#eaf0fa;color:#315b91}.bf-tabs{display:flex;gap:8px;flex-wrap:wrap}.bf-tabs button{display:flex;align-items:center;gap:8px;padding:11px 13px;border:1px solid #e5ebf3;border-radius:9px;background:#fff;color:#68788e;font-size:10px;font-weight:800;cursor:pointer}.bf-tabs button.active{border-color:#b9cbe1;background:#edf3fb;color:#244d7d}.bf-tabs button svg:last-child{opacity:.45}.bf-panel{padding:20px;border:1px solid #e6ebf2;border-radius:13px;background:#fff;box-shadow:0 5px 20px #1a355b08}.bf-panel-head{display:flex;align-items:center;justify-content:space-between;gap:15px}.bf-panel-head h3{margin:5px 0;color:#263e60;font-size:16px;font-weight:900}.bf-primary,.bf-secondary{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:0 13px;border:0;border-radius:8px;background:#1d4779;color:#fff;font-size:10px;font-weight:800;cursor:pointer}.bf-secondary{border:1px solid #e1e7ef;background:#fff;color:#68788e}.bf-toolbar{display:flex;align-items:center;justify-content:space-between;margin:18px 0 12px}.bf-search{display:flex;align-items:center;gap:8px;width:min(360px,100%);padding:9px 11px;border:1px solid #e7ecf3;border-radius:8px;color:#9aa7b7}.bf-search input{width:100%;border:0;outline:0;color:#40516a;font:inherit;font-size:10px}.bf-count{color:#9aa6b5;font-size:9px}.bf-table-wrap{overflow-x:auto;border:1px solid #edf0f4;border-radius:9px}.bf-table-wrap table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}.bf-table-wrap th{padding:12px 13px;background:#f8fafc;color:#8b98a9;font-size:8px;letter-spacing:.5px}.bf-table-wrap td{padding:13px;border-top:1px solid #eff2f6;color:#65758b;font-size:9px;vertical-align:middle}.bf-table-wrap td strong{display:block;color:#344965;font-size:10px}.bf-table-wrap td small{display:block;margin-top:4px;color:#a0aaba;font-size:8px}.bf-field-tags{display:flex;max-width:230px;gap:4px;flex-wrap:wrap}.bf-field-tags span,.bf-version{padding:4px 6px;border-radius:5px;background:#f0f4f9;color:#64778f;font-size:8px}.bf-style{display:inline-flex;align-items:center;gap:5px;color:#6d7d92}.bf-status{display:inline-flex;padding:5px 8px;border-radius:20px;font-size:8px;font-weight:850}.bf-status.green{background:#eaf7f0;color:#39845e}.bf-status.gold{background:#fff6e2;color:#a57c27}.bf-status.muted{background:#f0f2f5;color:#7c899a}.bf-icon-btn{display:inline-grid;width:29px;height:29px;margin-right:3px;place-items:center;border:1px solid #e8edf3;border-radius:7px;background:#fff;color:#71829a;cursor:pointer}.bf-icon-btn:hover{border-color:#c7d5e5;color:#315b91}.bf-icon-btn.danger:hover{border-color:#f2d3d1;color:#c55c56}.bf-empty{padding:30px!important;text-align:center;color:#a0aaba!important}.bf-news-list,.bf-filter-list{display:grid;gap:9px}.bf-news-row,.bf-filter-row{display:flex;align-items:center;gap:12px;padding:13px;border:1px solid #edf0f4;border-radius:9px}.bf-news-icon,.bf-filter-icon{display:grid;width:36px;height:36px;flex-shrink:0;place-items:center;border-radius:9px;background:#eef3fa;color:#466d9e}.bf-news-copy,.bf-filter-copy{min-width:0;flex:1}.bf-news-copy strong,.bf-filter-copy strong{display:block;color:#354b68;font-size:10px}.bf-news-copy small,.bf-filter-copy small{display:block;margin-top:4px;color:#99a5b4;font-size:8px}.bf-news-copy p{margin-top:5px;color:#b18332;font-size:8px}.bf-news-actions{display:flex;gap:5px;flex-wrap:wrap}.bf-news-actions button{display:inline-flex;align-items:center;gap:4px;padding:7px 8px;border:1px solid #e7edf4;border-radius:7px;background:#fff;color:#58708e;font-size:8px;font-weight:800;cursor:pointer}.bf-toggle{display:inline-flex;align-items:center;gap:7px;padding:6px 9px;border:1px solid #e6ebf2;border-radius:20px;background:#f6f7f9;color:#8793a3;font-size:8px;font-weight:800;cursor:pointer}.bf-toggle i{width:7px;height:7px;border-radius:50%;background:#aab3bf}.bf-toggle.on{border-color:#d6eee1;background:#eff9f3;color:#3b8b62}.bf-toggle.on i{background:#3eaa72}.bf-note{display:flex;align-items:flex-start;gap:9px;margin-top:16px;padding:11px 12px;border-radius:8px;background:#f7f9fc;color:#8593a5;font-size:9px;line-height:1.6}.bf-note svg{flex-shrink:0;color:#9aabbd}.bf-modal-backdrop{position:fixed;z-index:150;inset:0;display:grid;place-items:center;overflow:auto;padding:18px;background:#142a46a8;backdrop-filter:blur(4px)}.bf-modal{display:grid;gap:13px;width:min(520px,100%);max-height:90vh;overflow:auto;padding:22px;border-radius:14px;background:#fff;box-shadow:0 25px 70px #10233b44}.bf-modal header,.bf-modal footer{display:flex;align-items:center;justify-content:space-between;gap:10px}.bf-modal h3{margin:5px 0 0;color:#263e60;font-size:17px}.bf-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.bf-field{display:grid;gap:6px;color:#65758b;font-size:9px;font-weight:800}.bf-field small{display:inline;color:#9ca8b6;font-weight:500}.bf-field input,.bf-field select,.bf-field textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #e3e9f0;border-radius:7px;outline:0;color:#43556e;font:inherit;font-size:10px}.bf-field textarea{resize:vertical}.bf-check{display:flex;align-items:center;gap:8px;color:#65758b;font-size:10px}.bf-modal footer{justify-content:flex-end;margin-top:5px;padding-top:13px;border-top:1px solid #edf0f4}.bf-toast{position:fixed;z-index:170;right:22px;bottom:22px;display:flex;align-items:center;gap:8px;padding:12px 15px;border:1px solid #d8eee2;border-radius:9px;background:#fff;color:#3c805d;font-size:10px;font-weight:800;box-shadow:0 12px 35px #142a4618}.bf-fade-enter-active,.bf-fade-leave-active{transition:opacity .18s ease}.bf-fade-enter-from,.bf-fade-leave-to{opacity:0}

.bf-map-preview{margin:18px 0 20px;padding:14px;border:1px solid #e7edf4;border-radius:11px;background:#fbfcfe}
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
</style>
