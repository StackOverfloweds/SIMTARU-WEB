<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowUpRight, ArrowRight, MapPinned, Files, Users, Layers3, FileCheck2, Download, CalendarDays, MoreHorizontal, Activity, Clock3, CheckCircle2, AlertCircle, Database, Newspaper, ChevronRight, TrendingUp } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const loading = ref(false)
const error = ref('')
const counts = ref({ spatial: null, documents: null, users: null, news: null, complaints: null })
const activities = ref([])
const formatCount = (value) => Number.isFinite(Number(value)) && value !== null && value !== undefined ? Number(value).toLocaleString('id-ID') : '—'
const tasks = computed(() => [
  { label: 'Pengaduan masuk', value: String(counts.value.complaints ?? '—'), tone: 'gold', icon: AlertCircle, to: '/admin/pengaduan' },
  { label: 'Berita tersedia', value: String(counts.value.news ?? '—'), tone: 'blue', icon: Newspaper, to: '/admin/berita' },
  { label: 'Dokumen terdaftar', value: String(counts.value.documents ?? '—'), tone: 'green', icon: Files, to: '/admin/dokumen' },
])
const stats = computed(() => [
  { label: 'Total Data Spasial', value: formatCount(counts.value.spatial), note: 'dataset dari backend', icon: MapPinned, tone: 'blue', to: '/admin/data-spasial' },
  { label: 'Dokumen Terdaftar', value: formatCount(counts.value.documents), note: 'dokumen dari backend', icon: Files, tone: 'gold', to: '/admin/dokumen' },
  { label: 'Pengguna Terdaftar', value: auth.isSuperAdmin ? formatCount(counts.value.users) : '—', note: auth.isSuperAdmin ? 'akun dari backend' : 'khusus Super Admin', icon: Users, tone: 'green', to: auth.isSuperAdmin ? '/admin/pengguna' : '/admin/dashboard' },
  { label: 'Berita', value: formatCount(counts.value.news), note: 'berita dari backend', icon: Newspaper, tone: 'purple', to: '/admin/berita' },
])
async function loadDashboard() {
  loading.value = true
  error.value = ''
  const jobs = [
    ['spatial', () => simtaruApi.gis.datasets({ per_page: 100 })],
    ['documents', () => simtaruApi.documents.list({ per_page: 100 })],
    ['news', () => simtaruApi.news.list({ per_page: 100 })],
    ['complaints', () => simtaruApi.complaints.adminList({ per_page: 100 })],
  ]
  if (auth.isSuperAdmin) jobs.push(['users', () => simtaruApi.users.list({ per_page: 100 })])
  const results = await Promise.allSettled(jobs.map(([, request]) => request()))
  results.forEach((result, index) => {
    if (result.status !== 'fulfilled') return
    const value = unwrap(result.value)
    const list = Array.isArray(value) ? value : value?.data || value?.items || []
    counts.value[jobs[index][0]] = list.length
  })
  if (results.every(result => result.status === 'rejected')) error.value = apiMessage(results[0].reason, 'Ringkasan dashboard gagal dimuat.')
  loading.value = false
}
const period = ref('Data saat ini')
const periods = ['Data saat ini']
const chartBars = computed(() => [])
const chartLabels = computed(() => [])
onMounted(loadDashboard)
</script>
<template>
  <section class="admin-dashboard">
    <div class="admin-welcome-banner"><div class="admin-welcome-pattern"></div><div class="admin-welcome-copy"><span class="admin-welcome-tag"><Activity :size="13"/> OVERVIEW SISTEM</span><h2>Selamat datang, {{ auth.user?.profile?.full_name || auth.user?.username || "Administrator" }} <span>✦</span></h2><p>Pantau aktivitas dan kelola informasi tata ruang Kabupaten Kutai Barat dari satu tempat.</p><div class="admin-welcome-meta"><span><CalendarDays :size="14"/> {{ new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) }}</span><span><span class="admin-status-pulse"></span> Data diperbarui dari backend</span></div></div><div class="admin-welcome-art"><div class="admin-art-ring admin-art-ring--one"></div><div class="admin-art-ring admin-art-ring--two"></div><div class="admin-art-core"><MapPinned :size="45" stroke-width="1.2"/></div><span class="admin-art-label">KUTAI BARAT · KALTIM</span></div></div>

    <div class="admin-section-title"><div><h2>Ringkasan SIMTARU</h2><p>Ikhtisar data dan aktivitas pengelolaan sistem.</p></div><button class="admin-outline-btn"><Download :size="15"/> Ekspor ringkasan</button></div>
    <div class="admin-stat-grid">
      <RouterLink v-for="stat in stats" :key="stat.label" :to="stat.to" class="admin-stat-card"><div class="admin-stat-top"><span class="admin-stat-icon" :class="`tone-${stat.tone}`"><component :is="stat.icon" :size="19"/></span><span class="admin-stat-change"><TrendingUp :size="12"/> {{ stat.change }}</span></div><p>{{ stat.label }}</p><div class="admin-stat-bottom"><strong>{{ stat.value }}</strong><span>{{ stat.note }}</span></div><ArrowUpRight class="admin-stat-arrow" :size="17"/></RouterLink>
    </div>

    <div class="admin-dashboard-grid">
      <section class="admin-panel admin-activity-chart"><div class="admin-panel-head"><div><h3>Aktivitas Pengelolaan</h3><p>Perubahan data dan aktivitas administrasi</p></div><select v-model="period" aria-label="Periode aktivitas"><option v-for="item in periods" :key="item">{{ item }}</option></select></div><div class="admin-chart-summary"><strong>— <span>aktivitas</span></strong><span class="admin-chart-growth"><TrendingUp :size="13"/> Menunggu endpoint statistik aktivitas</span></div><div class="admin-chart"><div class="admin-chart-y"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><div class="admin-chart-plot"><div class="admin-chart-gridlines"><i v-for="n in 5" :key="n"></i></div><div class="admin-chart-bars"><div v-for="(bar,index) in chartBars" :key="index" class="admin-chart-bar-wrap"><div class="admin-chart-bar" :class="{ 'is-highlight': bar.active }" :style="{height:`${bar.height}%`}"><span></span></div></div></div><div class="admin-chart-x"><span v-for="label in chartLabels" :key="label">{{ label }}</span></div></div></div><div class="admin-chart-legend"><span><i class="legend-primary"></i> Aktivitas pengelolaan</span><span><i class="legend-gold"></i> Hari tertinggi</span></div></section>

      <section class="admin-panel admin-quick-panel"><div class="admin-panel-head"><div><h3>Akses Cepat</h3><p>Menu yang sering digunakan</p></div><MoreHorizontal :size="19" class="admin-muted-icon"/></div><div class="admin-quick-list"><RouterLink to="/admin/data-spasial" class="admin-quick-item"><span class="quick-icon quick-blue"><Database :size="18"/></span><span><strong>Tambah Data Spasial</strong><small>Kelola dataset baru</small></span><ArrowRight :size="16"/></RouterLink><RouterLink to="/admin/dokumen" class="admin-quick-item"><span class="quick-icon quick-gold"><FileCheck2 :size="18"/></span><span><strong>Unggah Dokumen</strong><small>Tambah dokumen tata ruang</small></span><ArrowRight :size="16"/></RouterLink><RouterLink to="/admin/berita" class="admin-quick-item"><span class="quick-icon quick-green"><Newspaper :size="18"/></span><span><strong>Buat Berita</strong><small>Publikasikan informasi terbaru</small></span><ArrowRight :size="16"/></RouterLink><RouterLink v-if="auth.isSuperAdmin" to="/admin/pengguna" class="admin-quick-item"><span class="quick-icon quick-purple"><Users :size="18"/></span><span><strong>Kelola Pengguna</strong><small>Atur akun dan akses</small></span><ArrowRight :size="16"/></RouterLink></div></section>

      <section class="admin-panel admin-activity-panel"><div class="admin-panel-head"><div><h3>Aktivitas Terbaru</h3><p>Riwayat aktivitas di dalam sistem</p></div><span class="admin-text-link">Menunggu endpoint Audit Log</span></div><div class="admin-activity-list"><div v-for="item in activities" :key="item.title" class="admin-activity-row"><span class="admin-activity-icon" :class="`tone-${item.tone}`"><component :is="item.icon" :size="16"/></span><div class="admin-activity-copy"><strong>{{ item.title }}</strong><small>{{ item.detail }}</small></div><div class="admin-activity-meta"><span :class="item.status === 'Berhasil' ? 'status-success' : 'status-pending'">{{ item.status }}</span><small>{{ item.time }}</small></div></div></div></section>

      <section class="admin-panel admin-task-panel"><div class="admin-panel-head"><div><h3>Perlu Perhatian</h3><p>Daftar tindak lanjut pengelola</p></div><span class="admin-attention-count">{{ tasks.length }}</span></div><div class="admin-task-list"><RouterLink v-for="task in tasks" :key="task.label" :to="task.to" class="admin-task-row"><span class="admin-task-icon" :class="`tone-${task.tone}`"><component :is="task.icon" :size="16"/></span><span>{{ task.label }}</span><strong>{{ task.value }}</strong><ChevronRight :size="15"/></RouterLink></div><div class="admin-task-note"><CheckCircle2 :size="15"/> Prioritaskan item yang membutuhkan verifikasi.</div></section>
    </div>

    <section class="admin-bottom-strip"><div class="admin-bottom-icon"><Activity :size="19"/></div><div><strong>Ringkasan status layanan</strong><p>Ringkasan angka diambil dari endpoint modul yang tersedia.</p></div><span class="admin-bottom-status"><i></i> API summary</span><RouterLink to="/admin/pengaturan">Detail sistem <ArrowRight :size="14"/></RouterLink></section>
    <p class="admin-demo-disclaimer">* Angka ringkasan berasal dari data API. Grafik aktivitas dan audit log menunggu endpoint backend.</p>
  </section>
</template>
