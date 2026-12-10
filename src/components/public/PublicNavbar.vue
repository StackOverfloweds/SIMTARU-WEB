<script setup>
import { ref, watch, onMounted, onUnmounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Menu, X, Layers3, ArrowUpRight, ChevronDown, UserRound, LogOut, LayoutDashboard } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const accountMenuOpen = ref(false)
const mobileOpen = ref(false)
const scrolled = ref(false)
const isWebgis = computed(() => route.name === 'public.webgis')
const displayName = computed(() => auth.user?.profile?.full_name || auth.user?.full_name || auth.user?.name || auth.user?.username || 'Pengguna')
const userInitials = computed(() => displayName.value.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0).toUpperCase()).join('') || 'U')
const isPublicUser = computed(() => auth.hasRole('public'))
const canOpenAdmin = computed(() => auth.roleSlugs.some(role => ['super-admin', 'admin', 'operator'].includes(role)))
const links = [
  { label: 'Beranda', to: '/#beranda' },
  { label: 'Pusat Pemerintahan', to: '/#wilayah' },
  { label: 'Informasi Wilayah', to: '/wilayah' },
  { label: 'WebGIS', to: '/webgis' },
  { label: 'Dokumen', to: '/dokumen' },
  { label: 'Berita', to: '/berita' },
  { label: 'Pengaduan', to: '/pengaduan' },
]
const onScroll = () => { scrolled.value = window.scrollY > 12 }
const closeMenu = () => { mobileOpen.value = false }
const closeAccountMenu = () => { accountMenuOpen.value = false }
async function handleLogout() {
  closeAccountMenu()
  closeMenu()
  try { await auth.logout() } finally { await router.push('/') }
}
function toggleAccountMenu() { accountMenuOpen.value = !accountMenuOpen.value }
watch(() => route.fullPath, () => { closeMenu(); closeAccountMenu() })
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
<header class="public-nav" :class="{ 'public-nav--scrolled': scrolled || isWebgis, 'public-nav--open': mobileOpen }">
  <div class="public-nav__inner">
    <RouterLink to="/" class="public-brand" aria-label="SIMTARU beranda" @click="closeMenu">
      <span class="public-brand__mark"><Layers3 :size="25" /></span>
      <span class="public-brand__copy"><strong>SIMTARU</strong><small>KABUPATEN KUTAI BARAT</small></span>
    </RouterLink>
    <nav class="public-nav__links" aria-label="Navigasi utama">
      <RouterLink v-for="item in links" :key="item.label" :to="item.to" class="public-nav__link">{{ item.label }}</RouterLink>
    </nav>
    <div class="public-nav__actions">
      <div v-if="auth.isAuthenticated" class="public-account" @keydown.esc="closeAccountMenu">
        <button class="public-account__trigger" type="button" :aria-expanded="accountMenuOpen" aria-haspopup="menu" @click="toggleAccountMenu">
          <span class="public-account__avatar">{{ userInitials }}</span>
          <span class="public-account__identity"><strong>{{ displayName }}</strong><small>{{ auth.roleSlugs[0] || 'Pengguna' }}</small></span>
          <ChevronDown :size="15" class="public-account__chevron" :class="{ 'is-open': accountMenuOpen }" />
        </button>
        <Transition name="account-menu">
          <div v-if="accountMenuOpen" class="public-account__menu" role="menu">
            <div class="public-account__menu-head"><span class="public-account__avatar">{{ userInitials }}</span><div><strong>{{ displayName }}</strong><small>{{ auth.user?.email || auth.user?.profile?.email || 'Akun SIMTARU' }}</small></div></div>
            <RouterLink to="/akun/profil" class="public-account__item" role="menuitem" @click="closeAccountMenu"><UserRound :size="16"/> Profil Saya</RouterLink>
            <RouterLink v-if="canOpenAdmin" to="/admin/dashboard" class="public-account__item" role="menuitem" @click="closeAccountMenu"><LayoutDashboard :size="16"/> Dashboard Admin</RouterLink>
            <button class="public-account__item public-account__item--logout" type="button" role="menuitem" @click="handleLogout"><LogOut :size="16"/> Keluar</button>
          </div>
        </Transition>
      </div>
      <RouterLink v-else to="/login" class="public-login">Masuk <ArrowUpRight :size="15" /></RouterLink>
      <button class="public-menu-toggle" type="button" :aria-expanded="mobileOpen" aria-label="Toggle menu" @click="mobileOpen = !mobileOpen">
        <X v-if="mobileOpen" :size="22" /><Menu v-else :size="22" />
      </button>
    </div>
  </div>
  <Transition name="mobile-nav">
    <nav v-if="mobileOpen" class="public-mobile-menu" aria-label="Navigasi mobile">
      <RouterLink v-for="item in links" :key="item.label" :to="item.to" @click="closeMenu">{{ item.label }}</RouterLink>
      <template v-if="auth.isAuthenticated">
        <div class="public-mobile-account"><span class="public-account__avatar">{{ userInitials }}</span><div><strong>{{ displayName }}</strong><small>{{ auth.roleSlugs[0] || 'Pengguna' }}</small></div></div>
        <RouterLink to="/akun/profil" class="public-mobile-login" @click="closeMenu"><UserRound :size="16"/> Profil Saya</RouterLink>
        <RouterLink v-if="canOpenAdmin" to="/admin/dashboard" class="public-mobile-login" @click="closeMenu"><LayoutDashboard :size="16"/> Dashboard Admin</RouterLink>
        <button type="button" class="public-mobile-logout" @click="handleLogout"><LogOut :size="16"/> Keluar</button>
      </template>
      <RouterLink v-else to="/login" class="public-mobile-login" @click="closeMenu">Masuk ke Sistem <ArrowUpRight :size="16" /></RouterLink>
    </nav>
  </Transition>
</header>
</template>

<style scoped>
.public-account{position:relative}.public-account__trigger{display:flex;align-items:center;gap:9px;border:1px solid rgba(23,54,107,.13);border-radius:999px;padding:5px 11px 5px 5px;background:rgba(255,255,255,.82);color:#17366b;cursor:pointer;max-width:230px}.public-account__avatar{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#17366b,#315b9b);color:#f7c928;font-size:12px;font-weight:800}.public-account__identity{display:flex;flex-direction:column;align-items:flex-start;min-width:0}.public-account__identity strong{max-width:145px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:1.35}.public-account__identity small{font-size:9px;text-transform:capitalize;color:#71809a}.public-account__chevron{transition:transform .2s}.public-account__chevron.is-open{transform:rotate(180deg)}.public-account__menu{position:absolute;right:0;top:calc(100% + 12px);z-index:1200;width:250px;padding:8px;border:1px solid rgba(23,54,107,.1);border-radius:16px;background:#fff;box-shadow:0 18px 50px rgba(17,38,75,.18)}.public-account__menu-head{display:flex;align-items:center;gap:10px;padding:10px 9px 13px;border-bottom:1px solid #edf0f5;margin-bottom:6px}.public-account__menu-head div{display:flex;flex-direction:column;min-width:0}.public-account__menu-head strong{font-size:12px;color:#17366b}.public-account__menu-head small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;color:#7b879b}.public-account__item{display:flex;width:100%;align-items:center;gap:10px;padding:10px;border:0;border-radius:9px;background:transparent;color:#30415e;text-decoration:none;text-align:left;font:inherit;font-size:12px;cursor:pointer}.public-account__item:hover{background:#f3f6fb;color:#17366b}.public-account__item--logout{color:#b42318}.public-account__item--logout:hover{background:#fff1f0;color:#b42318}.public-mobile-account{display:flex;align-items:center;gap:10px;padding:12px 4px;border-top:1px solid rgba(23,54,107,.1)}.public-mobile-account>div{display:flex;flex-direction:column}.public-mobile-account strong{font-size:13px;color:#17366b}.public-mobile-account small{font-size:10px;color:#7b879b;text-transform:capitalize}.public-mobile-logout{display:flex;align-items:center;gap:9px;width:100%;padding:13px 4px;border:0;background:transparent;color:#b42318;font:inherit;font-weight:700;text-align:left}.account-menu-enter-active,.account-menu-leave-active{transition:opacity .16s ease,transform .16s ease}.account-menu-enter-from,.account-menu-leave-to{opacity:0;transform:translateY(-5px)}@media(max-width:900px){.public-account{display:none}}
</style>
