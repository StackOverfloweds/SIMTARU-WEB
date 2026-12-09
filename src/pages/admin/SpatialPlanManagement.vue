<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  Search, Plus, Download, Eye, Pencil, Trash2, X, Check, MapPinned,
  FileText, Layers3, CalendarDays, Building2, Ruler, ShieldCheck,
  CircleAlert, Clock3, CheckCircle2, ChevronRight, ExternalLink,
  Map, SlidersHorizontal, Info, Save, UploadCloud, Link2,
} from 'lucide-vue-next'

const route = useRoute()
const isRdtr = computed(() => route.meta.planType === 'rdtr')
const config = computed(() => isRdtr.value ? {
  title: 'RDTR', full: 'Rencana Detail Tata Ruang', eyebrow: 'PENGELOLAAN RENCANA DETAIL',
  description: 'Kelola wilayah perencanaan, dokumen RDTR, struktur blok, zona, subzona, dan ketentuan pemanfaatan ruang.',
  stats: [
    { label: 'Wilayah Perencanaan', value: '3', icon: MapPinned, tone: 'blue', note: 'Area perencanaan' },
    { label: 'Zona & Subzona', value: '28', icon: Layers3, tone: 'green', note: 'Klasifikasi zonasi' },
    { label: 'Blok Perencanaan', value: '64', icon: Building2, tone: 'gold', note: 'Blok terdata' },
    { label: 'Perlu Review', value: '2', icon: Clock3, tone: 'red', note: 'Menunggu pemeriksaan' },
  ],
} : {
  title: 'RTRW', full: 'Rencana Tata Ruang Wilayah', eyebrow: 'PENGELOLAAN RENCANA KABUPATEN',
  description: 'Kelola dokumen RTRW Kabupaten Kutai Barat, struktur ruang, pola ruang, kawasan strategis, dan periode rencana.',
  stats: [
    { label: 'Dokumen RTRW', value: '1', icon: FileText, tone: 'blue', note: 'Dokumen induk' },
    { label: 'Struktur Ruang', value: '12', icon: MapPinned, tone: 'green', note: 'Objek rencana' },
    { label: 'Pola Ruang', value: '18', icon: Layers3, tone: 'gold', note: 'Klasifikasi ruang' },
    { label: 'Kawasan Strategis', value: '4', icon: ShieldCheck, tone: 'purple', note: 'Kawasan terdata' },
  ],
})

const tabs = computed(() => isRdtr.value
  ? ['Ringkasan', 'Wilayah Perencanaan', 'Zonasi', 'Ketentuan']
  : ['Ringkasan', 'Struktur Ruang', 'Pola Ruang', 'Kawasan Strategis'])
const activeTab = ref('Ringkasan')
const search = ref('')
const modal = ref(false)
const detail = ref(null)
const editingId = ref(null)
const deleteTarget = ref(null)
const toast = ref('')
const toastTimer = ref(null)
const form = reactive({ name: '', code: '', category: '', area: '', status: 'Draft', period: '', description: '', source: '' })

const rtrwRecords = ref([
  { id: 1, name: 'Pusat Kegiatan Wilayah Sendawar', code: 'PKW-01', category: 'Struktur Ruang', area: 'Sendawar', status: 'Published', period: '2021–2041', description: 'Pusat kegiatan wilayah dan pelayanan skala kabupaten.', source: 'Dataset struktur ruang RTRW', updated: '08 Des 2026' },
  { id: 2, name: 'Jaringan Jalan Kolektor Primer', code: 'JKP-02', category: 'Struktur Ruang', area: 'Kabupaten Kutai Barat', status: 'Published', period: '2021–2041', description: 'Rencana jaringan jalan kolektor primer.', source: 'Jaringan jalan RTRW', updated: '07 Des 2026' },
  { id: 3, name: 'Kawasan Hutan Lindung', code: 'KL-01', category: 'Pola Ruang', area: 'Barong Tongkok', status: 'Published', period: '2021–2041', description: 'Arahan peruntukan ruang untuk kawasan lindung.', source: 'Pola ruang RTRW', updated: '06 Des 2026' },
  { id: 4, name: 'Kawasan Strategis Kabupaten', code: 'KSK-01', category: 'Kawasan Strategis', area: 'Melak', status: 'Review', period: '2021–2041', description: 'Kawasan strategis dari sudut kepentingan pertumbuhan ekonomi.', source: 'Kawasan strategis RTRW', updated: '04 Des 2026' },
  { id: 5, name: 'Kawasan Permukiman Perkotaan', code: 'KP-05', category: 'Pola Ruang', area: 'Melak', status: 'Draft', period: '2021–2041', description: 'Arahan pola ruang kawasan permukiman perkotaan.', source: 'Pola ruang RTRW', updated: '02 Des 2026' },
])
const rdtrRecords = ref([
  { id: 1, name: 'WP Perkotaan Sendawar', code: 'WP-01', category: 'Wilayah Perencanaan', area: 'Sendawar', status: 'Published', period: '2024–2044', description: 'Wilayah perencanaan kawasan perkotaan Sendawar.', source: 'Dokumen RDTR WP Sendawar', updated: '08 Des 2026' },
  { id: 2, name: 'Zona Perumahan Kepadatan Sedang', code: 'R-2', category: 'Zona', area: 'Blok A–D', status: 'Published', period: '2024–2044', description: 'Zona perumahan dengan intensitas kepadatan sedang.', source: 'Layer zonasi RDTR', updated: '07 Des 2026' },
  { id: 3, name: 'Subzona Perdagangan dan Jasa', code: 'K-2', category: 'Subzona', area: 'Blok B-03', status: 'Review', period: '2024–2044', description: 'Subzona kegiatan perdagangan dan jasa skala lingkungan.', source: 'Layer zonasi RDTR', updated: '06 Des 2026' },
  { id: 4, name: 'Blok Perencanaan B-03', code: 'B-03', category: 'Blok', area: 'WP Sendawar', status: 'Published', period: '2024–2044', description: 'Unit blok perencanaan untuk pengaturan pemanfaatan ruang.', source: 'Peta blok RDTR', updated: '05 Des 2026' },
  { id: 5, name: 'Ketentuan Intensitas Pemanfaatan', code: 'KIP-04', category: 'Ketentuan', area: 'Zona R-2', status: 'Draft', period: '2024–2044', description: 'Ketentuan intensitas pemanfaatan ruang pada zona terkait.', source: 'Matriks ketentuan RDTR', updated: '03 Des 2026' },
])
const records = computed(() => isRdtr.value ? rdtrRecords.value : rtrwRecords.value)
const filtered = computed(() => records.value.filter((item) => {
  const q = search.value.toLowerCase()
  const tabMatch = activeTab.value === 'Ringkasan' || (isRdtr.value
    ? (activeTab.value === 'Wilayah Perencanaan' ? ['Wilayah Perencanaan'].includes(item.category) : activeTab.value === 'Zonasi' ? ['Zona', 'Subzona', 'Blok'].includes(item.category) : item.category === 'Ketentuan')
    : item.category === activeTab.value)
  return tabMatch && `${item.name} ${item.code} ${item.category} ${item.area}`.toLowerCase().includes(q)
}))
const counts = computed(() => ({
  total: records.value.length,
  published: records.value.filter(x => x.status === 'Published').length,
  review: records.value.filter(x => x.status === 'Review').length,
  draft: records.value.filter(x => x.status === 'Draft').length,
}))
const formTitle = computed(() => editingId.value ? 'Ubah data rencana' : (isRdtr.value ? 'Tambah data RDTR' : 'Tambah data RTRW'))
const categoryOptions = computed(() => isRdtr.value ? ['Wilayah Perencanaan', 'Zona', 'Subzona', 'Blok', 'Ketentuan'] : ['Struktur Ruang', 'Pola Ruang', 'Kawasan Strategis'])

watch(isRdtr, () => { activeTab.value = 'Ringkasan'; search.value = '' })
function notify(message) {
  toast.value = message
  if (toastTimer.value) clearTimeout(toastTimer.value)
  toastTimer.value = setTimeout(() => toast.value = '', 2800)
}
function resetForm() { Object.assign(form, { name: '', code: '', category: categoryOptions.value[0], area: '', status: 'Draft', period: isRdtr.value ? '2024–2044' : '2021–2041', description: '', source: '' }) }
function openCreate() { editingId.value = null; resetForm(); modal.value = true }
function openEdit(item) { editingId.value = item.id; Object.assign(form, item); modal.value = true }
function saveRecord() {
  if (!form.name.trim() || !form.code.trim() || !form.category) { notify('Lengkapi nama, kode, dan klasifikasi data.'); return }
  const list = records.value
  const payload = { ...form, updated: '09 Des 2026' }
  if (editingId.value) {
    const index = list.findIndex(x => x.id === editingId.value)
    if (index !== -1) list[index] = { ...list[index], ...payload }
    notify('Perubahan data berhasil disimpan (simulasi).')
  } else {
    list.unshift({ id: Math.max(0, ...list.map(x => x.id)) + 1, ...payload })
    notify('Data berhasil ditambahkan (simulasi).')
  }
  modal.value = false
}
function editDetail() { const item = detail.value; detail.value = null; openEdit(item) }
function removeRecord() {
  const list = records.value
  const index = list.findIndex(x => x.id === deleteTarget.value?.id)
  if (index !== -1) list.splice(index, 1)
  deleteTarget.value = null
  notify('Data dihapus dari daftar simulasi.')
}
function exportCsv() {
  const headers = ['Nama', 'Kode', 'Kategori', 'Wilayah', 'Periode', 'Status', 'Sumber']
  const rows = filtered.value.map(x => [x.name, x.code, x.category, x.area, x.period, x.status, x.source])
  const csv = [headers, ...rows].map(row => row.map(v => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }))
  const a = document.createElement('a'); a.href = url; a.download = `${isRdtr.value ? 'data-rdtr' : 'data-rtrw'}.csv`; a.click(); URL.revokeObjectURL(url)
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
        <div class="plan-intro-tags"><span><CheckCircle2 :size="13"/> Pengelolaan terstruktur</span><span><Layers3 :size="13"/> Terhubung ke Data Spasial (konsep)</span></div>
      </div>
      <div class="plan-intro-art"><div class="plan-art-ring plan-art-ring--outer"></div><div class="plan-art-ring plan-art-ring--inner"></div><MapPinned :size="54" stroke-width="1.2"/><span class="plan-art-label">{{ config.title }}</span></div>
    </div>

    <div class="plan-stat-grid">
      <article v-for="stat in config.stats" :key="stat.label" class="plan-stat-card">
        <div class="plan-stat-top"><span>{{ stat.label }}</span><span class="plan-stat-icon" :class="`tone-${stat.tone}`"><component :is="stat.icon" :size="17"/></span></div>
        <strong>{{ stat.value }}</strong><small>{{ stat.note }}</small>
      </article>
    </div>

    <div class="plan-document-panel">
      <div class="plan-section-heading"><div><span class="plan-section-kicker">DOKUMEN ACUAN</span><h3>Dokumen {{ config.title }}</h3><p>Informasi dokumen rencana yang menjadi referensi pengelolaan.</p></div><span class="plan-doc-status"><CheckCircle2 :size="13"/> Dokumen tersedia</span></div>
      <div class="plan-doc-card">
        <div class="plan-doc-icon"><FileText :size="24"/></div>
        <div class="plan-doc-copy"><strong>{{ isRdtr ? 'RDTR Kawasan Perkotaan Muara Lawa' : 'RTRW Kabupaten Kutai Barat' }}</strong><span>{{ isRdtr ? 'Dokumen rencana detail · Kawasan Perkotaan Muara Lawa' : 'Dokumen rencana tata ruang wilayah kabupaten' }}</span><small><CalendarDays :size="12"/> Periode {{ isRdtr ? '2024–2044' : '2021–2041' }} <i/> <span class="plan-doc-chip">Data contoh</span></small></div>
        <button class="plan-outline-btn" @click="notify('Pratinjau dokumen akan tersedia setelah integrasi file.')"><Eye :size="14"/> Pratinjau</button>
      </div>
      <p class="plan-data-note"><Info :size="13"/> Informasi dokumen pada tahap ini merupakan data contoh untuk desain. File resmi dan metadata akan dihubungkan kemudian.</p>
    </div>

    <div class="plan-data-panel">
      <div class="plan-section-heading plan-section-heading--table"><div><span class="plan-section-kicker">MASTER DATA {{ config.title }}</span><h3>{{ isRdtr ? 'Wilayah, zonasi & ketentuan' : 'Komponen rencana tata ruang' }}</h3><p>{{ isRdtr ? 'Kelola wilayah perencanaan, klasifikasi zonasi, blok, dan ketentuan.' : 'Kelola struktur ruang, pola ruang, dan kawasan strategis kabupaten.' }}</p></div><div class="plan-toolbar-actions"><button class="plan-outline-btn" @click="exportCsv"><Download :size="14"/> Ekspor</button><button class="plan-primary-btn" @click="openCreate"><Plus :size="15"/> Tambah Data</button></div></div>
      <div class="plan-tabs"><button v-for="tab in tabs" :key="tab" :class="{ active: activeTab === tab }" @click="activeTab = tab">{{ tab }}<span v-if="tab === 'Ringkasan'">{{ counts.total }}</span></button></div>
      <div class="plan-table-tools"><label class="plan-search"><Search :size="15"/><input v-model="search" placeholder="Cari nama, kode, kategori, atau wilayah..."/></label><span class="plan-result-count">{{ filtered.length }} data ditampilkan</span></div>
      <div class="plan-table-wrap">
        <table class="plan-table"><thead><tr><th>Nama / Kode</th><th>Klasifikasi</th><th>Wilayah / Area</th><th>Periode</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody><tr v-for="item in filtered" :key="item.id"><td><div class="plan-record-name"><span class="plan-record-icon"><Map :size="15"/></span><span><strong>{{ item.name }}</strong><small>{{ item.code }} · {{ item.source }}</small></span></div></td><td><span class="plan-category-chip">{{ item.category }}</span></td><td>{{ item.area }}</td><td>{{ item.period }}</td><td><span class="plan-status" :class="`status-${item.status.toLowerCase()}`"><i/>{{ item.status }}</span></td><td><div class="plan-row-actions"><button title="Lihat detail" @click="detail = item"><Eye :size="15"/></button><button title="Ubah" @click="openEdit(item)"><Pencil :size="15"/></button><button title="Hapus" @click="deleteTarget = item"><Trash2 :size="15"/></button></div></td></tr>
          <tr v-if="!filtered.length"><td colspan="6" class="plan-empty"><Search :size="22"/><strong>Data tidak ditemukan</strong><span>Coba ubah kata kunci atau kategori pencarian.</span></td></tr></tbody>
        </table>
      </div>
      <div class="plan-table-footer"><span>Menampilkan {{ filtered.length }} dari {{ records.length }} data contoh</span><span><ShieldCheck :size="13"/> Perubahan hanya tersimpan selama sesi ini</span></div>
    </div>

    <div class="plan-relation-card"><span class="plan-relation-icon"><Link2 :size="19"/></span><div><strong>Relasi dengan Data Spasial</strong><p>Komponen RTRW/RDTR nantinya akan mengacu pada dataset dan layer geospasial yang dikelola di Data Spasial. Satu dataset dapat digunakan oleh beberapa komponen rencana tanpa mengunggah ulang file.</p></div><button @click="$router.push('/admin/data-spasial')">Buka Data Spasial <ChevronRight :size="14"/></button></div>

    <Transition name="plan-toast"><div v-if="toast" class="plan-toast"><CheckCircle2 :size="16"/> {{ toast }}</div></Transition>

    <Transition name="plan-modal"><div v-if="modal" class="plan-modal-backdrop" @click.self="modal = false"><section class="plan-modal-card"><header><div><span class="plan-section-kicker">FORM PENGELOLAAN {{ config.title }}</span><h3>{{ formTitle }}</h3><p>Isi informasi dasar komponen rencana tata ruang.</p></div><button class="plan-modal-close" @click="modal = false"><X :size="18"/></button></header><form @submit.prevent="saveRecord"><div class="plan-form-grid"><label class="plan-field plan-field--wide"><span>Nama data <b>*</b></span><input v-model="form.name" required placeholder="Masukkan nama komponen rencana"/></label><label class="plan-field"><span>Kode / Identifikasi <b>*</b></span><input v-model="form.code" required placeholder="Contoh: Z-01"/></label><label class="plan-field"><span>Klasifikasi <b>*</b></span><select v-model="form.category" required><option value="" disabled>Pilih klasifikasi</option><option v-for="option in categoryOptions" :key="option">{{ option }}</option></select></label><label class="plan-field"><span>Wilayah / Area</span><input v-model="form.area" placeholder="Nama wilayah atau area"/></label><label class="plan-field"><span>Periode rencana</span><input v-model="form.period" placeholder="Contoh: 2024–2044"/></label><label class="plan-field"><span>Status</span><select v-model="form.status"><option>Draft</option><option>Review</option><option>Published</option></select></label><label class="plan-field"><span>Sumber dataset</span><input v-model="form.source" placeholder="Nama dataset atau sumber"/></label><label class="plan-field plan-field--wide"><span>Deskripsi</span><textarea v-model="form.description" rows="3" placeholder="Keterangan komponen rencana..."></textarea></label></div><div class="plan-form-note"><Info :size="14"/> Form ini masih simulasi frontend. Data belum dikirim atau disimpan ke backend.</div><footer><button type="button" class="plan-outline-btn" @click="modal = false">Batal</button><button type="submit" class="plan-primary-btn"><Save :size="14"/> Simpan Data</button></footer></form></section></div></Transition>

    <Transition name="plan-modal"><div v-if="detail" class="plan-modal-backdrop" @click.self="detail = null"><section class="plan-modal-card plan-detail-card"><header><div><span class="plan-section-kicker">DETAIL {{ config.title }}</span><h3>{{ detail.name }}</h3><p>{{ detail.code }} · {{ detail.category }}</p></div><button class="plan-modal-close" @click="detail = null"><X :size="18"/></button></header><div class="plan-detail-grid"><div><small>Wilayah / Area</small><strong>{{ detail.area }}</strong></div><div><small>Periode</small><strong>{{ detail.period }}</strong></div><div><small>Status</small><strong>{{ detail.status }}</strong></div><div><small>Pembaruan</small><strong>{{ detail.updated }}</strong></div><div class="wide"><small>Sumber dataset</small><strong>{{ detail.source || 'Belum ditentukan' }}</strong></div><div class="wide"><small>Deskripsi</small><p>{{ detail.description || 'Tidak ada deskripsi.' }}</p></div></div><footer><button class="plan-outline-btn" @click="detail = null">Tutup</button><button class="plan-primary-btn" @click="editDetail"><Pencil :size="14"/> Ubah Data</button></footer></section></div></Transition>

    <Transition name="plan-modal"><div v-if="deleteTarget" class="plan-modal-backdrop" @click.self="deleteTarget = null"><section class="plan-confirm-card"><span class="plan-confirm-icon"><CircleAlert :size="23"/></span><h3>Hapus data ini?</h3><p>Data <strong>{{ deleteTarget.name }}</strong> akan dihapus dari daftar simulasi.</p><footer><button class="plan-outline-btn" @click="deleteTarget = null">Batal</button><button class="plan-danger-btn" @click="removeRecord"><Trash2 :size="14"/> Hapus</button></footer></section></div></Transition>
  </section>
</template>
