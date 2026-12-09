<script setup>
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowUpRight, ArrowRight, MapPinned, Files, Users, Layers3, FileCheck2,
  Plus, Download, CalendarDays, MoreHorizontal, Activity, Clock3, CheckCircle2,
  AlertCircle, Database, Map, Newspaper, ChevronRight, TrendingUp,
} from 'lucide-vue-next'

const period = ref('7 hari terakhir')
const periods = ['7 hari terakhir', '30 hari terakhir', 'Tahun ini']
const stats = [
  { label: 'Total Data Spasial', value: '1.284', change: '+8,4%', note: 'dibanding periode lalu', icon: MapPinned, tone: 'blue', to: '/admin/data-spasial' },
  { label: 'Dokumen Terpublikasi', value: '356', change: '+12,2%', note: 'dokumen tersedia publik', icon: Files, tone: 'gold', to: '/admin/dokumen' },
  { label: 'Pengguna Terdaftar', value: '48', change: '+4,1%', note: 'akun pengelola aktif', icon: Users, tone: 'green', to: '/admin/pengguna' },
  { label: 'Layer Peta Aktif', value: '32', change: '+2 layer', note: 'dari total 38 layer', icon: Layers3, tone: 'purple', to: '/admin/layers' },
]
const activities = [
  { title: 'Data spasial batas administrasi diperbarui', detail: 'Operator Data · Wilayah Administrasi', time: '10 menit lalu', icon: MapPinned, tone: 'blue', status: 'Berhasil' },
  { title: 'Dokumen RTRW Kabupaten diunggah', detail: 'Administrator · Dokumen', time: '42 menit lalu', icon: Files, tone: 'gold', status: 'Menunggu review' },
  { title: 'Layer jaringan jalan diaktifkan', detail: 'Operator Data · Peta & Layer', time: '2 jam lalu', icon: Layers3, tone: 'purple', status: 'Berhasil' },
  { title: 'Berita pembangunan wilayah diterbitkan', detail: 'Administrator · Berita', time: 'Kemarin, 15:24', icon: Newspaper, tone: 'green', status: 'Berhasil' },
]
const tasks = [
  { label: 'Dokumen menunggu verifikasi', value: '06', tone: 'gold', icon: Clock3, to: '/admin/dokumen' },
  { label: 'Pengaduan belum ditindaklanjuti', value: '03', tone: 'red', icon: AlertCircle, to: '/admin/pengaduan' },
  { label: 'Pembaruan data perlu ditinjau', value: '08', tone: 'blue', icon: Database, to: '/admin/data-spasial' },
]
const chartBars = computed(() => {
  const base = [34, 48, 40, 63, 52, 75, 61, 84, 70, 91, 76, 100]
  const scale = period.value === '7 hari terakhir' ? 1 : period.value === '30 hari terakhir' ? .84 : .68
  return base.map((height, index) => ({ height: Math.round(height * scale), active: index === 9 }))
})
const chartLabels = computed(() => period.value === '7 hari terakhir' ? ['Sen','Sel','Rab','Kam','Jum','Sab','Min'] : period.value === '30 hari terakhir' ? ['1–4','5–8','9–12','13–16','17–20','21–24','25–30'] : ['Jan','Feb','Mar','Apr','Mei','Jun','Jul'])
</script>
<template>
  <section class="admin-dashboard">
    <div class="admin-welcome-banner"><div class="admin-welcome-pattern"></div><div class="admin-welcome-copy"><span class="admin-welcome-tag"><Activity :size="13"/> OVERVIEW SISTEM</span><h2>Selamat pagi, Administrator <span>✦</span></h2><p>Pantau aktivitas dan kelola informasi tata ruang Kabupaten Kutai Barat dari satu tempat.</p><div class="admin-welcome-meta"><span><CalendarDays :size="14"/> Rabu, 9 Desember 2026</span><span><span class="admin-status-pulse"></span> Semua sistem beroperasi</span></div></div><div class="admin-welcome-art"><div class="admin-art-ring admin-art-ring--one"></div><div class="admin-art-ring admin-art-ring--two"></div><div class="admin-art-core"><MapPinned :size="45" stroke-width="1.2"/></div><span class="admin-art-label">KUTAI BARAT · KALTIM</span></div></div>

    <div class="admin-section-title"><div><h2>Ringkasan SIMTARU</h2><p>Ikhtisar data dan aktivitas pengelolaan sistem.</p></div><button class="admin-outline-btn"><Download :size="15"/> Ekspor ringkasan</button></div>
    <div class="admin-stat-grid">
      <RouterLink v-for="stat in stats" :key="stat.label" :to="stat.to" class="admin-stat-card"><div class="admin-stat-top"><span class="admin-stat-icon" :class="`tone-${stat.tone}`"><component :is="stat.icon" :size="19"/></span><span class="admin-stat-change"><TrendingUp :size="12"/> {{ stat.change }}</span></div><p>{{ stat.label }}</p><div class="admin-stat-bottom"><strong>{{ stat.value }}</strong><span>{{ stat.note }}</span></div><ArrowUpRight class="admin-stat-arrow" :size="17"/></RouterLink>
    </div>

    <div class="admin-dashboard-grid">
      <section class="admin-panel admin-activity-chart"><div class="admin-panel-head"><div><h3>Aktivitas Pengelolaan</h3><p>Perubahan data dan aktivitas administrasi</p></div><select v-model="period" aria-label="Periode aktivitas"><option v-for="item in periods" :key="item">{{ item }}</option></select></div><div class="admin-chart-summary"><strong>248 <span>aktivitas</span></strong><span class="admin-chart-growth"><TrendingUp :size="13"/> 16,8% <small>vs periode sebelumnya</small></span></div><div class="admin-chart"><div class="admin-chart-y"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><div class="admin-chart-plot"><div class="admin-chart-gridlines"><i v-for="n in 5" :key="n"></i></div><div class="admin-chart-bars"><div v-for="(bar,index) in chartBars" :key="index" class="admin-chart-bar-wrap"><div class="admin-chart-bar" :class="{ 'is-highlight': bar.active }" :style="{height:`${bar.height}%`}"><span></span></div></div></div><div class="admin-chart-x"><span v-for="label in chartLabels" :key="label">{{ label }}</span></div></div></div><div class="admin-chart-legend"><span><i class="legend-primary"></i> Aktivitas pengelolaan</span><span><i class="legend-gold"></i> Hari tertinggi</span></div></section>

      <section class="admin-panel admin-quick-panel"><div class="admin-panel-head"><div><h3>Akses Cepat</h3><p>Menu yang sering digunakan</p></div><MoreHorizontal :size="19" class="admin-muted-icon"/></div><div class="admin-quick-list"><RouterLink to="/admin/data-spasial" class="admin-quick-item"><span class="quick-icon quick-blue"><Database :size="18"/></span><span><strong>Tambah Data Spasial</strong><small>Kelola dataset baru</small></span><ArrowRight :size="16"/></RouterLink><RouterLink to="/admin/dokumen" class="admin-quick-item"><span class="quick-icon quick-gold"><FileCheck2 :size="18"/></span><span><strong>Unggah Dokumen</strong><small>Tambah dokumen tata ruang</small></span><ArrowRight :size="16"/></RouterLink><RouterLink to="/admin/berita" class="admin-quick-item"><span class="quick-icon quick-green"><Newspaper :size="18"/></span><span><strong>Buat Berita</strong><small>Publikasikan informasi terbaru</small></span><ArrowRight :size="16"/></RouterLink><RouterLink to="/admin/pengguna" class="admin-quick-item"><span class="quick-icon quick-purple"><Users :size="18"/></span><span><strong>Kelola Pengguna</strong><small>Atur akun dan akses</small></span><ArrowRight :size="16"/></RouterLink></div></section>

      <section class="admin-panel admin-activity-panel"><div class="admin-panel-head"><div><h3>Aktivitas Terbaru</h3><p>Riwayat aktivitas di dalam sistem</p></div><RouterLink to="/admin/audit-log" class="admin-text-link">Lihat semua <ArrowUpRight :size="14"/></RouterLink></div><div class="admin-activity-list"><div v-for="item in activities" :key="item.title" class="admin-activity-row"><span class="admin-activity-icon" :class="`tone-${item.tone}`"><component :is="item.icon" :size="16"/></span><div class="admin-activity-copy"><strong>{{ item.title }}</strong><small>{{ item.detail }}</small></div><div class="admin-activity-meta"><span :class="item.status === 'Berhasil' ? 'status-success' : 'status-pending'">{{ item.status }}</span><small>{{ item.time }}</small></div></div></div></section>

      <section class="admin-panel admin-task-panel"><div class="admin-panel-head"><div><h3>Perlu Perhatian</h3><p>Daftar tindak lanjut pengelola</p></div><span class="admin-attention-count">17</span></div><div class="admin-task-list"><RouterLink v-for="task in tasks" :key="task.label" :to="task.to" class="admin-task-row"><span class="admin-task-icon" :class="`tone-${task.tone}`"><component :is="task.icon" :size="16"/></span><span>{{ task.label }}</span><strong>{{ task.value }}</strong><ChevronRight :size="15"/></RouterLink></div><div class="admin-task-note"><CheckCircle2 :size="15"/> Prioritaskan item yang membutuhkan verifikasi.</div></section>
    </div>

    <section class="admin-bottom-strip"><div class="admin-bottom-icon"><Activity :size="19"/></div><div><strong>Ringkasan status layanan</strong><p>Seluruh modul inti SIMTARU dalam kondisi normal pada mode demonstrasi.</p></div><span class="admin-bottom-status"><i></i> Operasional</span><RouterLink to="/admin/pengaturan">Detail sistem <ArrowRight :size="14"/></RouterLink></section>
    <p class="admin-demo-disclaimer">* Seluruh angka, grafik, dan aktivitas pada dashboard ini merupakan data simulasi frontend dan belum terhubung ke API backend.</p>
  </section>
</template>
