<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'
import {
  Search, Plus, Download, Eye, Pencil, Trash2, X, MapPinned,
  FileText, Layers3, CalendarDays, Building2, ShieldCheck,
  CircleAlert, Clock3, CheckCircle2, ChevronRight,
  Map, Info, Save, Link2, RefreshCw,
} from 'lucide-vue-next'

const route = useRoute()
const isRdtr = computed(() => route.meta.planType === 'rdtr')
const planType = computed(() => isRdtr.value ? 'rdtr' : 'rtrw')
const categories = ref([])
const categoryOptions = computed(() => categories.value.filter(item => item.is_active !== false))
const config = computed(() => isRdtr.value ? {
  title: 'RDTR', full: 'Rencana Detail Tata Ruang', eyebrow: 'PENGELOLAAN RENCANA DETAIL',
  description: 'Kelola wilayah perencanaan, dokumen RDTR, struktur blok, zona, subzona, dan ketentuan pemanfaatan ruang.',
  stats: [
    { label: 'Struktur Ruang', value: counts.value.structure, icon: MapPinned, tone: 'blue', note: 'Komponen struktur ruang' },
    { label: 'Pola Ruang', value: counts.value.pattern, icon: Layers3, tone: 'green', note: 'Komponen pola ruang' },
    { label: 'Peraturan Zonasi', value: counts.value.zoning, icon: Building2, tone: 'gold', note: 'Ketentuan pemanfaatan ruang' },
    { label: 'Perlu Review', value: counts.value.review, icon: Clock3, tone: 'red', note: 'Menunggu pemeriksaan' },
  ],
} : {
  title: 'RTRW', full: 'Rencana Tata Ruang Wilayah', eyebrow: 'PENGELOLAAN RENCANA KABUPATEN',
  description: 'Kelola dokumen RTRW Kabupaten Kutai Barat, struktur ruang, pola ruang, kawasan strategis, dan periode rencana.',
  stats: [
    { label: 'Dokumen RTRW', value: counts.value.total, icon: FileText, tone: 'blue', note: 'Data rencana terdaftar' },
    { label: 'Struktur Ruang', value: counts.value.structure, icon: MapPinned, tone: 'green', note: 'Objek rencana' },
    { label: 'Pola Ruang', value: counts.value.pattern, icon: Layers3, tone: 'gold', note: 'Klasifikasi ruang' },
    { label: 'Kawasan Strategis', value: counts.value.strategic, icon: ShieldCheck, tone: 'purple', note: 'Kawasan terdata' },
  ],
})
const tabs = computed(() => ['Ringkasan', ...categoryOptions.value.map(item => item.name)])
const activeTab = ref('Ringkasan')
const search = ref('')
const modal = ref(false)
const detail = ref(null)
const editingId = ref(null)
const deleteTarget = ref(null)
const toast = ref('')
const loading = ref(false)
const saving = ref(false)
const loadError = ref('')
const datasets = ref([])
const layers = ref([])
const preserveLayerSelection = ref(false)
const documents = ref([])
const form = reactive({ name: '', code: '', category: '', category_id: '', area: '', status: 'draft', period_start: '', period_end: '', period_legacy: '', description: '', source: '', dataset_id: '', layer_id: '', document_id: '' })
const records = ref([])

const filtered = computed(() => records.value.filter((item) => {
  const q = search.value.toLowerCase()
  const tabMatch = activeTab.value === 'Ringkasan' || item.category === activeTab.value
  return tabMatch && `${item.name} ${item.code} ${item.category} ${item.area || ''} ${item.source || ''}`.toLowerCase().includes(q)
}))
const counts = computed(() => ({
  total: records.value.length,
  published: records.value.filter(x => x.status === 'published').length,
  review: records.value.filter(x => x.status === 'review').length,
  draft: records.value.filter(x => x.status === 'draft').length,
  structure: records.value.filter(x => x.category === 'Struktur Ruang').length,
  pattern: records.value.filter(x => x.category === 'Pola Ruang').length,
  strategic: records.value.filter(x => x.category === 'Kawasan Strategis').length,
  area: records.value.filter(x => x.category === 'Wilayah Perencanaan').length,
  zoning: records.value.filter(x => x.category === 'Peraturan Zonasi').length,
  block: records.value.filter(x => x.category === 'Blok').length,
}))
const formTitle = computed(() => editingId.value ? 'Ubah data rencana' : `Tambah data ${config.value.title}`)

function notify(message) { toast.value = message; window.setTimeout(() => { toast.value = '' }, 3000) }
function parsePeriod(period) {
  const value = String(period || '').trim()
  const match = value.match(/^(\d{4}(?:-\d{2})?)\s*(?:s\/d|sampai|–|—|\bto\b|-)\s*(\d{4}(?:-\d{2})?)$/i)
  if (!match) return { start: '', end: '', legacy: value }
  const toMonth = (part, isEnd = false) => part.length === 4 ? `${part}-${isEnd ? '12' : '01'}` : part
  return { start: toMonth(match[1]), end: toMonth(match[2], true), legacy: '' }
}
function formatPeriodValue(start, end) {
  return start && end ? `${start} s/d ${end}` : ''
}
function formatPeriodLabel(period) {
  const parsed = parsePeriod(period)
  if (!parsed.start || !parsed.end) return period || '—'
  const fmt = (value) => {
    const [year, month] = value.split('-').map(Number)
    return new Date(year, month - 1, 1).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })
  }
  return `${fmt(parsed.start)} – ${fmt(parsed.end)}`
}
function normalize(row) {
  const periodFields = parsePeriod(row.period)
  return {
    ...row,
    periodLabel: formatPeriodLabel(row.period),
    period_start: periodFields.start,
    period_end: periodFields.end,
    period_legacy: periodFields.legacy,
    status: String(row.status || '').toLowerCase(),
    updated: row.updated_at ? new Date(row.updated_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-',
    source: row.source || row.dataset?.name || '',
    category_id: row.category_id || row.category_detail?.id || '',
    dataset_id: row.dataset_id || '',
    layer_id: row.layer_id || row.layer?.id || '',
    document_id: row.document_id || '',
  }
}
function responseRows(response) {
  const payload = unwrap(response)
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  return []
}
async function loadRecords() {
  loading.value = true
  loadError.value = ''
  try {
    const response = await simtaruApi.gis.plans.list({ plan_type: planType.value, per_page: 100 })
    records.value = responseRows(response).map(normalize)
  } catch (error) {
    loadError.value = apiMessage(error, 'Data RTRW/RDTR gagal dimuat dari backend.')
    records.value = []
  } finally { loading.value = false }
}
async function loadCategories() {
  try {
    const response = await simtaruApi.gis.categories.list({ plan_type: planType.value, is_active: 1, per_page: 100 })
    categories.value = responseRows(response)
  } catch (error) {
    categories.value = []
    loadError.value = apiMessage(error, 'Kategori spasial gagal dimuat. Periksa izin GIS Category. ')
  }
}
async function loadDatasets() {
  try {
    const response = await simtaruApi.gis.datasets({ per_page: 100 })
    datasets.value = responseRows(response)
  } catch { datasets.value = [] }
}
async function loadDocuments() {
  try {
    const response = await simtaruApi.documents.list({ per_page: 100 })
    documents.value = responseRows(response)
  } catch { documents.value = [] }
}
async function loadLayers(datasetId) {
  layers.value = []
  if (!datasetId) return
  try {
    const response = await simtaruApi.gis.layers(datasetId, { per_page: 100 })
    layers.value = responseRows(response)
  } catch { layers.value = [] }
}
watch(planType, async () => { activeTab.value = 'Ringkasan'; search.value = ''; await Promise.all([loadRecords(), loadCategories()]) })
function inferLinkedLayer() {
  if (form.layer_id) return layers.value.find(layer => String(layer.id) === String(form.layer_id)) || null
  const expected = String(form.name || '').trim().toLocaleLowerCase()
  const namedCandidates = layers.value.filter(layer => {
    const names = [layer.name, layer.source_layer_name, layer.slug, layer.metadata?.source_name]
      .filter(Boolean).map(value => String(value).trim().toLocaleLowerCase())
    return expected && names.includes(expected)
  })
  const categoryCandidates = layers.value.filter(layer => String(layer.category_id || '') === String(form.category_id || ''))
  const selected = namedCandidates.length === 1
    ? namedCandidates[0]
    : (namedCandidates.length === 0 && categoryCandidates.length === 1
      ? categoryCandidates[0]
      : (!form.layer_id && layers.value.length === 1 ? layers.value[0] : null))
  if (selected) form.layer_id = selected.id
  return selected
}
watch(() => form.dataset_id, async (value, oldValue) => {
  if (value === oldValue) return
  if (!preserveLayerSelection.value) form.layer_id = ''
  await loadLayers(value)
  inferLinkedLayer()
})
onMounted(async () => { await Promise.all([loadRecords(), loadCategories(), loadDatasets(), loadDocuments()]) })
function resetForm() {
  Object.assign(form, { name: '', code: '', category: '', category_id: categoryOptions.value[0]?.id || '', area: '', status: 'draft', period_start: '', period_end: '', period_legacy: '', description: '', source: '', dataset_id: '', layer_id: '', document_id: '' })
  layers.value = []
}
async function openCreate() { editingId.value = null; resetForm(); form.category_id = categoryOptions.value[0]?.id || ''; modal.value = true }
async function openEdit(item) {
  editingId.value = item.id
  preserveLayerSelection.value = true
  Object.assign(form, { ...item, category_id: item.category_id || item.category_detail?.id || '', period_start: item.period_start || '', period_end: item.period_end || '', period_legacy: item.period_legacy || '', dataset_id: item.dataset_id || '', layer_id: item.layer_id || '', document_id: item.document_id || '' })
  if (form.dataset_id) {
    await loadLayers(form.dataset_id)
    inferLinkedLayer()
  }
  preserveLayerSelection.value = false
  modal.value = true
}
async function saveRecord() {
  if (form.dataset_id && !form.layer_id) {
    if (!layers.value.length) await loadLayers(form.dataset_id)
    inferLinkedLayer()
  }
  if (!form.name.trim() || !form.code.trim() || !form.category_id) { notify('Lengkapi nama, kode, dan kategori data.'); return }
  if ((form.period_start && !form.period_end) || (!form.period_start && form.period_end)) { notify('Isi bulan mulai dan bulan akhir periode rencana.'); return }
  if (form.period_start && form.period_end && form.period_end < form.period_start) { notify('Bulan akhir tidak boleh lebih awal dari bulan mulai.'); return }
  saving.value = true
  const payload = {
    plan_type: planType.value,
    name: form.name.trim(), code: form.code.trim(), category_id: form.category_id, category: categoryOptions.value.find(item => item.id === form.category_id)?.name || form.category,
    area: form.area || null, status: form.status, period: formatPeriodValue(form.period_start, form.period_end) || form.period_legacy || null,
    description: form.description || null, source: form.source || null,
    dataset_id: form.dataset_id || null, layer_id: form.layer_id || null, document_id: form.document_id || null,
  }
  try {
    if (editingId.value) await simtaruApi.gis.plans.update(editingId.value, payload)
    else await simtaruApi.gis.plans.create(payload)
    modal.value = false
    await loadRecords()
    notify(editingId.value ? 'Perubahan data berhasil disimpan.' : 'Data berhasil ditambahkan.')
  } catch (error) { notify(apiMessage(error, 'Data gagal disimpan.')) }
  finally { saving.value = false }
}
function editDetail() { const item = detail.value; detail.value = null; openEdit(item) }
async function removeRecord() {
  if (!deleteTarget.value) return
  try {
    await simtaruApi.gis.plans.remove(deleteTarget.value.id)
    deleteTarget.value = null
    await loadRecords()
    notify('Data rencana berhasil dihapus.')
  } catch (error) { notify(apiMessage(error, 'Data gagal dihapus.')) }
}
function exportCsv() {
  const headers = ['Nama', 'Kode', 'Kategori', 'Wilayah', 'Periode', 'Status', 'Sumber']
  const rows = filtered.value.map(x => [x.name, x.code, x.category, x.area, x.periodLabel || formatPeriodLabel(x.period), x.status, x.source])
  const csv = [headers, ...rows].map(row => row.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }))
  const a = document.createElement('a'); a.href = url; a.download = `data-${planType.value}.csv`; a.click(); URL.revokeObjectURL(url)
  notify('Ekspor CSV berhasil dibuat.')
}
</script>

<template>
  <section class="plan-management">
    <div class="plan-intro-card">
      <div class="plan-intro-copy">
        <span class="plan-intro-eyebrow"><MapPinned :size="13"/> {{ config.eyebrow }}</span>
        <h2>{{ config.full }}</h2>
        <p>{{ config.description }}</p>
        <div class="plan-intro-tags"><span><CheckCircle2 :size="13"/> Pengelolaan terstruktur</span><span><Layers3 :size="13"/> Terhubung ke Data Spasial</span></div>
      </div>
      <div class="plan-intro-art"><div class="plan-art-ring plan-art-ring--outer"></div><div class="plan-art-ring plan-art-ring--inner"></div><MapPinned :size="54" stroke-width="1.2"/><span class="plan-art-label">{{ config.title }}</span></div>
    </div>

    <div class="plan-stat-grid">
      <article v-for="stat in config.stats" :key="stat.label" class="plan-stat-card">
        <div class="plan-stat-top"><span>{{ stat.label }}</span><span class="plan-stat-icon" :class="`tone-${stat.tone}`"><component :is="stat.icon" :size="17"/></span></div>
        <strong>{{ stat.value }}</strong><small>{{ stat.note }}</small>
      </article>
    </div>

    <div class="plan-data-panel">
    <div class="plan-section-heading plan-section-heading--table"><div><span class="plan-section-kicker">MASTER DATA {{ config.title }}</span><h3>{{ isRdtr ? 'Wilayah, zonasi & ketentuan' : 'Komponen rencana tata ruang' }}</h3><p>{{ isRdtr ? 'Kelola wilayah perencanaan, klasifikasi zonasi, blok, dan ketentuan.' : 'Kelola struktur ruang, pola ruang, dan kawasan strategis kabupaten.' }}</p></div><div class="plan-toolbar-actions"><button class="plan-outline-btn" @click="exportCsv"><Download :size="14"/> Ekspor</button><button class="plan-primary-btn" @click="openCreate"><Plus :size="15"/> Tambah Data</button></div></div>
      <div class="plan-tabs"><button v-for="tab in tabs" :key="tab" :class="{ active: activeTab === tab }" @click="activeTab = tab">{{ tab }}<span v-if="tab === 'Ringkasan'">{{ counts.total }}</span></button></div>
      <div v-if="loadError" class="plan-form-note"><Info :size="14"/> {{ loadError }} <button type="button" class="plan-inline-retry" @click="loadRecords"><RefreshCw :size="13"/> Coba lagi</button></div><div class="plan-table-tools"><label class="plan-search"><Search :size="15"/><input v-model="search" placeholder="Cari nama, kode, kategori, atau wilayah..."/></label><span class="plan-result-count">{{ filtered.length }} data ditampilkan</span></div>
      <div class="plan-table-wrap">
        <table class="plan-table"><thead><tr><th>Nama / Kode</th><th>Klasifikasi</th><th>Wilayah / Area</th><th>Periode</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody><tr v-if="loading"><td colspan="6" class="plan-empty"><RefreshCw :size="20"/> Memuat data dari backend...</td></tr><tr v-for="item in filtered" :key="item.id"><td><div class="plan-record-name"><span class="plan-record-icon"><Map :size="15"/></span><span><strong>{{ item.name }}</strong><small>{{ item.code }} · {{ item.source }}</small></span></div></td><td><span class="plan-category-chip">{{ item.category }}</span></td><td>{{ item.area || '—' }}</td><td>{{ item.periodLabel || '—' }}</td><td><span class="plan-status" :class="`status-${item.status || 'unknown'}`"><i/>{{ item.status === 'published' ? 'Published' : item.status === 'review' ? 'Review' : item.status === 'draft' ? 'Draft' : '—' }}</span></td><td><div class="plan-row-actions"><button title="Lihat detail" @click="detail = item"><Eye :size="15"/></button><button title="Ubah" @click="openEdit(item)"><Pencil :size="15"/></button><button title="Hapus" @click="deleteTarget = item"><Trash2 :size="15"/></button></div></td></tr>
          <tr v-if="!loading && !loadError && !filtered.length"><td colspan="6" class="plan-empty"><Search :size="22"/><strong>{{ records.length ? 'Data tidak ditemukan' : `Belum ada data ${config.title} di backend` }}</strong><span>{{ records.length ? 'Coba ubah kata kunci atau kategori pencarian.' : 'Data akan tampil setelah ditambahkan dan tersimpan melalui API SIMTARU.' }}</span></td></tr></tbody>
        </table>
      </div>
      <div class="plan-table-footer"><span>Menampilkan {{ filtered.length }} dari {{ records.length }} data</span><span><ShieldCheck :size="13"/> Tersimpan di database SIMTARU</span></div>
    </div>

    <div class="plan-relation-card"><span class="plan-relation-icon"><Link2 :size="19"/></span><div><strong>Relasi dengan Data Spasial</strong><p>Setiap data rencana dapat dihubungkan dengan dataset dan layer geospasial yang sudah diimpor melalui modul Data Spasial. Hubungan ini menyimpan referensi tanpa menggandakan file geospasial.</p></div><button @click="$router.push('/admin/data-spasial')">Buka Data Spasial <ChevronRight :size="14"/></button></div>

    <Transition name="plan-toast"><div v-if="toast" class="plan-toast"><CheckCircle2 :size="16"/> {{ toast }}</div></Transition>

    <Transition name="plan-modal"><div v-if="modal" class="plan-modal-backdrop" @click.self="modal = false"><section class="plan-modal-card"><header><div><span class="plan-section-kicker">FORM PENGELOLAAN {{ config.title }}</span><h3>{{ formTitle }}</h3><p>Isi informasi dasar komponen rencana tata ruang.</p></div><button class="plan-modal-close" @click="modal = false"><X :size="18"/></button></header><form @submit.prevent="saveRecord"><div class="plan-form-grid"><label class="plan-field plan-field--wide"><span>Nama data <b>*</b></span><input v-model="form.name" required placeholder="Masukkan nama komponen rencana"/></label><label class="plan-field"><span>Kode / Identifikasi <b>*</b></span><input v-model="form.code" required placeholder="Masukkan kode identifikasi"/></label><label class="plan-field"><span>Klasifikasi <b>*</b></span><select v-model="form.category_id" required><option value="" disabled>Pilih kategori</option><option v-for="option in categoryOptions" :key="option.id" :value="option.id">{{ option.name }}</option></select></label><label class="plan-field"><span>Wilayah / Area</span><input v-model="form.area" placeholder="Nama wilayah atau area"/></label><div class="plan-field plan-field--wide"><span>Periode rencana</span><div class="plan-period-range"><label><small>Mulai bulan</small><input v-model="form.period_start" type="month" aria-label="Bulan mulai periode rencana"/></label><span class="plan-period-separator">sampai</span><label><small>Akhir bulan</small><input v-model="form.period_end" type="month" :min="form.period_start || undefined" aria-label="Bulan akhir periode rencana"/></label></div><small class="plan-period-hint">Pilih bulan dan tahun mulai hingga bulan dan tahun berakhir.</small></div><label class="plan-field"><span>Status</span><select v-model="form.status"><option value="draft">Draft</option><option value="review">Review</option><option value="published">Published</option></select></label><label class="plan-field"><span>Sumber / Referensi</span><input v-model="form.source" placeholder="Nama sumber atau dokumen acuan"/></label><label class="plan-field plan-field--wide"><span>Dataset Geospasial</span><select v-model="form.dataset_id"><option value="">Tidak dihubungkan</option><option v-for="dataset in datasets" :key="dataset.id" :value="dataset.id">{{ dataset.name }} ({{ dataset.code }})</option></select></label><label class="plan-field plan-field--wide"><span>Layer Geospasial</span><select v-model="form.layer_id" :disabled="!form.dataset_id"><option value="">Tidak dihubungkan</option><option v-for="layer in layers" :key="layer.id" :value="layer.id">{{ layer.name }}</option></select></label><label class="plan-field plan-field--wide"><span>Dokumen Acuan</span><select v-model="form.document_id"><option value="">Tidak dihubungkan</option><option v-for="document in documents" :key="document.id" :value="document.id">{{ document.title }} — {{ document.status }}</option></select></label><label class="plan-field plan-field--wide"><span>Deskripsi</span><textarea v-model="form.description" rows="3" placeholder="Keterangan komponen rencana..."></textarea></label></div><div class="plan-form-note"><Info :size="14"/> Data akan disimpan ke database. Dokumen acuan, dataset, dan layer bersifat opsional. Hubungkan dokumen yang dikelola melalui modul Dokumen serta geometri dari Data Spasial bila tersedia.</div><footer><button type="button" class="plan-outline-btn" @click="modal = false">Batal</button><button type="submit" class="plan-primary-btn" :disabled="saving"><Save :size="14"/> {{ saving ? 'Menyimpan...' : 'Simpan Data' }}</button></footer></form></section></div></Transition>

    <Transition name="plan-modal"><div v-if="detail" class="plan-modal-backdrop" @click.self="detail = null"><section class="plan-modal-card plan-detail-card"><header><div><span class="plan-section-kicker">DETAIL {{ config.title }}</span><h3>{{ detail.name }}</h3><p>{{ detail.code }} · {{ detail.category }}</p></div><button class="plan-modal-close" @click="detail = null"><X :size="18"/></button></header><div class="plan-detail-grid"><div><small>Wilayah / Area</small><strong>{{ detail.area }}</strong></div><div><small>Periode</small><strong>{{ detail.periodLabel || detail.period || '—' }}</strong></div><div><small>Status</small><strong>{{ detail.status }}</strong></div><div><small>Pembaruan</small><strong>{{ detail.updated }}</strong></div><div class="wide"><small>Sumber / Dokumen Acuan</small><strong>{{ detail.source || 'Belum ditentukan' }}<span v-if="detail.document"> · {{ detail.document.title }}</span></strong></div><div class="wide"><small>Deskripsi</small><p>{{ detail.description || 'Tidak ada deskripsi.' }}</p></div></div><footer><button class="plan-outline-btn" @click="detail = null">Tutup</button><button class="plan-primary-btn" @click="editDetail"><Pencil :size="14"/> Ubah Data</button></footer></section></div></Transition>

    <Transition name="plan-modal"><div v-if="deleteTarget" class="plan-modal-backdrop" @click.self="deleteTarget = null"><section class="plan-confirm-card"><span class="plan-confirm-icon"><CircleAlert :size="23"/></span><h3>Hapus data ini?</h3><p>Data <strong>{{ deleteTarget.name }}</strong> akan dihapus dari database. Referensi dataset dan layer tidak akan ikut dihapus.</p><footer><button class="plan-outline-btn" @click="deleteTarget = null">Batal</button><button class="plan-danger-btn" @click="removeRecord"><Trash2 :size="14"/> Hapus</button></footer></section></div></Transition>
  </section>
</template>
