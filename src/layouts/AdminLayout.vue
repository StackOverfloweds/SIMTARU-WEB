<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { adminNotificationApi, simtaruApi } from '../services/simtaru'
import { unwrap } from '../services/api'
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router'
import {
  LayoutDashboard, Map, Database, FileText, Users, Newspaper, ImagePlus, Images, Palette, ClipboardCheck,
  ClipboardList, ScrollText, Settings, MapPinned, ShieldCheck, ChevronLeft, ChevronRight, Tags, MessageSquareWarning,
  Menu, X, Bell, LogOut, ChevronDown, PanelLeftClose, PanelLeftOpen, UserRound, Clock3, Layers3,
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const mobileOpen = ref(false)
const collapsed = ref(false)
const profileOpen = ref(false)
const notificationOpen = ref(false)
const notifications = ref([])
const adminLogoUrl = ref('')
let notificationPoller = null
let previousNotificationIds = new Set()
let notificationsInitialized = false
const latestNotification = ref(null)
let latestNotificationTimer = null
const navGroups = [
  { label: 'MENU UTAMA', items: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/admin/dashboard', name: 'admin.dashboard', permission: null },
  ]},
  { label: 'PENGELOLAAN DATA', items: [
    { label: 'Data Spasial', icon: Database, to: '/admin/data-spasial', name: 'admin.spatial', permission: 'gis.datasets.view' },
    { label: 'Category', icon: Tags, to: '/admin/kategori', name: 'admin.categories', permission: 'news-categories.view' },
    { label: 'RTRW', icon: MapPinned, to: '/admin/rtrw', name: 'admin.rtrw', permission: 'gis.plans.view' },
    { label: 'RDTR', icon: Map, to: '/admin/rdtr', name: 'admin.rdtr', permission: 'gis.plans.view' },
    { label: 'Peta & Layer', icon: Map, to: '/admin/layers', name: 'admin.layers', permission: 'gis.layers.view' },
    { label: 'Wilayah Administrasi', icon: MapPinned, to: '/admin/wilayah', name: 'admin.regions', permission: 'regions.view', unavailable: true },
  ]},
  { label: 'KONTEN & LAYANAN', items: [
    { label: 'Document', icon: FileText, to: '/admin/dokumen', name: 'admin.documents', permission: 'documents.view' },
    { label: 'Galeri Foto & Video', icon: Images, to: '/admin/galeri', name: 'admin.gallery', permission: 'gallery.view' },
    { label: 'Pengajuan Izin Usaha', icon: ClipboardCheck, to: '/admin/pengajuan-izin', name: 'admin.permit-applications', permission: 'permits.view' },
    { label: 'Tampilan & Profil Instansi', icon: Palette, to: '/admin/tampilan-situs', name: 'admin.site-content', permission: 'settings.view' },
    { label: 'Pengguna', icon: Users, to: '/admin/pengguna', name: 'admin.users', permission: 'users.view', superAdminOnly: true },
    { label: 'Role & Hak Akses', icon: ShieldCheck, to: '/admin/hak-akses', name: 'admin.permissions', permissionAll: ['roles.view', 'permissions.view'], superAdminOnly: true },
    { label: 'News', icon: Newspaper, to: '/admin/berita', name: 'admin.news', permission: 'news.view' },
    { label: 'Background Beranda', icon: ImagePlus, to: '/admin/background-beranda', name: 'admin.hero-slides', permission: 'hero-slides.view' },
    { label: 'Complaint', icon: MessageSquareWarning, to: '/admin/pengaduan', name: 'admin.complaints', permission: 'complaints.view' },
    { label: 'Laporan', icon: ClipboardList, to: '/admin/laporan', name: 'admin.reports', permission: 'reports.view', unavailable: true },
  ]},
  { label: 'SISTEM', items: [
    { label: 'Audit Log', icon: ScrollText, to: '/admin/audit-log', name: 'admin.audit', superAdminOnly: true },
    { label: 'Pengaturan', icon: Settings, to: '/admin/pengaturan', name: 'admin.settings', unavailable: true },
  ]},
]
const pageTitle = computed(() => route.meta.title || 'Dashboard')
const pageDescription = computed(() => route.meta.description || 'Ringkasan dan pemantauan sistem informasi tata ruang.')
const canSeeNavItem = (item) => {
  // Super Admin dibatasi hanya ke Pengguna, Role & Hak Akses, dan Audit Log.
  if (auth.isSuperAdmin) return item.superAdminOnly === true || ['admin.hero-slides','admin.gallery','admin.site-content','admin.permit-applications'].includes(item.name)
  // Menu yang belum tersedia atau tidak diizinkan tidak ditampilkan sama sekali.
  if (item.unavailable || item.superAdminOnly) return false
  if (item.permissionAll) return auth.canAll(item.permissionAll)
  if (item.permission) return Array.isArray(item.permission)
    ? auth.canAny(item.permission)
    : auth.can(item.permission)
  return true
}
const visibleNavGroups = computed(() => navGroups
  .map(group => ({ ...group, items: group.items.filter(canSeeNavItem) }))
  .filter(group => group.items.length))
const displayName = computed(() => auth.user?.profile?.full_name || auth.user?.username || 'Pengguna')
const displayRole = computed(() => auth.roles.map(role => role.name || role.slug).join(', ') || 'Pengguna')
const initials = computed(() => displayName.value.split(' ').slice(0,2).map(part => part[0]).join('').toUpperCase())
function navigate(to) { mobileOpen.value = false; profileOpen.value = false; router.push(to) }
function toggleProfileMenu() { profileOpen.value = !profileOpen.value }
function closeProfileMenu() { profileOpen.value = false }
function closeNotificationMenu() { notificationOpen.value = false }
const notificationCount = computed(() => notifications.value.length)
const notificationIcon = (module) => {
  if (/spasial|rtrw|rdtr|layer|tematik/i.test(module)) return Database
  if (/berita/i.test(module)) return Newspaper
  if (/background/i.test(module)) return ImagePlus
  return FileText
}
const notificationTime = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Baru saja'
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))
  return seconds < 60 ? `${seconds} dtk lalu` : `${Math.floor(seconds / 60)} mnt lalu`
}
async function loadAdminBranding() {
  try {
    const content = unwrap(await simtaruApi.siteContent.publicIndex()) || {}
    adminLogoUrl.value = content['branding.logo']?.url || ''
  } catch {
    adminLogoUrl.value = ''
  }
}
function handleAdminLogoError() { adminLogoUrl.value = '' }

async function loadNotifications() {
  if (!auth.isAuthenticated) return
  try {
    const response = await adminNotificationApi.list()
    const payload = unwrap(response)
    const incoming = Array.isArray(payload?.items) ? payload.items : []
    const incomingIds = new Set(incoming.map((item) => String(item.id)))
    const newest = notificationsInitialized
      ? incoming.find((item) => !previousNotificationIds.has(String(item.id)))
      : null
    if (newest) {
      latestNotification.value = newest
      if (latestNotificationTimer) window.clearTimeout(latestNotificationTimer)
      latestNotificationTimer = window.setTimeout(() => { latestNotification.value = null }, 5000)
    }
    previousNotificationIds = incomingIds
    notificationsInitialized = true
    notifications.value = incoming
  } catch (error) {
    // Notifikasi bersifat tambahan; kegagalannya tidak boleh mengganggu dashboard.
    console.warn('Gagal memuat notifikasi SIMTARU:', error)
  }
}
function toggleNotifications() {
  notificationOpen.value = !notificationOpen.value
  if (notificationOpen.value) loadNotifications()
}
function notificationDestination(item) {
  const module = String(item.module || '').toLowerCase()
  if (module.includes('spasial')) return '/admin/data-spasial'
  if (module.includes('rtrw')) return '/admin/rtrw'
  if (module.includes('rdtr')) return '/admin/rdtr'
  if (module.includes('tematik')) return '/admin/data-tematik'
  if (module.includes('layer')) return '/admin/layers'
  if (module.includes('dokumen')) return '/admin/dokumen'
  if (module.includes('berita')) return '/admin/berita'
  if (module.includes('background')) return '/admin/background-beranda'
  if (module.includes('pengaduan')) return '/admin/pengaduan'
  if (module.includes('kategori')) return '/admin/kategori'
  return '/admin/dashboard'
}
function openNotification(item) {
  closeNotificationMenu()
  navigate(notificationDestination(item))
}
async function signOut() {
  closeProfileMenu()
  closeNotificationMenu()
  try { await auth.logout() } finally { router.replace('/login') }
}
onMounted(() => {
  loadAdminBranding()
  loadNotifications()
  notificationPoller = window.setInterval(loadNotifications, 2000)
  document.addEventListener('visibilitychange', handleNotificationVisibility)
})
function handleNotificationVisibility() {
  if (document.visibilityState === 'visible') loadNotifications()
}
onUnmounted(() => {
  if (notificationPoller) window.clearInterval(notificationPoller)
  document.removeEventListener('visibilitychange', handleNotificationVisibility)
  if (latestNotificationTimer) window.clearTimeout(latestNotificationTimer)
})
</script>
<template>
  <div class="admin-shell" :class="{ 'admin-shell--collapsed': collapsed }">
    <Transition name="admin-notification-toast"><div v-if="latestNotification" class="admin-live-toast" role="status" aria-live="polite"><span class="admin-live-toast__icon"><Bell :size="17"/></span><span><strong>{{ latestNotification.title }}</strong><small>{{ latestNotification.message }}</small></span><button type="button" aria-label="Tutup notifikasi" @click="latestNotification = null"><X :size="15"/></button></div></Transition>
    <Transition name="admin-mobile-shade"><button v-if="mobileOpen" class="admin-mobile-shade" aria-label="Tutup menu" @click="mobileOpen = false"></button></Transition>
    <aside class="admin-sidebar" :class="{ 'admin-sidebar--mobile-open': mobileOpen }">
      <div class="admin-sidebar__brand">
        <span class="admin-brand-mark"><img v-if="adminLogoUrl" :src="adminLogoUrl" alt="Logo SIMTARU" @error="handleAdminLogoError"/><Layers3 v-else :size="23"/></span>
        <span v-if="!collapsed" class="admin-brand-copy"><strong>SIMTARU<span>.</span></strong><small>ADMINISTRATION</small></span>
        <button class="admin-sidebar__mobile-close" aria-label="Tutup menu" @click="mobileOpen = false"><X :size="18"/></button>
      </div>
      <div class="admin-sidebar__agency" v-if="!collapsed"><span class="admin-agency-dot"></span><span><strong>PEMERINTAH KABUPATEN</strong><small>KUTAI BARAT</small></span></div>
      <nav class="admin-nav" aria-label="Navigasi admin">
        <section v-for="group in visibleNavGroups" :key="group.label" class="admin-nav-group">
          <p v-if="!collapsed" class="admin-nav-heading">{{ group.label }}</p>
          <RouterLink v-for="item in group.items" :key="item.name" :to="item.to" class="admin-nav-link" :class="{ 'is-active': route.name === item.name }" :title="collapsed ? item.label : undefined" @click="mobileOpen = false">
            <component :is="item.icon" :size="18" :stroke-width="1.8"/><span v-if="!collapsed">{{ item.label }}</span>
          </RouterLink>
        </section>
      </nav>
      <div class="admin-sidebar__bottom">
        <div v-if="!collapsed" class="admin-help-card"><span class="admin-help-icon"><Settings :size="16"/></span><strong>Butuh bantuan?</strong><p>Pusat bantuan pengelolaan SIMTARU.</p><button @click="navigate('/admin/panduan')">Lihat panduan <ChevronRight :size="13"/></button></div>
        <button class="admin-collapse-btn" @click="collapsed = !collapsed"><PanelLeftClose v-if="!collapsed" :size="16"/><PanelLeftOpen v-else :size="16"/><span v-if="!collapsed">Ciutkan menu</span></button>
      </div>
    </aside>
    <div class="admin-main">
      <header class="admin-topbar">
        <div class="admin-topbar__left"><button class="admin-mobile-menu" aria-label="Buka menu" @click="mobileOpen = true"><Menu :size="20"/></button><div class="admin-breadcrumb"><span>SIMTARU</span><ChevronRight :size="13"/><strong>{{ pageTitle }}</strong></div></div>
        <div class="admin-topbar__right" @click="closeProfileMenu">
          <div class="admin-notification" @click.stop @keydown.esc="closeNotificationMenu">
            <button class="admin-icon-btn admin-notification__trigger" type="button" :aria-expanded="notificationOpen" aria-haspopup="dialog" aria-label="Buka notifikasi" @click="toggleNotifications">
              <Bell :size="18"/>
              <span v-if="notificationCount" class="admin-notification__badge">{{ notificationCount > 99 ? '99+' : notificationCount }}</span>
            </button>
            <Transition name="admin-dropdown">
              <section v-if="notificationOpen" class="admin-notification__panel" aria-label="Notifikasi aktivitas">
                <header class="admin-notification__header">
                  <div><strong>Notifikasi</strong><small>Aktivitas admin · tersimpan 5 menit</small></div>
                  <span>{{ notificationCount }}</span>
                </header>
                <div v-if="notifications.length" class="admin-notification__list">
                  <button v-for="item in notifications" :key="item.id" type="button" class="admin-notification__item" @click="openNotification(item)">
                    <span class="admin-notification__icon"><component :is="notificationIcon(item.module)" :size="16"/></span>
                    <span class="admin-notification__copy"><strong>{{ item.title }}</strong><small>{{ item.message }}</small><em><Clock3 :size="11"/> {{ notificationTime(item.created_at) }} · {{ item.module }}</em></span>
                  </button>
                </div>
                <div v-else class="admin-notification__empty"><Bell :size="22"/><strong>Belum ada aktivitas</strong><small>Aktivitas CRUD admin akan muncul di sini.</small></div>
                <footer class="admin-notification__footer">Notifikasi terhapus otomatis setelah 5 menit.</footer>
              </section>
            </Transition>
          </div>
          <div class="admin-user-dropdown" @click.stop @keydown.esc="closeProfileMenu">
            <button
              class="admin-user-menu"
              type="button"
              :aria-expanded="profileOpen"
              aria-haspopup="menu"
              aria-label="Buka menu akun"
              @click="toggleProfileMenu"
            >
              <span class="admin-avatar">{{ initials }}</span>
              <span class="admin-user-copy"><strong>{{ displayName }}</strong><small>{{ displayRole }}</small></span>
              <ChevronDown :size="14" class="admin-user-chevron" :class="{ 'is-open': profileOpen }"/>
            </button>
            <Transition name="admin-dropdown">
              <div v-if="profileOpen" class="admin-user-dropdown__panel" role="menu">
                <div class="admin-user-dropdown__identity">
                  <span class="admin-avatar">{{ initials }}</span>
                  <span><strong>{{ displayName }}</strong><small>{{ displayRole }}</small></span>
                </div>
                <div class="admin-user-dropdown__divider"></div>
                <RouterLink to="/akun/profil" role="menuitem" class="admin-user-dropdown__item" @click="closeProfileMenu">
                  <UserRound :size="16"/> Edit Profil
                </RouterLink>
                <button type="button" role="menuitem" class="admin-user-dropdown__item admin-user-dropdown__logout" @click="signOut">
                  <LogOut :size="16"/> Keluar
                </button>
              </div>
            </Transition>
          </div>
        </div>
      </header>
      <main class="admin-content"><div class="admin-page-heading"><div><p class="admin-eyebrow">SISTEM INFORMASI TATA RUANG · KUTAI BARAT</p><h1>{{ pageTitle }}</h1><p>{{ pageDescription }}</p></div><div class="admin-page-heading__meta"><span class="admin-live-dot"></span> Sesi API aktif <span class="admin-date">SIMTARU</span></div></div><RouterView/></main>
      <footer class="admin-footer"><span>© 2026 Pemerintah Kabupaten Kutai Barat</span><span>SIMTARU <b>v1.0</b> · Panel Administrasi</span></footer>
    </div>
  </div>
</template>

<style scoped>
.admin-brand-mark img{width:100%;height:100%;object-fit:contain;padding:3px;border-radius:inherit;display:block}
</style>
