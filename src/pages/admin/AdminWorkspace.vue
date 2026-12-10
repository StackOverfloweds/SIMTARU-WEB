<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Plus, Search, Pencil, Trash2, Download, ShieldCheck, Users, MapPinned, FileBarChart, Activity, Settings2, Check, X, Filter, ChevronDown, Save, RotateCcw, RefreshCw } from 'lucide-vue-next'
import { simtaruApi } from '../../services/simtaru'
import { unwrap, apiMessage } from '../../services/api'

const route = useRoute()
const kind = computed(() => route.meta.workspace)
const query = ref('')
const showForm = ref(false)
const notice = ref('')
const form = ref({ name: '', parent: '', email: '', role: 'Operator Data', description: '', code: '', level: 'Kecamatan' })
const regions = ref([])
const users = ref([])
const audit = ref([])
const integrationLogs = ref([])
const auditType = ref('activity')
const auditLoading = ref(false)
const auditError = ref('')
const auditPage = ref(1)
const auditLastPage = ref(1)
const auditTotal = ref(0)
const settings = ref([])
const roles = []
const filteredRegions = computed(() => regions.value.filter(x => `${x.name} ${x.code} ${x.level} ${x.parent}`.toLowerCase().includes(query.value.toLowerCase())))
const filteredUsers = computed(() => users.value.filter(x => `${x.name} ${x.email} ${x.role}`.toLowerCase().includes(query.value.toLowerCase())))
const filteredAudit = computed(() => audit.value.filter(x => `${x.actor} ${x.action} ${x.module} ${x.description} ${x.ip}`.toLowerCase().includes(query.value.toLowerCase())))
const filteredIntegrationLogs = computed(() => integrationLogs.value.filter(x => `${x.integration} ${x.direction} ${x.endpoint} ${x.status} ${x.error}`.toLowerCase().includes(query.value.toLowerCase())))
const currentAuditRows = computed(() => auditType.value === 'activity' ? filteredAudit.value : filteredIntegrationLogs.value)
const auditTitle = computed(() => auditType.value === 'activity' ? 'Riwayat Aktivitas Sistem' : 'Log Integrasi Sistem')
const auditSubtitle = computed(() => auditType.value === 'activity' ? 'Aktivitas pengguna dan perubahan data yang dicatat oleh aplikasi.' : 'Catatan komunikasi integrasi, status respons, dan pesan kesalahan.')
const stats = computed(() => [])

function formatAuditDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}
async function loadAuditLogs(page = 1) {
  if (kind.value !== 'audit') return
  auditLoading.value = true
  auditError.value = ''
  try {
    const params = { page, per_page: 25, search: query.value || undefined }
    const response = auditType.value === 'activity'
      ? await simtaruApi.activityLogs.list(params)
      : await simtaruApi.activityLogs.integrations(params)
    const result = unwrap(response) || {}
    const rows = Array.isArray(result.data) ? result.data : Array.isArray(result) ? result : []
    if (auditType.value === 'activity') {
      audit.value = rows.map(item => ({
        id: item.id, time: formatAuditDate(item.created_at),
        actor: item.user?.profile?.full_name || item.user?.username || item.user?.email || 'Sistem / tidak diketahui',
        action: item.action || '—', module: item.module || '—',
        description: item.description || '—', ip: item.ip_address || '—',
        target: item.subject_type ? `${String(item.subject_type).split('\\').pop()}${item.subject_id ? ` #${item.subject_id}` : ''}` : '—',
        properties: item.properties || null,
      }))
    } else {
      integrationLogs.value = rows.map(item => ({
        id: item.id, time: formatAuditDate(item.created_at), integration: item.integration_name || '—',
        direction: item.direction || '—', endpoint: item.endpoint || '—', status: item.status || '—',
        responseCode: item.response_code ?? '—', requestId: item.request_id || '—', error: item.error_message || '—',
      }))
    }
    auditPage.value = result.current_page || page
    auditLastPage.value = result.last_page || 1
    auditTotal.value = result.total ?? rows.length
  } catch (error) {
    auditError.value = apiMessage(error, 'Gagal mengambil data log.')
    audit.value = []
    integrationLogs.value = []
  } finally {
    auditLoading.value = false
  }
}
function changeAuditType(type) {
  auditType.value = type
  auditPage.value = 1
  loadAuditLogs(1)
}
function exportAuditCsv() {
  const rows = auditType.value === 'activity'
    ? [['Waktu', 'Pengguna', 'Aksi', 'Modul', 'Deskripsi', 'Target', 'IP'], ...audit.value.map(x => [x.time, x.actor, x.action, x.module, x.description, x.target, x.ip])]
    : [['Waktu', 'Integrasi', 'Arah', 'Endpoint', 'Status', 'HTTP', 'Request ID', 'Error'], ...integrationLogs.value.map(x => [x.time, x.integration, x.direction, x.endpoint, x.status, x.responseCode, x.requestId, x.error])]
  const csv = rows.map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `simtaru-${auditType.value}-logs.csv`
  link.click()
  URL.revokeObjectURL(url)
}
onMounted(() => loadAuditLogs())
watch(query, () => { if (kind.value === 'audit') loadAuditLogs(1) })
watch(kind, (value) => { if (value === 'audit') loadAuditLogs(1) })
function openCreate(){ notice.value='Endpoint backend untuk modul ini belum tersedia pada routes/api.php.'; setTimeout(()=>notice.value='',3500) }
function saveRecord(){ notice.value='Penyimpanan belum tersedia karena endpoint backend untuk modul ini belum tersedia.'; showForm.value=false; setTimeout(()=>notice.value='',3500) }
function removeRecord(){ notice.value='Endpoint backend untuk menghapus data modul ini belum tersedia.'; setTimeout(()=>notice.value='',3500) }
function toggleUser(){ notice.value='Endpoint perubahan status pengguna belum tersedia pada routes/api.php.'; setTimeout(()=>notice.value='',3500) }
function saveSettings(){ notice.value='Endpoint pengaturan sistem belum tersedia pada routes/api.php.'; setTimeout(()=>notice.value='',3500) }
function exportCsv(){
  let rows=[]
  if(kind.value==='regions') rows=[['Nama Wilayah','Kode','Tingkat','Induk','Status'],...regions.value.map(x=>[x.name,x.code,x.level,x.parent,x.status])]
  else if(kind.value==='users') rows=[['Nama','Email','Role','Unit','Status'],...users.value.map(x=>[x.name,x.email,x.role,x.unit,x.status])]
  else rows=[['Waktu','Pengguna','Aksi','Modul','Target','Status'],...audit.value.map(x=>[x.time,x.actor,x.action,x.module,x.target,x.status])]
  const csv=rows.map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n')
  const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download=`simtaru-${kind.value}-demo.csv`;a.click();URL.revokeObjectURL(url)
}
</script>

<template>
  <section class="workspace-page">
    <div v-if="['regions','reports','settings'].includes(kind)" class="workspace-info">
      <Activity :size="17"/>
      <div><strong>Endpoint backend belum tersedia</strong><p>Halaman ini tidak menampilkan data contoh. routes/api.php yang diberikan belum menyediakan endpoint untuk {{ kind === 'regions' ? 'Wilayah Administrasi' : kind === 'reports' ? 'Laporan' : 'Pengaturan Sistem' }}. Fitur akan diaktifkan setelah route dan kontrak respons backend tersedia.</p></div>
    </div>
    <div v-if="stats.length" class="workspace-stats"><article v-for="item in stats" :key="item.label" class="workspace-stat"><span>{{ item.label }}</span><strong>{{ item.value }}</strong></article></div>
    <div class="workspace-toolbar">
      <div class="workspace-search"><Search :size="16"/><input v-model="query" :placeholder="kind==='regions'?'Cari nama atau kode wilayah...':kind==='users'?'Cari nama, email, atau role...':'Cari aktivitas, pengguna, atau modul...'"/></div>
      <div class="workspace-actions"><button v-if="['regions','users'].includes(kind)" class="workspace-primary" @click="openCreate"><Plus :size="15"/> Tambah {{ kind==='regions'?'Wilayah':'Pengguna' }}</button><button v-if="['regions','users'].includes(kind)" class="workspace-secondary" @click="exportCsv"><Download :size="15"/> Ekspor CSV</button></div>
    </div>

    <template v-if="kind==='regions'">
      <div class="workspace-panel"><div class="workspace-panel-head"><div><h3>Hierarki Wilayah Administrasi</h3><p>Struktur contoh wilayah Kabupaten Kutai Barat. Kode dan daftar kampung perlu diverifikasi dengan data resmi.</p></div><span class="workspace-chip">4 tingkat wilayah</span></div>
        <div class="workspace-table-wrap"><table class="workspace-table"><thead><tr><th>Nama wilayah</th><th>Kode wilayah</th><th>Tingkat</th><th>Wilayah induk</th><th>Status</th><th></th></tr></thead><tbody><tr v-for="row in filteredRegions" :key="row.id"><td><strong>{{ row.name }}</strong></td><td class="mono">{{ row.code }}</td><td>{{ row.level }}</td><td>{{ row.parent }}</td><td><span class="workspace-status status-active">{{ row.status }}</span></td><td><button class="workspace-icon-button" title="Hapus data simulasi" @click="removeRecord(row.id)"><Trash2 :size="15"/></button></td></tr></tbody></table></div>
      </div>
      <div class="workspace-info"><MapPinned :size="17"/><div><strong>Catatan struktur wilayah</strong><p>Struktur yang disiapkan: Provinsi → Kabupaten/Kota → Kecamatan → Kampung/Kelurahan. Data di halaman ini hanya contoh antarmuka, bukan master wilayah resmi.</p></div></div>
    </template>

    <template v-else-if="kind==='users'">
      <div class="workspace-panel"><div class="workspace-panel-head"><div><h3>Daftar Pengguna</h3><p>Kelola akun, penetapan role, dan status akses pengguna.</p></div><span class="workspace-chip">{{ filteredUsers.length }} pengguna</span></div><div class="workspace-table-wrap"><table class="workspace-table"><thead><tr><th>Pengguna</th><th>Role</th><th>Unit kerja</th><th>Terakhir aktif</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr v-for="user in filteredUsers" :key="user.id"><td><div class="workspace-person"><span>{{ user.name.split(' ').map(x=>x[0]).slice(0,2).join('') }}</span><div><strong>{{ user.name }}</strong><small>{{ user.email }}</small></div></div></td><td><span class="workspace-role">{{ user.role }}</span></td><td>{{ user.unit }}</td><td>{{ user.last }}</td><td><span class="workspace-status" :class="user.status==='Aktif'?'status-active':'status-muted'">{{ user.status }}</span></td><td><button class="workspace-text-action" @click="toggleUser(user)">{{ user.status==='Aktif'?'Nonaktifkan':'Aktifkan' }}</button><button class="workspace-icon-button" @click="removeRecord(user.id)" title="Hapus dari simulasi"><Trash2 :size="14"/></button></td></tr></tbody></table></div></div>
      <div class="workspace-panel"><div class="workspace-panel-head"><div><h3>Role & Hak Akses</h3><p>Contoh pembagian peran untuk pengelolaan SIMTARU.</p></div><ShieldCheck :size="19"/></div><div class="workspace-role-grid"><article v-for="role in roles" :key="role.name" class="workspace-role-card"><div><strong>{{ role.name }}</strong><span>{{ role.users }} pengguna</span></div><p>{{ role.description }}</p><small>{{ role.permissions }}</small></article></div></div>
      <div class="workspace-info"><ShieldCheck :size="17"/><div><strong>Rancangan hak akses</strong><p>Role dan permission ditampilkan sebagai rancangan UI. Matriks permission per modul dan aksi (view, create, update, delete, publish, verify) dapat disesuaikan sebelum integrasi.</p></div></div>
    </template>

    <template v-else-if="kind==='reports'">
      <div class="workspace-report-grid"><article><span><MapPinned :size="18"/></span><small>Data spasial</small><strong>1.284</strong><em>Data contoh</em></article><article><span><FileBarChart :size="18"/></span><small>Dokumen</small><strong>356</strong><em>Data contoh</em></article><article><span><Users :size="18"/></span><small>Pengguna aktif</small><strong>48</strong><em>Data contoh</em></article><article><span><Activity :size="18"/></span><small>Aktivitas bulan ini</small><strong>248</strong><em>Data contoh</em></article></div>
      <div class="workspace-panel"><div class="workspace-panel-head"><div><h3>Pusat Laporan</h3><p>Pilih jenis laporan dan periode untuk menyiapkan rekap.</p></div><span class="workspace-chip">Pratinjau</span></div><div class="workspace-report-list"><div><div><strong>Rekapitulasi Data Spasial</strong><small>Dataset, layer, status publikasi, dan jumlah fitur</small></div><button @click="notice='Laporan data spasial disiapkan dalam mode demo.'">Buat laporan <Download :size="14"/></button></div><div><div><strong>Rekapitulasi Dokumen Tata Ruang</strong><small>Jumlah dokumen berdasarkan kategori dan status</small></div><button @click="notice='Laporan dokumen disiapkan dalam mode demo.'">Buat laporan <Download :size="14"/></button></div><div><div><strong>Rekapitulasi Pengaduan Masyarakat</strong><small>Jumlah pengaduan berdasarkan status dan periode</small></div><button @click="notice='Laporan pengaduan disiapkan dalam mode demo.'">Buat laporan <Download :size="14"/></button></div><div><div><strong>Rekapitulasi Aktivitas Pengguna</strong><small>Aktivitas admin berdasarkan pengguna dan modul</small></div><button @click="notice='Laporan aktivitas disiapkan dalam mode demo.'">Buat laporan <Download :size="14"/></button></div></div></div>
      <div class="workspace-info"><FileBarChart :size="17"/><div><strong>Catatan laporan</strong><p>Angka dan keluaran laporan di atas merupakan contoh tampilan. Format laporan final perlu mengikuti kebutuhan instansi dan sumber data yang tersedia di backend.</p></div></div>
    </template>

    <template v-else-if="kind==='audit'">
      <div class="workspace-audit-tabs">
        <button :class="{ active: auditType === 'activity' }" @click="changeAuditType('activity')"> <Activity :size="15"/> Aktivitas Pengguna</button>
        <button :class="{ active: auditType === 'integration' }" @click="changeAuditType('integration')"> <Activity :size="15"/> Integrasi Sistem</button>
        <span>{{ auditTotal.toLocaleString('id-ID') }} catatan</span>
        <button class="workspace-secondary" :disabled="auditLoading" @click="loadAuditLogs(auditPage)"><RefreshCw :size="14"/> Muat ulang</button>
        <button class="workspace-secondary" @click="exportAuditCsv"><Download :size="14"/> Ekspor CSV</button>
      </div>
      <div v-if="auditError" class="workspace-info workspace-error"><Activity :size="17"/><div><strong>Gagal memuat log</strong><p>{{ auditError }}</p></div></div>
      <div class="workspace-panel"><div class="workspace-panel-head"><div><h3>{{ auditTitle }}</h3><p>{{ auditSubtitle }}</p></div><span class="workspace-chip">{{ auditTotal.toLocaleString('id-ID') }} catatan</span></div>
        <div v-if="auditLoading" class="workspace-empty">Memuat catatan log...</div>
        <div v-else-if="!currentAuditRows.length" class="workspace-empty">Belum ada catatan log untuk ditampilkan.</div>
        <div v-else-if="auditType === 'activity'" class="workspace-table-wrap"><table class="workspace-table"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Modul</th><th>Deskripsi</th><th>Target</th><th>IP Address</th></tr></thead><tbody><tr v-for="item in currentAuditRows" :key="item.id"><td class="mono">{{ item.time }}</td><td><strong>{{ item.actor }}</strong></td><td><span class="workspace-role">{{ item.action }}</span></td><td>{{ item.module }}</td><td class="workspace-description">{{ item.description }}</td><td>{{ item.target }}</td><td class="mono">{{ item.ip }}</td></tr></tbody></table></div>
        <div v-else class="workspace-table-wrap"><table class="workspace-table"><thead><tr><th>Waktu</th><th>Integrasi</th><th>Arah</th><th>Endpoint</th><th>Status</th><th>HTTP</th><th>Request ID</th><th>Pesan error</th></tr></thead><tbody><tr v-for="item in currentAuditRows" :key="item.id"><td class="mono">{{ item.time }}</td><td><strong>{{ item.integration }}</strong></td><td>{{ item.direction }}</td><td class="workspace-description">{{ item.endpoint }}</td><td><span class="workspace-status" :class="['success','succeeded','ok'].includes(String(item.status).toLowerCase()) ? 'status-active' : 'status-danger'">{{ item.status }}</span></td><td>{{ item.responseCode }}</td><td class="mono">{{ item.requestId }}</td><td class="workspace-description">{{ item.error }}</td></tr></tbody></table></div>
        <div class="workspace-pagination"><span>Halaman {{ auditPage }} dari {{ auditLastPage }}</span><div><button class="workspace-secondary" :disabled="auditLoading || auditPage <= 1" @click="loadAuditLogs(auditPage - 1)">Sebelumnya</button><button class="workspace-secondary" :disabled="auditLoading || auditPage >= auditLastPage" @click="loadAuditLogs(auditPage + 1)">Berikutnya</button></div></div>
      </div>
      <div class="workspace-info"><ShieldCheck :size="17"/><div><strong>Audit trail terhubung ke database</strong><p>Data ditampilkan langsung dari tabel activity_logs dan integration_logs. Halaman ini hanya dapat diakses oleh Super Admin; endpoint backend juga memvalidasi role tersebut.</p></div></div>
    </template>

    <template v-else-if="kind==='settings'">
      <div v-for="group in [...new Set(settings.map(x=>x.group))]" :key="group" class="workspace-panel workspace-settings-panel"><div class="workspace-panel-head"><div><h3>{{ group }}</h3><p>Konfigurasi {{ group.toLowerCase() }} aplikasi SIMTARU.</p></div><Settings2 :size="19"/></div><div class="workspace-setting-list"><label v-for="item in settings.filter(x=>x.group===group)" :key="item.label" class="workspace-setting"><span><strong>{{ item.label }}</strong><small>{{ item.type==='toggle'?'Aktifkan atau nonaktifkan opsi ini.':'Nilai yang ditampilkan pada aplikasi.' }}</small></span><input v-if="item.type==='text'" v-model="item.value"/><button v-else class="workspace-toggle" :class="{on:item.value}" role="switch" :aria-checked="item.value" @click="item.value=!item.value"><i></i></button></label></div></div>
      <div class="workspace-save-row"><span>Perubahan tersimpan secara lokal pada sesi demo.</span><button class="workspace-primary" @click="saveSettings"><Save :size="15"/> Simpan pengaturan</button></div>
      <div class="workspace-info"><Settings2 :size="17"/><div><strong>Catatan konfigurasi</strong><p>Pengaturan ini masih simulasi. Opsi sensitif seperti pendaftaran publik, moderasi, dan notifikasi perlu memiliki validasi serta hak akses khusus saat backend disiapkan.</p></div></div>
    </template>

    <div v-if="showForm" class="workspace-modal-backdrop" @click.self="showForm=false"><form class="workspace-modal" @submit.prevent="saveRecord"><div class="workspace-modal-head"><div><h3>{{ kind==='regions'?'Tambah Wilayah':'Tambah Pengguna' }}</h3><p>Data hanya disimpan sementara di frontend.</p></div><button type="button" @click="showForm=false"><X :size="18"/></button></div><template v-if="kind==='regions'"><label>Nama wilayah<input v-model="form.name" required placeholder="Contoh: Kecamatan Linggang Bigung"/></label><label>Kode wilayah<input v-model="form.code" required placeholder="Masukkan kode wilayah"/></label><label>Tingkat wilayah<select v-model="form.level"><option>Provinsi</option><option>Kabupaten</option><option>Kecamatan</option><option>Kampung</option><option>Kelurahan</option></select></label><label>Wilayah induk<input v-model="form.parent" placeholder="Nama wilayah induk"/></label></template><template v-else><label>Nama lengkap<input v-model="form.name" required placeholder="Nama pengguna"/></label><label>Email<input v-model="form.email" type="email" required placeholder="nama@instansi.go.id"/></label><label>Role<select v-model="form.role"><option v-for="r in roles" :key="r.name">{{ r.name }}</option></select></label></template><div class="workspace-modal-actions"><button type="button" class="workspace-secondary" @click="showForm=false">Batal</button><button class="workspace-primary" type="submit"><Check :size="15"/> Simpan</button></div></form></div>
    <Transition name="workspace-toast"><div v-if="notice" class="workspace-toast"><Check :size="15"/> {{ notice }} <button @click="notice=''" aria-label="Tutup"><X :size="14"/></button></div></Transition>
    <p v-if="kind !== 'audit'" class="workspace-disclaimer">Mode demonstrasi frontend · Data pada modul ini bersifat contoh dan belum terhubung ke API backend.</p>
  </section>
</template>

<style scoped>
.workspace-page{display:grid;gap:18px;color:#344861}.workspace-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.workspace-stat{padding:16px 18px;border:1px solid #e8edf4;border-radius:11px;background:#fff}.workspace-stat span{display:block;color:#8796a9;font-size:10px;font-weight:700}.workspace-stat strong{display:block;margin-top:8px;color:#1e3b65;font-size:25px;font-weight:900}.workspace-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px}.workspace-search{display:flex;align-items:center;gap:9px;width:min(390px,100%);padding:11px 13px;border:1px solid #e4eaf2;border-radius:8px;background:#fff;color:#92a0b1}.workspace-search input{width:100%;border:0;outline:0;color:#40536c;font:inherit;font-size:11px}.workspace-actions{display:flex;gap:8px}.workspace-primary,.workspace-secondary{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 13px;border:1px solid #173e73;border-radius:7px;background:#173e73;color:#fff;font-size:10px;font-weight:800;cursor:pointer}.workspace-secondary{border-color:#e1e8f0;background:#fff;color:#526781}.workspace-panel{overflow:hidden;border:1px solid #e7ecf3;border-radius:11px;background:#fff;box-shadow:0 4px 16px #193b6007}.workspace-panel-head{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:17px 19px;border-bottom:1px solid #edf1f5;color:#8090a4}.workspace-panel-head h3{margin:0;color:#294568;font-size:13px;font-weight:900}.workspace-panel-head p{margin:5px 0 0;color:#8b9aad;font-size:10px;line-height:1.6}.workspace-chip{padding:6px 9px;border-radius:20px;background:#edf3fa;color:#45658d;font-size:9px;font-weight:800;white-space:nowrap}.workspace-table-wrap{overflow:auto}.workspace-table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}.workspace-table th{padding:12px 16px;background:#f8fafc;color:#8b99aa;font-size:8px;font-weight:900;letter-spacing:.7px;text-transform:uppercase}.workspace-table td{padding:14px 16px;border-top:1px solid #f0f3f7;color:#718198;font-size:10px}.workspace-table td strong{color:#3a506c;font-size:10px}.workspace-table .mono{font-family:ui-monospace,monospace;color:#647b97}.workspace-status{display:inline-flex;padding:5px 8px;border-radius:20px;font-size:8px;font-weight:900}.status-active{background:#eaf7f0;color:#31815a}.status-muted{background:#f0f2f5;color:#7f8b9b}.status-danger{background:#fff0ed;color:#c35f4e}.workspace-icon-button{display:inline-grid;width:27px;height:27px;place-items:center;border:0;border-radius:6px;background:transparent;color:#9aa7b6;cursor:pointer}.workspace-icon-button:hover{background:#fff0ed;color:#c35f4e}.workspace-info{display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border:1px solid #e5ebf3;border-radius:9px;background:#f7f9fc;color:#5c7594}.workspace-info>svg{flex:none;margin-top:2px}.workspace-info strong{color:#405a7a;font-size:10px}.workspace-info p{margin:4px 0 0;color:#8291a4;font-size:9px;line-height:1.7}.workspace-person{display:flex;align-items:center;gap:9px}.workspace-person>span{display:grid;width:30px;height:30px;place-items:center;border-radius:9px;background:#eaf0f8;color:#315781;font-size:9px;font-weight:900}.workspace-person small{display:block;margin-top:4px;color:#96a3b2;font-size:8px}.workspace-role{padding:5px 8px;border-radius:5px;background:#f0f4f9;color:#58708e;font-size:9px;font-weight:800}.workspace-text-action{margin-right:5px;border:0;background:none;color:#3f6b9b;font-size:9px;font-weight:800;cursor:pointer}.workspace-role-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:15px}.workspace-role-card{padding:13px;border:1px solid #edf1f5;border-radius:8px}.workspace-role-card>div{display:flex;align-items:center;justify-content:space-between;gap:8px}.workspace-role-card strong{color:#36516f;font-size:10px}.workspace-role-card span,.workspace-role-card small{color:#8b9bad;font-size:8px}.workspace-role-card p{margin:8px 0;color:#7d8da1;font-size:9px;line-height:1.6}.workspace-report-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.workspace-report-grid article{display:flex;flex-direction:column;align-items:flex-start;padding:16px;border:1px solid #e8edf4;border-radius:10px;background:#fff}.workspace-report-grid article>span{display:grid;width:33px;height:33px;place-items:center;border-radius:9px;background:#edf3fa;color:#3c6697}.workspace-report-grid small{margin-top:12px;color:#8a99aa;font-size:9px}.workspace-report-grid strong{margin-top:4px;color:#1e3b65;font-size:25px;font-weight:900}.workspace-report-grid em{margin-top:3px;color:#a0aaba;font-size:8px;font-style:normal}.workspace-report-list{padding:0 18px}.workspace-report-list>div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 0;border-bottom:1px solid #eff2f6}.workspace-report-list>div:last-child{border:0}.workspace-report-list strong{display:block;color:#405875;font-size:10px}.workspace-report-list small{display:block;margin-top:5px;color:#92a0b0;font-size:9px}.workspace-report-list button{display:inline-flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid #e4eaf1;border-radius:6px;background:#fff;color:#48698f;font-size:9px;font-weight:800;cursor:pointer;white-space:nowrap}.workspace-setting-list{padding:0 18px}.workspace-setting{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:15px 0;border-bottom:1px solid #eff2f6}.workspace-setting:last-child{border:0}.workspace-setting strong{display:block;color:#405875;font-size:10px}.workspace-setting small{display:block;margin-top:4px;color:#91a0b0;font-size:8px}.workspace-setting input{width:min(320px,48%);padding:9px 10px;border:1px solid #e3eaf1;border-radius:6px;outline:none;color:#53677f;font:inherit;font-size:10px}.workspace-toggle{position:relative;width:38px;height:21px;padding:0;border:0;border-radius:20px;background:#dce2e9;cursor:pointer;transition:.2s}.workspace-toggle i{position:absolute;top:3px;left:3px;width:15px;height:15px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0002;transition:.2s}.workspace-toggle.on{background:#2f6d9e}.workspace-toggle.on i{left:20px}.workspace-save-row{display:flex;align-items:center;justify-content:space-between;gap:12px}.workspace-save-row>span{color:#94a1b0;font-size:9px}.workspace-disclaimer{margin:0;color:#9aa6b4;font-size:8px;text-align:right}.workspace-modal-backdrop{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:20px;background:#14263c75;backdrop-filter:blur(4px)}.workspace-modal{display:grid;gap:13px;width:min(460px,100%);padding:22px;border-radius:13px;background:#fff;box-shadow:0 20px 70px #071a3033}.workspace-modal-head{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:4px}.workspace-modal-head h3{margin:0;color:#244366;font-size:16px;font-weight:900}.workspace-modal-head p{margin:5px 0 0;color:#8b99aa;font-size:9px}.workspace-modal-head button{border:0;background:none;color:#8795a5;cursor:pointer}.workspace-modal label{display:grid;gap:6px;color:#536983;font-size:9px;font-weight:800}.workspace-modal input,.workspace-modal select{width:100%;padding:10px;border:1px solid #e1e8f0;border-radius:7px;outline:none;color:#415872;font:inherit;font-size:10px}.workspace-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:7px}.workspace-toast{position:fixed;right:24px;bottom:24px;z-index:1100;display:flex;align-items:center;gap:9px;padding:12px 14px;border:1px solid #d8eadd;border-radius:8px;background:#f2faf4;color:#397b53;font-size:10px;font-weight:800;box-shadow:0 8px 30px #193b6018}.workspace-toast button{display:grid;place-items:center;margin-left:5px;border:0;background:none;color:inherit;cursor:pointer}.workspace-toast-enter-active,.workspace-toast-leave-active{transition:.2s}.workspace-toast-enter-from,.workspace-toast-leave-to{opacity:0;transform:translateY(8px)}@media(max-width:900px){.workspace-stats,.workspace-report-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.workspace-toolbar{align-items:stretch;flex-direction:column}.workspace-search{width:100%}.workspace-actions{justify-content:flex-end}}@media(max-width:600px){.workspace-stats,.workspace-report-grid,.workspace-role-grid{grid-template-columns:1fr 1fr}.workspace-panel-head{align-items:flex-start}.workspace-report-list>div{align-items:flex-start;flex-direction:column}.workspace-save-row{align-items:flex-start;flex-direction:column}.workspace-setting input{width:55%}}
.workspace-audit-tabs{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.workspace-audit-tabs>button:not(.workspace-secondary){display:inline-flex;align-items:center;gap:7px;padding:9px 12px;border:1px solid #e1e8f0;border-radius:7px;background:#fff;color:#61758e;font-size:9px;font-weight:800;cursor:pointer}.workspace-audit-tabs>button.active{border-color:#173e73;background:#edf3fa;color:#173e73}.workspace-audit-tabs>span{margin-left:auto;color:#8392a5;font-size:9px}.workspace-audit-tabs .workspace-secondary:disabled,.workspace-pagination button:disabled{opacity:.45;cursor:not-allowed}.workspace-empty{padding:36px 18px;text-align:center;color:#8b99aa;font-size:10px}.workspace-pagination{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 17px;border-top:1px solid #edf1f5;color:#8291a4;font-size:9px}.workspace-pagination>div{display:flex;gap:7px}.workspace-description{max-width:260px;overflow:hidden;text-overflow:ellipsis}.workspace-error{border-color:#f0d8d4;background:#fff8f6;color:#a94e42}@media(max-width:600px){.workspace-audit-tabs>span{margin-left:0}.workspace-pagination{align-items:flex-start;flex-direction:column}}
</style>
