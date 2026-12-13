import { createRouter, createWebHistory } from 'vue-router'
import PublicLanding from '../pages/PublicLanding.vue'
import FoundationPreview from '../pages/FoundationPreview.vue'
import ComingSoon from '../pages/ComingSoon.vue'
import Login from '../pages/Login.vue'
import Register from '../pages/Register.vue'
import ForgotPassword from '../pages/ForgotPassword.vue'
import ResetPassword from '../pages/ResetPassword.vue'
import AdminLayout from '../layouts/AdminLayout.vue'
import AdminDashboard from '../pages/admin/AdminDashboard.vue'
import AdminGuide from '../pages/admin/AdminGuide.vue'
import AdminModulePlaceholder from '../pages/admin/AdminModulePlaceholder.vue'
import DataManagement from '../pages/admin/DataManagement.vue'
import SpatialPlanManagement from '../pages/admin/SpatialPlanManagement.vue'
import BackendFeatureManagement from '../pages/admin/BackendFeatureManagement.vue'
import PublicNews from '../pages/PublicNews.vue'
import PublicComplaint from '../pages/PublicComplaint.vue'
import WebGIS from '../pages/WebGIS.vue'
import AdminWorkspace from '../pages/admin/AdminWorkspace.vue'
import PublicDocuments from '../pages/PublicDocuments.vue'
import ThematicData from '../pages/admin/ThematicData.vue'
import PermissionManagement from '../pages/admin/PermissionManagement.vue'
import AdminUsers from '../pages/admin/AdminUsers.vue'
import HeroSlideManagement from '../pages/admin/HeroSlideManagement.vue'
import PublicProfile from '../pages/PublicProfile.vue'
import MyAccountProfile from '../pages/account/MyAccountProfile.vue'
import { useAuthStore } from '../stores/auth'

const adminModules = [

  { path: 'data-tematik', name: 'admin.thematic', component: ThematicData, meta: { title: 'Data Tematik', description: 'Kelola katalog data tematik pendukung informasi tata ruang.', permission: 'gis.thematic-data.view' } },
  { path: 'layers', name: 'admin.layers', component: BackendFeatureManagement, meta: { title: 'Peta & Layer', description: 'Kelola metadata layer, field atribut, statistik, dan konfigurasi gaya visual.', permission: 'gis.layers.view' } },
  { path: 'wilayah', name: 'admin.regions', component: AdminWorkspace, meta: { title: 'Wilayah Administrasi', description: 'Kelola hierarki provinsi, kabupaten, kecamatan, dan kampung/kelurahan.', workspace: 'regions', permission: 'regions.view' } },

  { path: 'pengguna', name: 'admin.users', component: AdminUsers, meta: { title: 'Pengguna', description: 'Kelola akun dan status pengguna SIMTARU.', workspace: 'users', superAdminOnly: true, permission: 'users.view' } },
  { path: 'hak-akses', name: 'admin.permissions', component: PermissionManagement, meta: { title: 'Role & Hak Akses', description: 'Atur matriks izin pengguna berdasarkan role dan modul.', superAdminOnly: true, permissionAll: ['roles.view', 'permissions.view'] } },

  { path: 'laporan', name: 'admin.reports', component: AdminWorkspace, meta: { title: 'Laporan', description: 'Pantau rekapitulasi data dan aktivitas pengelolaan SIMTARU.', workspace: 'reports', permission: 'reports.view' } },
  { path: 'audit-log', name: 'admin.audit', component: AdminWorkspace, meta: { title: 'Audit Log', description: 'Telusuri riwayat aktivitas pengguna dan perubahan data sistem.', workspace: 'audit', superAdminOnly: true } },
  { path: 'pengaturan', name: 'admin.settings', component: AdminWorkspace, meta: { title: 'Pengaturan Sistem', description: 'Atur konfigurasi umum dan preferensi administrasi SIMTARU.', workspace: 'settings', permission: 'settings.view' } },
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
    { path: '/forgot-password', name: 'auth.forgot-password', component: ForgotPassword, meta: { layout: 'auth', guestOnly: true } },
    { path: '/reset-password', name: 'auth.reset-password', component: ResetPassword, meta: { layout: 'auth', guestOnly: true } },
    { path: '/akun/profil', name: 'account.profile', component: MyAccountProfile, meta: { layout: 'public', requiresAuth: true } },
    {
      path: '/admin', component: AdminLayout, meta: { layout: 'admin', requiresAuth: true, adminOnly: true },
      children: [
        { path: '', redirect: () => ({ name: 'admin.users' }) },
        { path: 'dashboard', name: 'admin.dashboard', component: AdminDashboard, meta: { title: 'Dashboard', description: 'Ringkasan dan pemantauan sistem informasi tata ruang.', requiresAuth: true } },
        { path: 'panduan', name: 'admin.guide', component: AdminGuide, meta: { title: 'Pusat Bantuan & Panduan', description: 'Tujuan, tutorial, dan panduan penggunaan setiap fitur administrasi SIMTARU.' } },
        { path: 'data-spasial', name: 'admin.spatial', component: DataManagement, meta: { title: 'Data Spasial', description: 'Kelola dataset geospasial, metadata, dan pembaruan informasi spasial.', dataModule: 'spatial', permission: 'gis.datasets.view' } },
        { path: 'background-beranda', name: 'admin.hero-slides', component: HeroSlideManagement, meta: { title: 'Background Beranda', description: 'Kelola foto slideshow pada hero halaman publik SIMTARU.', permission: 'hero-slides.view' } },
        { path: 'berita', name: 'admin.news', component: DataManagement, meta: { title: 'News', description: 'Kelola berita, informasi kegiatan, dan publikasi SIMTARU.', dataModule: 'news', permission: 'news.view' } },
        { path: 'dokumen', name: 'admin.documents', component: DataManagement, meta: { title: 'Document', description: 'Kelola dokumen tata ruang, status publikasi, dan verifikasi berkas.', dataModule: 'documents', permission: 'documents.view' } },
        { path: 'kategori', name: 'admin.categories', component: DataManagement, meta: { title: 'Category', description: 'Kelola klasifikasi untuk data spasial, berita, dokumen, dan layanan.', dataModule: 'categories', permission: 'gis.categories.view' } },
        { path: 'pengaduan', name: 'admin.complaints', component: DataManagement, meta: { title: 'Complaint', description: 'Tinjau laporan masyarakat, verifikasi informasi, dan pantau tindak lanjut.', dataModule: 'complaints', permission: 'complaints.view' } },
        { path: 'rtrw', name: 'admin.rtrw', component: SpatialPlanManagement, meta: { title: 'RTRW', description: 'Kelola dokumen, struktur ruang, pola ruang, dan kawasan strategis Kabupaten Kutai Barat.', planType: 'rtrw', permission: 'gis.plans.view' } },
        { path: 'rdtr', name: 'admin.rdtr', component: SpatialPlanManagement, meta: { title: 'RDTR', description: 'Kelola wilayah perencanaan, blok, zona, subzona, dan ketentuan pemanfaatan ruang.', planType: 'rdtr', permission: 'gis.plans.view' } },
        ...adminModules.map((module) => ({ path: module.path, name: module.name, component: module.component || AdminModulePlaceholder, meta: module.meta || { title: module.title, description: module.description } })),
      ],
    },
    { path: '/dashboard-preview', name: 'dashboard.preview', redirect: { name: 'admin.dashboard' } },
    { path: '/webgis', name: 'public.webgis', component: WebGIS, meta: { layout: 'webgis', title: 'WebGIS' } },
    { path: '/berita', name: 'public.berita', component: PublicNews, meta: { layout: 'public' } },
    { path: '/pengaduan', name: 'public.pengaduan', component: PublicComplaint, meta: { layout: 'public' } },
    ...['dokumen','profil'].map((path) => ({ path: `/${path}`, name: `public.${path}`, component: path === 'dokumen' ? PublicDocuments : PublicProfile, meta: { layout: 'public' } })),
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (auth.isAuthenticated && !auth.initialized) {
    try { await auth.ensureIdentity() } catch { auth.clearSession() }
  }
  if (to.matched.some(record => record.meta.requiresAuth) && !auth.isAuthenticated) {
    return { name: 'auth.login', query: { redirect: to.fullPath } }
  }
  if (to.meta.adminOnly && auth.isAuthenticated && !auth.roleSlugs.some(role => ['super-admin', 'admin', 'operator'].includes(role))) return { name: 'public.home', query: { denied: '1' } }
  const superAdminAllowedRoutes = ['admin.users', 'admin.permissions', 'admin.audit', 'admin.guide', 'admin.hero-slides']
  if (auth.isSuperAdmin && to.matched.some(record => record.meta.adminOnly) && !superAdminAllowedRoutes.includes(to.name)) return { name: 'admin.users' }
  if (to.meta.superAdminOnly && auth.isAuthenticated && !auth.isSuperAdmin) return { name: 'admin.dashboard', query: { denied: 'super-admin' } }
  if (to.meta.guestOnly && auth.isAuthenticated) {
    return auth.hasRole('public')
      ? { name: 'public.home' }
      : auth.isSuperAdmin ? { name: 'admin.users' } : { name: 'admin.dashboard' }
  }
  const requiredAll = to.meta.permissionAll
  if (requiredAll && auth.isAuthenticated && !auth.canAll(requiredAll)) return { name: auth.isSuperAdmin ? 'admin.users' : 'admin.dashboard', query: { denied: '1' } }
  const required = to.meta.permission
  if (required && auth.isAuthenticated) {
    const allowed = Array.isArray(required) ? auth.canAny(required) : auth.can(required)
    if (!allowed) return { name: auth.isSuperAdmin ? 'admin.users' : 'admin.dashboard', query: { denied: '1' } }
  }
  return true
})

export default router
