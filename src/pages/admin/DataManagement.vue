<script setup>
import { computed, ref, reactive, watch } from 'vue'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'
import { useRoute } from 'vue-router'
import {
  Search, Plus, SlidersHorizontal, Download, MoreHorizontal, Eye, Pencil,
  Trash2, X, Check, Upload, FileUp, MapPinned, Newspaper, FileText,
  Tags, MessageSquareWarning, Clock3, CheckCircle2, AlertCircle, CalendarDays,
  ChevronDown, ArrowUpRight, Filter, RefreshCw, Send, Archive, Layers3,
} from 'lucide-vue-next'

const route = useRoute()
const activeTab = ref('Semua')
const search = ref('')
const modal = ref(false)
const detail = ref(null)
const editingId = ref(null)
const confirmDelete = ref(null)
const toast = ref('')
const selectedFile = ref(null)
const imagePreview = ref('')
const existingThumbnail = ref('')
const categoryOptions = ref({ news: [], documents: [] })
const saving = ref(false)
const form = reactive({})

const configs = {
  spatial: {
    title: 'Data Spasial', eyebrow: 'PENGELOLAAN GEOSPASIAL', description: 'Kelola dataset, metadata, sumber data, dan status publikasi informasi geospasial Kabupaten Kutai Barat.', icon: MapPinned,
    stats: [{ label: 'Total Dataset', value: '128', icon: Layers3, tone: 'blue' }, { label: 'Dipublikasikan', value: '96', icon: CheckCircle2, tone: 'green' }, { label: 'Draft', value: '18', icon: FileText, tone: 'gold' }, { label: 'Perlu Pembaruan', value: '14', icon: Clock3, tone: 'red' }],
    tabs: ['Semua', 'Published', 'Draft', 'Review'], action: 'Tambah Dataset', searchPlaceholder: 'Cari nama dataset atau sumber...',
    fields: [{ key: 'name', label: 'Nama Dataset', placeholder: 'Contoh: RDTR Kecamatan', required: true }, { key: 'code', label: 'Kode Dataset (opsional)', placeholder: 'RDTR-MELAK' }],
    
  },
  news: {
    title: 'News', eyebrow: 'PUBLIKASI & INFORMASI', description: 'Buat, sunting, dan kelola berita serta informasi kegiatan tata ruang untuk masyarakat.', icon: Newspaper,
    stats: [{ label: 'Total Berita', value: '48', icon: Newspaper, tone: 'blue' }, { label: 'Published', value: '36', icon: CheckCircle2, tone: 'green' }, { label: 'Draft', value: '08', icon: FileText, tone: 'gold' }, { label: 'Terjadwal', value: '04', icon: CalendarDays, tone: 'purple' }],
    tabs: ['Semua', 'Published', 'Draft', 'Scheduled', 'Archived'], action: 'Buat Berita', searchPlaceholder: 'Cari judul berita...',
    fields: [{ key: 'title', label: 'Judul Berita', placeholder: 'Masukkan judul berita', required: true }, { key: 'category_id', label: 'Kategori', type: 'select', options: [] }, { key: 'slug', label: 'Slug (opsional)', placeholder: 'slug-berita' }, { key: 'content', label: 'Isi Berita', type: 'textarea', placeholder: 'Tulis isi berita...', required: true }, { key: 'status', label: 'Status publikasi', type: 'select', options: ['draft', 'published', 'scheduled', 'archived'] }],
    
  },
  documents: {
    title: 'Document', eyebrow: 'ARSIP & DOKUMEN', description: 'Kelola dokumen perencanaan, regulasi, lampiran, dan publikasi dokumen tata ruang.', icon: FileText,
    stats: [{ label: 'Total Dokumen', value: '356', icon: FileText, tone: 'blue' }, { label: 'Publik', value: '284', icon: CheckCircle2, tone: 'green' }, { label: 'Internal', value: '52', icon: Archive, tone: 'purple' }, { label: 'Menunggu Review', value: '20', icon: Clock3, tone: 'gold' }],
    tabs: ['Semua', 'Published', 'Internal', 'Review'], action: 'Tambah Dokumen', searchPlaceholder: 'Cari nama dokumen atau nomor...',
    fields: [{ key: 'title', label: 'Nama Dokumen', placeholder: 'Nama dokumen', required: true }, { key: 'category_id', label: 'Kategori Dokumen', type: 'select', options: [] }, { key: 'visibility', label: 'Visibilitas', type: 'select', options: ['public', 'private'] }, { key: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'archived'] }, { key: 'description', label: 'Deskripsi', type: 'textarea', placeholder: 'Keterangan dokumen...' }],
    
  },
  categories: {
    title: 'Category', eyebrow: 'KAMUS & KLASIFIKASI DATA', description: 'Atur kategori untuk mengelompokkan data spasial, berita, dokumen, dan informasi layanan.', icon: Tags,
    stats: [{ label: 'Total Kategori', value: '24', icon: Tags, tone: 'blue' }, { label: 'Data Spasial', value: '08', icon: MapPinned, tone: 'green' }, { label: 'Berita', value: '06', icon: Newspaper, tone: 'gold' }, { label: 'Dokumen', value: '10', icon: FileText, tone: 'purple' }],
    tabs: ['Semua', 'Data Spasial', 'News', 'Document'], action: 'Tambah Kategori', searchPlaceholder: 'Cari nama kategori...',
    fields: [{ key: 'category_type', label: 'Jenis Kategori', type: 'select', options: ['spatial', 'news', 'documents'], required: true }, { key: 'name', label: 'Nama Kategori', placeholder: 'Nama kategori', required: true }, { key: 'slug', label: 'Slug (opsional)', placeholder: 'nama-kategori' }, { key: 'description', label: 'Deskripsi', type: 'textarea', placeholder: 'Deskripsi kategori...' }],
    
  },
  complaints: {
    title: 'Complaint', eyebrow: 'PUSAT PENGADUAN MASYARAKAT', description: 'Tinjau laporan masyarakat, verifikasi informasi, dan pantau tindak lanjut pengaduan.', icon: MessageSquareWarning,
    stats: [{ label: 'Total Pengaduan', value: '86', icon: MessageSquareWarning, tone: 'blue' }, { label: 'Menunggu', value: '12', icon: Clock3, tone: 'gold' }, { label: 'Diproses', value: '18', icon: RefreshCw, tone: 'purple' }, { label: 'Selesai', value: '56', icon: CheckCircle2, tone: 'green' }],
    tabs: ['Semua', 'Komentar', 'Diajukan', 'Terverifikasi', 'Diproses', 'Selesai', 'Ditolak'], action: 'Ekspor Pengaduan', searchPlaceholder: 'Cari nomor, pelapor, atau subjek...',
    fields: [{ key: 'subject', label: 'Subjek Pengaduan', placeholder: 'Subjek laporan', required: true }, { key: 'category', label: 'Kategori', type: 'select', options: ['Pemanfaatan Ruang', 'Pelanggaran Tata Ruang', 'Informasi', 'Infrastruktur', 'Lainnya'] }, { key: 'reporter', label: 'Nama Pelapor', placeholder: 'Nama pelapor' }, { key: 'description', label: 'Deskripsi', type: 'textarea', placeholder: 'Ringkasan pengaduan...' }],
    
  },
}

const key = computed(() => route.meta.dataModule || 'spatial')
const config = computed(() => configs[key.value] || configs.spatial)
const rows = ref([])
const loading = ref(false)
const loadError = ref('')
function listFrom(response) {
  const value = unwrap(response)
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.items)) return value.items
  return []
}
function normalizeRow(item, moduleKey) {
  if (moduleKey === 'news') {
    const plainContent = String(item.content || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
    return {
      ...item,
      name: item.title,
      category: item.category?.name || item.category || 'Informasi',
      author: item.author?.username || item.author?.name || item.creator?.username || 'Admin SIMTARU',
      excerpt: item.excerpt || item.summary || plainContent,
      thumbnailUrl: item.thumbnail_url || item.thumbnailUrl || null,
      date: item.published_at || item.created_at || '—',
      views: item.views ?? '—',
      status: item.status || '—',
    }
  }
  if (moduleKey === 'documents') return { ...item, name: item.title, number: item.document_number || item.reference_number || item.description || '', category: item.category?.name || '—', visibility: item.visibility || '—', size: item.latest_version?.file_size || '—', date: item.updated_at || item.created_at || '—', status: item.status || '—' }
  if (moduleKey === 'spatial') return { ...item, name: item.name || item.title || `Dataset ${item.id}`, type: item.geometry_type || item.type || '—', category: item.category?.name || '—', source: item.source || item.source_name || '—', size: item.size || '—', updated: item.updated_at || '—', status: item.status || '—' }
  if (moduleKey === 'complaints') {
    const handlingLabels = { submitted: 'Diajukan', verified: 'Terverifikasi', in_progress: 'Diproses', resolved: 'Selesai', rejected: 'Ditolak' }
    return { ...item, code: item.reference_number || `#${item.id}`, subject: item.type === 'spatial_report' ? (item.category || 'Aduan Tata Ruang') : 'Komentar Publik', reporter: item.display_name || 'Warga anonim', category: item.category || (item.type === 'comment' ? 'Komentar' : '—'), date: item.created_at || '—', location: item.location_label || '—', description: item.message || '', status: item.is_hidden ? 'Disembunyikan' : (item.type === 'spatial_report' ? (handlingLabels[item.handling_status] || 'Diajukan') : 'Komentar'), is_report: item.type === 'spatial_report' }
  }
  return { ...item, name: item.name || item.title, scope: item.scope || item.type || 'Kategori', usage: item.usage_count ?? '—', status: item.is_active === false ? 'Nonaktif' : 'Aktif' }
}
async function loadRows(moduleKey = key.value) {
  loading.value = true; loadError.value = ''
  try {
    let responses = []
    if (moduleKey === 'spatial') responses = [await simtaruApi.gis.datasets({ per_page: 100 })]
    else if (moduleKey === 'news') {
      const [news, cats] = await Promise.all([simtaruApi.news.list({ per_page: 100 }), simtaruApi.newsCategories.list({ per_page: 100 })])
      responses = [news]; categoryOptions.value.news = listFrom(cats)
    } else if (moduleKey === 'documents') {
      const [docs, cats] = await Promise.all([simtaruApi.documents.list({ per_page: 100 }), simtaruApi.documentCategories.list({ per_page: 100 })])
      responses = [docs]; categoryOptions.value.documents = listFrom(cats)
    } else if (moduleKey === 'complaints') responses = [await simtaruApi.complaints.adminList({ per_page: 100 })]
    else if (moduleKey === 'categories') {
      const [spatialCats, newsCats, docCats] = await Promise.all([simtaruApi.gis.categories.list({ per_page: 100 }), simtaruApi.newsCategories.list({ per_page: 100 }), simtaruApi.documentCategories.list({ per_page: 100 })])
      categoryOptions.value.news = listFrom(newsCats); categoryOptions.value.documents = listFrom(docCats)
      const spatialRows = listFrom(spatialCats).map(x => ({ ...x, _categoryType: 'spatial', scope: 'Data Spasial', scopeDetail: (x.plan_types || []).map(type => type.toUpperCase()).join(' · ') || 'Umum', usage_count: Number(x.layers_count || 0) + Number(x.plans_count || 0) }))
      rows.value = [...spatialRows, ...listFrom(newsCats).map(x => ({ ...x, _categoryType: 'news', scope: 'News', scopeDetail: 'Berita' })), ...listFrom(docCats).map(x => ({ ...x, _categoryType: 'documents', scope: 'Document', scopeDetail: 'Dokumen' }))].map(x => normalizeRow(x, moduleKey))
      return
    }
    rows.value = responses.flatMap(listFrom).map(item => normalizeRow(item, moduleKey))
  } catch (error) { rows.value = []; loadError.value = apiMessage(error, 'Data gagal dimuat dari backend.') }
  finally { loading.value = false }
}
watch(key, (nextKey) => { rows.value = []; activeTab.value = 'Semua'; search.value = ''; modal.value = false; detail.value = null; loadRows(nextKey) }, { immediate: true })
const filteredRows = computed(() => rows.value.filter((row) => {
  const term = search.value.toLowerCase(); const haystack = Object.values(row).join(' ').toLowerCase()
  const matchesSearch = !term || haystack.includes(term); const status = row.status || ''
  const matchesTab = activeTab.value === 'Semua' || (key.value === 'categories' ? row.scope === activeTab.value : key.value === 'complaints' ? (activeTab.value === 'Komentar' ? row.type === 'comment' : row.is_report && status === activeTab.value) : status.toLowerCase() === activeTab.value.toLowerCase())
  return matchesSearch && matchesTab
}))
const isSpatial = computed(() => key.value === 'spatial')
const isNews = computed(() => key.value === 'news')
const isCategory = computed(() => key.value === 'categories')
const isComplaint = computed(() => key.value === 'complaints')
const isDocument = computed(() => key.value === 'documents')
function resetForm() {
  Object.keys(form).forEach((k) => delete form[k]); config.value.fields.forEach((field) => { form[field.key] = '' })
  if (isNews.value) form.status = 'draft'
  if (isDocument.value) { form.status = 'draft'; form.visibility = 'public' }
  if (isCategory.value) Object.assign(form, { category_type: 'spatial', plan_types: ['rtrw', 'rdtr'], parent_id: '', is_active: true })
  selectedFile.value = null
  if (imagePreview.value) URL.revokeObjectURL(imagePreview.value)
  imagePreview.value = ''
  existingThumbnail.value = ''
}
function openCreate() { editingId.value = null; resetForm(); modal.value = true }
function openEdit(row) {
  editingId.value = row.id; resetForm()
  if (isNews.value) {
    Object.assign(form, { title: row.title || '', slug: row.slug || '', category_id: row.category_id || row.category?.id || '', content: row.content || '', status: row.status || 'draft' })
    existingThumbnail.value = row.thumbnailUrl || row.thumbnail_url || ''
  }
  else if (isDocument.value) Object.assign(form, { title: row.title || '', category_id: row.category_id || row.category?.id || '', description: row.description || '', visibility: row.visibility || 'public', status: row.status || 'draft' })
  else if (isCategory.value) Object.assign(form, { category_type: row._categoryType || 'spatial', name: row.name || '', slug: row.slug || '', description: row.description || '', parent_id: row.parent_id || '', plan_types: [...(row.plan_types || [])], is_active: row.is_active !== false })
  else Object.assign(form, row)
  modal.value = true
}
function editDetail() { const row = detail.value; detail.value = null; openEdit(row) }
function fileChanged(event) {
  selectedFile.value = event.target.files?.[0] || null
  if (imagePreview.value) URL.revokeObjectURL(imagePreview.value)
  imagePreview.value = selectedFile.value && isNews.value ? URL.createObjectURL(selectedFile.value) : ''
}
function clearImageSelection() {
  selectedFile.value = null
  if (imagePreview.value) URL.revokeObjectURL(imagePreview.value)
  imagePreview.value = ''
}
async function saveRecord() {
  saving.value = true
  try {
    if (isSpatial.value) {
      if (!selectedFile.value) throw new Error('Pilih file ZIP FileGDB terlebih dahulu.')
      const payload = new FormData(); payload.append('name', form.name); if (form.code) payload.append('code', form.code); payload.append('file', selectedFile.value)
      await simtaruApi.gis.importDataset(payload)
    } else if (isNews.value) {
      const payload = new FormData(); Object.entries(form).forEach(([k,v]) => { if (v !== '' && v != null) payload.append(k, v) })
      if (selectedFile.value) payload.append('thumbnail', selectedFile.value)
      if (editingId.value) {
        // Admin dapat memulihkan berita archived ke published/scheduled melalui update.
        if (selectedFile.value) payload.append('_method', 'PUT')
        const updatePayload = selectedFile.value
          ? payload
          : Object.fromEntries(Object.entries(form).filter(([, value]) => value !== ''))
        await simtaruApi.news.update(editingId.value, updatePayload)
      } else await simtaruApi.news.create(payload)
    } else if (isDocument.value) {
      const payload = new FormData(); Object.entries(form).forEach(([k,v]) => { if (v !== '' && v != null) payload.append(k, v) })
      if (selectedFile.value) payload.append('file', selectedFile.value)
      if (editingId.value) {
        if (selectedFile.value) throw new Error('Upload versi file baru saat edit belum dapat diproses melalui metode PUT backend. Ubah metadata tanpa memilih file.')
        await simtaruApi.documents.update(editingId.value, Object.fromEntries(Object.entries(form).filter(([,v]) => v !== '')))
      } else await simtaruApi.documents.create(payload)
    } else if (isCategory.value) {
      const { category_type, ...categoryPayload } = form
      const payload = Object.fromEntries(Object.entries(categoryPayload).filter(([,v]) => v !== '' && v !== null && v !== undefined))
      const existingType = rows.value.find(x => x.id === editingId.value)?._categoryType
      const selectedType = editingId.value ? existingType : category_type
      const api = selectedType === 'spatial' ? simtaruApi.gis.categories : selectedType === 'documents' ? simtaruApi.documentCategories : simtaruApi.newsCategories
      if (selectedType === 'spatial') payload.parent_id = form.parent_id || null
      else { delete payload.parent_id; delete payload.plan_types; delete payload.is_active }
      if (editingId.value) await api.update(editingId.value, payload); else await api.create(payload)
    }
    modal.value = false; notify(editingId.value ? 'Data berhasil diperbarui.' : 'Data berhasil ditambahkan.'); await loadRows()
  } catch (error) { notify(apiMessage(error, error.message || 'Data gagal disimpan.')) }
  finally { saving.value = false }
}
function notify(message) { toast.value = message; window.setTimeout(() => { toast.value = '' }, 2600) }
async function runNewsAction(row, action) {
  try {
    if (action === 'submit') await simtaruApi.news.submit(row.id)
    else if (action === 'approve') await simtaruApi.news.approve(row.id)
    else if (action === 'revision') {
      const review_notes = window.prompt('Catatan revisi untuk penulis:')
      if (!review_notes?.trim()) return
      await simtaruApi.news.requestRevision(row.id, { review_notes })
    } else if (action === 'archive') await simtaruApi.news.archive(row.id)
    notify('Status berita berhasil diperbarui.'); await loadRows()
  } catch (error) { notify(apiMessage(error, 'Status berita gagal diperbarui.')) }
}
async function openComplaintDetail(row) {
  try {
    const response = await simtaruApi.complaints.detail(row.id)
    const payload = unwrap(response)
    detail.value = { ...row, ...(payload?.data || payload) }
  } catch (error) { notify(apiMessage(error, 'Detail aduan gagal dimuat.')) }
}
async function downloadComplaintAttachment(row, attachment) {
  try {
    const response = await simtaruApi.complaints.downloadAttachment(row.id, attachment.id)
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = attachment.file_name || 'lampiran-aduan'
    link.click()
    URL.revokeObjectURL(url)
  } catch (error) { notify(apiMessage(error, 'Lampiran gagal diunduh.')) }
}
async function changeHandlingStatus(row, handling_status) {
  try {
    await simtaruApi.complaints.updateHandlingStatus(row.id, { handling_status })
    notify('Status tindak lanjut aduan berhasil diperbarui.')
    await loadRows()
  } catch (error) { notify(apiMessage(error, 'Status aduan gagal diperbarui.')) }
}
async function changeStatus(row, status) {
  try {
    if (status === 'Disembunyikan') await simtaruApi.complaints.hide(row.id)
    else if (row.is_hidden) await simtaruApi.complaints.restore(row.id)
    else { notify('Backend menyediakan hide/restore, bukan perubahan status bebas.'); return }
    notify('Pengaduan berhasil diperbarui.'); await loadRows()
  } catch (error) { notify(apiMessage(error, 'Pengaduan gagal diperbarui.')) }
}
async function removeRecord() {
  const row = confirmDelete.value
  try {
    if (isComplaint.value) await simtaruApi.complaints.remove(row.id)
    else if (isNews.value) await simtaruApi.news.remove(row.id)
    else if (isDocument.value) await simtaruApi.documents.remove(row.id)
    else if (isSpatial.value) await simtaruApi.gis.removeDataset(row.id)
    else if (isCategory.value) { const api = row._categoryType === 'spatial' ? simtaruApi.gis.categories : row._categoryType === 'documents' ? simtaruApi.documentCategories : simtaruApi.newsCategories; await api.remove(row.id) }
    else { notify('Endpoint hapus tidak tersedia.'); return }
    confirmDelete.value = null; notify('Data berhasil dihapus.'); await loadRows()
  } catch (error) { notify(apiMessage(error, 'Data gagal dihapus.')) }
}
function exportRows() { const csv = [Object.keys(filteredRows.value[0] || {}).join(','), ...filteredRows.value.map((row) => Object.values(row).map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))].join('\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `simtaru-${key.value}.csv`; link.click(); URL.revokeObjectURL(url); notify('Ekspor data backend dimulai.') }
function handleAction() { if (isComplaint.value) exportRows(); else openCreate() }
function statusClass(status) { return ({ Published: 'success', published: 'success', Aktif: 'success', Selesai: 'success', Internal: 'purple', Draft: 'muted', draft: 'muted', Review: 'warning', Scheduled: 'blue', scheduled: 'blue', Archived: 'muted', archived: 'muted', Menunggu: 'warning', Diajukan: 'warning', Terverifikasi: 'blue', Diproses: 'blue', Ditolak: 'muted', Komentar: 'success' })[status] || 'muted' }
</script>

<template>
  <section class="dm-page">
    <div class="dm-stats-grid">
      <article class="dm-stat-card"><span class="dm-stat-icon tone-blue"><component :is="config.icon" :size="18"/></span><div><p>Total data dari backend</p><strong>{{ rows.length }}</strong></div></article>
    </div>

    <div v-if="isSpatial" class="dm-spatial-banner"><div class="dm-spatial-art"><div class="dm-spatial-grid"></div><MapPinned :size="42" stroke-width="1.2"/><span class="dm-map-point point-a"></span><span class="dm-map-point point-b"></span><span class="dm-map-point point-c"></span></div><div><span class="dm-banner-kicker">GEOSPATIAL DATA CENTER</span><h2>Kelola data, bangun informasi wilayah.</h2><p>Atur dataset dan metadata sebagai sumber informasi untuk WebGIS SIMTARU.</p></div><div class="dm-banner-meta"><strong>Backend Connected</strong><small>Data SIMTARU API</small></div></div>
    <div v-if="isComplaint" class="dm-complaint-banner"><span><MessageSquareWarning :size="21"/></span><div><strong>Ruang kendali pengaduan masyarakat</strong><p>Pastikan setiap laporan diverifikasi dan ditindaklanjuti secara transparan.</p></div><div class="dm-complaint-pulse"><i></i> {{ rows.length }} pengaduan dimuat</div></div>

    <div class="dm-toolbar"><div class="dm-tabs"><button v-for="tab in config.tabs" :key="tab" :class="{ active: activeTab === tab }" @click="activeTab = tab">{{ tab }}<span v-if="tab === 'Semua'">{{ rows.length }}</span></button></div><div class="dm-toolbar-actions"><label class="dm-search"><Search :size="16"/><input v-model="search" :placeholder="config.searchPlaceholder"/><kbd>⌕</kbd></label><button class="dm-filter-btn" @click="activeTab = 'Semua'; search = ''"><SlidersHorizontal :size="15"/> Reset</button><button v-if="isComplaint" class="dm-primary-btn" @click="handleAction"><Download :size="16"/> {{ config.action }}</button><button v-else-if="isSpatial || isNews || isDocument || isCategory" class="dm-primary-btn" @click="openCreate"><Plus :size="16"/> {{ config.action }}</button></div></div>

    <div v-if="isNews" class="dm-news-grid"><article v-for="row in filteredRows" :key="row.id" class="dm-news-card"><div class="dm-news-cover" :class="`cover-${row.id % 4}`">
        <div class="dm-news-cover-fallback"><Newspaper :size="34"/></div>
        <img v-if="row.thumbnailUrl" :src="row.thumbnailUrl" :alt="`Thumbnail ${row.title}`" loading="lazy" @error="$event.target.style.display = 'none'"/>
        <span>{{ row.category }}</span>
      </div><div class="dm-news-body"><div class="dm-news-meta"><span :class="`dm-status ${statusClass(row.status)}`">{{ row.status }}</span><small>{{ row.date }}</small></div><h3>{{ row.title }}</h3><p>{{ row.excerpt }}</p><div class="dm-news-foot"><span>{{ row.author }} · {{ row.views }} views</span><div><button title="Lihat" @click="detail = row"><Eye :size="15"/></button><button title="Ubah" @click="openEdit(row)"><Pencil :size="15"/></button><button v-if="['draft','revision'].includes(row.status)" title="Kirim untuk review" @click="runNewsAction(row, 'submit')"><Send :size="15"/></button><button v-if="row.status === 'in_review'" title="Setujui dan terbitkan" @click="runNewsAction(row, 'approve')"><Check :size="15"/></button><button v-if="row.status === 'in_review'" title="Minta revisi" @click="runNewsAction(row, 'revision')"><Pencil :size="15"/></button><button v-if="row.status === 'published'" title="Arsipkan" @click="runNewsAction(row, 'archive')"><Archive :size="15"/></button><button title="Hapus" @click="confirmDelete = row"><Trash2 :size="15"/></button></div></div></div></article><div v-if="!filteredRows.length" class="dm-empty">Tidak ada berita yang cocok dengan pencarian.</div></div>

    <div v-else-if="isComplaint" class="dm-complaint-list"><article v-for="row in filteredRows" :key="row.id" class="dm-complaint-row"><div class="dm-complaint-priority" :class="['Menunggu', 'Diajukan'].includes(row.status) ? 'priority-wait' : 'priority-normal'"><AlertCircle v-if="['Menunggu', 'Diajukan'].includes(row.status)" :size="18"/><MessageSquareWarning v-else :size="18"/></div><div class="dm-complaint-main"><div class="dm-complaint-meta"><strong>{{ row.code }}</strong><span :class="`dm-status ${statusClass(row.status)}`">{{ row.status }}</span><small>{{ row.date }}</small></div><h3>{{ row.subject }}</h3><p>{{ row.category }} <span>·</span> {{ row.location }}</p><small class="dm-complaint-reporter">Pelapor: {{ row.reporter }}</small></div><div class="dm-complaint-actions"><button class="dm-row-btn" @click="openComplaintDetail(row)"><Eye :size="15"/> Detail</button><select v-if="row.is_report && !row.is_hidden" class="dm-row-btn" :value="row.handling_status || 'submitted'" @change="changeHandlingStatus(row, $event.target.value)"><option value="submitted">Diajukan</option><option value="verified">Terverifikasi</option><option value="in_progress">Diproses</option><option value="resolved">Selesai</option><option value="rejected">Ditolak</option></select><button class="dm-row-btn" @click="changeStatus(row, row.is_hidden ? 'Tampilkan' : 'Disembunyikan')">{{ row.is_hidden ? 'Pulihkan' : 'Sembunyikan' }}</button></div></article><div v-if="!filteredRows.length" class="dm-empty">Tidak ada pengaduan pada filter ini.</div></div>

    <div v-else class="dm-table-card"><div class="dm-table-head"><div><h3>{{ isSpatial ? 'Daftar Dataset' : isDocument ? 'Daftar Dokumen' : 'Daftar Kategori' }}</h3><p>{{ filteredRows.length }} data dari backend</p></div><div class="dm-table-head-actions"><button class="dm-export-btn" @click="exportRows"><Download :size="15"/> Ekspor</button><button class="dm-more-btn" aria-label="Opsi lainnya"><MoreHorizontal :size="19"/></button></div></div><div class="dm-table-wrap"><table class="dm-table"><thead><tr><th v-if="isSpatial">DATASET</th><th v-else-if="isDocument">DOKUMEN</th><th v-else>KATEGORI</th><th v-if="isSpatial">JENIS</th><th v-if="isSpatial || isDocument">KATEGORI</th><th v-if="isSpatial">SUMBER</th><th v-if="isDocument">VISIBILITAS</th><th v-if="isCategory">DIGUNAKAN UNTUK</th><th v-if="isCategory">PENGGUNAAN</th><th v-if="isDocument || isSpatial">UKURAN</th><th v-if="isDocument || isSpatial">DIPERBARUI</th><th>STATUS</th><th class="align-right">AKSI</th></tr></thead><tbody><tr v-for="row in filteredRows" :key="row.id"><td><div class="dm-primary-cell"><span class="dm-file-icon"><component :is="isSpatial ? MapPinned : isDocument ? FileText : Tags" :size="17"/></span><div><strong>{{ row.name }}</strong><small>{{ row.number || row.description || (isSpatial ? `Dataset ID · ${String(row.id).padStart(4,'0')}` : `Kategori ID · ${String(row.id).padStart(3,'0')}`) }}</small></div></div></td><td v-if="isSpatial"><span class="dm-type-pill">{{ row.type }}</span></td><td v-if="isSpatial || isDocument">{{ row.category }}</td><td v-if="isSpatial">{{ row.source }}</td><td v-if="isDocument"><span class="dm-visibility" :class="row.visibility === 'Publik' ? 'is-public' : 'is-private'">{{ row.visibility }}</span></td><td v-if="isCategory">{{ row.scope }} <small v-if="row.scopeDetail">· {{ row.scopeDetail }}</small></td><td v-if="isCategory"><strong>{{ row.usage }}</strong> <small>item</small></td><td v-if="isDocument || isSpatial">{{ row.size }}</td><td v-if="isDocument || isSpatial">{{ row.date || row.updated }}</td><td><span :class="`dm-status ${statusClass(row.status)}`">{{ row.status }}</span></td><td><div class="dm-row-actions"><button title="Lihat detail" @click="detail = row"><Eye :size="15"/></button><button v-if="!isSpatial" title="Ubah" @click="openEdit(row)"><Pencil :size="15"/></button><button title="Hapus" @click="confirmDelete = row"><Trash2 :size="15"/></button></div></td></tr><tr v-if="!filteredRows.length"><td colspan="9"><div class="dm-empty">Tidak ada data yang cocok.</div></td></tr></tbody></table></div><div class="dm-table-footer"><span>Menampilkan <strong>{{ filteredRows.length }}</strong> dari <strong>{{ rows.length }}</strong> data backend</span><div><button disabled>‹</button><button class="current">1</button><button disabled>›</button></div></div></div>

    <div v-if="loading" class="dm-demo-note"><span><RefreshCw :size="15"/></span><p><strong>Memuat data backend.</strong> Sedang mengambil data modul dari SIMTARU API.</p></div>
    <div v-else-if="loadError" class="dm-demo-note"><span><AlertCircle :size="15"/></span><p><strong>Data backend tidak dapat dimuat.</strong> {{ loadError }} <button @click="loadRows()">Coba lagi</button></p></div>
    <div v-else class="dm-demo-note"><span><CheckCircle2 :size="15"/></span><p><strong>Terhubung ke backend.</strong> Daftar dan operasi yang tersedia diproses melalui endpoint SIMTARU API sesuai hak akses akun.</p></div>

    <Transition name="dm-fade"><div v-if="modal" class="dm-modal-backdrop" @click.self="modal = false"><section class="dm-modal"><header><div><span class="dm-modal-kicker">SIMTARU · DATA MANAGEMENT</span><h2>{{ editingId ? 'Edit' : 'Tambah' }} {{ config.title }}</h2><p>Lengkapi informasi di bawah ini.</p></div><button class="dm-close" @click="modal = false"><X :size="19"/></button></header><form @submit.prevent="saveRecord"><div class="dm-form-grid"><label v-for="field in config.fields" :key="field.key" class="dm-form-field" :class="{ 'field-full': field.type === 'textarea' }"><span>{{ field.label }} <i v-if="field.required">*</i></span><select v-if="field.type === 'select'" v-model="form[field.key]" :disabled="isCategory && field.key === 'category_type' && !!editingId"><option value="" disabled>Pilih {{ field.label.toLowerCase() }}</option><option v-for="option in (field.key === 'category_id' ? (isNews ? categoryOptions.news : categoryOptions.documents).map(x => ({ value: x.id, label: x.name })) : field.key === 'category_type' ? [{ value: 'spatial', label: 'Data Spasial' }, { value: 'news', label: 'News' }, { value: 'documents', label: 'Document' }] : field.options.map(x => ({ value: x, label: x })))" :key="option.value" :value="option.value">{{ option.label }}</option></select><textarea v-else-if="field.type === 'textarea'" v-model="form[field.key]" rows="3" :placeholder="field.placeholder"></textarea><input v-else v-model="form[field.key]" :placeholder="field.placeholder"/></label><div v-if="isCategory && form.category_type === 'spatial'" class="dm-form-field field-full dm-spatial-category-options"><label><span>Berlaku untuk jenis rencana</span><div class="dm-category-scope-checks"><label><input v-model="form.plan_types" type="checkbox" value="rtrw"/> RTRW</label><label><input v-model="form.plan_types" type="checkbox" value="rdtr"/> RDTR</label></div><small>Pilih satu atau keduanya. Kategori hanya muncul pada formulir rencana yang sesuai.</small></label><label><span>Kategori induk (opsional)</span><select v-model="form.parent_id"><option value="">Tidak memiliki induk</option><option v-for="parent in rows.filter(x => x._categoryType === 'spatial' && x.id !== editingId)" :key="parent.id" :value="parent.id">{{ parent.name }}</option></select></label><label class="dm-category-active"><input v-model="form.is_active" type="checkbox"/> Kategori aktif</label></div><label v-if="isSpatial || isDocument || isNews" class="dm-upload-field field-full"><input type="file" :accept="isSpatial ? '.zip,application/zip' : isNews ? 'image/jpeg,image/png,image/webp' : '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.jpg,.jpeg,.png,.zip'" @change="fileChanged"/><span class="dm-upload-icon"><FileUp :size="20"/></span><strong>{{ selectedFile?.name || (isSpatial ? 'Pilih ZIP FileGDB' : isNews ? 'Pilih thumbnail berita (opsional)' : 'Pilih file dokumen (opsional)') }}</strong><small>{{ isSpatial ? 'ZIP berisi satu direktori FileGDB, maksimal 512 MB' : isNews ? 'JPG, PNG, WEBP maksimal 5 MB' : 'PDF, Office, CSV, TXT, gambar atau ZIP maksimal 20 MB' }}</small></label>
        <div v-if="isNews && (imagePreview || existingThumbnail)" class="dm-news-upload-preview">
          <img :src="imagePreview || existingThumbnail" alt="Pratinjau thumbnail berita"/>
          <div><strong>{{ imagePreview ? 'Thumbnail baru' : 'Thumbnail saat ini' }}</strong><small>{{ imagePreview ? 'Gambar ini akan menggantikan thumbnail sebelumnya setelah disimpan.' : 'Pilih gambar baru di atas jika ingin menggantinya.' }}</small></div>
          <button v-if="imagePreview" type="button" @click="clearImageSelection">Batalkan gambar baru</button>
        </div>
      </div><footer><button type="button" class="dm-cancel-btn" @click="modal = false">Batal</button><button type="submit" class="dm-primary-btn" :disabled="saving"><Check :size="16"/> {{ saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Data' }}</button></footer></form></section></div></Transition>

    <Transition name="dm-fade"><div v-if="detail" class="dm-modal-backdrop" @click.self="detail = null"><section class="dm-modal dm-detail-modal"><header><div><span class="dm-modal-kicker">DETAIL INFORMASI</span><h2>{{ detail.title || detail.name || detail.subject }}</h2><p>Pratinjau data pada mode frontend.</p></div><button class="dm-close" @click="detail = null"><X :size="19"/></button></header><img v-if="isNews && (detail.thumbnailUrl || detail.thumbnail_url)" class="dm-detail-news-image" :src="detail.thumbnailUrl || detail.thumbnail_url" :alt="`Thumbnail ${detail.title}`"/><div v-if="isComplaint && detail" class="dm-complaint-detail-extra">
      <div v-if="detail.reference_number"><strong>Nomor Aduan:</strong> {{ detail.reference_number }}</div>
      <div v-if="detail.location_label"><strong>Lokasi:</strong> {{ detail.location_label }} ({{ detail.latitude }}, {{ detail.longitude }}) <a :href="`https://www.openstreetmap.org/?mlat=${detail.latitude}&mlon=${detail.longitude}#map=16/${detail.latitude}/${detail.longitude}`" target="_blank" rel="noopener">Lihat peta</a></div>
      <div v-if="detail.attachments?.length"><strong>Lampiran:</strong><div v-for="attachment in detail.attachments" :key="attachment.id"><button type="button" class="dm-row-btn" @click="downloadComplaintAttachment(detail, attachment)">{{ attachment.file_name }} · Unduh</button></div></div>
      <div v-if="detail.histories?.length" class="dm-complaint-history"><strong>Riwayat tindak lanjut</strong><div v-for="history in detail.histories" :key="history.id"><b>{{ history.current_status }}</b><small>{{ history.notes || 'Tidak ada catatan' }} · {{ history.created_at }}</small></div></div>
    </div><div class="dm-detail-content"><template v-for="(value, name) in detail" :key="name"><div v-if="!(isComplaint && ['attachments', 'histories', 'moderator'].includes(name))" class="dm-detail-item"><small>{{ name }}</small><strong>{{ value || '—' }}</strong></div></template></div><footer><button class="dm-cancel-btn" @click="detail = null">Tutup</button><button v-if="isNews || isDocument || isCategory" class="dm-primary-btn" @click="editDetail"><Pencil :size="15"/> Ubah</button></footer></section></div></Transition>
    <Transition name="dm-fade"><div v-if="confirmDelete" class="dm-modal-backdrop" @click.self="confirmDelete = null"><section class="dm-confirm-modal"><span class="dm-confirm-icon"><Trash2 :size="22"/></span><h2>Hapus data ini?</h2><p>Data <strong>{{ confirmDelete.title || confirmDelete.name || confirmDelete.subject }}</strong> akan dihapus dari server SIMTARU.</p><div><button class="dm-cancel-btn" @click="confirmDelete = null">Batal</button><button class="dm-danger-btn" @click="removeRecord"><Trash2 :size="15"/> Hapus</button></div></section></div></Transition>
    <Transition name="dm-toast"><div v-if="toast" class="dm-toast"><CheckCircle2 :size="17"/> {{ toast }}</div></Transition>
  </section>
</template>
.dm-news-cover{position:relative;isolation:isolate;overflow:hidden}
.dm-news-cover>img{position:absolute;inset:0;z-index:1;width:100%;height:100%;object-fit:cover;transition:transform .35s ease}
.dm-news-card:hover .dm-news-cover>img{transform:scale(1.035)}
.dm-news-cover-fallback{position:absolute;inset:0;display:grid;place-items:center;opacity:.78}
.dm-news-cover>span{position:absolute;z-index:2;top:12px;left:12px;max-width:calc(100% - 24px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dm-news-upload-preview{display:flex;align-items:center;gap:12px;grid-column:1/-1;padding:11px;border:1px solid #e4ebf3;border-radius:10px;background:#f8fafd}
.dm-news-upload-preview img{width:100px;height:68px;flex:none;border-radius:7px;object-fit:cover;background:#e8edf3}
.dm-news-upload-preview>div{display:grid;flex:1;gap:4px}
.dm-news-upload-preview strong{color:#3c526f;font-size:10px}
.dm-news-upload-preview small{color:#8b9aab;font-size:9px;line-height:1.5}
.dm-news-upload-preview button{padding:7px 9px;border:1px solid #e5d4d2;border-radius:7px;background:#fff;color:#b35a54;font-size:8px;font-weight:800;cursor:pointer}
.dm-detail-news-image{display:block;width:100%;max-height:260px;margin:4px 0 16px;border-radius:10px;object-fit:cover}

