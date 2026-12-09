import { createRouter, createWebHistory } from 'vue-router'
import PublicLanding from '../pages/PublicLanding.vue'
import FoundationPreview from '../pages/FoundationPreview.vue'
import ComingSoon from '../pages/ComingSoon.vue'
import Login from '../pages/Login.vue'
import Register from '../pages/Register.vue'
import AdminLayout from '../layouts/AdminLayout.vue'
import AdminDashboard from '../pages/admin/AdminDashboard.vue'
import AdminModulePlaceholder from '../pages/admin/AdminModulePlaceholder.vue'
import DataManagement from '../pages/admin/DataManagement.vue'
import SpatialPlanManagement from '../pages/admin/SpatialPlanManagement.vue'
import WebGIS from '../pages/WebGIS.vue'

const adminModules = [

  { path: 'data-tematik', name: 'admin.thematic', title: 'Data Tematik', description: 'Kelola data tematik pendukung informasi tata ruang.' },
  { path: 'layers', name: 'admin.layers', title: 'Peta & Layer', description: 'Atur layer peta, kategori, gaya visual, dan publikasi WebGIS.' },
  { path: 'wilayah', name: 'admin.regions', title: 'Wilayah Administrasi', description: 'Kelola hierarki provinsi, kabupaten, kecamatan, dan kampung/kelurahan.' },

  { path: 'pengguna', name: 'admin.users', title: 'Pengguna', description: 'Kelola akun, peran, status pengguna, dan hak akses sistem.' },

  { path: 'laporan', name: 'admin.reports', title: 'Laporan', description: 'Pantau laporan layanan dan rekapitulasi aktivitas pengelolaan.' },
  { path: 'audit-log', name: 'admin.audit', title: 'Audit Log', description: 'Telusuri riwayat aktivitas pengguna dan perubahan data sistem.' },
  { path: 'pengaturan', name: 'admin.settings', title: 'Pengaturan', description: 'Atur konfigurasi umum dan preferensi administrasi SIMTARU.' },
]

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, top: 92, behavior: 'smooth' }
    return { top: 0, behavior: 'smooth' }
  },
  routes: [
    { path: '/', name: 'public.home', component: PublicLanding, meta: { layout: 'public' } },
    { path: '/foundation-preview', name: 'foundation.preview', component: FoundationPreview },
    { path: '/login', name: 'auth.login', component: Login, meta: { layout: 'auth', guestOnly: true } },
    { path: '/register', name: 'auth.register', component: Register, meta: { layout: 'auth', guestOnly: true } },
    {
      path: '/admin', component: AdminLayout, meta: { layout: 'admin' },
      children: [
        { path: '', redirect: { name: 'admin.dashboard' } },
        { path: 'dashboard', name: 'admin.dashboard', component: AdminDashboard, meta: { title: 'Dashboard', description: 'Ringkasan dan pemantauan sistem informasi tata ruang.' } },
        { path: 'data-spasial', name: 'admin.spatial', component: DataManagement, meta: { title: 'Data Spasial', description: 'Kelola dataset geospasial, metadata, dan pembaruan informasi spasial.', dataModule: 'spatial' } },
        { path: 'berita', name: 'admin.news', component: DataManagement, meta: { title: 'News', description: 'Kelola berita, informasi kegiatan, dan publikasi SIMTARU.', dataModule: 'news' } },
        { path: 'dokumen', name: 'admin.documents', component: DataManagement, meta: { title: 'Document', description: 'Kelola dokumen tata ruang, status publikasi, dan verifikasi berkas.', dataModule: 'documents' } },
        { path: 'kategori', name: 'admin.categories', component: DataManagement, meta: { title: 'Category', description: 'Kelola klasifikasi untuk data spasial, berita, dokumen, dan layanan.', dataModule: 'categories' } },
        { path: 'pengaduan', name: 'admin.complaints', component: DataManagement, meta: { title: 'Complaint', description: 'Tinjau laporan masyarakat, verifikasi informasi, dan pantau tindak lanjut.', dataModule: 'complaints' } },
        { path: 'rtrw', name: 'admin.rtrw', component: SpatialPlanManagement, meta: { title: 'RTRW', description: 'Kelola dokumen, struktur ruang, pola ruang, dan kawasan strategis Kabupaten Kutai Barat.', planType: 'rtrw' } },
        { path: 'rdtr', name: 'admin.rdtr', component: SpatialPlanManagement, meta: { title: 'RDTR', description: 'Kelola wilayah perencanaan, blok, zona, subzona, dan ketentuan pemanfaatan ruang.', planType: 'rdtr' } },
        ...adminModules.map((module) => ({ path: module.path, name: module.name, component: AdminModulePlaceholder, meta: { title: module.title, description: module.description } })),
      ],
    },
    { path: '/dashboard-preview', name: 'dashboard.preview', redirect: { name: 'admin.dashboard' } },
    { path: '/webgis', name: 'public.webgis', component: WebGIS, meta: { layout: 'webgis', title: 'WebGIS' } },
    ...['dokumen','berita','pengaduan','wilayah','profil'].map((path) => ({
      path: `/${path}`, name: `public.${path}`, component: ComingSoon, meta: { layout: 'public' },
    })),
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

export default router
