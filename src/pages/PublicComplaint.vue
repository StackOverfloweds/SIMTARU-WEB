<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MessageSquare, Send, RefreshCw, MapPin, FileUp, ShieldCheck, Search, LocateFixed, CheckCircle2, AlertCircle, X } from 'lucide-vue-next'
import { simtaruApi } from '../services/simtaru'
import { unwrap, apiMessage } from '../services/api'

const mode = ref('comment')
const comments = ref([])
const message = ref('')
const category = ref('Pelanggaran Tata Ruang')
const locationLabel = ref('')
const latitude = ref('')
const longitude = ref('')
const attachments = ref([])
const loading = ref(false)
const submitting = ref(false)
const notification = ref(null)
const locationStatus = ref('idle')
let notificationTimer = null
const submittedCredentials = ref(null)
const page = ref(1)
const lastPage = ref(1)
const trackingReference = ref('')
const trackingCode = ref('')
const trackingResult = ref(null)
const trackingLoading = ref(false)
const reportMapElement = ref(null)
let reportMap = null
let reportMarker = null

const isReport = computed(() => mode.value === 'report')
const categories = ['Pemanfaatan Ruang', 'Pelanggaran Tata Ruang', 'Infrastruktur', 'Informasi Tata Ruang', 'Lainnya']

function notify(type, message) {
  notification.value = { type, message }
  if (notificationTimer) clearTimeout(notificationTimer)
  notificationTimer = setTimeout(() => { notification.value = null }, 5000)
}
function closeNotification() {
  notification.value = null
  if (notificationTimer) clearTimeout(notificationTimer)
  notificationTimer = null
}
async function copyCredential(value, label) {
  try {
    await navigator.clipboard.writeText(String(value || ''))
    notify('success', `${label} berhasil disalin.`)
  } catch {
    notify('error', `Tidak dapat menyalin ${label.toLowerCase()}. Silakan salin secara manual.`)
  }
}

function statusLabel(value) {
  return ({ submitted: 'Diajukan', verified: 'Terverifikasi', in_progress: 'Sedang diproses', resolved: 'Selesai', rejected: 'Ditolak' })[value] || value || '—'
}
function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}
async function loadComments(targetPage = 1) {
  loading.value = true
  try {
    const response = await simtaruApi.complaints.publicList({ page: targetPage, per_page: 20 })
    const payload = unwrap(response)
    comments.value = payload?.data || payload?.items || []
    const meta = payload?.meta || response?.data?.meta || payload || {}
    page.value = meta.current_page || targetPage
    lastPage.value = meta.last_page || 1
  } catch (e) { notify('error', apiMessage(e, 'Komentar belum dapat dimuat.')) }
  finally { loading.value = false }
}
function resetComposer() {
  message.value = ''; locationLabel.value = ''; latitude.value = ''; longitude.value = ''
  category.value = 'Pelanggaran Tata Ruang'; attachments.value = []
  submittedCredentials.value = null
  locationStatus.value = 'idle'
}
async function postComment() {
  if (!message.value.trim()) return
  submitting.value = true
  try {
    await simtaruApi.complaints.publicSubmit(message.value.trim())
    resetComposer()
    notify('success', 'Komentar berhasil dikirim dan langsung ditampilkan.')
    await loadComments(1)
  } catch (e) { notify('error', apiMessage(e, 'Komentar gagal dikirim.')) }
  finally { submitting.value = false }
}
function onFilesChanged(event) {
  const files = Array.from(event.target.files || [])
  if (files.length > 5) { notify('error', 'Maksimal 5 lampiran.'); attachments.value = files.slice(0, 5); return }
  const tooLarge = files.find(file => file.size > 5 * 1024 * 1024)
  if (tooLarge) { notify('error', `Ukuran ${tooLarge.name} melebihi 5 MB.`); attachments.value = []; event.target.value = ''; return }
  attachments.value = files
}
function requestDeviceLocation() {
  if (!navigator.geolocation) {
    locationStatus.value = 'unavailable'
    notify('error', 'Browser ini tidak mendukung pengambilan lokasi perangkat.')
    return
  }
  locationStatus.value = 'locating'
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      latitude.value = coords.latitude.toFixed(7)
      longitude.value = coords.longitude.toFixed(7)
      locationStatus.value = 'device'
      notify('success', 'Lokasi perangkat berhasil ditemukan.')
    },
    (geoError) => {
      locationStatus.value = 'unavailable'
      const message = geoError.code === 1
        ? 'Izin lokasi ditolak. Izinkan akses lokasi browser atau pilih titik langsung pada peta.'
        : geoError.code === 2
          ? 'Lokasi perangkat tidak tersedia. Coba lagi atau pilih titik pada peta.'
          : 'Pengambilan lokasi terlalu lama. Coba lagi atau pilih titik pada peta.'
      notify('error', message)
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
  )
}
async function submitReport() {
  if (!message.value.trim() || !locationLabel.value.trim() || latitude.value === '' || longitude.value === '') return
  submitting.value = true
  try {
    const form = new FormData()
    form.append('message', message.value.trim())
    form.append('category', category.value)
    form.append('location_label', locationLabel.value.trim())
    form.append('latitude', latitude.value)
    form.append('longitude', longitude.value)
    attachments.value.forEach(file => form.append('attachments[]', file))
    const response = await simtaruApi.complaints.publicReport(form)
    submittedCredentials.value = unwrap(response)
    notify('success', 'Aduan berhasil dikirim. Simpan nomor referensi dan kode pelacakan yang ditampilkan.')
    resetComposerFieldsOnly()
  } catch (e) { notify('error', apiMessage(e, 'Aduan gagal dikirim.')) }
  finally { submitting.value = false }
}
function resetComposerFieldsOnly() {
  message.value = ''; locationLabel.value = ''; latitude.value = ''; longitude.value = ''; attachments.value = []; locationStatus.value = 'idle'
}
async function trackReport() {
  trackingLoading.value = true; trackingResult.value = null
  try {
    trackingResult.value = unwrap(await simtaruApi.complaints.track({
      reference_number: trackingReference.value.trim(),
      tracking_code: trackingCode.value.trim().toUpperCase(),
    }))
    notify('success', 'Status aduan berhasil ditemukan.')
  } catch (e) { notify('error', apiMessage(e, 'Aduan tidak ditemukan atau kode pelacakan salah.')) }
  finally { trackingLoading.value = false }
}
function initializeReportMap() {
  if (!reportMapElement.value || reportMap) return
  reportMap = L.map(reportMapElement.value).setView([-0.5, 115.0], 8)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(reportMap)
  reportMap.on('click', (event) => {
    latitude.value = event.latlng.lat.toFixed(7)
    longitude.value = event.latlng.lng.toFixed(7)
    locationStatus.value = 'map'
    notify('success', 'Titik lokasi aduan berhasil dipilih pada peta.')
  })
  if (latitude.value !== '' && longitude.value !== '') updateReportMarker()
  nextTick(() => reportMap?.invalidateSize())
}
function updateReportMarker() {
  if (!reportMap || latitude.value === '' || longitude.value === '') return
  const lat = Number(latitude.value), lng = Number(longitude.value)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return
  const point = [lat, lng]
  if (!reportMarker) reportMarker = L.marker(point).addTo(reportMap)
  else reportMarker.setLatLng(point)
  reportMap.setView(point, Math.max(reportMap.getZoom(), 14))
}
watch(mode, async (value) => {
  if (value === 'report') {
    await nextTick()
    initializeReportMap()
    if (latitude.value === '' || longitude.value === '') requestDeviceLocation()
  }
})
watch([latitude, longitude], () => updateReportMarker())
onMounted(() => loadComments())
onBeforeUnmount(() => {
  if (notificationTimer) clearTimeout(notificationTimer)
  if (reportMap) reportMap.remove()
  reportMap = null
  reportMarker = null
})
</script>

<template>
<section class="complaint-page">
  <Teleport to="body">
    <Transition name="complaint-toast">
      <div v-if="notification" class="complaint-toast" :class="`is-${notification.type}`" role="alert" aria-live="assertive">
        <CheckCircle2 v-if="notification.type === 'success'" :size="19"/>
        <AlertCircle v-else :size="19"/>
        <span>{{ notification.message }}</span>
        <button type="button" aria-label="Tutup notifikasi" @click="closeNotification"><X :size="16"/></button>
      </div>
    </Transition>
    <Transition name="complaint-modal">
      <div v-if="submittedCredentials" class="complaint-modal-backdrop" role="presentation" @click.self="submittedCredentials = null">
        <section class="complaint-success-modal" role="dialog" aria-modal="true" aria-labelledby="complaint-success-title">
          <button class="complaint-modal-close" type="button" aria-label="Tutup" @click="submittedCredentials = null"><X :size="18"/></button>
          <div class="complaint-success-icon"><CheckCircle2 :size="28"/></div>
          <span class="section-kicker">PENGADUAN BERHASIL DIKIRIM</span>
          <h2 id="complaint-success-title">Terima kasih atas laporan Anda</h2>
          <p>Aduan berhasil diterima. Simpan nomor referensi dan kode pelacakan berikut untuk memeriksa perkembangannya.</p>
          <div class="credential-row">
            <div><small>Nomor referensi</small><strong>{{ submittedCredentials.reference_number }}</strong></div>
            <button type="button" @click="copyCredential(submittedCredentials.reference_number, 'Nomor referensi')">Salin</button>
          </div>
          <div class="credential-row">
            <div><small>Kode pelacakan</small><strong>{{ submittedCredentials.tracking_code }}</strong></div>
            <button type="button" @click="copyCredential(submittedCredentials.tracking_code, 'Kode pelacakan')">Salin</button>
          </div>
          <div class="credential-warning"><ShieldCheck :size="16"/> Kode pelacakan hanya ditampilkan sekali. Simpan dengan aman dan jangan bagikan kepada orang lain.</div>
          <button class="complaint-modal-done" type="button" @click="submittedCredentials = null">Saya mengerti</button>
        </section>
      </div>
    </Transition>
  </Teleport>
  <div class="complaint-hero"><div class="complaint-container">
    <span class="complaint-kicker"><MessageSquare :size="14"/> PARTISIPASI MASYARAKAT</span>
    <h1>Pengaduan & Komentar</h1>
    <p>Sampaikan masukan, komentar, atau aduan terkait tata ruang Kabupaten Kutai Barat. Anda dapat berpartisipasi tanpa membuat akun.</p>
    <div class="complaint-hero-points"><span>Tanpa login</span><span>Nama pelapor tidak ditampilkan</span><span>Pesan diperiksa filter kata otomatis</span></div>
  </div></div>
  <div class="complaint-container complaint-content">
    <section class="comment-composer">
      <div class="composer-title">Apa yang ingin Anda sampaikan?</div>
      <div class="complaint-mode-switch">
        <button type="button" :class="{active: mode === 'comment'}" @click="mode = 'comment'; resetComposer()">Komentar publik</button>
        <button type="button" :class="{active: mode === 'report'}" @click="mode = 'report'; resetComposer()">Aduan tata ruang</button>
      </div>
      <form @submit.prevent="isReport ? submitReport() : postComment()">
        <label v-if="isReport" class="complaint-field"><span>Kategori aduan <b>*</b></span>
          <select v-model="category"><option v-for="item in categories" :key="item" :value="item">{{ item }}</option></select>
        </label>
        <label class="complaint-field"><span>{{ isReport ? 'Deskripsi kejadian' : 'Pesan' }} <b>*</b></span>
          <textarea v-model="message" rows="4" :maxlength="isReport ? 5000 : 3000" :placeholder="isReport ? 'Jelaskan kondisi atau kegiatan yang ingin dilaporkan...' : 'Tulis komentar, saran, atau pertanyaan Anda...'"></textarea>
        </label>
        <div v-if="isReport" class="report-location">
          <div class="report-section-title"><MapPin :size="16"/> Lokasi kejadian</div>
          <label class="complaint-field"><span>Alamat / keterangan lokasi <b>*</b></span><input v-model="locationLabel" maxlength="255" placeholder="Contoh: Kampung X, Kecamatan Y"/></label>
          <div ref="reportMapElement" class="report-map" aria-label="Pilih titik lokasi aduan pada peta"></div>
          <div class="location-status" :class="`status-${locationStatus}`">
            <span class="location-status-dot"></span>
            <span v-if="locationStatus === 'locating'">Sedang mengambil lokasi perangkat...</span>
            <span v-else-if="locationStatus === 'device'">Lokasi perangkat berhasil diperoleh.</span>
            <span v-else-if="locationStatus === 'map'">Titik lokasi dipilih melalui peta.</span>
            <span v-else-if="locationStatus === 'unavailable'">Lokasi perangkat belum tersedia. Anda dapat memilih titik pada peta.</span>
            <span v-else>Lokasi akan diambil otomatis saat Anda membuka formulir aduan.</span>
          </div>
          <button class="location-button" type="button" @click="requestDeviceLocation" :disabled="locationStatus === 'locating'">
            <LocateFixed :size="14"/> {{ locationStatus === 'locating' ? 'Mengambil lokasi...' : 'Ambil ulang lokasi perangkat' }}
          </button>
          <small class="field-hint">Browser akan meminta izin lokasi. Jika izin tidak tersedia, klik peta untuk menentukan titik kejadian secara manual.</small>
        </div>
        <label v-if="isReport" class="complaint-field"><span>Lampiran (opsional, maksimal 5 file)</span>
          <span class="upload-control"><FileUp :size="17"/><input type="file" multiple accept=".jpg,.jpeg,.png,.webp,.pdf" @change="onFilesChanged"/><strong>{{ attachments.length ? `${attachments.length} file dipilih` : 'Pilih foto atau PDF' }}</strong></span>
          <small class="field-hint">JPG, PNG, WEBP atau PDF. Maksimal 5 MB per file.</small>
        </label>
        <div v-if="attachments.length" class="attachment-names"><span v-for="file in attachments" :key="file.name">{{ file.name }}</span></div>
        <div class="composer-footer"><small>{{ message.length }}/{{ isReport ? 5000 : 3000 }} karakter · Jangan sertakan informasi pribadi.</small>
          <button type="submit" :disabled="!message.trim() || submitting || (isReport && (!locationLabel.trim() || latitude === '' || longitude === ''))"><Send :size="15"/> {{ submitting ? 'Mengirim...' : isReport ? 'Kirim Aduan' : 'Kirim Komentar' }}</button>
        </div>
      </form>
      <p class="comment-public-note"><ShieldCheck :size="13"/> {{ isReport ? 'Aduan mendapat nomor referensi dan kode pelacakan. Identitas pribadi tidak diminta.' : 'Komentar yang lolos complaint_word_filter langsung tampil di halaman publik.' }}</p>
    </section>
    <section class="tracking-panel">
      <div><span class="section-kicker">PELACAKAN ADUAN</span><h2>Periksa status aduan</h2><p>Masukkan nomor referensi dan kode pelacakan yang diperoleh saat mengirim aduan.</p></div>
      <form @submit.prevent="trackReport" class="tracking-form">
        <input v-model="trackingReference" required placeholder="Nomor referensi (ADU-...)"/>
        <input v-model="trackingCode" required maxlength="10" placeholder="Kode pelacakan"/>
        <button type="submit" :disabled="trackingLoading"><Search :size="14"/> {{ trackingLoading ? 'Memeriksa...' : 'Lacak' }}</button>
      </form>
      <div v-if="trackingResult" class="tracking-result">
        <strong>{{ trackingResult.reference_number }}</strong><span class="status-pill">{{ statusLabel(trackingResult.handling_status) }}</span>
        <p>{{ trackingResult.category }} · {{ trackingResult.location_label }}</p>
        <ol><li v-for="(item, index) in trackingResult.history || []" :key="index"><strong>{{ statusLabel(item.current_status) }}</strong><small>{{ formatDate(item.created_at) }} · {{ item.notes }}</small></li></ol>
      </div>
    </section>

    <section class="comments-section">
      <div class="comments-heading"><div><span>PARTISIPASI MASYARAKAT</span><h2>Komentar masyarakat</h2></div><button @click="loadComments(page)" :disabled="loading"><RefreshCw :size="14"/> Muat ulang</button></div>
      <div class="public-comment-list">
        <div v-if="loading && !comments.length" class="comments-state">Memuat komentar...</div>
        <div v-else-if="!comments.length" class="comments-state">Belum ada komentar. Jadilah yang pertama menyampaikan pendapat.</div>
        <article v-for="item in comments" :key="item.id" class="public-comment">
          <div class="comment-avatar">{{ (item.display_name || 'W').slice(0,1).toUpperCase() }}</div>
          <div class="comment-body"><header><strong>{{ item.display_name || 'Warga' }}</strong><time>{{ formatDate(item.created_at) }}</time></header><p>{{ item.message }}</p></div>
        </article>
      </div>
      <div v-if="lastPage > 1" class="comment-pagination"><button :disabled="page <= 1 || loading" @click="loadComments(page - 1)">Sebelumnya</button><span>Halaman {{ page }} dari {{ lastPage }}</span><button :disabled="page >= lastPage || loading" @click="loadComments(page + 1)">Berikutnya</button></div>
    </section>
  </div>
</section>
</template>

<style scoped/>
.complaint-page{min-height:75vh;background:#f5f7fb;color:#2d4260}.complaint-container{width:min(900px,calc(100% - 36px));margin:auto}.complaint-hero{padding:65px 0 50px;background:linear-gradient(115deg,var(--color-primary),#244d85);color:#fff}.complaint-kicker{display:inline-flex;align-items:center;gap:8px;color:#f7d66a;font-size:9px;font-weight:900;letter-spacing:1.5px}.complaint-hero h1{margin:12px 0 8px;color:#fff;font-size:clamp(30px,4vw,43px);font-weight:900}.complaint-hero p{max-width:650px;color:#d2deed;font-size:12px;line-height:1.8}.complaint-hero-points{display:flex;gap:18px;flex-wrap:wrap;margin-top:20px}.complaint-hero-points span{color:#e6edf7;font-size:9px}.complaint-content{padding:32px 0 65px}.comment-composer,.tracking-panel{padding:22px;border:1px solid #e6ebf2;border-radius:13px;background:#fff;box-shadow:0 12px 35px #18385c0a}.composer-title{margin-bottom:12px;color:#294666;font-size:13px;font-weight:900}.complaint-mode-switch{display:flex;gap:8px;margin-bottom:17px}.complaint-mode-switch button{padding:9px 13px;border:1px solid #dfe7f0;border-radius:7px;background:#fff;color:#65778e;font-size:10px;font-weight:800;cursor:pointer}.complaint-mode-switch button.active{border-color:#244d85;background:#edf3fa;color:#244d85}.complaint-field{display:grid;gap:7px;margin:12px 0;color:#64758d;font-size:10px;font-weight:850}.complaint-field b{color:#d65d54}.complaint-field input,.complaint-field select,.complaint-field textarea,.tracking-form input{box-sizing:border-box;width:100%;padding:11px 12px;border:1px solid #e3e9f0;border-radius:7px;outline:0;background:#fff;color:#40516a;font:inherit;font-size:11px;font-weight:500}.complaint-field textarea{resize:vertical;line-height:1.7}.complaint-field input:focus,.complaint-field select:focus,.complaint-field textarea:focus,.tracking-form input:focus{border-color:#9db4d1;box-shadow:0 0 0 3px #315b9110}.report-location{margin:17px 0;padding:15px;border:1px solid #e8edf3;border-radius:9px;background:#fafbfd}.report-section-title{display:flex;align-items:center;gap:7px;color:#315b91;font-size:11px;font-weight:900}.report-map{height:250px;margin-top:12px;border:1px solid #dce5ef;border-radius:8px;overflow:hidden}.coordinate-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.location-button,.upload-control{display:inline-flex;align-items:center;gap:7px;padding:9px 12px;border:1px solid #dce5ef;border-radius:7px;background:#f5f8fc;color:#315b91;font-size:10px;font-weight:800;cursor:pointer}.upload-control{width:fit-content}.upload-control input{display:none}.map-preview-link{display:inline-block;margin-top:8px;color:#315b91;font-size:10px;font-weight:800;text-decoration:none}.field-hint{color:#8a98aa;font-size:9px;line-height:1.6}.attachment-names{display:flex;gap:7px;flex-wrap:wrap}.attachment-names span{padding:5px 8px;border-radius:5px;background:#f0f4f9;color:#5e718a;font-size:9px}.composer-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px}.composer-footer small{color:#8a99ab;font-size:9px}.composer-footer button,.comments-heading button,.comment-pagination button,.tracking-form button{display:inline-flex;align-items:center;gap:6px;padding:9px 13px;border:0;border-radius:7px;background:#1d4779;color:#fff;font-size:10px;font-weight:800;cursor:pointer}.composer-footer button:disabled,.tracking-form button:disabled{opacity:.45;cursor:not-allowed}.comment-public-note{display:flex;align-items:center;gap:6px;margin:10px 0 0;color:#8795a7;font-size:9px;line-height:1.6}.comment-success{margin:12px 0;color:#27845a;font-size:10px}.comment-error{margin:12px 0;color:#c45b55;font-size:10px}.tracking-credentials{display:grid;gap:7px;margin:12px 0;padding:15px;border:1px solid #d8e8dd;border-radius:9px;background:#f1faf4;color:#276344;font-size:11px}.tracking-credentials small{color:#638372;font-size:9px;line-height:1.6}.tracking-panel{margin-top:25px}.section-kicker{color:#a18437;font-size:8px;font-weight:900;letter-spacing:1.2px}.tracking-panel h2{margin:5px 0;color:#244366;font-size:19px;font-weight:900}.tracking-panel p{color:#8795a7;font-size:10px;line-height:1.6}.tracking-form{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-top:12px}.tracking-result{margin-top:15px;padding:14px;border-radius:8px;background:#f5f8fc}.tracking-result>strong{color:#244366;font-size:12px}.status-pill{margin-left:8px;padding:4px 7px;border-radius:20px;background:#e3edf8;color:#315b91;font-size:9px}.tracking-result ol{display:grid;gap:10px;padding-left:20px}.tracking-result li small{display:block;color:#8593a5;font-size:9px}.comments-heading{display:flex;align-items:center;justify-content:space-between;margin:30px 0 14px}.comments-heading span{color:#a18437;font-size:8px;font-weight:900;letter-spacing:1.2px}.comments-heading h2{margin:5px 0;color:#244366;font-size:20px;font-weight:900}.comments-heading button{background:#eaf0f8;color:#315b91}.public-comment{display:flex;gap:12px;padding:17px 4px;border-bottom:1px solid #e8edf3}.comment-avatar{display:grid;flex:none;width:36px;height:36px;place-items:center;border-radius:50%;background:#eaf0f8;color:#315b91;font-size:13px;font-weight:900}.comment-body{flex:1;min-width:0}.comment-body header{display:flex;align-items:center;gap:10px}.comment-body strong{color:#294666;font-size:11px}.comment-body time{color:#9aa6b4;font-size:8px}.comment-body p{margin:7px 0 0;color:#61738a;font-size:11px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere}.comments-state{padding:30px;text-align:center;color:#8998aa;font-size:10px}.comment-pagination{display:flex;align-items:center;justify-content:center;gap:14px;padding:20px;color:#8190a2;font-size:9px}.comment-pagination button{background:#edf2f8;color:#315b91}.comment-pagination button:disabled{opacity:.45;cursor:not-allowed}@media(max-width:640px){.coordinate-grid,.tracking-form{grid-template-columns:1fr}.composer-footer{align-items:flex-start;flex-direction:column}.composer-footer button{width:100%;justify-content:center}}
.complaint-toast{position:fixed;z-index:10050;top:96px;right:24px;display:flex;align-items:flex-start;gap:11px;width:min(420px,calc(100vw - 32px));padding:15px 15px;border:1px solid #dce7f1;border-radius:12px;background:#fff;box-shadow:0 16px 45px rgba(18,42,73,.2);font-size:12px;line-height:1.6;color:#29435f}
.complaint-toast>svg{flex:none;margin-top:1px}
.complaint-toast span{flex:1}
.complaint-toast button{display:grid;flex:none;place-items:center;width:25px;height:25px;padding:0;border:0;border-radius:6px;background:#f1f4f8;color:#66778b;cursor:pointer}
.complaint-toast.is-success{border-left:4px solid #24965f}
.complaint-toast.is-success>svg{color:#24965f}
.complaint-toast.is-error{border-left:4px solid #d64f4f}
.complaint-toast.is-error>svg{color:#d64f4f}
.complaint-toast-enter-active,.complaint-toast-leave-active{transition:opacity .2s ease,transform .2s ease}
.complaint-toast-enter-from,.complaint-toast-leave-to{opacity:0;transform:translateY(-8px)}
.location-status{display:flex;align-items:center;gap:9px;margin-top:12px;padding:10px 12px;border:1px solid #e1e9f1;border-radius:8px;background:#f6f9fc;color:#65788f;font-size:10px;line-height:1.6}
.location-status-dot{width:8px;height:8px;flex:none;border-radius:50%;background:#9aa8b8}
.location-status.status-locating .location-status-dot{background:#d5a321;box-shadow:0 0 0 4px rgba(213,163,33,.13);animation:complaint-pulse 1.1s infinite}
.location-status.status-device .location-status-dot{background:#24965f}
.location-status.status-map .location-status-dot{background:#3978bd}
.location-status.status-unavailable .location-status-dot{background:#d64f4f}
.location-button:disabled{opacity:.55;cursor:wait}
@keyframes complaint-pulse{50%{box-shadow:0 0 0 7px rgba(213,163,33,0)}}
@media(max-width:640px){.complaint-toast{top:88px;right:16px}}


