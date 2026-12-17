<script setup>
import { nextTick, onMounted, ref } from 'vue'
import { ArrowDown, ArrowRight, Check, Layers3, Map, FileText, Newspaper, Users, ShieldCheck, Sparkles, Zap, Palette, PanelTop, LoaderCircle } from 'lucide-vue-next'
import { useLoadingStore } from '../stores/loading.js'
import { useScroll } from '../composables/useScroll'
import AppButton from '../components/common/AppButton.vue'
import AppCard from '../components/common/AppCard.vue'
import AppLoader from '../components/common/AppLoader.vue'
import AppGlobalLoader from '../components/common/AppGlobalLoader.vue'
import AppSkeleton from '../components/common/AppSkeleton.vue'
import AppBadge from '../components/common/AppBadge.vue'

const loadingStore = useLoadingStore()
const { isScrolled } = useScroll(8)
const showSplash = ref(true)
const splashProgress = ref(0)
const demoLoading = ref(false)
const showSkeleton = ref(true)
const splashLabel = 'Menyiapkan lingkungan aplikasi...'

const modules = [
  { title: 'WebGIS', description: 'Visualisasi peta dan informasi geografis wilayah.', icon: Map, number: '01' },
  { title: 'Data Spasial', description: 'Pengelolaan dataset, layer, dan informasi geospasial.', icon: Layers3, number: '02' },
  { title: 'Dokumen', description: 'Pusat informasi dan dokumen tata ruang.', icon: FileText, number: '03' },
  { title: 'Publikasi', description: 'Berita, pengumuman, dan informasi wilayah.', icon: Newspaper, number: '04' },
]

onMounted(async () => {
  // Progress tahapan inisialisasi UI, bukan persentase unduhan file.
  const stages = [
    { value: 18, delay: 120 },
    { value: 36, delay: 180 },
    { value: 57, delay: 220 },
    { value: 76, delay: 220 },
    { value: 92, delay: 180 },
  ]

  for (const stage of stages) {
    await new Promise((resolve) => window.setTimeout(resolve, stage.delay))
    splashProgress.value = stage.value
  }

  await nextTick()
  splashProgress.value = 100
  loadingStore.finishBoot()

  await new Promise((resolve) => window.setTimeout(resolve, 280))
  showSplash.value = false
})

function simulateRequest() {
  demoLoading.value = true
  loadingStore.setManualLoading(true)
  window.setTimeout(() => {
    demoLoading.value = false
    loadingStore.setManualLoading(false)
  }, 1600)
}

function toggleSkeleton() {
  showSkeleton.value = !showSkeleton.value
}
</script>

<template>
  <div class="min-h-screen bg-page">
    <Transition name="splash">
      <div v-if="showSplash" class="splash-screen">
        <div class="splash-orb splash-orb--one"></div>
        <div class="splash-orb splash-orb--two"></div>
        <div class="splash-content">
          <div class="splash-logo"><Layers3 :size="34" stroke-width="1.8" /></div>
          <p class="splash-kicker">PEMERINTAH KABUPATEN KUTAI BARAT</p>
          <h1>SIMTARU</h1>
          <p class="splash-subtitle">Sistem Informasi Tata Ruang</p>
          <div
            class="splash-progress"
            role="progressbar"
            :aria-valuenow="splashProgress"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Progres inisialisasi aplikasi"
          ><span :style="{ width: `${splashProgress}%` }"></span></div>
          <div class="splash-progress-meta">
            <p class="splash-loading">{{ splashProgress === 100 ? 'Aplikasi siap digunakan' : splashLabel }}</p>
            <strong>{{ splashProgress }}%</strong>
          </div>
        </div>
        <span class="splash-version">FOUNDATION PREVIEW · 0.1</span>
      </div>
    </Transition>

    <AppGlobalLoader />

    <header class="app-navbar" :class="{ 'is-scrolled': isScrolled }">
      <div class="container-app flex min-h-[76px] items-center justify-between gap-4">
        <a href="#top" class="flex items-center gap-3" aria-label="SIMTARU beranda">
          <span class="brand-mark"><Layers3 :size="23" /></span>
          <span class="leading-tight">
            <strong class="block text-base font-black tracking-[.08em] text-brand">SIMTARU</strong>
            <small class="block text-[10px] font-medium tracking-wide text-slate-500">SISTEM INFORMASI TATA RUANG</small>
          </span>
        </a>
        <div class="hidden items-center gap-7 text-xs font-semibold text-slate-600 md:flex">
          <a href="#foundation" class="nav-link">Foundation</a>
          <a href="#components" class="nav-link">Components</a>
          <a href="#motion" class="nav-link">Motion</a>
          <a href="#loading" class="nav-link">Loading</a>
        </div>
        <AppBadge variant="warning">DESIGN SYSTEM PREVIEW</AppBadge>
      </div>
    </header>

    <main id="top" v-reveal-all>
      <section class="hero-section">
        <div class="container-app relative z-10 grid items-center gap-12 py-20 lg:grid-cols-[1.12fr_.88fr] lg:py-28">
          <div class="animate-fade-up">
            <span class="hero-kicker"><Sparkles :size="14" /> DIGITAL SPATIAL INFORMATION PLATFORM</span>
            <h2 class="hero-title">Fondasi digital untuk <span>tata ruang</span> yang terintegrasi.</h2>
            <p class="mt-6 max-w-xl text-base leading-8 text-slate-500">Design system SIMTARU menjadi dasar visual dan interaksi untuk penyajian informasi wilayah, pengelolaan data spasial, dan layanan tata ruang Kabupaten Kutai Barat.</p>
            <div class="mt-8 flex flex-wrap gap-3">
              <AppButton size="lg" @click="simulateRequest" :loading="demoLoading">Uji Global Loading <ArrowRight :size="16" /></AppButton>
              <a href="#foundation" class="scroll-button">Lihat foundation <ArrowDown :size="15" /></a>
            </div>
            <div class="mt-10 flex flex-wrap gap-6 text-xs text-slate-500">
              <span class="inline-flex items-center gap-2"><Check :size="15" class="text-emerald-600" /> Vue 3 + JavaScript</span>
              <span class="inline-flex items-center gap-2"><Check :size="15" class="text-emerald-600" /> Tailwind CSS 4</span>
              <span class="inline-flex items-center gap-2"><Check :size="15" class="text-emerald-600" /> Responsive foundation</span>
            </div>
          </div>
          <div class="hero-visual">
            <div class="visual-topline"><span>SPATIAL INFORMATION SYSTEM</span><span class="live-dot">SYSTEM READY</span></div>
            <div class="visual-map">
              <div class="map-grid"></div>
              <svg viewBox="0 0 520 340" role="img" aria-label="Ilustrasi abstrak wilayah dan layer peta">
                <defs><linearGradient id="land" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#E9F0FA"/><stop offset="1" stop-color="#B8CBE5"/></linearGradient></defs>
                <path d="M92 52 158 35 206 59 250 42 302 65 355 51 405 88 431 139 410 180 437 222 393 267 337 280 291 311 242 288 196 304 151 270 108 278 79 235 92 191 61 151Z" fill="url(#land)" stroke="#7894B9" stroke-width="2"/>
                <path d="m107 84 66 18 29 46-21 50 34 43-25 41M206 59l-4 89 46 38-6 102M302 65l-50 121 39 45-54 57M405 88l-73 60 20 65-15 67M92 191l92-43 68 32 80-55 73 23" fill="none" stroke="#8FA7C7" stroke-width="2" stroke-dasharray="5 6"/>
                <path d="M125 214c56-48 84-38 119-4s74 34 105-9 55-35 83-18" fill="none" stroke="#D4A900" stroke-width="4" stroke-linecap="round"/>
                <circle cx="244" cy="210" r="8" fill="var(--color-primary)" stroke="white" stroke-width="4"/><circle cx="350" cy="201" r="7" fill="var(--color-primary)" stroke="white" stroke-width="4"/>
              </svg>
              <div class="map-label map-label--one">KUTAI BARAT</div><div class="map-label map-label--two">LAYER AKTIF · 04</div>
            </div>
            <div class="visual-footer"><span><i class="legend-dot"></i> Area administrasi</span><span><i class="legend-line"></i> Batas wilayah</span><span>GEO DATA OVERVIEW</span></div>
          </div>
        </div>
      </section>

      <section id="foundation" class="container-app section-block">
        <div class="mb-8 max-w-2xl"><span class="eyebrow">01 · FOUNDATION</span><h2 class="section-heading mt-3">Design tokens & visual language</h2><p class="muted-copy mt-3 leading-7">Nilai visual dasar yang dipakai secara konsisten pada halaman publik maupun area administrasi.</p></div>
        <div class="grid gap-5 lg:grid-cols-2">
          <AppCard>
            <div class="flex items-center justify-between"><h3 class="font-bold text-brand">Brand colors</h3><AppBadge variant="neutral">CORE PALETTE</AppBadge></div>
            <div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div v-for="color in [{name:'Navy',hex:'var(--color-primary)',class:'swatch-navy'},{name:'Deep Navy',hex:'var(--color-primary-dark)',class:'swatch-deep'},{name:'Gold',hex:'var(--color-accent)',class:'swatch-gold'},{name:'Page',hex:'#F4F7FC',class:'swatch-page'}]" :key="color.name" class="min-w-0"><div class="color-swatch" :class="color.class"></div><p class="mt-2 text-xs font-bold text-slate-700">{{ color.name }}</p><p class="text-[11px] text-slate-400">{{ color.hex }}</p></div>
            </div>
          </AppCard>
          <AppCard>
            <h3 class="font-bold text-brand">Typography scale</h3>
            <div class="mt-5 space-y-4"><div class="flex items-baseline justify-between border-b border-slate-100 pb-3"><span class="text-3xl font-black tracking-tight text-brand">Aa</span><span class="text-xs text-slate-400">Display · 32 px / 800</span></div><div class="flex items-baseline justify-between border-b border-slate-100 pb-3"><span class="text-xl font-bold text-brand">Heading</span><span class="text-xs text-slate-400">Heading · 20 px / 700</span></div><div class="flex items-baseline justify-between"><span class="text-sm text-slate-600">Body text untuk informasi.</span><span class="text-xs text-slate-400">Body · 14 px / 400</span></div></div>
          </AppCard>
        </div>
      </section>

      <section id="components" class="section-block bg-white">
        <div class="container-app">
          <div class="mb-8 max-w-2xl"><span class="eyebrow">02 · COMPONENTS</span><h2 class="section-heading mt-3">Komponen antarmuka</h2><p class="muted-copy mt-3 leading-7">Komponen reusable dengan state, ukuran, dan variasi visual yang konsisten.</p></div>
          <div class="grid gap-5 lg:grid-cols-2">
            <AppCard><h3 class="font-bold text-brand">Buttons</h3><div class="mt-5 flex flex-wrap gap-3"><AppButton>Primary</AppButton><AppButton variant="secondary">Secondary</AppButton><AppButton variant="outline">Outline</AppButton><AppButton variant="ghost">Ghost</AppButton><AppButton variant="danger">Danger</AppButton></div><div class="mt-5 flex flex-wrap items-center gap-3"><AppButton size="sm">Small</AppButton><AppButton>Medium</AppButton><AppButton size="lg">Large</AppButton><AppButton :loading="demoLoading" @click="simulateRequest">Loading state</AppButton></div></AppCard>
            <AppCard><h3 class="font-bold text-brand">Status badges</h3><div class="mt-5 flex flex-wrap gap-2"><AppBadge variant="success">Aktif</AppBadge><AppBadge variant="warning">Menunggu</AppBadge><AppBadge variant="danger">Gagal</AppBadge><AppBadge variant="info">Informasi</AppBadge><AppBadge variant="neutral">Draft</AppBadge></div><div class="mt-7 flex items-center gap-3"><span class="status-indicator"></span><span class="text-sm text-slate-500">Indikator status sistem tersedia</span></div></AppCard>
          </div>
          <div class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <AppCard v-for="module in modules" :key="module.number" hoverable><div class="flex items-center justify-between"><span class="module-icon"><component :is="module.icon" :size="21" /></span><span class="text-xs font-bold text-slate-300">{{ module.number }}</span></div><h3 class="mt-6 font-bold text-brand">{{ module.title }}</h3><p class="mt-2 text-xs leading-6 text-slate-500">{{ module.description }}</p></AppCard>
          </div>
        </div>
      </section>

      <section id="loading" class="container-app section-block">
        <div class="mb-8 max-w-2xl"><span class="eyebrow">03 · LOADING SYSTEM</span><h2 class="section-heading mt-3">Loading sesuai konteks</h2><p class="muted-copy mt-3 leading-7">Splash screen untuk inisialisasi aplikasi, global overlay untuk proses request, dan skeleton untuk konten yang sedang dimuat.</p></div>
        <div class="grid gap-5 lg:grid-cols-2">
          <AppCard><div class="flex items-center justify-between"><h3 class="font-bold text-brand">Skeleton loading</h3><AppButton size="sm" variant="outline" @click="toggleSkeleton">{{ showSkeleton ? 'Tampilkan konten' : 'Tampilkan skeleton' }}</AppButton></div><div v-if="showSkeleton" class="mt-5 grid gap-3 sm:grid-cols-2"><AppSkeleton /><AppSkeleton /></div><div v-else class="mt-5 grid gap-3 sm:grid-cols-2"><div v-for="n in 2" :key="n" class="rounded-xl border border-slate-200 p-5"><div class="text-2xl font-black text-brand">{{ n === 1 ? '128' : '24' }}</div><p class="mt-1 text-xs text-slate-500">{{ n === 1 ? 'Data wilayah' : 'Layer tersedia' }}</p></div></div></AppCard>
          <AppCard><h3 class="font-bold text-brand">Global request loading</h3><p class="mt-2 text-sm text-slate-500">Klik tombol untuk menguji overlay proses request selama 1,6 detik.</p><div class="mt-5 rounded-xl bg-slate-50 p-5"><AppLoader label="Contoh loading inline" /><AppButton block class="mt-3" :loading="demoLoading" @click="simulateRequest"><LoaderCircle :size="15" /> Jalankan simulasi request</AppButton></div></AppCard>
        </div>
      </section>

      <section id="motion" class="motion-section">
        <div class="container-app grid items-center gap-8 py-16 md:grid-cols-[1fr_auto] md:py-20">
          <div><span class="eyebrow text-amber-300">04 · MOTION SYSTEM</span><h2 class="mt-3 text-3xl font-black tracking-tight text-white">Interaksi yang terasa ringan.</h2><p class="mt-3 max-w-2xl text-sm leading-7 text-blue-100/70">Section reveal, staggered cards, hover feedback, dan sticky navigation membentuk pengalaman yang konsisten tanpa animasi berlebihan.</p></div>
          <div class="motion-points"><div><Zap :size="18"/><span>Scroll reveal</span></div><div><PanelTop :size="18"/><span>Sticky navbar</span></div><div><ShieldCheck :size="18"/><span>Reduced motion</span></div></div>
        </div>
      </section>
    </main>

    <footer class="border-t border-slate-200 bg-white py-7"><div class="container-app flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400"><span>© SIMTARU — Kabupaten Kutai Barat</span><span>Foundation & Design System · JavaScript</span></div></footer>
  </div>
</template>

<style scoped>
.brand-mark{display:grid;width:44px;height:44px;place-items:center;border-radius:13px;color:var(--color-accent);background:var(--color-primary);box-shadow:var(--shadow-md)}
.nav-link{transition:color var(--transition-fast)}.nav-link:hover{color:var(--color-primary)}
.hero-section{position:relative;overflow:hidden;background:linear-gradient(120deg,#F7F9FD 0%,#EDF3FB 58%,#F9F8F2 100%)}.hero-section::before{content:"";position:absolute;width:600px;height:600px;right:-180px;top:-270px;border:1px solid rgba(23,54,107,.08);border-radius:50%;box-shadow:0 0 0 60px rgba(23,54,107,.025),0 0 0 120px rgba(23,54,107,.02)}
.hero-kicker{display:inline-flex;align-items:center;gap:8px;padding:9px 13px;border:1px solid #E8D98D;border-radius:999px;background:#FFF9DD;color:#846300;font-size:10px;font-weight:800;letter-spacing:.12em}.hero-title{margin-top:24px;max-width:680px;color:var(--color-primary);font-size:clamp(40px,5.3vw,68px);font-weight:900;line-height:1.08;letter-spacing:-.055em}.hero-title span{color:#C59A00}.scroll-button{display:inline-flex;align-items:center;gap:8px;padding:0 12px;color:var(--color-primary);font-size:13px;font-weight:700}
.hero-visual{position:relative;padding:18px;border:1px solid rgba(255,255,255,.9);border-radius:25px;background:rgba(255,255,255,.78);box-shadow:0 28px 70px rgba(23,54,107,.12);backdrop-filter:blur(12px)}.visual-topline,.visual-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;color:#8290A5;font-size:9px;font-weight:800;letter-spacing:.1em}.live-dot{color:#15966B}.live-dot::before{content:"";display:inline-block;width:6px;height:6px;margin-right:6px;border-radius:50%;background:#15966B}.visual-map{position:relative;overflow:hidden;margin:17px 0;border-radius:17px;background:#EDF3FA}.map-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(120,148,185,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(120,148,185,.12) 1px,transparent 1px);background-size:28px 28px}.visual-map svg{position:relative;width:100%;height:auto;min-height:220px}.map-label{position:absolute;padding:6px 9px;border:1px solid rgba(255,255,255,.8);border-radius:6px;background:rgba(255,255,255,.85);color:#536987;font-size:8px;font-weight:800;letter-spacing:.08em}.map-label--one{left:8%;top:18%}.map-label--two{right:7%;bottom:13%}.visual-footer{font-size:8px;letter-spacing:.04em}.visual-footer>span{display:flex;align-items:center;gap:6px}.legend-dot{width:7px;height:7px;border-radius:50%;background:#B8CBE5}.legend-line{width:15px;height:2px;background:#D4A900}
.section-block{padding-top:88px;padding-bottom:88px}.color-swatch{height:76px;border:1px solid rgba(15,23,42,.06);border-radius:12px}.swatch-navy{background:var(--color-primary)}.swatch-deep{background:var(--color-primary-dark)}.swatch-gold{background:var(--color-accent)}.swatch-page{background:#F4F7FC}.module-icon{display:grid;width:44px;height:44px;place-items:center;border-radius:12px;background:#EDF2FA;color:var(--color-primary)}.status-indicator{width:9px;height:9px;border-radius:50%;background:#15966B;box-shadow:0 0 0 5px #E7F7EF}.motion-section{background:linear-gradient(115deg,var(--color-primary-dark),var(--color-primary) 65%,#244B88)}.motion-points{display:grid;gap:12px;min-width:190px}.motion-points div{display:flex;align-items:center;gap:10px;color:var(--color-accent);font-size:12px;font-weight:700}.motion-points span{color:rgba(255,255,255,.82)}
.splash-screen{position:fixed;inset:0;z-index:3000;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 38%,#244B88 0%,var(--color-primary) 45%,var(--color-primary-dark) 100%);color:#fff}.splash-content{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center}.splash-logo{display:grid;width:76px;height:76px;place-items:center;margin-bottom:25px;border:1px solid rgba(247,201,40,.4);border-radius:23px;background:rgba(255,255,255,.07);color:var(--color-accent);box-shadow:0 15px 45px rgba(0,0,0,.15);animation:logo-breathe 2s ease-in-out infinite}.splash-kicker{font-size:9px;font-weight:800;letter-spacing:.2em;color:rgba(255,255,255,.58)}.splash-content h1{margin:8px 0 0;font-size:38px;font-weight:900;letter-spacing:.18em}.splash-subtitle{margin-top:2px;color:rgba(255,255,255,.7);font-size:12px;letter-spacing:.06em}.splash-progress{width:220px;height:4px;margin-top:35px;overflow:hidden;border-radius:9px;background:rgba(255,255,255,.18)}.splash-progress span{display:block;height:100%;border-radius:9px;background:var(--color-accent);transition:width 240ms cubic-bezier(.2,.8,.2,1)}.splash-progress-meta{display:flex;width:220px;align-items:center;justify-content:space-between;gap:12px;margin-top:12px}.splash-loading{margin:0;color:rgba(255,255,255,.58);font-size:10px}.splash-progress-meta strong{color:var(--color-accent);font-size:11px;font-variant-numeric:tabular-nums}.splash-version{position:absolute;bottom:26px;color:rgba(255,255,255,.3);font-size:9px;letter-spacing:.15em}.splash-orb{position:absolute;width:540px;height:540px;border:1px solid rgba(255,255,255,.055);border-radius:50%}.splash-orb--one{transform:scale(1.25)}.splash-orb--two{transform:scale(1.65)}.splash-enter-active,.splash-leave-active{transition:opacity .45s ease,visibility .45s ease}.splash-leave-to{opacity:0;visibility:hidden}@keyframes logo-breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@media(max-width:767px){.splash-progress,.splash-progress-meta{width:min(220px,70vw)}.section-block{padding-top:64px;padding-bottom:64px}.hero-section .container-app{padding-top:64px;padding-bottom:64px}.hero-title{font-size:43px}.visual-footer{flex-wrap:wrap}.visual-footer>span:last-child{width:100%}.splash-content h1{font-size:32px}}
</style>
