<script setup>
import { computed, onMounted, ref } from 'vue'
import { Search, FileText, CalendarDays, Tag, Eye, FileCheck2, RefreshCw, Download, LoaderCircle, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { simtaruApi } from '../services/simtaru'
import { apiMessage } from '../services/api'

const query = ref('')
const category = ref('Semua')
const documents = ref([])
const selected = ref(null)
const loading = ref(false)
const error = ref('')
const downloadError = ref('')
const downloadingId = ref(null)
const currentPage = ref(1)
const lastPage = ref(1)
const totalDocuments = ref(0)
const categories = computed(() => ['Semua', ...new Set(documents.value.map(d => d.category?.name).filter(Boolean))])
const filtered = computed(() => documents.value.filter(d => {
  const categoryName = d.category?.name || 'Tanpa kategori'
  return (category.value === 'Semua' || categoryName === category.value) &&
    `${d.title || ''} ${d.description || ''} ${categoryName}`.toLowerCase().includes(query.value.toLowerCase())
}))
function dateLabel(value) { return value ? new Intl.DateTimeFormat('id-ID',{dateStyle:'long'}).format(new Date(value)) : '-' }
function fileSize(bytes) { if (!bytes) return 'Ukuran tidak tersedia'; return bytes > 1048576 ? `${(bytes/1048576).toFixed(1)} MB` : `${(bytes/1024).toFixed(0)} KB` }
function filenameFromDisposition(header, fallback = 'dokumen') {
  if (!header) return fallback
  const encoded = header.match(/filename\*=UTF-8''([^;]+)/i)
  if (encoded?.[1]) {
    try { return decodeURIComponent(encoded[1].replace(/"/g, '')) } catch {}
  }
  const plain = header.match(/filename="?([^";]+)"?/i)
  return plain?.[1] || fallback
}
async function downloadDocument(doc, versionId = null) {
  if (!doc?.id || downloadingId.value) return
  downloadError.value = ''
  downloadingId.value = `${doc.id}:${versionId || 'latest'}`
  try {
    const response = versionId
      ? await simtaruApi.documents.publicDownloadVersion(doc.id, versionId)
      : await simtaruApi.documents.publicDownload(doc.id)
    const blob = response.data instanceof Blob ? response.data : new Blob([response.data])
    const disposition = response.headers?.['content-disposition']
    const fallbackName = doc.latest_version?.original_name || doc.title || 'dokumen'
    const filename = filenameFromDisposition(disposition, fallbackName)
    const objectUrl = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(objectUrl)
  } catch (e) {
    let message = apiMessage(e, 'File dokumen gagal diunduh.')
    if (e?.response?.data instanceof Blob) {
      try {
        const payload = JSON.parse(await e.response.data.text())
        message = payload.message || message
      } catch {}
    }
    downloadError.value = message
  } finally {
    downloadingId.value = null
  }
}

async function loadDocuments(page = 1) {
  loading.value = true
  error.value = ''
  downloadError.value = ''
  try {
    const response = await simtaruApi.documents.publicList({ page, per_page: 100 })
    const payload = response?.data || {}
    documents.value = Array.isArray(payload.data) ? payload.data : []
    const meta = payload.meta || {}
    currentPage.value = meta.current_page || page
    lastPage.value = meta.last_page || 1
    totalDocuments.value = meta.total ?? documents.value.length
    if (selected.value && !documents.value.some(item => item.id === selected.value.id)) selected.value = null
  } catch (e) {
    documents.value = []
    error.value = apiMessage(e, 'Dokumen publik gagal dimuat.')
  } finally {
    loading.value = false
  }
}
function changePage(page) {
  if (page < 1 || page > lastPage.value || loading.value) return
  selected.value = null
  loadDocuments(page)
}
onMounted(() => loadDocuments(1))
</script>
<template>
<section class="pub-documents"><header class="pub-doc-hero"><div class="pub-doc-container"><span class="pub-doc-kicker"><FileText :size="14"/> PUSAT DOKUMEN RESMI</span><h1>Dokumen Tata Ruang</h1><p>Akses dokumen perencanaan, regulasi, peta rencana, dan informasi penataan ruang Kabupaten Kutai Barat.</p><div class="pub-doc-crumb">Beranda <span>/</span> Dokumen</div></div></header>
<div class="pub-doc-container pub-doc-body">
  <div class="pub-doc-intro"><div><span>REPOSITORI DOKUMEN PUBLIK</span><h2>Dokumen Resmi SIMTARU</h2><p>Dokumen yang dipublikasikan dan ditetapkan untuk akses publik dapat dibaca tanpa login.</p></div><div class="pub-doc-total"><FileCheck2 :size="19"/><strong>{{ totalDocuments }}</strong><small>dokumen</small></div></div>
    <div class="pub-doc-toolbar"><div class="pub-doc-search"><Search :size="17"/><input v-model="query" placeholder="Cari judul atau isi dokumen..."/></div><div class="pub-doc-categories"><button v-for="c in categories" :key="c" :class="{active:category===c}" @click="category=c">{{ c }}</button></div><button class="doc-refresh" @click="loadDocuments" :disabled="loading"><RefreshCw :size="14"/> Muat ulang</button></div>
    <p v-if="error" class="doc-error">{{ error }}</p>
    <p v-if="downloadError" class="doc-error">{{ downloadError }}</p>
    <div v-if="loading" class="pub-doc-empty">Memuat dokumen dari server...</div>
    <div v-else-if="!selected" class="pub-doc-grid"><article v-for="doc in filtered" :key="doc.id" class="pub-doc-card"><div class="pub-doc-file"><span><FileText :size="25"/></span><small>{{ fileSize(doc.latest_version?.file_size) }}</small></div><div class="pub-doc-card-content"><span class="pub-doc-tag"><Tag :size="11"/> {{ doc.category?.name || 'Tanpa kategori' }}</span><h3>{{ doc.title }}</h3><p>{{ doc.description || 'Tidak ada deskripsi dokumen.' }}</p><div class="pub-doc-meta"><span><CalendarDays :size="13"/> {{ dateLabel(doc.created_at) }}</span><span>{{ doc.versions_count || 0 }} versi</span></div><div class="pub-doc-card-actions"><button class="pub-doc-detail" @click="selected=doc"><Eye :size="14"/> Detail</button><button class="pub-doc-download" :disabled="!doc.latest_version?.id || downloadingId !== null" @click="downloadDocument(doc)"><LoaderCircle v-if="downloadingId===`${doc.id}:latest`" :size="14" class="spin"/><Download v-else :size="14"/> {{ downloadingId===`${doc.id}:latest` ? 'Mengunduh...' : 'Unduh' }}</button></div></div></article><div v-if="!filtered.length && !loading" class="pub-doc-empty">Belum ada dokumen yang tersedia atau sesuai pencarian.</div></div>
    <div v-else class="pub-doc-detail-panel"><button class="pub-doc-back" @click="selected=null">← Kembali ke daftar dokumen</button><div class="pub-doc-detail-icon"><FileText :size="30"/></div><span class="pub-doc-tag">{{ selected.category?.name || 'Tanpa kategori' }}</span><h2>{{ selected.title }}</h2><p>{{ selected.description || 'Tidak ada deskripsi.' }}</p><dl><div><dt>Dibuat</dt><dd>{{ dateLabel(selected.created_at) }}</dd></div><div><dt>Status</dt><dd>{{ selected.status }}</dd></div><div><dt>Visibilitas</dt><dd>{{ selected.visibility }}</dd></div><div><dt>Versi tersedia</dt><dd>{{ selected.versions_count || 0 }}</dd></div></dl><div class="pub-doc-placeholder"><FileText :size="22"/><strong>{{ selected.latest_version?.original_name || 'File dokumen belum tersedia' }}</strong><small v-if="selected.latest_version">Versi {{ selected.latest_version.version_number }} · {{ fileSize(selected.latest_version.file_size) }}</small><small v-else>Dokumen ini belum memiliki file yang dapat diunduh.</small><button class="pub-doc-download" :disabled="!selected.latest_version?.id || downloadingId !== null" @click="downloadDocument(selected)"><LoaderCircle v-if="downloadingId===`${selected.id}:latest`" :size="15" class="spin"/><Download v-else :size="15"/> {{ downloadingId===`${selected.id}:latest` ? 'Mengunduh...' : 'Unduh dokumen' }}</button></div></div>
  <div v-if="!selected && lastPage > 1" class="pub-doc-pagination">
    <button :disabled="currentPage <= 1 || loading" @click="changePage(currentPage - 1)"><ChevronLeft :size="15"/> Sebelumnya</button>
    <span>Halaman {{ currentPage }} dari {{ lastPage }}</span>
    <button :disabled="currentPage >= lastPage || loading" @click="changePage(currentPage + 1)">Berikutnya <ChevronRight :size="15"/></button>
  </div>
</div></section>
</template>
<style scoped>
.pub-documents{min-height:70vh;background:#f5f7fb;color:#294360}.pub-doc-container{width:min(1160px,calc(100% - 44px));margin:auto}.pub-doc-hero{padding:76px 0 58px;background:linear-gradient(115deg,var(--color-primary),#244d85);color:#fff}.pub-doc-kicker{display:inline-flex;align-items:center;gap:8px;color:#f7d66a;font-size:9px;font-weight:900;letter-spacing:1.5px}.pub-doc-hero h1{margin:14px 0 8px;color:#fff;font-size:clamp(30px,4vw,46px);font-weight:900;letter-spacing:-1px}.pub-doc-hero p{max-width:650px;color:#d2deed;font-size:13px;line-height:1.8}.pub-doc-crumb{margin-top:25px;color:#afc1d8;font-size:10px}.pub-doc-crumb span{padding:0 8px;color:var(--color-accent)}.pub-doc-body{padding:34px 0 65px}.pub-doc-intro{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:24px}.pub-doc-intro>div:first-child>span{color:#a68a3b;font-size:8px;font-weight:900;letter-spacing:1.4px}.pub-doc-intro h2{margin:7px 0;color:#244366;font-size:20px;font-weight:900}.pub-doc-intro p{margin:0;color:#8a99ab;font-size:10px}.pub-doc-total{display:grid;grid-template-columns:auto auto;align-items:center;column-gap:9px;padding:12px 15px;border:1px solid #e5ebf2;border-radius:9px;background:#fff;color:#456a96}.pub-doc-total svg{grid-row:span 2}.pub-doc-total strong{color:#244366;font-size:18px}.pub-doc-total small{color:#95a2b1;font-size:8px}.pub-doc-toolbar{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:20px}.pub-doc-search{display:flex;align-items:center;gap:9px;width:min(350px,100%);padding:11px 13px;border:1px solid #e3e9f1;border-radius:8px;background:#fff;color:#98a5b5}.pub-doc-search input{width:100%;border:0;outline:0;color:#40536c;font:inherit;font-size:10px}.pub-doc-categories{display:flex;flex-wrap:wrap;gap:6px}.pub-doc-categories button{padding:8px 11px;border:1px solid #e4eaf1;border-radius:20px;background:#fff;color:#7e8da0;font-size:8px;font-weight:800;cursor:pointer}.pub-doc-categories button.active{border-color:#244d85;background:#244d85;color:#fff}.pub-doc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.pub-doc-card{display:flex;min-height:235px;overflow:hidden;border:1px solid #e7ecf3;border-radius:11px;background:#fff;box-shadow:0 5px 18px #1b355508}.pub-doc-file{position:relative;display:flex;flex:none;width:88px;align-items:center;justify-content:center;background:linear-gradient(145deg,#eaf0f8,#dce6f2);color:#55769f}.pub-doc-file span{display:grid;width:44px;height:50px;place-items:center;border:1px solid #fff;border-radius:8px;background:#ffffff9c}.pub-doc-file b{position:absolute;bottom:33px;color:#b65b51;font-size:8px}.pub-doc-file small{position:absolute;bottom:17px;color:#8193a9;font-size:7px}.pub-doc-card-content{display:flex;flex:1;flex-direction:column;padding:15px}.pub-doc-tag{display:inline-flex;align-items:center;gap:5px;color:#a18437;font-size:8px;font-weight:900;letter-spacing:.5px;text-transform:uppercase}.pub-doc-card h3{margin:8px 0;color:#294666;font-size:12px;font-weight:900;line-height:1.5}.pub-doc-card p{margin:0;color:#8493a5;font-size:9px;line-height:1.7}.pub-doc-meta{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;margin-top:auto;padding-top:13px;color:#98a4b2;font-size:7px}.pub-doc-meta span{display:inline-flex;align-items:center;gap:4px}.pub-doc-card-actions{display:flex;gap:7px;margin-top:12px}.pub-doc-card-actions button{display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:8px 9px;border:1px solid #e4eaf1;border-radius:6px;background:#fff;color:#58718e;font-size:8px;font-weight:800;cursor:pointer}.pub-doc-card-actions .pub-doc-download,.pub-doc-placeholder .pub-doc-download{border:1px solid #244d85;background:#244d85;color:#fff}.pub-doc-card-actions button:disabled,.pub-doc-placeholder button:disabled{opacity:.55;cursor:not-allowed}.pub-doc-placeholder .pub-doc-download{display:inline-flex;align-items:center;gap:7px;margin-top:8px;padding:10px 15px;border-radius:7px;font-size:10px;font-weight:800;cursor:pointer}.spin{animation:doc-spin 1s linear infinite}@keyframes doc-spin{to{transform:rotate(360deg)}}.pub-doc-empty{grid-column:1/-1;padding:45px;text-align:center;color:#8c9aac;font-size:11px}.pub-doc-note{margin-top:22px;padding:12px 14px;border-radius:8px;background:#edf2f8;color:#8494a8;font-size:9px;line-height:1.7}.pub-doc-detail-panel{max-width:800px;margin:0 auto;padding:28px;border:1px solid #e7ecf3;border-radius:12px;background:#fff}.pub-doc-back{margin-bottom:20px;border:0;background:none;color:#315b91;font-size:10px;font-weight:800;cursor:pointer}.pub-doc-detail-icon{display:grid;width:54px;height:54px;margin-bottom:15px;place-items:center;border-radius:12px;background:#eaf0f8;color:#416995}.pub-doc-detail-panel h2{margin:9px 0;color:#244366;font-size:23px;font-weight:900}.pub-doc-detail-panel>p{color:#8291a4;font-size:11px;line-height:1.8}.pub-doc-detail-panel dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:22px 0}.pub-doc-detail-panel dl div{padding:12px;border:1px solid #edf1f5;border-radius:7px}.pub-doc-detail-panel dt{color:#93a0af;font-size:8px}.pub-doc-detail-panel dd{margin:5px 0 0;color:#405875;font-size:10px;font-weight:800}.pub-doc-placeholder{display:flex;flex-direction:column;align-items:center;gap:8px;padding:35px 15px;border:1px dashed #d8e1eb;border-radius:9px;background:#f9fbfd;color:#7d91a8;text-align:center}.pub-doc-placeholder strong{color:#536d8c;font-size:11px}.pub-doc-placeholder small{color:#95a2b1;font-size:9px}@media(max-width:900px){.pub-doc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.pub-doc-toolbar{align-items:flex-start;flex-direction:column}.pub-doc-search{width:100%}}@media(max-width:580px){.pub-doc-container{width:calc(100% - 30px)}.pub-doc-hero{padding:58px 0 42px}.pub-doc-grid{grid-template-columns:1fr}.pub-doc-intro{align-items:flex-start}.pub-doc-total{flex:none}.pub-doc-card{min-height:210px}}

.doc-refresh{display:inline-flex;align-items:center;gap:7px;padding:10px 15px;border:0;border-radius:7px;background:#eaf0f8;color:#315b91;font-size:10px;font-weight:800;text-decoration:none;cursor:pointer}.doc-error{color:#bf514c;font-size:10px}.pub-doc-pagination{display:flex;align-items:center;justify-content:center;gap:18px;margin-top:24px;color:#71839a;font-size:10px}.pub-doc-pagination button{display:inline-flex;align-items:center;gap:6px;padding:9px 12px;border:1px solid #dfe7f0;border-radius:7px;background:#fff;color:#315b91;font-size:9px;font-weight:800;cursor:pointer}.pub-doc-pagination button:disabled{opacity:.45;cursor:not-allowed}
</style>
