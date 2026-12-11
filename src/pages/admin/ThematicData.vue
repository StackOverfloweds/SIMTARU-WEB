<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Plus, Search, Trash2, Download, Layers3, MapPinned, Eye, X, Check, Pencil, RefreshCw, AlertCircle } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { apiMessage } from '@/services/api'

const rows = ref([])
const datasets = ref([])
const layers = ref([])
const query = ref('')
const statusFilter = ref('')
const show = ref(false)
const editingId = ref(null)
const loading = ref(false)
const saving = ref(false)
const deletingId = ref(null)
const error = ref('')
const notice = ref('')
const pagination = reactive({ current_page: 1, last_page: 1, total: 0, per_page: 100 })
const stats = reactive({ total: 0, published: 0, review: 0 })

const emptyForm = () => ({
  name: '', category: '', source: '', year: new Date().getFullYear(),
  geometry_type: '', status: 'draft', description: '', dataset_id: '', layer_id: '',
})
const form = reactive(emptyForm())
const filtered = computed(() => rows.value)
const selectedDataset = computed(() => datasets.value.find(item => item.id === form.dataset_id) || null)

function responseData(response) {
  return response?.data?.data ?? []
}

async function loadDatasets() {
  try {
    const response = await simtaruApi.gis.datasets({ per_page: 100 })
    datasets.value = responseData(response)
  } catch (err) {
    // Dataset selector tetap kosong bila endpoint GIS tidak dapat diakses.
    datasets.value = []
  }
}

async function loadLayers(datasetId, selectedLayerId = '') {
  layers.value = []
  if (!datasetId) return
  try {
    const response = await simtaruApi.gis.layers(datasetId, { per_page: 100, layer_type: 'thematic' })
    layers.value = responseData(response)
    if (selectedLayerId && !layers.value.some(layer => layer.id === selectedLayerId)) {
      const detail = await simtaruApi.gis.layer(selectedLayerId)
      const layer = detail?.data?.data?.layer || detail?.data?.layer
      if (layer) layers.value.unshift(layer)
    }
  } catch (err) {
    error.value = apiMessage(err, 'Daftar layer GIS gagal dimuat.')
  }
}

async function loadData(page = 1) {
  loading.value = true
  error.value = ''
  try {
    const response = await simtaruApi.gis.thematicData.list({
      q: query.value.trim() || undefined,
      status: statusFilter.value || undefined,
      page,
      per_page: pagination.per_page,
    })
    const payload = response?.data || {}
    rows.value = Array.isArray(payload.data) ? payload.data : []
    const meta = payload.meta || {}
    Object.assign(pagination, meta.pagination || {})
    Object.assign(stats, meta.statistics || { total: 0, published: 0, review: 0 })
  } catch (err) {
    rows.value = []
    Object.assign(stats, { total: 0, published: 0, review: 0 })
    error.value = apiMessage(err, 'Data tematik dari backend gagal dimuat.')
  } finally {
    loading.value = false
  }
}

let searchTimer
watch([query, statusFilter], () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadData(1), 350)
})

function resetForm() {
  Object.assign(form, emptyForm())
  layers.value = []
  editingId.value = null
}

function openCreate() {
  resetForm()
  show.value = true
}

async function openEdit(row) {
  resetForm()
  editingId.value = row.id
  Object.assign(form, {
    name: row.name || '', category: row.category || '', source: row.source || '',
    year: row.year || '', geometry_type: row.geometry_type || '',
    status: row.status || 'draft', description: row.description || '',
    dataset_id: row.dataset_id || '', layer_id: row.layer_id || '',
  })
  if (form.dataset_id) await loadLayers(form.dataset_id, form.layer_id)
  show.value = true
}

async function onDatasetChange() {
  form.layer_id = ''
  form.geometry_type = ''
  await loadLayers(form.dataset_id)
}

function onLayerChange() {
  const layer = layers.value.find(item => item.id === form.layer_id)
  if (layer?.geometry_type) form.geometry_type = layer.geometry_type
}

async function save() {
  if (!form.name.trim() || !form.category.trim()) return
  saving.value = true
  error.value = ''
  const wasEditing = Boolean(editingId.value)
  const targetPage = pagination.current_page
  const payload = {
    name: form.name.trim(), category: form.category.trim(),
    source: form.source.trim() || null, year: form.year ? Number(form.year) : null,
    geometry_type: form.geometry_type || null, status: form.status,
    description: form.description.trim() || null,
    dataset_id: form.dataset_id || null, layer_id: form.layer_id || null,
  }
  try {
    if (editingId.value) {
      await simtaruApi.gis.thematicData.update(editingId.value, payload)
      notice.value = 'Data tematik berhasil diperbarui.'
    } else {
      await simtaruApi.gis.thematicData.create(payload)
      notice.value = 'Data tematik berhasil ditambahkan.'
    }
    show.value = false
    resetForm()
    await loadData(wasEditing ? targetPage : 1)
  } catch (err) {
    error.value = apiMessage(err, 'Data tematik gagal disimpan.')
  } finally {
    saving.value = false
  }
}

async function remove(row) {
  if (!window.confirm(`Hapus data tematik "${row.name}"?`)) return
  deletingId.value = row.id
  error.value = ''
  try {
    await simtaruApi.gis.thematicData.remove(row.id)
    notice.value = 'Data tematik berhasil dihapus.'
    await loadData(Math.min(pagination.current_page, pagination.last_page || 1))
  } catch (err) {
    error.value = apiMessage(err, 'Data tematik gagal dihapus.')
  } finally {
    deletingId.value = null
  }
}

function exportCsv() {
  const header = ['Nama', 'Kategori', 'Sumber', 'Tahun', 'Geometri', 'Status', 'Dataset', 'Layer', 'Deskripsi']
  const lines = [header, ...filtered.value.map(row => [row.name, row.category, row.source, row.year, row.geometry_type, row.status, row.dataset?.name, row.layer?.name, row.description])]
  const csv = lines.map(line => line.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'data-tematik-simtaru.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

function statusLabel(status) {
  return ({ draft: 'Draft', review: 'Review', published: 'Published' })[status] || status || '-'
}

onMounted(async () => {
  await Promise.all([loadDatasets(), loadData(1)])
})
</script>

<template>
  <section class="td-page">
    <div class="td-stats">
      <article><Layers3/><span>Total data tematik</span><b>{{ stats.total }}</b></article>
      <article><MapPinned/><span>Published</span><b>{{ stats.published }}</b></article>
      <article><Eye/><span>Menunggu review</span><b>{{ stats.review }}</b></article>
    </div>

    <div class="td-toolbar">
      <label class="td-search"><Search :size="16"/><input v-model="query" placeholder="Cari data, kategori, atau sumber..." /></label>
      <select v-model="statusFilter" class="td-filter" aria-label="Filter status">
        <option value="">Semua status</option><option value="draft">Draft</option><option value="review">Review</option><option value="published">Published</option>
      </select>
      <div class="td-actions">
        <button class="td-light" :disabled="loading" @click="loadData(pagination.current_page)"><RefreshCw :size="15"/> Muat ulang</button>
        <button class="td-light" :disabled="!rows.length" @click="exportCsv"><Download :size="15"/> Ekspor</button>
        <button class="td-primary" @click="openCreate"><Plus :size="16"/> Tambah Data Tematik</button>
      </div>
    </div>

    <div v-if="error" class="td-alert"><AlertCircle :size="16"/><span>{{ error }}</span><button @click="loadData(pagination.current_page)">Coba lagi</button></div>

    <div class="td-table">
      <table>
        <thead><tr><th>DATA TEMATIK</th><th>KATEGORI</th><th>SUMBER</th><th>TAHUN</th><th>GEOMETRI</th><th>DATASET / LAYER GIS</th><th>STATUS</th><th>AKSI</th></tr></thead>
        <tbody>
          <tr v-if="loading"><td colspan="8" class="td-empty">Memuat data dari backend...</td></tr>
          <tr v-else v-for="row in filtered" :key="row.id">
            <td><b>{{ row.name }}</b><small>{{ row.description || 'Tidak ada deskripsi.' }}</small></td>
            <td>{{ row.category }}</td><td>{{ row.source || '-' }}</td><td>{{ row.year || '-' }}</td>
            <td><code>{{ row.geometry_type || '-' }}</code></td>
            <td><b class="td-related">{{ row.dataset?.name || '-' }}</b><small>{{ row.layer?.name || 'Layer belum dihubungkan' }}</small></td>
            <td><span :class="['td-status', row.status]">{{ statusLabel(row.status) }}</span></td>
            <td><div class="td-row-actions"><button class="td-icon" title="Ubah" @click="openEdit(row)"><Pencil :size="15"/></button><button class="td-icon danger" title="Hapus" :disabled="deletingId === row.id" @click="remove(row)"><Trash2 :size="15"/></button></div></td>
          </tr>
          <tr v-if="!loading && !filtered.length"><td colspan="8" class="td-empty">{{ error ? 'Data tidak dapat ditampilkan karena API bermasalah.' : 'Belum ada data tematik di backend.' }}</td></tr>
        </tbody>
      </table>
    </div>

    <div class="td-footer"><p>Data pada halaman ini sepenuhnya berasal dari backend SIMTARU.</p><div class="td-pagination"><span>Halaman {{ pagination.current_page }} dari {{ pagination.last_page }} · {{ pagination.total }} data</span><button class="td-light" :disabled="loading || pagination.current_page <= 1" @click="loadData(pagination.current_page - 1)">Sebelumnya</button><button class="td-light" :disabled="loading || pagination.current_page >= pagination.last_page" @click="loadData(pagination.current_page + 1)">Berikutnya</button></div></div>

    <div v-if="show" class="td-overlay" @click.self="show = false">
      <form class="td-modal" @submit.prevent="save">
        <header><div><h2>{{ editingId ? 'Ubah Data Tematik' : 'Tambah Data Tematik' }}</h2><p>Metadata katalog tematik dan relasi ke data GIS yang telah diimpor.</p></div><button type="button" aria-label="Tutup" @click="show = false"><X/></button></header>
        <label>Nama dataset tematik<input v-model="form.name" required maxlength="200" placeholder="Contoh: Sebaran fasilitas pendidikan" /></label>
        <div class="td-grid">
          <label>Kategori<input v-model="form.category" required maxlength="100" placeholder="Contoh: Fasilitas Umum" /></label>
          <label>Tahun data<input v-model.number="form.year" type="number" min="1900" max="2200" placeholder="Tahun" /></label>
          <label>Sumber data<input v-model="form.source" maxlength="255" placeholder="Instansi / sumber data" /></label>
          <label>Status<select v-model="form.status"><option value="draft">Draft</option><option value="review">Review</option><option value="published">Published</option></select></label>
          <label>Dataset GIS<select v-model="form.dataset_id" @change="onDatasetChange"><option value="">Tidak dihubungkan</option><option v-for="dataset in datasets" :key="dataset.id" :value="dataset.id">{{ dataset.name }} ({{ dataset.code }})</option></select></label>
          <label>Layer tematik<select v-model="form.layer_id" :disabled="!form.dataset_id || !layers.length" @change="onLayerChange"><option value="">Tidak dihubungkan</option><option v-for="layer in layers" :key="layer.id" :value="layer.id">{{ layer.name }} — {{ layer.geometry_type || 'Geometri tidak diketahui' }}</option></select></label>
          <label>Tipe geometri<select v-model="form.geometry_type"><option value="">Belum ditentukan</option><option>Point</option><option>MultiPoint</option><option>LineString</option><option>MultiLineString</option><option>Polygon</option><option>MultiPolygon</option><option>GeometryCollection</option></select></label>
          <div v-if="selectedDataset" class="td-dataset-hint">Dataset terpilih: <b>{{ selectedDataset.name }}</b></div>
        </div>
        <label>Deskripsi<textarea v-model="form.description" rows="3" maxlength="10000" placeholder="Keterangan data tematik..."></textarea></label>
        <p v-if="!datasets.length" class="td-hint">Belum ada dataset GIS yang tersedia dari backend. Anda tetap dapat menyimpan metadata tanpa menghubungkan dataset.</p>
        <footer><button type="button" class="td-light" @click="show = false">Batal</button><button class="td-primary" :disabled="saving"><Check :size="15"/> {{ saving ? 'Menyimpan...' : 'Simpan' }}</button></footer>
      </form>
    </div>
    <div v-if="notice" class="td-toast">{{ notice }} <button @click="notice = ''"><X :size="14"/></button></div>
  </section>
</template>

<style scoped>
.td-page{display:grid;gap:17px;color:#415773}.td-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.td-stats article{display:grid;grid-template-columns:34px 1fr;align-items:center;column-gap:10px;padding:15px;border:1px solid #e8edf4;border-radius:10px;background:#fff}.td-stats svg{grid-row:span 2;color:#47709f}.td-stats span{font-size:10px;color:#8a99ab}.td-stats b{font-size:22px;color:#203e66}.td-toolbar{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.td-search{display:flex;align-items:center;gap:9px;flex:1;min-width:220px;max-width:430px;padding:10px 12px;border:1px solid #e4eaf1;border-radius:8px;background:white;color:#93a1b1}.td-search input{width:100%;border:0;outline:0;font:inherit;font-size:11px}.td-filter{padding:10px;border:1px solid #e4eaf1;border-radius:8px;background:#fff;color:#526781;font-size:10px}.td-actions{display:flex;gap:8px;margin-left:auto}.td-primary,.td-light{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 13px;border:1px solid #173e73;border-radius:7px;background:#173e73;color:white;font-size:10px;font-weight:800;cursor:pointer}.td-primary:disabled,.td-light:disabled{opacity:.5;cursor:not-allowed}.td-light{border-color:#e1e8f0;background:white;color:#526781}.td-table{overflow:auto;border:1px solid #e7ecf3;border-radius:10px;background:white}.td-table table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}.td-table th{padding:12px;background:#f8fafc;color:#8b99aa;font-size:8px}.td-table td{padding:14px 12px;border-top:1px solid #eff2f6;font-size:10px;color:#73849a}.td-table td b{display:block;color:#3a526f}.td-table td small{display:block;max-width:260px;margin-top:4px;color:#9aa6b4;white-space:normal}.td-related{max-width:190px;overflow:hidden;text-overflow:ellipsis}.td-table code{padding:4px 6px;border-radius:4px;background:#f1f4f8}.td-status{padding:5px 8px;border-radius:20px;background:#eef2f6;font-size:8px;font-weight:800}.td-status.published{background:#e8f6ee;color:#37845c}.td-status.review{background:#fff5df;color:#a97922}.td-status.draft{background:#eef2f6;color:#64748b}.td-row-actions{display:flex;gap:8px}.td-icon{border:0;background:none;color:#6f8299;cursor:pointer}.td-icon.danger{color:#c16c6c}.td-icon:disabled{opacity:.4}.td-empty{text-align:center;padding:28px!important;color:#8b99aa!important}.td-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.td-footer p,.td-pagination span{margin:0;color:#9aa6b4;font-size:9px}.td-pagination{display:flex;align-items:center;gap:7px}.td-alert{display:flex;align-items:center;gap:9px;padding:11px 13px;border:1px solid #f0d5d5;border-radius:8px;background:#fff7f7;color:#a84d4d;font-size:10px}.td-alert button{margin-left:auto;border:0;background:none;color:inherit;font-weight:800;cursor:pointer}.td-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:#10243b80}.td-modal{display:grid;gap:13px;width:min(620px,100%);max-height:90vh;overflow:auto;padding:22px;border-radius:13px;background:white}.td-modal header,.td-modal footer{display:flex;align-items:center;justify-content:space-between;gap:10px}.td-modal header h2{margin:0;color:#244366;font-size:16px}.td-modal header p{margin:5px 0 0;color:#8999ab;font-size:10px}.td-modal header button{border:0;background:none;color:#8190a2;cursor:pointer}.td-modal label{display:grid;gap:6px;color:#526982;font-size:9px;font-weight:800}.td-modal input,.td-modal select,.td-modal textarea{width:100%;padding:10px;border:1px solid #e1e8f0;border-radius:7px;outline:none;color:#405773;font:inherit;font-size:10px;background:white}.td-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.td-dataset-hint,.td-hint{align-self:end;padding:9px;border-radius:7px;background:#f5f8fc;color:#71839a;font-size:9px}.td-toast{position:fixed;right:22px;bottom:22px;z-index:1100;display:flex;gap:12px;align-items:center;padding:12px 15px;border-radius:8px;background:#eef8f1;color:#367a52;font-size:10px}.td-toast button{border:0;background:none;color:inherit;cursor:pointer}@media(max-width:760px){.td-stats{grid-template-columns:1fr}.td-toolbar{align-items:stretch;flex-direction:column}.td-search{max-width:none}.td-actions{margin-left:0;justify-content:flex-end;flex-wrap:wrap}.td-grid{grid-template-columns:1fr}.td-footer{align-items:flex-start;flex-direction:column}.td-pagination{flex-wrap:wrap}}
</style>
