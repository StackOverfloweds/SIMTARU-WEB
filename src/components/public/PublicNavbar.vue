<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowUpRight,
  ChevronDown,
  LayoutDashboard,
  Layers3,
  LogOut,
  Menu,
  UserRound,
  X,
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { simtaruApi } from '@/services/simtaru'
import { unwrap } from '@/services/api'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const accountMenuOpen = ref(false)
const mobileOpen = ref(false)
const mobileGroups = ref({})
const scrolled = ref(false)
const logoUrl = ref('')

const isWebgis = computed(() => route.name === 'public.webgis')
const displayName = computed(() => (
  auth.user?.profile?.full_name
  || auth.user?.full_name
  || auth.user?.name
  || auth.user?.username
  || 'Pengguna'
))
const userInitials = computed(() => (
  displayName.value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'U'
))
const canOpenAdmin = computed(() => auth.roleSlugs.some((role) => (
  ['super-admin', 'admin', 'operator'].includes(role)
)))

const navigationGroups = [
  {
    label: 'Profile',
    items: [
      { label: 'Visi dan Misi', to: '/i4z5' },
      { label: 'Struktur Organisasi', to: '/i4z5#struktur-organisasi' },
    ],
  },
  {
    label: 'Layanan',
    items: [
      { label: 'WebGIS Tata Ruang', to: '/webgis' },
      { label: 'Dokumen Tata Ruang', to: '/dokumen' },
      { label: 'Layanan Pengajuan Izin Usaha', to: '/pengajuan-izin-usaha' },
      { label: 'Layanan Pengaduan', to: '/pengaduan' },
    ],
  },
  {
    label: 'Publikasi',
    items: [
      { label: 'Galeri', to: '/galeri' },
      { label: 'Video', to: '/video' },
    ],
  },
]

const informationGroup = {
  label: 'Informasi',
  items: [
    { label: 'Berita', to: '/berita' },
    { label: 'FAQ', to: '/faq' },
    { label: 'Kontak', to: '/#kontak' },
  ],
}

const onScroll = () => {
  scrolled.value = window.scrollY > 12
}

const closeMenu = () => {
  mobileOpen.value = false
  mobileGroups.value = {}
}

const closeAccountMenu = () => {
  accountMenuOpen.value = false
}

const toggleGroup = (label) => {
  mobileGroups.value = {
    ...mobileGroups.value,
    [label]: !mobileGroups.value[label],
  }
}

const toggleAccountMenu = () => {
  accountMenuOpen.value = !accountMenuOpen.value
}

// Dropdown desktop murni CSS (:hover/:focus-within), tanpa state. Klik salah
// satu tujuan memberi fokus ke link itu secara persisten pada beberapa
// browser, jadi :focus-within tetap aktif dan dropdown tidak tertutup
// otomatis setelah navigasi. Lepas fokusnya begitu diklik.
const blurDropdownItem = (event) => {
  event.currentTarget?.blur()
}

async function loadBranding() {
  try {
    const content = unwrap(await simtaruApi.siteContent.publicIndex()) || {}
    logoUrl.value = content['branding.logo']?.url || ''
  } catch {
    logoUrl.value = ''
  }
}

async function handleLogout() {
  closeAccountMenu()
  closeMenu()

  try {
    await auth.logout()
  } finally {
    await router.push('/')
  }
}

watch(() => route.fullPath, () => {
  closeMenu()
  closeAccountMenu()
})

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  loadBranding()
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <header
    class="public-nav"
    :class="{
      'public-nav--scrolled': scrolled || isWebgis,
      'public-nav--open': mobileOpen,
    }"
  >
    <div class="public-nav__inner">
      <RouterLink
        to="/"
        class="public-brand"
        aria-label="SIMTARU beranda"
        @click="closeMenu"
      >
        <span class="public-brand__mark">
          <img v-if="logoUrl" :src="logoUrl" alt="Logo SIMTARU" />
          <Layers3 v-else :size="25" stroke-width="1.8" />
        </span>
        <span class="public-brand__copy">
          <strong>SIMTARU</strong>
          <small>SISTEM INFORMASI TATA RUANG</small>
          <small>KABUPATEN KUTAI BARAT</small>
        </span>
      </RouterLink>

      <nav class="public-nav__links" aria-label="Navigasi utama">
        <RouterLink to="/" class="public-nav__link">Beranda</RouterLink>
        <div
          v-for="group in navigationGroups"
          :key="group.label"
          class="public-nav__dropdown"
        >
          <button
            class="public-nav__link public-nav__dropdown-trigger"
            type="button"
            aria-haspopup="true"
          >
            {{ group.label }}
            <ChevronDown :size="14" />
          </button>
          <div class="public-nav__dropdown-menu">
            <RouterLink
              v-for="item in group.items"
              :key="item.label"
              :to="item.to"
              class="public-nav__dropdown-item"
              @click="blurDropdownItem"
            >
              {{ item.label }}
            </RouterLink>
          </div>
        </div>
        <RouterLink to="/panduan-layanan" class="public-nav__link">
          Panduan Layanan
        </RouterLink>
        <div class="public-nav__dropdown">
          <button
            class="public-nav__link public-nav__dropdown-trigger"
            type="button"
            aria-haspopup="true"
          >
            {{ informationGroup.label }}
            <ChevronDown :size="14" />
          </button>
          <div class="public-nav__dropdown-menu">
            <RouterLink
              v-for="item in informationGroup.items"
              :key="item.label"
              :to="item.to"
              class="public-nav__dropdown-item"
              @click="blurDropdownItem"
            >
              {{ item.label }}
            </RouterLink>
          </div>
        </div>
      </nav>

      <div class="public-nav__actions">
        <div
          v-if="auth.isAuthenticated"
          class="public-account"
          @keydown.esc="closeAccountMenu"
        >
          <button
            class="public-account__trigger"
            type="button"
            :aria-expanded="accountMenuOpen"
            aria-haspopup="menu"
            @click="toggleAccountMenu"
          >
            <span class="public-account__avatar">{{ userInitials }}</span>
            <span class="public-account__identity">
              <strong>{{ displayName }}</strong>
              <small>{{ auth.roleSlugs[0] || 'Pengguna' }}</small>
            </span>
            <ChevronDown
              :size="15"
              class="public-account__chevron"
              :class="{ 'is-open': accountMenuOpen }"
            />
          </button>
          <Transition name="account-menu">
            <div v-if="accountMenuOpen" class="public-account__menu" role="menu">
              <div class="public-account__menu-head">
                <span class="public-account__avatar">{{ userInitials }}</span>
                <div>
                  <strong>{{ displayName }}</strong>
                  <small>{{ auth.user?.email || auth.user?.profile?.email || 'Akun SIMTARU' }}</small>
                </div>
              </div>
              <RouterLink
                to="/akun/profil"
                class="public-account__item"
                role="menuitem"
                @click="closeAccountMenu"
              >
                <UserRound :size="16" />
                Profil Saya
              </RouterLink>
              <RouterLink
                v-if="canOpenAdmin"
                to="/admin/dashboard"
                class="public-account__item"
                role="menuitem"
                @click="closeAccountMenu"
              >
                <LayoutDashboard :size="16" />
                Dashboard Admin
              </RouterLink>
              <button
                class="public-account__item public-account__item--logout"
                type="button"
                role="menuitem"
                @click="handleLogout"
              >
                <LogOut :size="16" />
                Keluar
              </button>
            </div>
          </Transition>
        </div>
        <RouterLink v-else to="/login" class="public-login">
          Masuk
          <ArrowUpRight :size="15" />
        </RouterLink>
        <button
          class="public-menu-toggle"
          type="button"
          :aria-expanded="mobileOpen"
          aria-label="Buka navigasi"
          @click="mobileOpen = !mobileOpen"
        >
          <X v-if="mobileOpen" :size="22" />
          <Menu v-else :size="22" />
        </button>
      </div>
    </div>

    <Transition name="mobile-nav">
      <nav v-if="mobileOpen" class="public-mobile-menu" aria-label="Navigasi mobile">
        <RouterLink to="/" @click="closeMenu">Beranda</RouterLink>
        <section
          v-for="group in navigationGroups"
          :key="group.label"
          class="public-mobile-group"
        >
          <button type="button" @click="toggleGroup(group.label)">
            {{ group.label }}
            <ChevronDown
              :size="16"
              :class="{ 'is-open': mobileGroups[group.label] }"
            />
          </button>
          <div v-if="mobileGroups[group.label]" class="public-mobile-submenu">
            <RouterLink
              v-for="item in group.items"
              :key="item.label"
              :to="item.to"
              @click="closeMenu"
            >
              {{ item.label }}
            </RouterLink>
          </div>
        </section>
        <RouterLink to="/panduan-layanan" @click="closeMenu">
          Panduan Layanan
        </RouterLink>
        <section class="public-mobile-group">
          <button type="button" @click="toggleGroup(informationGroup.label)">
            {{ informationGroup.label }}
            <ChevronDown
              :size="16"
              :class="{ 'is-open': mobileGroups[informationGroup.label] }"
            />
          </button>
          <div
            v-if="mobileGroups[informationGroup.label]"
            class="public-mobile-submenu"
          >
            <RouterLink
              v-for="item in informationGroup.items"
              :key="item.label"
              :to="item.to"
              @click="closeMenu"
            >
              {{ item.label }}
            </RouterLink>
          </div>
        </section>
        <template v-if="auth.isAuthenticated">
          <div class="public-mobile-account">
            <span class="public-account__avatar">{{ userInitials }}</span>
            <div>
              <strong>{{ displayName }}</strong>
              <small>{{ auth.roleSlugs[0] || 'Pengguna' }}</small>
            </div>
          </div>
          <RouterLink to="/akun/profil" class="public-mobile-login" @click="closeMenu">
            <UserRound :size="16" />
            Profil Saya
          </RouterLink>
          <RouterLink
            v-if="canOpenAdmin"
            to="/admin/dashboard"
            class="public-mobile-login"
            @click="closeMenu"
          >
            <LayoutDashboard :size="16" />
            Dashboard Admin
          </RouterLink>
          <button type="button" class="public-mobile-logout" @click="handleLogout">
            <LogOut :size="16" />
            Keluar
          </button>
        </template>
        <RouterLink
          v-else
          to="/login"
          class="public-mobile-login"
          @click="closeMenu"
        >
          Masuk ke Sistem
          <ArrowUpRight :size="16" />
        </RouterLink>
      </nav>
    </Transition>
  </header>
</template>

<style scoped>
.public-nav__dropdown {
  position: relative;
}

.public-nav__dropdown::after {
  position: absolute;
  top: 100%;
  left: 0;
  width: 100%;
  height: 18px;
  content: "";
}

.public-nav__dropdown-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.public-nav__dropdown-menu {
  position: absolute;
  top: calc(100% + 18px);
  left: 0;
  z-index: 1200;
  display: grid;
  min-width: 245px;
  gap: 3px;
  padding: 8px;
  border: 1px solid rgba(23, 54, 107, 0.1);
  border-radius: 13px;
  background: #fff;
  box-shadow: 0 18px 50px rgba(17, 38, 75, 0.16);
  opacity: 0;
  pointer-events: none;
  transform: translateY(6px);
  transition: opacity 160ms ease, transform 160ms ease;
}

.public-nav__dropdown:hover .public-nav__dropdown-menu,
.public-nav__dropdown:focus-within .public-nav__dropdown-menu {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0);
}

.public-nav__dropdown-item {
  border-radius: 8px;
  padding: 10px 11px;
  color: #30415e;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
  text-decoration: none;
  white-space: nowrap;
}

.public-nav__dropdown-item:hover {
  background: #f3f6fb;
  color: var(--color-primary);
}

.public-brand__mark img {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: contain;
  padding: 5px;
}

.public-brand__fallback {
  font-size: 25px;
  font-weight: 900;
}

.public-brand__copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.public-brand__copy small {
  font-size: 7px;
  letter-spacing: 0.08em;
}

.public-account {
  position: relative;
}

.public-account__trigger {
  display: flex;
  align-items: center;
  gap: 9px;
  border: 1px solid rgba(23, 54, 107, 0.13);
  border-radius: 999px;
  padding: 5px 11px 5px 5px;
  background: rgba(255, 255, 255, 0.82);
  color: var(--color-primary);
  cursor: pointer;
  max-width: 230px;
}

.public-account__avatar {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--color-primary), var(--color-primary-light));
  color: var(--color-accent);
  font-size: 12px;
  font-weight: 800;
}

.public-account__identity {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-start;
}

.public-account__identity strong {
  max-width: 145px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.public-account__identity small {
  color: #71809a;
  font-size: 9px;
  text-transform: capitalize;
}

.public-account__chevron,
.public-mobile-group > button svg {
  transition: transform 200ms ease;
}

.public-account__chevron.is-open,
.public-mobile-group > button svg.is-open {
  transform: rotate(180deg);
}

.public-account__menu {
  position: absolute;
  top: calc(100% + 12px);
  right: 0;
  z-index: 1200;
  width: 250px;
  border: 1px solid rgba(23, 54, 107, 0.1);
  border-radius: 16px;
  padding: 8px;
  background: #fff;
  box-shadow: 0 18px 50px rgba(17, 38, 75, 0.18);
}

.public-account__menu-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
  border-bottom: 1px solid #edf0f5;
  padding: 10px 9px 13px;
}

.public-account__menu-head div {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.public-account__menu-head strong {
  color: var(--color-primary);
  font-size: 12px;
}

.public-account__menu-head small {
  overflow: hidden;
  color: #7b879b;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.public-account__item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  border: 0;
  border-radius: 9px;
  padding: 10px;
  background: transparent;
  color: #30415e;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  text-align: left;
  text-decoration: none;
}

.public-account__item:hover {
  background: #f3f6fb;
  color: var(--color-primary);
}

.public-account__item--logout,
.public-account__item--logout:hover {
  color: #b42318;
}

.public-mobile-group {
  border-bottom: 1px solid rgba(23, 54, 107, 0.08);
}

.public-mobile-group > button {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  border: 0;
  padding: 13px 4px;
  background: transparent;
  color: var(--color-primary);
  font: inherit;
  font-weight: 700;
  text-align: left;
}

.public-mobile-submenu {
  display: grid;
  gap: 2px;
  padding: 0 0 8px 13px;
}

.public-mobile-submenu a {
  padding: 9px 4px;
  color: #53647c;
  font-size: 12px;
}

.public-mobile-account {
  display: flex;
  align-items: center;
  gap: 10px;
  border-top: 1px solid rgba(23, 54, 107, 0.1);
  padding: 12px 4px;
}

.public-mobile-account > div {
  display: flex;
  flex-direction: column;
}

.public-mobile-account strong {
  color: var(--color-primary);
  font-size: 13px;
}

.public-mobile-account small {
  color: #7b879b;
  font-size: 10px;
  text-transform: capitalize;
}

.public-mobile-logout {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 9px;
  border: 0;
  padding: 13px 4px;
  background: transparent;
  color: #b42318;
  font: inherit;
  font-weight: 700;
  text-align: left;
}

.account-menu-enter-active,
.account-menu-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}

.account-menu-enter-from,
.account-menu-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

@media (max-width: 900px) {
  .public-account {
    display: none;
  }

  .public-nav__dropdown-menu {
    display: none;
  }
}
</style>
