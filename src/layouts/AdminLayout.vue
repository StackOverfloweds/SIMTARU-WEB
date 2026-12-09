<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router'
import {
  Layers3, LayoutDashboard, Map, Database, FileText, Users, Newspaper,
  ClipboardList, ScrollText, Settings, MapPinned, ShieldCheck, ChevronLeft, ChevronRight, Tags, MessageSquareWarning,
  Menu, X, Bell, Search, LogOut, ChevronDown, PanelLeftClose, PanelLeftOpen,
} from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const mobileOpen = ref(false)
const collapsed = ref(false)
const navGroups = [
  { label: 'MENU UTAMA', items: [
    { label: 'Dashboard', icon: LayoutDashboard, to: '/admin/dashboard', name: 'admin.dashboard' },
  ]},
  { label: 'PENGELOLAAN DATA', items: [
    { label: 'Data Spasial', icon: Database, to: '/admin/data-spasial', name: 'admin.spatial' },
    { label: 'Category', icon: Tags, to: '/admin/kategori', name: 'admin.categories' },
    { label: 'RTRW', icon: MapPinned, to: '/admin/rtrw', name: 'admin.rtrw' },
    { label: 'RDTR', icon: Map, to: '/admin/rdtr', name: 'admin.rdtr' },
    { label: 'Data Tematik', icon: Layers3, to: '/admin/data-tematik', name: 'admin.thematic' },
    { label: 'Peta & Layer', icon: Map, to: '/admin/layers', name: 'admin.layers' },
    { label: 'Wilayah Administrasi', icon: MapPinned, to: '/admin/wilayah', name: 'admin.regions' },
  ]},
  { label: 'KONTEN & LAYANAN', items: [
    { label: 'Document', icon: FileText, to: '/admin/dokumen', name: 'admin.documents' },
    { label: 'Pengguna', icon: Users, to: '/admin/pengguna', name: 'admin.users' },
    { label: 'Role & Hak Akses', icon: ShieldCheck, to: '/admin/hak-akses', name: 'admin.permissions' },
    { label: 'News', icon: Newspaper, to: '/admin/berita', name: 'admin.news' },
    { label: 'Complaint', icon: MessageSquareWarning, to: '/admin/pengaduan', name: 'admin.complaints' },
    { label: 'Laporan', icon: ClipboardList, to: '/admin/laporan', name: 'admin.reports' },
  ]},
  { label: 'SISTEM', items: [
    { label: 'Audit Log', icon: ScrollText, to: '/admin/audit-log', name: 'admin.audit' },
    { label: 'Pengaturan', icon: Settings, to: '/admin/pengaturan', name: 'admin.settings' },
  ]},
]
const pageTitle = computed(() => route.meta.title || 'Dashboard')
const pageDescription = computed(() => route.meta.description || 'Ringkasan dan pemantauan sistem informasi tata ruang.')
function navigate(to) { mobileOpen.value = false; router.push(to) }
function signOut() { router.push('/login') }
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
        <section v-for="group in navGroups" :key="group.label" class="admin-nav-group">
          <p v-if="!collapsed" class="admin-nav-heading">{{ group.label }}</p>
          <RouterLink v-for="item in group.items" :key="item.name" :to="item.to" class="admin-nav-link" :class="{ 'is-active': route.name === item.name }" :title="collapsed ? item.label : undefined" @click="mobileOpen = false">
            <component :is="item.icon" :size="18" :stroke-width="1.8"/><span v-if="!collapsed">{{ item.label }}</span><span v-if="!collapsed && item.name === 'admin.users'" class="admin-nav-count">12</span>
          </RouterLink>
        </section>
      </nav>
      <div class="admin-sidebar__bottom">
        <div v-if="!collapsed" class="admin-help-card"><span class="admin-help-icon"><Settings :size="16"/></span><strong>Butuh bantuan?</strong><p>Pusat bantuan pengelolaan SIMTARU.</p><button @click="navigate('/admin/pengaturan')">Lihat panduan <ChevronRight :size="13"/></button></div>
        <button class="admin-collapse-btn" @click="collapsed = !collapsed"><PanelLeftClose v-if="!collapsed" :size="16"/><PanelLeftOpen v-else :size="16"/><span v-if="!collapsed">Ciutkan menu</span></button>
      </div>
    </aside>
    <div class="admin-main">
      <header class="admin-topbar">
        <div class="admin-topbar__left"><button class="admin-mobile-menu" aria-label="Buka menu" @click="mobileOpen = true"><Menu :size="20"/></button><div class="admin-breadcrumb"><span>SIMTARU</span><ChevronRight :size="13"/><strong>{{ pageTitle }}</strong></div></div>
        <div class="admin-topbar__right"><div class="admin-search"><Search :size="16"/><input placeholder="Cari menu atau data..." aria-label="Cari menu atau data"/><kbd>⌘ K</kbd></div><button class="admin-icon-btn" aria-label="Notifikasi"><Bell :size="18"/><i></i></button><div class="admin-user-menu"><span class="admin-avatar">AD</span><span class="admin-user-copy"><strong>Administrator</strong><small>Super Admin</small></span><ChevronDown :size="14"/></div><button class="admin-logout" title="Keluar" @click="signOut"><LogOut :size="17"/></button></div>
      </header>
      <main class="admin-content"><div class="admin-page-heading"><div><p class="admin-eyebrow">SISTEM INFORMASI TATA RUANG · KUTAI BARAT</p><h1>{{ pageTitle }}</h1><p>{{ pageDescription }}</p></div><div class="admin-page-heading__meta"><span class="admin-live-dot"></span> Sistem simulasi <span class="admin-date">9 Desember 2026</span></div></div><RouterView/></main>
      <footer class="admin-footer"><span>© 2026 Pemerintah Kabupaten Kutai Barat</span><span>SIMTARU <b>v1.0</b> · Panel Administrasi</span></footer>
    </div>
  </div>
</template>
