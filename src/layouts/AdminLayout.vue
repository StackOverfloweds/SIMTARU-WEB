<script setup>
import { computed, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router'
import {
  Layers3, LayoutDashboard, Map, Database, FileText, Users, Newspaper,
  ClipboardList, ScrollText, Settings, MapPinned, ShieldCheck, ChevronLeft, ChevronRight, Tags, MessageSquareWarning,
  Menu, X, Bell, Search, LogOut, ChevronDown, PanelLeftClose, PanelLeftOpen, UserRound,
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const mobileOpen = ref(false)
const collapsed = ref(false)
const profileOpen = ref(false)
const navGroups = [
  { label: 'MENU UTAMA', items: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/admin/dashboard', name: 'admin.dashboard', permission: null },
  ]},
  { label: 'PENGELOLAAN DATA', items: [
    { label: 'Data Spasial', icon: Database, to: '/admin/data-spasial', name: 'admin.spatial', permission: 'gis.datasets.view' },
    { label: 'Category', icon: Tags, to: '/admin/kategori', name: 'admin.categories', permission: 'news-categories.view' },
    { label: 'RTRW', icon: MapPinned, to: '/admin/rtrw', name: 'admin.rtrw', permission: 'gis.plans.view' },
    { label: 'RDTR', icon: Map, to: '/admin/rdtr', name: 'admin.rdtr', permission: 'gis.plans.view' },
    { label: 'Data Tematik', icon: Layers3, to: '/admin/data-tematik', name: 'admin.thematic', permission: 'gis.thematic-data.view' },
    { label: 'Peta & Layer', icon: Map, to: '/admin/layers', name: 'admin.layers', permission: 'gis.layers.view' },
    { label: 'Wilayah Administrasi', icon: MapPinned, to: '/admin/wilayah', name: 'admin.regions', permission: 'regions.view', unavailable: true },
  ]},
  { label: 'KONTEN & LAYANAN', items: [
    { label: 'Document', icon: FileText, to: '/admin/dokumen', name: 'admin.documents', permission: 'documents.view' },
    { label: 'Pengguna', icon: Users, to: '/admin/pengguna', name: 'admin.users', permission: 'users.view', superAdminOnly: true },
    { label: 'Role & Hak Akses', icon: ShieldCheck, to: '/admin/hak-akses', name: 'admin.permissions', permissionAll: ['roles.view', 'permissions.view'], superAdminOnly: true },
    { label: 'News', icon: Newspaper, to: '/admin/berita', name: 'admin.news', permission: 'news.view' },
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
  if (auth.isSuperAdmin) return item.superAdminOnly === true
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
async function signOut() {
  closeProfileMenu()
  try { await auth.logout() } finally { router.replace('/login') }
}
</script>
<template>
  <div class="admin-shell" :class="{ 'admin-shell--collapsed': collapsed }">
    <Transition name="admin-mobile-shade"><button v-if="mobileOpen" class="admin-mobile-shade" aria-label="Tutup menu" @click="mobileOpen = false"></button></Transition>
    <aside class="admin-sidebar" :class="{ 'admin-sidebar--mobile-open': mobileOpen }">
      <div class="admin-sidebar__brand">
        <span class="admin-brand-mark"><Layers3 :size="23"/></span>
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
          <div class="admin-search"><Search :size="16"/><input placeholder="Cari menu atau data..." aria-label="Cari menu atau data"/><kbd>⌘ K</kbd></div>
          <button class="admin-icon-btn" aria-label="Notifikasi"><Bell :size="18"/><i></i></button>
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
