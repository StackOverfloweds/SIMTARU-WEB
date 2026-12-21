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
import PermissionManagement from '../pages/admin/PermissionManagement.vue'
import AdminUsers from '../pages/admin/AdminUsers.vue'
import HeroSlideManagement from '../pages/admin/HeroSlideManagement.vue'
import PublicProfile from '../pages/PublicProfile.vue'
import PublicFaq from '../pages/PublicFaq.vue'
import PublicGallery from '../pages/PublicGallery.vue'
import GalleryManagement from '../pages/admin/GalleryManagement.vue'
import SiteContentManagement from '../pages/admin/SiteContentManagement.vue'
import PermitApplicationManagement from '../pages/admin/PermitApplicationManagement.vue'
import PermitApplicationForm from '../pages/PermitApplicationForm.vue'
import PublicServiceGuide from '../pages/PublicServiceGuide.vue'
import PublicPublication from '../pages/PublicPublication.vue'
import MyAccountProfile from '../pages/account/MyAccountProfile.vue'
import { useAuthStore } from '../stores/auth'
import NotFound from '../pages/NotFound.vue'

const adminModules = [
  { path: 'm7t4', name: 'admin.site-content', component: SiteContentManagement, meta: { title: 'Tampilan & Profil Instansi', description: 'Kelola tema sistem, visi-misi, dan struktur organisasi.', permission: 'settings.view' } },
  { path: 'p9s3', name: 'admin.permit-applications', component: PermitApplicationManagement, meta: { title: 'Pengajuan Izin Usaha', description: 'Periksa berkas SHP dan kelola status pengajuan masyarakat.', permission: 'permits.view' } },
  { path: 'g8p2', name: 'admin.gallery', component: GalleryManagement, meta: { title: 'Galeri Foto & Video', description: 'Kelola kategori, foto, video, dan publikasi dokumentasi.', permission: 'gallery.view' } },

  { path: 'l3q7', name: 'admin.layers', component: BackendFeatureManagement, meta: { title: 'Peta & Layer', description: 'Kelola metadata layer, field atribut, statistik, dan konfigurasi gaya visual.', permission: 'gis.layers.view' } },
  { path: 'w6n2', name: 'admin.regions', component: AdminWorkspace, meta: { title: 'Wilayah Administrasi', description: 'Kelola hierarki provinsi, kabupaten, kecamatan, dan kampung/kelurahan.', workspace: 'regions', permission: 'regions.view' } },

  { path: 'u9c5', name: 'admin.users', component: AdminUsers, meta: { title: 'Pengguna', description: 'Kelola akun dan status pengguna SIMTARU.', workspace: 'users', superAdminOnly: true, permission: 'users.view' } },
  { path: 'h4v8', name: 'admin.permissions', component: PermissionManagement, meta: { title: 'Role & Hak Akses', description: 'Atur matriks izin pengguna berdasarkan role dan modul.', superAdminOnly: true, permissionAll: ['roles.view', 'permissions.view'] } },

  { path: 'r2k6', name: 'admin.reports', component: AdminWorkspace, meta: { title: 'Laporan', description: 'Pantau rekapitulasi data dan aktivitas pengelolaan SIMTARU.', workspace: 'reports', permission: 'reports.view' } },
  { path: 'a5d1', name: 'admin.audit', component: AdminWorkspace, meta: { title: 'Audit Log', description: 'Telusuri riwayat aktivitas pengguna dan perubahan data sistem.', workspace: 'audit', superAdminOnly: true } },
  { path: 's7p3', name: 'admin.settings', component: AdminWorkspace, meta: { title: 'Pengaturan Sistem', description: 'Atur konfigurasi umum dan preferensi administrasi SIMTARU.', workspace: 'settings', permission: 'settings.view' } },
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
    { path: '/q4f8', name: 'foundation.preview', component: FoundationPreview },
    { path: '/q7m2', name: 'auth.login', component: Login, meta: { layout: 'auth', guestOnly: true } },
    { path: '/v4k9', name: 'auth.register', component: Register, meta: { layout: 'auth', guestOnly: true } },
    { path: '/h8p3', name: 'auth.forgot-password', component: ForgotPassword, meta: { layout: 'auth', guestOnly: true } },
    { path: '/r6n2', name: 'auth.reset-password', component: ResetPassword, meta: { layout: 'auth', guestOnly: true } },
    { path: '/u5c8', name: 'account.profile', component: MyAccountProfile, meta: { layout: 'public', requiresAuth: true } },
    {
      path: '/a7k2', component: AdminLayout, meta: { layout: 'admin', requiresAuth: true, adminOnly: true },
      children: [
        { path: '', redirect: () => ({ name: 'admin.users' }) },
        { path: 'd4k8', name: 'admin.dashboard', component: AdminDashboard, meta: { title: 'Dashboard', description: 'Ringkasan dan pemantauan sistem informasi tata ruang.', requiresAuth: true } },
        { path: 'g2m9', name: 'admin.guide', component: AdminGuide, meta: { title: 'Pusat Bantuan & Panduan', description: 'Tujuan, tutorial, dan panduan penggunaan setiap fitur administrasi SIMTARU.' } },
        { path: 'x6b3', name: 'admin.spatial', component: DataManagement, meta: { title: 'Data Spasial', description: 'Kelola dataset geospasial, metadata, dan pembaruan informasi spasial.', dataModule: 'spatial', permission: 'gis.datasets.view' } },
        { path: 'f8r1', name: 'admin.hero-slides', component: HeroSlideManagement, meta: { title: 'Background Beranda', description: 'Kelola foto slideshow pada hero halaman publik SIMTARU.', permission: 'hero-slides.view' } },
        { path: 'n5c2', name: 'admin.news', component: DataManagement, meta: { title: 'News', description: 'Kelola berita, informasi kegiatan, dan publikasi SIMTARU.', dataModule: 'news', permission: 'news.view' } },
        { path: 'j7w4', name: 'admin.documents', component: DataManagement, meta: { title: 'Document', description: 'Kelola dokumen tata ruang, status publikasi, dan verifikasi berkas.', dataModule: 'documents', permission: 'documents.view' } },
        { path: 'c3z9', name: 'admin.categories', component: DataManagement, meta: { title: 'Category', description: 'Kelola klasifikasi untuk data spasial, berita, dokumen, dan layanan.', dataModule: 'categories', permission: 'gis.categories.view' } },
        { path: 'p6h2', name: 'admin.complaints', component: DataManagement, meta: { title: 'Complaint', description: 'Tinjau laporan masyarakat, verifikasi informasi, dan pantau tindak lanjut.', dataModule: 'complaints', permission: 'complaints.view' } },
        { path: 'v9a5', name: 'admin.rtrw', component: SpatialPlanManagement, meta: { title: 'RTRW', description: 'Kelola dokumen, struktur ruang, pola ruang, dan kawasan strategis Kabupaten Kutai Barat.', planType: 'rtrw', permission: 'gis.plans.view' } },
        { path: 'e2u7', name: 'admin.rdtr', component: SpatialPlanManagement, meta: { title: 'RDTR', description: 'Kelola wilayah perencanaan, blok, zona, subzona, dan ketentuan pemanfaatan ruang.', planType: 'rdtr', permission: 'gis.plans.view' } },
        ...adminModules.map((module) => ({ path: module.path, name: module.name, component: module.component || AdminModulePlaceholder, meta: module.meta || { title: module.title, description: module.description } })),
      ],
    },
    { path: '/z3b6', name: 'dashboard.preview', redirect: { name: 'admin.dashboard' } },
    { path: '/m3x7', name: 'public.webgis', component: WebGIS, meta: { layout: 'webgis', title: 'WebGIS' } },
    { path: '/b9d4', name: 'public.berita', component: PublicNews, meta: { layout: 'public' } },
    { path: '/p2w6', name: 'public.pengaduan', component: PublicComplaint, meta: { layout: 'public' } },
    { path: '/d8f1', name: 'public.dokumen', component: PublicDocuments, meta: { layout: 'public' } },
    { path: '/g5p2', name: 'public.gallery', component: PublicGallery, meta: { layout: 'public' } },
    { path: '/v2m8', name: 'public.video', component: PublicGallery, meta: { layout: 'public' } },
    { path: '/p8b3', name: 'public.publications', component: PublicPublication, meta: { layout: 'public' } },
    { path: '/s4l9', name: 'public.service-guide', component: PublicServiceGuide, meta: { layout: 'public' } },
    { path: '/i7z2', name: 'public.permit-application', component: PermitApplicationForm, meta: { layout: 'public', requiresAuth: true } },
    { path: '/i4z5', name: 'public.profil', component: PublicProfile, meta: { layout: 'public' } },
    { path: '/f3q8', name: 'public.faq', component: PublicFaq, meta: { layout: 'public' } },
    // Legacy readable URLs are retained as redirects for old bookmarks and email links.
    { path: '/foundation-preview', redirect: '/q4f8' },
    { path: '/login', redirect: '/q7m2' },
    { path: '/register', redirect: '/v4k9' },
    { path: '/forgot-password', redirect: '/h8p3' },
    { path: '/reset-password', redirect: to => ({ path: '/r6n2', query: to.query }) },
    { path: '/akun/profil', redirect: '/u5c8' },
    { path: '/webgis', redirect: '/m3x7' },
    { path: '/berita', redirect: '/b9d4' },
    { path: '/pengaduan', redirect: '/p2w6' },
    { path: '/dokumen', redirect: '/d8f1' },
    { path: '/profil', redirect: '/i4z5' },
    { path: '/faq', redirect: '/f3q8' },
    { path: '/galeri', redirect: '/g5p2' },
    { path: '/video', redirect: '/v2m8' },
    { path: '/publikasi', redirect: '/p8b3' },
    { path: '/panduan-layanan', redirect: '/s4l9' },
    { path: '/pengajuan-izin-usaha', redirect: '/i7z2' },
    { path: '/dashboard-preview', redirect: '/a7k2/d4k8' },
    { path: '/admin', redirect: '/a7k2/d4k8' },
    ...Object.entries({
      dashboard: 'd4k8', panduan: 'g2m9', 'data-spasial': 'x6b3', 'background-beranda': 'f8r1',
      berita: 'n5c2', dokumen: 'j7w4', galeri: 'g8p2', 'tampilan-situs': 'm7t4', 'pengajuan-izin': 'p9s3', kategori: 'c3z9', pengaduan: 'p6h2', rtrw: 'v9a5', rdtr: 'e2u7',
      'data-tematik': 't8m4', layers: 'l3q7', wilayah: 'w6n2', pengguna: 'u9c5', 'hak-akses': 'h4v8',
      laporan: 'r2k6', 'audit-log': 'a5d1', pengaturan: 's7p3'
    }).map(([legacy, opaque]) => ({ path: `/admin/${legacy}`, redirect: `/a7k2/${opaque}` })),
    {
      path: '/:pathMatch(.*)*',
      name: 'dynamic-route-resolver',
      component: NotFound,
      meta: { layout: 'public' },
    }
  ],
})

const DYNAMIC_ROUTE_STORAGE_KEY = 'simtaru.dynamic-route-map.v1'
const DYNAMIC_ROUTE_CURRENT_KEY = 'simtaru.dynamic-route-current.v1'

function readDynamicRouteMap() {
  try { return JSON.parse(sessionStorage.getItem(DYNAMIC_ROUTE_STORAGE_KEY) || '{}') } catch { return {} }
}

function writeDynamicRouteMap(map) {
  try { sessionStorage.setItem(DYNAMIC_ROUTE_STORAGE_KEY, JSON.stringify(map)) } catch { /* private browsing/storage disabled */ }
}

function createOpaquePath() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = new Uint8Array(12)
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return '/r/' + Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('')
}

function preserveLocationParts(path, fullPath) {
  const suffix = fullPath.slice(path.length)
  return path + suffix
}

router.beforeEach(async (to) => {
  // Resolve a URL generated in this browser session back to its Vue route name.
  if (to.name === 'dynamic-route-resolver') {
    const map = readDynamicRouteMap()
    const routeName = map[to.path]
    if (routeName && router.hasRoute(routeName)) {
      const target = router.resolve({ name: routeName })
      return { name: routeName, query: to.query, hash: to.hash, replace: true }
    }
    return true
  }

  const auth = useAuthStore()
  if (auth.isAuthenticated && !auth.initialized) {
    try { await auth.ensureIdentity() } catch { auth.clearSession() }
  }
  if (to.matched.some(record => record.meta.requiresAuth) && !auth.isAuthenticated) {
    return { name: 'auth.login', query: { redirect: to.fullPath } }
  }
  if (to.meta.adminOnly && auth.isAuthenticated && !auth.roleSlugs.some(role => ['super-admin', 'admin', 'operator'].includes(role))) return { name: 'public.home', query: { denied: '1' } }
  const superAdminAllowedRoutes = ['admin.users', 'admin.permissions', 'admin.audit', 'admin.guide', 'admin.hero-slides', 'admin.gallery', 'admin.site-content', 'admin.permit-applications']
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


// Replace the visible URL after every successful navigation with a fresh,
// session-scoped opaque path. The route name remains the source of truth.
router.afterEach((to, from, failure) => {
  if (failure || !to.name || to.name === 'dynamic-route-resolver') return
  if (['public', 'webgis'].includes(to.meta.layout)) {
    import('../services/simtaru').then(({ simtaruApi }) => {
      let visitorToken = ''
      try {
        visitorToken = localStorage.getItem('simtaru-visitor-token') || ''
        if (!visitorToken) {
          visitorToken = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
          localStorage.setItem('simtaru-visitor-token', visitorToken)
        }
      } catch { visitorToken = '' }
      if (visitorToken) simtaruApi.publicStatistics.visit({ visitor_token: visitorToken, page: to.name }).catch(() => {})
    }).catch(() => {})
  }
  const map = readDynamicRouteMap()
  const opaquePath = createOpaquePath()
  map[opaquePath] = String(to.name)
  // Keep only a small rolling history so stale aliases do not accumulate.
  const entries = Object.entries(map).slice(-30)
  writeDynamicRouteMap(Object.fromEntries(entries))
  try {
    const nextUrl = opaquePath + to.fullPath.slice(to.path.length)
    window.history.replaceState(window.history.state, '', nextUrl)
    sessionStorage.setItem(DYNAMIC_ROUTE_CURRENT_KEY, opaquePath)
  } catch { /* URL obfuscation gracefully degrades if storage/history is restricted */ }
})

export default router
