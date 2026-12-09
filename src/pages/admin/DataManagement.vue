<script setup>
import { computed, ref, reactive, watch } from 'vue'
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
const selectedFile = ref('')
const form = reactive({})

const configs = {
  spatial: {
    title: 'Data Spasial', eyebrow: 'PENGELOLAAN GEOSPASIAL', description: 'Kelola dataset, metadata, sumber data, dan status publikasi informasi geospasial Kabupaten Kutai Barat.', icon: MapPinned,
    stats: [{ label: 'Total Dataset', value: '128', icon: Layers3, tone: 'blue' }, { label: 'Dipublikasikan', value: '96', icon: CheckCircle2, tone: 'green' }, { label: 'Draft', value: '18', icon: FileText, tone: 'gold' }, { label: 'Perlu Pembaruan', value: '14', icon: Clock3, tone: 'red' }],
    tabs: ['Semua', 'Published', 'Draft', 'Review'], action: 'Tambah Dataset', searchPlaceholder: 'Cari nama dataset atau sumber...',
    fields: [{ key: 'name', label: 'Nama Dataset', placeholder: 'Contoh: Batas Administrasi Kecamatan', required: true }, { key: 'type', label: 'Jenis Data', type: 'select', options: ['Polygon', 'Point', 'Line', 'Raster'], required: true }, { key: 'category', label: 'Kategori', type: 'select', options: ['Administrasi', 'Infrastruktur', 'Lingkungan', 'Tata Ruang', 'Fasilitas Umum'] }, { key: 'source', label: 'Sumber Data', placeholder: 'Instansi atau sumber data' }, { key: 'description', label: 'Deskripsi', type: 'textarea', placeholder: 'Deskripsi singkat dataset...' }],
    seed: [
      { id: 1, name: 'Batas Administrasi Kabupaten', type: 'Polygon', category: 'Administrasi', source: 'BIG · 2025', updated: '08 Des 2026', status: 'Published', size: '2,4 MB' },
      { id: 2, name: 'Jaringan Jalan Kabupaten', type: 'Line', category: 'Infrastruktur', source: 'Dinas PUPR', updated: '07 Des 2026', status: 'Published', size: '8,1 MB' },
      { id: 3, name: 'Fasilitas Kesehatan', type: 'Point', category: 'Fasilitas Umum', source: 'Dinas Kesehatan', updated: '05 Des 2026', status: 'Review', size: '840 KB' },
      { id: 4, name: 'Rencana Pola Ruang RTRW', type: 'Polygon', category: 'Tata Ruang', source: 'Bappeda', updated: '03 Des 2026', status: 'Draft', size: '12,6 MB' },
      { id: 5, name: 'Tutupan Lahan', type: 'Raster', category: 'Lingkungan', source: 'KLHK · 2024', updated: '29 Nov 2026', status: 'Published', size: '24,8 MB' },
    ],
  },
  news: {
    title: 'News', eyebrow: 'PUBLIKASI & INFORMASI', description: 'Buat, sunting, dan kelola berita serta informasi kegiatan tata ruang untuk masyarakat.', icon: Newspaper,
    stats: [{ label: 'Total Berita', value: '48', icon: Newspaper, tone: 'blue' }, { label: 'Published', value: '36', icon: CheckCircle2, tone: 'green' }, { label: 'Draft', value: '08', icon: FileText, tone: 'gold' }, { label: 'Terjadwal', value: '04', icon: CalendarDays, tone: 'purple' }],
    tabs: ['Semua', 'Published', 'Draft', 'Scheduled'], action: 'Buat Berita', searchPlaceholder: 'Cari judul berita...',
    fields: [{ key: 'title', label: 'Judul Berita', placeholder: 'Masukkan judul berita', required: true }, { key: 'category', label: 'Kategori', type: 'select', options: ['Informasi', 'Kegiatan', 'Pengumuman', 'Regulasi'] }, { key: 'author', label: 'Penulis', placeholder: 'Nama penulis' }, { key: 'excerpt', label: 'Ringkasan', type: 'textarea', placeholder: 'Ringkasan berita untuk ditampilkan...' }],
    seed: [
      { id: 1, title: 'Pemkab Kutai Barat Perkuat Penataan Ruang Wilayah', category: 'Informasi', author: 'Admin SIMTARU', date: '08 Des 2026', status: 'Published', views: '1.248', excerpt: 'Pemerintah Kabupaten Kutai Barat memperkuat koordinasi penataan ruang.' },
      { id: 2, title: 'Konsultasi Publik Rencana Tata Ruang', category: 'Kegiatan', author: 'Humas', date: '06 Des 2026', status: 'Published', views: '864', excerpt: 'Konsultasi publik bersama pemangku kepentingan.' },
      { id: 3, title: 'Pembaruan Informasi RDTR Wilayah Perkotaan', category: 'Pengumuman', author: 'Admin SIMTARU', date: '05 Des 2026', status: 'Draft', views: '—', excerpt: 'Informasi pembaruan data rencana detail tata ruang.' },
      { id: 4, title: 'Sosialisasi Kebijakan Pemanfaatan Ruang', category: 'Kegiatan', author: 'Tim Tata Ruang', date: '12 Des 2026', status: 'Scheduled', views: '—', excerpt: 'Agenda sosialisasi kebijakan pemanfaatan ruang.' },
    ],
  },
  documents: {
    title: 'Document', eyebrow: 'ARSIP & DOKUMEN', description: 'Kelola dokumen perencanaan, regulasi, lampiran, dan publikasi dokumen tata ruang.', icon: FileText,
    stats: [{ label: 'Total Dokumen', value: '356', icon: FileText, tone: 'blue' }, { label: 'Publik', value: '284', icon: CheckCircle2, tone: 'green' }, { label: 'Internal', value: '52', icon: Archive, tone: 'purple' }, { label: 'Menunggu Review', value: '20', icon: Clock3, tone: 'gold' }],
    tabs: ['Semua', 'Published', 'Internal', 'Review'], action: 'Tambah Dokumen', searchPlaceholder: 'Cari nama dokumen atau nomor...',
    fields: [{ key: 'name', label: 'Nama Dokumen', placeholder: 'Nama dokumen', required: true }, { key: 'number', label: 'Nomor / Referensi', placeholder: 'Nomor dokumen' }, { key: 'category', label: 'Kategori Dokumen', type: 'select', options: ['RTRW', 'RDTR', 'Peraturan', 'Kajian', 'Peta', 'Lainnya'] }, { key: 'visibility', label: 'Visibilitas', type: 'select', options: ['Publik', 'Internal'] }, { key: 'description', label: 'Deskripsi', type: 'textarea', placeholder: 'Keterangan dokumen...' }],
    seed: [
      { id: 1, name: 'Perda RTRW Kabupaten Kutai Barat 2021–2041', number: 'Perda No. 4 Tahun 2021', category: 'RTRW', visibility: 'Publik', date: '08 Des 2026', status: 'Published', size: '14,2 MB' },
      { id: 2, name: 'Materi Teknis Rencana Tata Ruang', number: 'MT-RTRW/2025', category: 'Kajian', visibility: 'Internal', date: '06 Des 2026', status: 'Internal', size: '8,6 MB' },
      { id: 3, name: 'Peta Rencana Struktur Ruang', number: 'PETA-RS-014', category: 'Peta', visibility: 'Publik', date: '04 Des 2026', status: 'Review', size: '22,1 MB' },
      { id: 4, name: 'Dokumen RDTR Wilayah Perkotaan', number: 'RDTR-WP/2026', category: 'RDTR', visibility: 'Publik', date: '01 Des 2026', status: 'Published', size: '6,4 MB' },
    ],
  },
  categories: {
    title: 'Category', eyebrow: 'KAMUS & KLASIFIKASI DATA', description: 'Atur kategori untuk mengelompokkan data spasial, berita, dokumen, dan informasi layanan.', icon: Tags,
    stats: [{ label: 'Total Kategori', value: '24', icon: Tags, tone: 'blue' }, { label: 'Data Spasial', value: '08', icon: MapPinned, tone: 'green' }, { label: 'Berita', value: '06', icon: Newspaper, tone: 'gold' }, { label: 'Dokumen', value: '10', icon: FileText, tone: 'purple' }],
    tabs: ['Semua', 'Data Spasial', 'News', 'Document'], action: 'Tambah Kategori', searchPlaceholder: 'Cari nama kategori...',
    fields: [{ key: 'name', label: 'Nama Kategori', placeholder: 'Nama kategori', required: true }, { key: 'scope', label: 'Digunakan Untuk', type: 'select', options: ['Data Spasial', 'News', 'Document', 'Complaint'] }, { key: 'description', label: 'Deskripsi', type: 'textarea', placeholder: 'Deskripsi kategori...' }],
    seed: [
      { id: 1, name: 'Administrasi Wilayah', scope: 'Data Spasial', description: 'Batas dan hierarki administrasi wilayah.', usage: 18, status: 'Aktif' },
      { id: 2, name: 'Infrastruktur', scope: 'Data Spasial', description: 'Jaringan jalan dan fasilitas infrastruktur.', usage: 24, status: 'Aktif' },
      { id: 3, name: 'Informasi Pemerintahan', scope: 'News', description: 'Informasi dan kebijakan pemerintah daerah.', usage: 12, status: 'Aktif' },
      { id: 4, name: 'Regulasi Tata Ruang', scope: 'Document', description: 'Peraturan dan dokumen legal tata ruang.', usage: 32, status: 'Aktif' },
      { id: 5, name: 'Lingkungan', scope: 'Data Spasial', description: 'Data lingkungan dan kawasan lindung.', usage: 9, status: 'Aktif' },
    ],
  },
  complaints: {
    title: 'Complaint', eyebrow: 'PUSAT PENGADUAN MASYARAKAT', description: 'Tinjau laporan masyarakat, verifikasi informasi, dan pantau tindak lanjut pengaduan.', icon: MessageSquareWarning,
    stats: [{ label: 'Total Pengaduan', value: '86', icon: MessageSquareWarning, tone: 'blue' }, { label: 'Menunggu', value: '12', icon: Clock3, tone: 'gold' }, { label: 'Diproses', value: '18', icon: RefreshCw, tone: 'purple' }, { label: 'Selesai', value: '56', icon: CheckCircle2, tone: 'green' }],
    tabs: ['Semua', 'Menunggu', 'Diproses', 'Selesai'], action: 'Ekspor Pengaduan', searchPlaceholder: 'Cari nomor, pelapor, atau subjek...',
    fields: [{ key: 'subject', label: 'Subjek Pengaduan', placeholder: 'Subjek laporan', required: true }, { key: 'category', label: 'Kategori', type: 'select', options: ['Pemanfaatan Ruang', 'Pelanggaran Tata Ruang', 'Informasi', 'Infrastruktur', 'Lainnya'] }, { key: 'reporter', label: 'Nama Pelapor', placeholder: 'Nama pelapor' }, { key: 'description', label: 'Deskripsi', type: 'textarea', placeholder: 'Ringkasan pengaduan...' }],
    seed: [
      { id: 1, code: 'ADU-2026-0086', subject: 'Dugaan pemanfaatan ruang tidak sesuai peruntukan', reporter: 'Masyarakat · anonim', category: 'Pelanggaran Tata Ruang', date: '09 Des 2026', status: 'Menunggu', location: 'Kecamatan Barong Tongkok', description: 'Laporan dugaan pemanfaatan lahan yang tidak sesuai peruntukan ruang.' },
      { id: 2, code: 'ADU-2026-0085', subject: 'Permohonan informasi zonasi wilayah', reporter: 'Andi Pratama', category: 'Informasi', date: '08 Des 2026', status: 'Diproses', location: 'Kecamatan Melak', description: 'Memerlukan informasi mengenai ketentuan zonasi wilayah.' },
      { id: 3, code: 'ADU-2026-0084', subject: 'Permintaan klarifikasi batas kawasan', reporter: 'Siti Rahma', category: 'Pemanfaatan Ruang', date: '07 Des 2026', status: 'Selesai', location: 'Kecamatan Sekolaq Darat', description: 'Permintaan klarifikasi batas kawasan pada peta tata ruang.' },
      { id: 4, code: 'ADU-2026-0083', subject: 'Laporan kondisi akses jalan lingkungan', reporter: 'Warga setempat', category: 'Infrastruktur', date: '06 Des 2026', status: 'Diproses', location: 'Kecamatan Linggang Bigung', description: 'Informasi kondisi akses jalan lingkungan.' },
    ],
  },
}

const key = computed(() => route.meta.dataModule || 'spatial')
const config = computed(() => configs[key.value] || configs.spatial)
const rows = ref([])
watch(key, (nextKey) => { rows.value = structuredClone(configs[nextKey].seed); activeTab.value = 'Semua'; search.value = ''; modal.value = false; detail.value = null }, { immediate: true })
const filteredRows = computed(() => rows.value.filter((row) => {
  const term = search.value.toLowerCase()
  const haystack = Object.values(row).join(' ').toLowerCase()
  const matchesSearch = !term || haystack.includes(term)
  const status = row.status || ''
  const matchesTab = activeTab.value === 'Semua' || (key.value === 'categories' ? row.scope === activeTab.value : key.value === 'complaints' ? status === activeTab.value : status.toLowerCase() === activeTab.value.toLowerCase())
  return matchesSearch && matchesTab
}))
const isComplaint = computed(() => key.value === 'complaints')
const isCategory = computed(() => key.value === 'categories')
const isNews = computed(() => key.value === 'news')
const isSpatial = computed(() => key.value === 'spatial')
const isDocument = computed(() => key.value === 'documents')
function resetForm() { Object.keys(form).forEach((k) => delete form[k]); config.value.fields.forEach((field) => { form[field.key] = '' }); selectedFile.value = '' }
function openCreate() { editingId.value = null; resetForm(); modal.value = true }
function openEdit(row) { editingId.value = row.id; resetForm(); config.value.fields.forEach((field) => { form[field.key] = row[field.key] || '' }); modal.value = true }
function editDetail() { const row = detail.value; detail.value = null; openEdit(row) }
function saveRecord() {
  const required = config.value.fields.filter((field) => field.required)
  if (required.some((field) => !String(form[field.key] || '').trim())) { notify('Lengkapi kolom wajib terlebih dahulu.'); return }
  if (editingId.value) {
    const index = rows.value.findIndex((row) => row.id === editingId.value)
    if (index >= 0) rows.value[index] = { ...rows.value[index], ...form }
    notify('Perubahan berhasil disimpan (simulasi).')
  } else {
    const base = { id: Date.now(), ...form, status: isComplaint.value ? 'Menunggu' : isCategory.value ? 'Aktif' : 'Draft' }
    if (isSpatial.value) Object.assign(base, { updated: '09 Des 2026', size: selectedFile.value ? 'File dipilih' : 'Belum ada file' })
    if (isNews.value) Object.assign(base, { date: '09 Des 2026', views: '—' })
    if (isDocument.value) Object.assign(base, { date: '09 Des 2026', size: selectedFile.value ? 'File dipilih' : 'Belum ada file' })
    if (isCategory.value) Object.assign(base, { usage: 0 })
    if (isComplaint.value) Object.assign(base, { code: `ADU-2026-${String(rows.value.length + 1).padStart(4, '0')}`, date: '09 Des 2026', location: 'Belum ditentukan' })
    rows.value.unshift(base); notify('Data berhasil ditambahkan (simulasi).')
  }
  modal.value = false
}
function notify(message) { toast.value = message; window.setTimeout(() => { toast.value = '' }, 2600) }
function changeStatus(row, status) { row.status = status; notify(`Status diperbarui menjadi ${status} (simulasi).`) }
function removeRecord() { rows.value = rows.value.filter((row) => row.id !== confirmDelete.value.id); confirmDelete.value = null; notify('Data dihapus dari daftar simulasi.') }
function exportRows() { const csv = [Object.keys(filteredRows.value[0] || {}).join(','), ...filteredRows.value.map((row) => Object.values(row).map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))].join('\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `simtaru-${key.value}-demo.csv`; link.click(); URL.revokeObjectURL(url); notify('Ekspor data simulasi dimulai.') }
function handleAction() { if (isComplaint.value) exportRows(); else openCreate() }
function statusClass(status) { return ({ Published: 'success', Aktif: 'success', Selesai: 'success', Internal: 'purple', Draft: 'muted', Review: 'warning', Scheduled: 'blue', Menunggu: 'warning', Diproses: 'blue' })[status] || 'muted' }
</script>

<template>
  <section class="dm-page">
    <div class="dm-stats-grid">
      <article v-for="stat in config.stats" :key="stat.label" class="dm-stat-card"><span class="dm-stat-icon" :class="`tone-${stat.tone}`"><component :is="stat.icon" :size="18"/></span><div><p>{{ stat.label }}</p><strong>{{ stat.value }}</strong></div><span class="dm-stat-spark"><i v-for="n in 5" :key="n" :style="{height: `${18 + ((n * 13 + stat.value.length * 7) % 26)}px`}"></i></span></article>
    </div>

    <div v-if="isSpatial" class="dm-spatial-banner"><div class="dm-spatial-art"><div class="dm-spatial-grid"></div><MapPinned :size="42" stroke-width="1.2"/><span class="dm-map-point point-a"></span><span class="dm-map-point point-b"></span><span class="dm-map-point point-c"></span></div><div><span class="dm-banner-kicker">GEOSPATIAL DATA CENTER</span><h2>Kelola data, bangun informasi wilayah.</h2><p>Atur dataset dan metadata sebagai sumber informasi untuk WebGIS SIMTARU.</p></div><div class="dm-banner-meta"><strong>PostGIS Ready</strong><small>Mode frontend demo</small></div></div>
    <div v-if="isComplaint" class="dm-complaint-banner"><span><MessageSquareWarning :size="21"/></span><div><strong>Ruang kendali pengaduan masyarakat</strong><p>Pastikan setiap laporan diverifikasi dan ditindaklanjuti secara transparan.</p></div><div class="dm-complaint-pulse"><i></i> 12 laporan perlu ditinjau</div></div>

    <div class="dm-toolbar"><div class="dm-tabs"><button v-for="tab in config.tabs" :key="tab" :class="{ active: activeTab === tab }" @click="activeTab = tab">{{ tab }}<span v-if="tab === 'Semua'">{{ rows.length }}</span></button></div><div class="dm-toolbar-actions"><label class="dm-search"><Search :size="16"/><input v-model="search" :placeholder="config.searchPlaceholder"/><kbd>⌕</kbd></label><button class="dm-filter-btn" @click="activeTab = 'Semua'; search = ''"><SlidersHorizontal :size="15"/> Reset</button><button class="dm-primary-btn" @click="handleAction"><Download v-if="isComplaint" :size="16"/><Plus v-else :size="16"/> {{ config.action }}</button></div></div>

    <div v-if="isNews" class="dm-news-grid"><article v-for="row in filteredRows" :key="row.id" class="dm-news-card"><div class="dm-news-cover" :class="`cover-${row.id % 4}`"><span>{{ row.category }}</span><Newspaper :size="34"/></div><div class="dm-news-body"><div class="dm-news-meta"><span :class="`dm-status ${statusClass(row.status)}`">{{ row.status }}</span><small>{{ row.date }}</small></div><h3>{{ row.title }}</h3><p>{{ row.excerpt }}</p><div class="dm-news-foot"><span>{{ row.author }} · {{ row.views }} views</span><div><button title="Lihat" @click="detail = row"><Eye :size="15"/></button><button title="Edit" @click="openEdit(row)"><Pencil :size="15"/></button><button title="Hapus" @click="confirmDelete = row"><Trash2 :size="15"/></button></div></div></div></article><div v-if="!filteredRows.length" class="dm-empty">Tidak ada berita yang cocok dengan pencarian.</div></div>

    <div v-else-if="isComplaint" class="dm-complaint-list"><article v-for="row in filteredRows" :key="row.id" class="dm-complaint-row"><div class="dm-complaint-priority" :class="row.status === 'Menunggu' ? 'priority-wait' : 'priority-normal'"><AlertCircle v-if="row.status === 'Menunggu'" :size="18"/><MessageSquareWarning v-else :size="18"/></div><div class="dm-complaint-main"><div class="dm-complaint-meta"><strong>{{ row.code }}</strong><span :class="`dm-status ${statusClass(row.status)}`">{{ row.status }}</span><small>{{ row.date }}</small></div><h3>{{ row.subject }}</h3><p>{{ row.category }} <span>·</span> {{ row.location }}</p><small class="dm-complaint-reporter">Pelapor: {{ row.reporter }}</small></div><div class="dm-complaint-actions"><button class="dm-row-btn" @click="detail = row"><Eye :size="15"/> Detail</button><select :value="row.status" aria-label="Ubah status pengaduan" @change="changeStatus(row, $event.target.value)"><option>Menunggu</option><option>Diproses</option><option>Selesai</option></select></div></article><div v-if="!filteredRows.length" class="dm-empty">Tidak ada pengaduan pada filter ini.</div></div>

    <div v-else class="dm-table-card"><div class="dm-table-head"><div><h3>{{ isSpatial ? 'Daftar Dataset' : isDocument ? 'Daftar Dokumen' : 'Daftar Kategori' }}</h3><p>{{ filteredRows.length }} data ditampilkan · data contoh frontend</p></div><div class="dm-table-head-actions"><button class="dm-export-btn" @click="exportRows"><Download :size="15"/> Ekspor</button><button class="dm-more-btn" aria-label="Opsi lainnya"><MoreHorizontal :size="19"/></button></div></div><div class="dm-table-wrap"><table class="dm-table"><thead><tr><th v-if="isSpatial">DATASET</th><th v-else-if="isDocument">DOKUMEN</th><th v-else>KATEGORI</th><th v-if="isSpatial">JENIS</th><th v-if="isSpatial || isDocument">KATEGORI</th><th v-if="isSpatial">SUMBER</th><th v-if="isDocument">VISIBILITAS</th><th v-if="isCategory">DIGUNAKAN UNTUK</th><th v-if="isCategory">PENGGUNAAN</th><th v-if="isDocument || isSpatial">UKURAN</th><th v-if="isDocument || isSpatial">DIPERBARUI</th><th>STATUS</th><th class="align-right">AKSI</th></tr></thead><tbody><tr v-for="row in filteredRows" :key="row.id"><td><div class="dm-primary-cell"><span class="dm-file-icon"><component :is="isSpatial ? MapPinned : isDocument ? FileText : Tags" :size="17"/></span><div><strong>{{ row.name }}</strong><small>{{ row.number || row.description || (isSpatial ? `Dataset ID · ${String(row.id).padStart(4,'0')}` : `Kategori ID · ${String(row.id).padStart(3,'0')}`) }}</small></div></div></td><td v-if="isSpatial"><span class="dm-type-pill">{{ row.type }}</span></td><td v-if="isSpatial || isDocument">{{ row.category }}</td><td v-if="isSpatial">{{ row.source }}</td><td v-if="isDocument"><span class="dm-visibility" :class="row.visibility === 'Publik' ? 'is-public' : 'is-private'">{{ row.visibility }}</span></td><td v-if="isCategory">{{ row.scope }}</td><td v-if="isCategory"><strong>{{ row.usage }}</strong> <small>item</small></td><td v-if="isDocument || isSpatial">{{ row.size }}</td><td v-if="isDocument || isSpatial">{{ row.date || row.updated }}</td><td><span :class="`dm-status ${statusClass(row.status)}`">{{ row.status }}</span></td><td><div class="dm-row-actions"><button title="Lihat detail" @click="detail = row"><Eye :size="15"/></button><button title="Edit" @click="openEdit(row)"><Pencil :size="15"/></button><button title="Hapus" @click="confirmDelete = row"><Trash2 :size="15"/></button></div></td></tr><tr v-if="!filteredRows.length"><td colspan="9"><div class="dm-empty">Tidak ada data yang cocok.</div></td></tr></tbody></table></div><div class="dm-table-footer"><span>Menampilkan <strong>{{ filteredRows.length }}</strong> dari <strong>{{ rows.length }}</strong> data</span><div><button disabled>‹</button><button class="current">1</button><button disabled>›</button></div></div></div>

    <div class="dm-demo-note"><span><AlertCircle :size="15"/></span><p><strong>Mode demonstrasi frontend.</strong> Perubahan, tambah, hapus, status, dan data yang ditampilkan masih bersifat lokal sementara. Belum tersimpan ke database dan belum terhubung ke API backend.</p></div>

    <Transition name="dm-fade"><div v-if="modal" class="dm-modal-backdrop" @click.self="modal = false"><section class="dm-modal"><header><div><span class="dm-modal-kicker">SIMTARU · DATA MANAGEMENT</span><h2>{{ editingId ? 'Edit' : 'Tambah' }} {{ config.title }}</h2><p>Lengkapi informasi di bawah ini.</p></div><button class="dm-close" @click="modal = false"><X :size="19"/></button></header><form @submit.prevent="saveRecord"><div class="dm-form-grid"><label v-for="field in config.fields" :key="field.key" class="dm-form-field" :class="{ 'field-full': field.type === 'textarea' }"><span>{{ field.label }} <i v-if="field.required">*</i></span><select v-if="field.type === 'select'" v-model="form[field.key]"><option value="" disabled>Pilih {{ field.label.toLowerCase() }}</option><option v-for="option in field.options" :key="option">{{ option }}</option></select><textarea v-else-if="field.type === 'textarea'" v-model="form[field.key]" rows="3" :placeholder="field.placeholder"></textarea><input v-else v-model="form[field.key]" :placeholder="field.placeholder"/></label><label v-if="isSpatial || isDocument" class="dm-upload-field field-full"><input type="file" @change="selectedFile = $event.target.files?.[0]?.name || ''"/><span class="dm-upload-icon"><FileUp :size="20"/></span><strong>{{ selectedFile || (isSpatial ? 'Pilih file geospasial' : 'Pilih file dokumen') }}</strong><small>{{ isSpatial ? 'GeoJSON, SHP, KML, GeoTIFF (simulasi pilihan file)' : 'PDF, DOCX, XLSX (simulasi pilihan file)' }}</small></label></div><footer><button type="button" class="dm-cancel-btn" @click="modal = false">Batal</button><button type="submit" class="dm-primary-btn"><Check :size="16"/> {{ editingId ? 'Simpan Perubahan' : 'Simpan Data' }}</button></footer></form></section></div></Transition>

    <Transition name="dm-fade"><div v-if="detail" class="dm-modal-backdrop" @click.self="detail = null"><section class="dm-modal dm-detail-modal"><header><div><span class="dm-modal-kicker">DETAIL INFORMASI</span><h2>{{ detail.title || detail.name || detail.subject }}</h2><p>Pratinjau data pada mode frontend.</p></div><button class="dm-close" @click="detail = null"><X :size="19"/></button></header><div class="dm-detail-content"><div v-for="(value, name) in detail" :key="name" class="dm-detail-item"><small>{{ name }}</small><strong>{{ value || '—' }}</strong></div></div><footer><button class="dm-cancel-btn" @click="detail = null">Tutup</button><button class="dm-primary-btn" @click="editDetail"><Pencil :size="15"/> Edit Data</button></footer></section></div></Transition>
    <Transition name="dm-fade"><div v-if="confirmDelete" class="dm-modal-backdrop" @click.self="confirmDelete = null"><section class="dm-confirm-modal"><span class="dm-confirm-icon"><Trash2 :size="22"/></span><h2>Hapus data ini?</h2><p>Data <strong>{{ confirmDelete.title || confirmDelete.name || confirmDelete.subject }}</strong> akan dihapus dari daftar simulasi.</p><div><button class="dm-cancel-btn" @click="confirmDelete = null">Batal</button><button class="dm-danger-btn" @click="removeRecord"><Trash2 :size="15"/> Hapus</button></div></section></div></Transition>
    <Transition name="dm-toast"><div v-if="toast" class="dm-toast"><CheckCircle2 :size="17"/> {{ toast }}</div></Transition>
  </section>
</template>
