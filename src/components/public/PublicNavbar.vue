<script setup>
import { ref, watch, onMounted, onUnmounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { Menu, X, Layers3, ArrowUpRight } from 'lucide-vue-next'

const route = useRoute()
const mobileOpen = ref(false)
const scrolled = ref(false)
const isWebgis = computed(() => route.name === 'public.webgis')
const links = [
  { label: 'Beranda', to: '/#beranda' },
  { label: 'Profil', to: '/#profil' },
  { label: 'Informasi Wilayah', to: '/#wilayah' },
  { label: 'WebGIS', to: '/webgis' },
  { label: 'Dokumen', to: '/dokumen' },
  { label: 'Berita', to: '/berita' },
  { label: 'Pengaduan', to: '/pengaduan' },
]
const onScroll = () => { scrolled.value = window.scrollY > 12 }
const closeMenu = () => { mobileOpen.value = false }
watch(() => route.fullPath, closeMenu)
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
      <RouterLink to="/login" class="public-login">Masuk <ArrowUpRight :size="15" /></RouterLink>
      <button class="public-menu-toggle" type="button" :aria-expanded="mobileOpen" aria-label="Toggle menu" @click="mobileOpen = !mobileOpen">
        <X v-if="mobileOpen" :size="22" /><Menu v-else :size="22" />
      </button>
    </div>
  </div>
  <Transition name="mobile-nav">
    <nav v-if="mobileOpen" class="public-mobile-menu" aria-label="Navigasi mobile">
      <RouterLink v-for="item in links" :key="item.label" :to="item.to" @click="closeMenu">{{ item.label }}</RouterLink>
      <RouterLink to="/login" class="public-mobile-login" @click="closeMenu">Masuk ke Sistem <ArrowUpRight :size="16" /></RouterLink>
    </nav>
  </Transition>
</header>
</template>
