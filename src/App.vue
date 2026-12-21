<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Layers3 } from 'lucide-vue-next'
import { useLoadingStore } from './stores/loading'
import AppGlobalLoader from './components/common/AppGlobalLoader.vue'
import { simtaruApi } from './services/simtaru'
import { unwrap } from './services/api'
import PublicNavbar from './components/public/PublicNavbar.vue'
import PublicFooter from './components/public/PublicFooter.vue'

const route = useRoute()
const loadingStore = useLoadingStore()
const showSplash = ref(true)
const splashProgress = ref(0)
const showPublicChrome = computed(() => ['public', 'webgis'].includes(route.meta.layout))
const showPublicFooter = computed(() => route.meta.layout === 'public')
const showRouteLoader = ref(false)
let routeLoaderTimer = null

const routeLoaderLabel = computed(() => {
  const labels = {
    'auth.login': 'Menyiapkan halaman masuk...',
    'auth.register': 'Menyiapkan halaman pendaftaran...',
    'public.home': 'Kembali ke beranda...',
    'public.webgis': 'Menyiapkan peta interaktif...',
    'dashboard.preview': 'Menyiapkan dashboard...',
    'admin.dashboard': 'Menyiapkan dashboard administrasi...',
    'admin.spatial': 'Menyiapkan data spasial...',
    'admin.rtrw': 'Menyiapkan modul RTRW...',
    'admin.rdtr': 'Menyiapkan modul RDTR...',
  }

  return labels[route.name] || 'Menyiapkan halaman...'
})

watch(
  () => route.fullPath,
  (nextPath, previousPath) => {
    if (!previousPath || nextPath === previousPath) {
      return
    }

    if (routeLoaderTimer) {
      window.clearTimeout(routeLoaderTimer)
    }

    showRouteLoader.value = true
    routeLoaderTimer = window.setTimeout(() => {
      showRouteLoader.value = false
      routeLoaderTimer = null
    }, 560)
  },
)

onBeforeUnmount(() => {
  if (routeLoaderTimer) {
    window.clearTimeout(routeLoaderTimer)
  }
})

const themePalettes = {
  samudra: {
    primary: '#17366B',
    dark: '#10264B',
    light: '#244B88',
    accent: '#F7C928',
    accentHover: '#E9B916',
    background: '#F4F7FC',
    surface: '#FFFFFF',
  },
  rimba: {
    primary: '#245B45',
    dark: '#153D2D',
    light: '#34785B',
    accent: '#D7B85A',
    accentHover: '#C6A448',
    background: '#F3F7F3',
    surface: '#FFFFFF',
  },
  emas: {
    primary: '#34445F',
    dark: '#202D43',
    light: '#526782',
    accent: '#D69A55',
    accentHover: '#C1843F',
    background: '#F7F5F1',
    surface: '#FFFFFF',
  },
  minimal: {
    primary: '#343B45',
    dark: '#1F252D',
    light: '#59636F',
    accent: '#8EA6BE',
    accentHover: '#7895B1',
    background: '#F4F5F6',
    surface: '#FFFFFF',
  },
  terang: {
    primary: '#1769AA',
    dark: '#104B7A',
    light: '#2C87C9',
    accent: '#F4C542',
    accentHover: '#E2B62F',
    background: '#F2F8FD',
    surface: '#FFFFFF',
  },
}

function applyTheme(name, customPalette = null) {
  const isCustom = name === 'custom' && customPalette
  const palette = isCustom
    ? customPalette
    : themePalettes[name] || themePalettes.samudra
  const root = document.documentElement

  root.dataset.theme = isCustom
    ? 'custom'
    : name in themePalettes
      ? name
      : 'samudra'

  root.style.setProperty('--color-primary', palette.primary)
  root.style.setProperty('--color-brand', palette.primary)
  root.style.setProperty('--color-primary-dark', palette.dark)
  root.style.setProperty('--color-brand-dark', palette.dark)
  root.style.setProperty('--color-primary-light', palette.light)
  root.style.setProperty('--color-accent', palette.accent)
  root.style.setProperty('--color-gold', palette.accent)
  root.style.setProperty('--color-accent-hover', palette.accentHover)
  root.style.setProperty('--color-background', palette.background)
  root.style.setProperty('--color-page', palette.background)
  root.style.setProperty('--color-surface', palette.surface)
  root.style.setProperty('--color-panel', palette.surface)

  try {
    localStorage.setItem('simtaru-theme-cache', JSON.stringify({ theme: root.dataset.theme, palette }))
  } catch { /* localStorage disabled/unavailable: next load just skips the sync pre-paint theme */ }
}

async function loadPublicTheme() {
  try {
    const content = unwrap(await simtaruApi.siteContent.publicIndex()) || {}

    applyTheme(
      content['theme.active'] || 'samudra',
      content['theme.custom'] || null,
    )
  } catch {
    applyTheme('samudra')
  }
}

onMounted(async () => {
  loadPublicTheme()

  const progressStages = [
    { value: 18, delay: 120 },
    { value: 36, delay: 180 },
    { value: 57, delay: 220 },
    { value: 76, delay: 220 },
    { value: 92, delay: 180 },
  ]

  for (const stage of progressStages) {
    await new Promise((resolve) => window.setTimeout(resolve, stage.delay))
    splashProgress.value = stage.value
  }

  await nextTick()
  splashProgress.value = 100
  loadingStore.finishBoot()

  await new Promise((resolve) => window.setTimeout(resolve, 280))
  showSplash.value = false
})
</script>

<template>
  <div class="min-h-screen bg-page">
    <Transition name="splash">
      <div v-if="showSplash" class="splash-screen">
        <div class="splash-orb splash-orb--one"></div>
        <div class="splash-orb splash-orb--two"></div>

        <div class="splash-content">
          <div class="splash-logo">
            <Layers3 :size="34" stroke-width="1.8" />
          </div>
          <p class="splash-kicker">PEMERINTAH KABUPATEN KUTAI BARAT</p>
          <h1>SIMTARU</h1>
          <p class="splash-subtitle">Sistem Informasi Tata Ruang</p>

          <div
            class="splash-progress"
            role="progressbar"
            :aria-valuenow="splashProgress"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <span :style="{ width: `${splashProgress}%` }"></span>
          </div>

          <div class="splash-progress-meta">
            <p class="splash-loading">
              {{ splashProgress === 100 ? 'Aplikasi siap digunakan' : 'Menyiapkan lingkungan aplikasi...' }}
            </p>
            <strong>{{ splashProgress }}%</strong>
          </div>
        </div>

        <span class="splash-version">SISTEM INFORMASI TATA RUANG · 1.0</span>
      </div>
    </Transition>

    <AppGlobalLoader />
    <PublicNavbar v-if="showPublicChrome" />

    <RouterView v-slot="{ Component, route: viewRoute }">
      <Transition name="route-page" mode="out-in" appear>
        <component :is="Component" :key="viewRoute.fullPath" />
      </Transition>
    </RouterView>

    <PublicFooter v-if="showPublicFooter" />

    <Transition name="route-loader">
      <div
        v-if="showRouteLoader"
        class="route-transition-loader"
        role="status"
        aria-live="polite"
        aria-label="Memuat halaman"
      >
        <div class="route-loader-glow route-loader-glow--one"></div>
        <div class="route-loader-glow route-loader-glow--two"></div>

        <div class="route-loader-card">
          <div class="route-loader-mark">
            <Layers3 :size="30" stroke-width="1.7" />
          </div>
          <div class="route-loader-brand">SIMTARU<span>.</span></div>
          <div class="route-loader-caption">SISTEM INFORMASI TATA RUANG</div>
          <div class="route-loader-indicator">
            <i></i>
            <i></i>
            <i></i>
          </div>
          <p>{{ routeLoaderLabel }}</p>
          <div class="route-loader-line">
            <span></span>
          </div>
        </div>

        <div class="route-loader-footnote">PEMERINTAH KABUPATEN KUTAI BARAT</div>
      </div>
    </Transition>
  </div>
</template>

<style>
@import './assets/styles/public.css';
@import './assets/styles/auth.css';
@import './assets/styles/admin.css';
@import './assets/styles/webgis.css';

#app > .min-h-screen {
  padding-top: 0 !important;
}

.splash-screen {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: radial-gradient(
    circle at 50% 38%,
    #244b88 0%,
    var(--color-primary) 45%,
    var(--color-primary-dark) 100%
  );
  color: #fff;
}

.splash-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px;
  text-align: center;
}

.splash-logo {
  display: grid;
  width: 76px;
  height: 76px;
  place-items: center;
  margin-bottom: 25px;
  border: 1px solid rgba(247, 201, 40, 0.4);
  border-radius: 23px;
  background: rgba(255, 255, 255, 0.07);
  color: var(--color-accent);
  box-shadow: 0 15px 45px rgba(0, 0, 0, 0.15);
  animation: simtaru-logo-breathe 2s ease-in-out infinite;
}

.splash-kicker {
  color: rgba(255, 255, 255, 0.58);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.2em;
}

.splash-content h1 {
  margin: 8px 0 0;
  color: #fff;
  font-size: 38px;
  font-weight: 900;
  letter-spacing: 0.18em;
}

.splash-subtitle {
  margin-top: 2px;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  letter-spacing: 0.06em;
}

.splash-progress {
  width: 220px;
  height: 4px;
  margin-top: 35px;
  overflow: hidden;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.18);
}

.splash-progress span {
  display: block;
  height: 100%;
  border-radius: 9px;
  background: var(--color-accent);
  transition: width 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.splash-progress-meta {
  display: flex;
  width: 220px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}

.splash-loading {
  margin: 0;
  color: rgba(255, 255, 255, 0.65);
  font-size: 10px;
}

.splash-progress-meta strong {
  color: var(--color-accent);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.splash-version {
  position: absolute;
  bottom: 26px;
  color: rgba(255, 255, 255, 0.3);
  font-size: 9px;
  letter-spacing: 0.15em;
}

.splash-orb {
  position: absolute;
  width: 540px;
  height: 540px;
  border: 1px solid rgba(255, 255, 255, 0.055);
  border-radius: 50%;
  pointer-events: none;
}

.splash-orb--one {
  transform: scale(1.25);
}

.splash-orb--two {
  transform: scale(1.65);
}

.splash-enter-active,
.splash-leave-active {
  transition: opacity 0.45s ease, visibility 0.45s ease;
}

.splash-leave-to {
  opacity: 0;
  visibility: hidden;
}

.route-transition-loader {
  position: fixed;
  inset: 0;
  z-index: 2600;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: radial-gradient(
    ellipse at 50% 42%,
    rgba(36, 75, 136, 0.98),
    rgba(23, 54, 107, 0.99) 48%,
    var(--color-primary-dark) 100%
  );
  color: #fff;
  backdrop-filter: blur(12px);
}

.route-loader-card {
  position: relative;
  z-index: 1;
  display: flex;
  min-width: min(320px, calc(100vw - 48px));
  flex-direction: column;
  align-items: center;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 28px;
  padding: 38px 34px 32px;
  background: linear-gradient(
    145deg,
    rgba(255, 255, 255, 0.1),
    rgba(255, 255, 255, 0.035)
  );
  box-shadow: 0 28px 90px rgba(0, 0, 0, 0.22);
  animation: route-card-in 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.route-loader-mark {
  display: grid;
  width: 66px;
  height: 66px;
  place-items: center;
  margin-bottom: 17px;
  border: 1px solid rgba(247, 201, 40, 0.48);
  border-radius: 21px;
  background: rgba(247, 201, 40, 0.09);
  color: var(--color-accent);
  box-shadow: 0 10px 34px rgba(0, 0, 0, 0.12);
  animation: simtaru-logo-breathe 1.8s ease-in-out infinite;
}

.route-loader-brand {
  font-size: 25px;
  font-weight: 900;
  letter-spacing: 0.16em;
}

.route-loader-brand span {
  color: var(--color-accent);
}

.route-loader-caption {
  margin-top: 4px;
  color: rgba(255, 255, 255, 0.48);
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.19em;
}

.route-loader-indicator {
  display: flex;
  height: 22px;
  align-items: center;
  gap: 5px;
  margin-top: 27px;
}

.route-loader-indicator i {
  width: 5px;
  height: 13px;
  border-radius: 5px;
  background: var(--color-accent);
  animation: route-bars 0.85s ease-in-out infinite;
}

.route-loader-indicator i:nth-child(2) {
  height: 20px;
  animation-delay: 0.13s;
}

.route-loader-indicator i:nth-child(3) {
  animation-delay: 0.26s;
}

.route-loader-card p {
  margin: 10px 0 0;
  color: rgba(255, 255, 255, 0.78);
  font-size: 11px;
  letter-spacing: 0.025em;
}

.route-loader-line {
  width: 190px;
  height: 3px;
  margin-top: 20px;
  overflow: hidden;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.15);
}

.route-loader-line span {
  display: block;
  width: 38%;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #e9b916, #fff0a8, var(--color-accent));
  animation: route-line 1.05s ease-in-out infinite;
}

.route-loader-glow {
  position: absolute;
  width: 420px;
  height: 420px;
  border: 1px solid rgba(255, 255, 255, 0.055);
  border-radius: 50%;
  pointer-events: none;
}

.route-loader-glow--one {
  transform: scale(1.05);
  animation: route-orbit 12s linear infinite;
}

.route-loader-glow--two {
  transform: scale(1.48);
  animation: route-orbit 18s linear infinite reverse;
}

.route-loader-footnote {
  position: absolute;
  bottom: 25px;
  color: rgba(255, 255, 255, 0.32);
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.18em;
}

.route-loader-enter-active,
.route-loader-leave-active {
  transition: opacity 0.28s ease, backdrop-filter 0.28s ease;
}

.route-loader-enter-from,
.route-loader-leave-to {
  opacity: 0;
}

.route-page-enter-active,
.route-page-leave-active {
  transition:
    opacity 0.24s ease,
    transform 0.32s cubic-bezier(0.2, 0.7, 0.2, 1),
    filter 0.32s ease;
}

.route-page-enter-from {
  opacity: 0;
  transform: translateY(12px);
  filter: blur(3px);
}

.route-page-leave-to {
  opacity: 0;
  transform: translateY(-7px);
  filter: blur(2px);
}

@keyframes route-card-in {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.97);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes route-bars {
  0%,
  100% {
    transform: scaleY(0.55);
    opacity: 0.6;
  }

  50% {
    transform: scaleY(1);
    opacity: 1;
  }
}

@keyframes route-line {
  from {
    transform: translateX(-115%);
  }

  to {
    transform: translateX(280%);
  }
}

@keyframes route-orbit {
  to {
    transform: rotate(360deg) scale(1.05);
  }
}

@keyframes simtaru-logo-breathe {
  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-5px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .route-loader-mark,
  .route-loader-indicator i,
  .route-loader-line span,
  .route-loader-glow {
    animation: none;
  }

  .route-page-enter-active,
  .route-page-leave-active,
  .route-loader-enter-active,
  .route-loader-leave-active {
    transition: none;
  }
}

@media (max-width: 767px) {
  .splash-progress,
  .splash-progress-meta {
    width: min(220px, 70vw);
  }
}
</style>
