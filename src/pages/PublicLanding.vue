<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { ArrowRight, ArrowUpRight, MapPinned, FileText, Newspaper, MessageSquareText, ClipboardCheck, Users, Layers3, ShieldCheck, Compass } from 'lucide-vue-next'
import GovernmentCampus3D from '@/components/public/GovernmentCampus3D.vue'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, API_BASE_URL } from '@/services/api'

const services = [
  { icon: MapPinned, number: '01', title: 'WebGIS Tata Ruang', text: 'Jelajahi informasi tata ruang melalui peta interaktif dan layer tematik.', to: '/webgis' },
  { icon: FileText, number: '02', title: 'Dokumen Tata Ruang', text: 'Akses dokumen dan publikasi resmi terkait perencanaan tata ruang.', to: '/dokumen' },
  {
    icon: ClipboardCheck,
    number: '03',
    title: 'Layanan Pengajuan Izin Usaha',
    text: 'Ajukan layanan perizinan usaha dengan melengkapi informasi dan dokumen persyaratan.',
    to: '/pengajuan-izin-usaha',
  },
  { icon: MessageSquareText, number: '04', title: 'Layanan Pengaduan', text: 'Sampaikan aspirasi dan laporan terkait informasi tata ruang.', to: '/pengaduan' },
]

// Backend menjadi sumber utama foto kolase. Foto lokal hanya fallback darurat.
const fallbackHeroSlides = [
  { src: '/Golden-Hour Circular Campus Masterplan.png', alt: 'Tampak udara kawasan pada golden hour', title: 'Tampak udara kawasan' },
  { src: '/Golden-Hour Circular Campus Panorama-1.png', alt: 'Panorama kawasan dan lanskap sekitar', title: 'Panorama kawasan' },
  { src: '/Golden Hour Circular Campus Panorama-2.png', alt: 'Perspektif kompleks pemerintahan', title: 'Perspektif kompleks' },
  { src: '/Golden-Hour Circular Forest Campus-3.png', alt: 'Kawasan hijau dan bangunan', title: 'Kawasan hijau' },
]
const heroSlides = ref([...fallbackHeroSlides])
const cardOrder = ref([0, 1, 2, 3])
const collagePaused = ref(false)
const parallaxX = ref(0)
const parallaxY = ref(0)
let collageTimer = null
let heroSlideRequestId = 0

// Intro hanya sekali per sesi. Reduced motion langsung menampilkan beranda.
const introPhase = ref('hidden')
const introCount = ref(0)
const introFirstLine = 'Menata ruang,'
const introSecondLine = 'membangun masa depan.'
const introTotal = introFirstLine.length + introSecondLine.length
let introTypeTimer = null
let introDelayTimer = null
let introDoorTimer = null

function clearIntroTimers() {
  if (introTypeTimer) window.clearInterval(introTypeTimer)
  if (introDelayTimer) window.clearTimeout(introDelayTimer)
  if (introDoorTimer) window.clearTimeout(introDoorTimer)
  introTypeTimer = null
  introDelayTimer = null
  introDoorTimer = null
}

function finishIntroSession() {
  try { window.sessionStorage.setItem('simtaru-landing-intro-seen', '1') } catch {}
}

function openIntroDoors() {
  if (introPhase.value === 'hidden' || introPhase.value === 'opening') return
  clearIntroTimers()
  finishIntroSession()
  introPhase.value = 'opening'
  introDoorTimer = window.setTimeout(() => {
    introPhase.value = 'hidden'
  }, 1350)
}

function skipIntro() {
  openIntroDoors()
}

function startLandingIntro() {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let alreadySeen = false
  try { alreadySeen = window.sessionStorage.getItem('simtaru-landing-intro-seen') === '1' } catch {}
  if (reducedMotion || alreadySeen) {
    introPhase.value = 'hidden'
    finishIntroSession()
    return
  }

  introPhase.value = 'typing'
  introCount.value = 0
  introDelayTimer = window.setTimeout(() => {
    introTypeTimer = window.setInterval(() => {
      if (introCount.value < introTotal) {
        introCount.value += 1
        return
      }
      if (introTypeTimer) window.clearInterval(introTypeTimer)
      introTypeTimer = null
      introDelayTimer = window.setTimeout(openIntroDoors, 800)
    }, 70)
  }, 250)
}

function resolveHeroImageUrl(item) {
  const raw = item?.image_url || item?.url || item?.image_path || item?.path
  if (!raw || typeof raw !== 'string') return ''
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:')) return raw
  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin
  const normalized = raw.startsWith('/')
    ? raw
    : raw.startsWith('storage/') ? `/${raw}` : `/storage/${raw.replace(/^\//, '')}`
  return `${apiOrigin}${normalized}`
}

async function loadHeroSlides() {
  const requestId = ++heroSlideRequestId
  try {
    const response = await simtaruApi.heroSlides.publicList()
    if (requestId !== heroSlideRequestId) return
    const items = extractItems(response)
    const backendSlides = items
      .filter((item) => item?.is_active !== false && item?.is_active !== 0)
      .map((item) => ({
        src: resolveHeroImageUrl(item),
        alt: item.alt_text || item.title || 'Background beranda SIMTARU',
        title: item.title || item.alt_text || 'Jelajahi kawasan',
      }))
      .filter((item) => item.src)

    if (backendSlides.length) {
      const preloadResults = await Promise.all(backendSlides.map((slide) => new Promise((resolve) => {
        const image = new Image()
        image.onload = () => resolve(true)
        image.onerror = () => resolve(false)
        image.src = slide.src
      })))
      if (requestId !== heroSlideRequestId) return
      const availableSlides = backendSlides.filter((slide, index) => preloadResults[index])
      heroSlides.value = availableSlides.length ? availableSlides : [...fallbackHeroSlides]
    } else {
      heroSlides.value = [...fallbackHeroSlides]
    }
  } catch (error) {
    if (requestId !== heroSlideRequestId) return
    heroSlides.value = [...fallbackHeroSlides]
    console.warn('Gagal mengambil foto kolase dari backend. Menggunakan foto fallback.', error)
  }
  // Simpan seluruh indeks slide; template hanya menampilkan maksimal lima kartu sekaligus.
  cardOrder.value = heroSlides.value.map((_, index) => index)
  if (cardOrder.value.length > 1 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    startCollageRotation()
  }
}

function rotateCollage() {
  if (cardOrder.value.length > 1) {
    const order = cardOrder.value
    cardOrder.value = [order[order.length - 1], ...order.slice(0, -1)]
  }
}

function raiseCollageCard(index) {
  const order = cardOrder.value.filter((item) => item !== index)
  const frontPosition = Math.min(4, order.length)
  order.splice(frontPosition, 0, index)
  cardOrder.value = order
}

function startCollageRotation() {
  if (collageTimer) window.clearInterval(collageTimer)
  collageTimer = window.setInterval(() => {
    if (!collagePaused.value) rotateCollage()
  }, 3500)
}

function collageCardStyle(index) {
  const visibleOrder = cardOrder.value.slice(0, 5)
  const slot = visibleOrder.indexOf(index)
  const mappedSlot = visibleOrder.length <= 1
    ? 4
    : Math.round(slot * 4 / (visibleOrder.length - 1))
  const transforms = [
    { x: '-42%', y: '-43%', scale: .56 },
    { x: '25%', y: '-40%', scale: .67 },
    { x: '-43%', y: '22%', scale: .66 },
    { x: '33%', y: '28%', scale: .69 },
    { x: '0%', y: '0%', scale: 1 },
  ]
  const pose = transforms[mappedSlot]
  return {
    left: '50%',
    top: '50%',
    width: '68%',
    height: '74%',
    transform: `translate(calc(-50% + ${pose.x}), calc(-50% + ${pose.y})) scale(${pose.scale})`,
    zIndex: slot + 1,
    border: mappedSlot === 4 ? '3px solid #f5c928' : '1px solid rgba(255,255,255,.35)',
    opacity: 1,
  }
}


function handleHeroPointerMove(event) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return
  const rect = event.currentTarget.getBoundingClientRect()
  parallaxX.value = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2))
  parallaxY.value = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2))
}

function resetHeroParallax() {
  parallaxX.value = 0
  parallaxY.value = 0
}

function heroParallaxStyle(depth = 1) {
  return { transform: `translate3d(${(parallaxX.value * depth).toFixed(2)}px, ${(parallaxY.value * depth).toFixed(2)}px, 0)` }
}

function handleCollageEnter() { collagePaused.value = true }
function handleCollageLeave() { collagePaused.value = false }

const news = ref([])
const newsLoading = ref(false)
const newsError = ref('')

function extractItems(response) {
  const payload = unwrap(response)
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.items)) return payload.items
  return []
}

function formatNewsDate(value) {
  if (!value) return 'Informasi publik'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Informasi publik'
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
}

function newsExcerpt(item) {
  const source = item.excerpt || item.summary || item.content || item.body || ''
  return String(source).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150)
}

async function loadLandingNews() {
  newsLoading.value = true
  newsError.value = ''
  try {
    const response = await simtaruApi.news.publicList({ per_page: 3 })
    news.value = extractItems(response).slice(0, 3).map((item, index) => ({
      ...item,
      categoryName: item.category?.name || item.category_name || item.category?.title || 'Informasi',
      publishedDate: formatNewsDate(item.published_at || item.publishedAt || item.created_at),
      excerptText: newsExcerpt(item),
      tone: ['forest', 'gold', 'blue'][index % 3],
    }))
  } catch (error) {
    newsError.value = error?.response?.data?.message || 'Informasi terkini belum dapat dimuat.'
    news.value = []
  } finally {
    newsLoading.value = false
  }
}


const publicCounters = ref({ visitors: 0, permits: 0, interactions: 0 })
const countersUpdatedAt = ref(null)
let countersPoller = null
async function loadPublicCounters() {
  try {
    const payload = unwrap(await simtaruApi.publicStatistics.summary())
    const data = payload?.data || payload || {}
    publicCounters.value = {
      visitors: Number(data.visitors || 0),
      permits: Number(data.permit_applications || 0),
      interactions: Number(data.public_interactions || 0),
    }
    countersUpdatedAt.value = new Date()
  } catch { /* statistik tidak boleh mengganggu konten beranda */ }
}
const formatPublicCount = (value) => Number(value || 0).toLocaleString('id-ID')

onMounted(() => {
  loadLandingNews()
  loadHeroSlides()
  startLandingIntro()
})

onUnmounted(() => {
  if (collageTimer) window.clearInterval(collageTimer)
  clearIntroTimers()
})

onMounted(() => { loadPublicCounters(); countersPoller = window.setInterval(loadPublicCounters, 10000) })
onUnmounted(() => { if (countersPoller) window.clearInterval(countersPoller) })
</script>

<template>
<main id="beranda" class="public-landing" v-reveal-all>
  <section class="landing-hero landing-hero--collage" @pointermove="handleHeroPointerMove" @pointerleave="resetHeroParallax">
    <div class="landing-hero__shade"></div>
    <div class="landing-hero__grid" aria-hidden="true" :style="heroParallaxStyle(3)"></div>
    <div class="landing-hero__layout page-container">
      <div class="landing-hero__content" :style="heroParallaxStyle(5)">
        <div class="landing-eyebrow"><span></span> PEMERINTAH KABUPATEN KUTAI BARAT <b>• PORTAL DIGITAL</b></div>
        <h1 class="landing-hero__title">Menata ruang,<br><em>membangun masa depan.</em></h1>
        <p class="landing-hero__lead">Satu ruang digital untuk menjelajahi peta, memahami wilayah, dan mengakses informasi tata ruang Kabupaten Kutai Barat.</p>
        <div class="landing-hero__actions">
          <RouterLink to="/webgis" class="btn-gold btn-gold--hero"><span>Peta Tata Ruang</span><i><ArrowRight :size="18"/></i></RouterLink>
          <a href="/#layanan" class="btn-hero-outline">Temukan layanan <ArrowUpRight :size="17"/></a>
        </div>
        <div class="landing-hero__meta"><span><ShieldCheck :size="16"/> Informasi resmi pemerintah daerah</span><i></i><span>Terbuka untuk masyarakat</span></div>
      </div>

      <div class="hero-collage" :style="heroParallaxStyle(12)" @mouseenter="handleCollageEnter" @mouseleave="handleCollageLeave" aria-label="Galeri foto kawasan SIMTARU">
        <button v-for="index in cardOrder.slice(0, 5)" :key="heroSlides[index]?.src || index" type="button" class="hero-collage__card"
          :class="{ 'is-front': cardOrder.indexOf(index) === Math.min(4, cardOrder.length - 1) }" :style="collageCardStyle(index)"
          :aria-label="`Tampilkan ${heroSlides[index]?.title || heroSlides[index]?.alt} di depan`" @click="raiseCollageCard(index)">
          <img :src="heroSlides[index]?.src" :alt="heroSlides[index]?.alt" :style="{ objectPosition: ['50% 50%', '80% 25%', '95% 80%', '60% 10%', '15% 70%'][index % 5] }">
          <span class="hero-collage__shade"></span>
        </button>
      </div>
    </div>
    <div class="landing-hero__bottom page-container"><span>SIMTARU <b>—</b> SISTEM INFORMASI TATA RUANG</span><a href="#profil"><span class="scroll-line"></span> GULIR UNTUK MENJELAJAHI</a></div>
    <div class="hero-index"><strong>01</strong> / PORTAL PUBLIK</div>
    <div class="hero-orb" aria-hidden="true" :style="heroParallaxStyle(20)"></div>
  </section>

  <Transition name="landing-intro">
    <div v-if="introPhase !== 'hidden'" class="landing-intro" :class="{ 'is-opening': introPhase === 'opening' }" role="dialog" aria-label="Pembuka SIMTARU">
      <div class="landing-intro__type" aria-hidden="true">
        <div class="landing-intro__line landing-intro__line--first">{{ introFirstLine.slice(0, Math.min(introCount, introFirstLine.length)) }}<span v-if="introCount <= introFirstLine.length" class="landing-intro__cursor"></span></div>
        <div class="landing-intro__line landing-intro__line--second">{{ introSecondLine.slice(0, Math.max(0, introCount - introFirstLine.length)) }}<span v-if="introCount > introFirstLine.length" class="landing-intro__cursor"></span></div>
      </div>
      <div class="landing-intro__door landing-intro__door--left">
        <div class="landing-intro__door-text"><strong>{{ introFirstLine.slice(0, Math.min(introCount, introFirstLine.length)) }}</strong><em>{{ introSecondLine.slice(0, Math.max(0, introCount - introFirstLine.length)) }}</em></div>
      </div>
      <div class="landing-intro__door landing-intro__door--right">
        <div class="landing-intro__door-text"><strong>{{ introFirstLine.slice(0, Math.min(introCount, introFirstLine.length)) }}</strong><em>{{ introSecondLine.slice(0, Math.max(0, introCount - introFirstLine.length)) }}</em></div>
      </div>
      <button type="button" class="landing-intro__skip" @click="skipIntro">Lewati intro</button>
    </div>
  </Transition>

  <section id="profil" class="intro-section page-container">
    <div class="intro-section__label"><span>01</span> TENTANG SIMTARU</div>
    <div class="intro-section__main">
      <p class="section-overline">SATU PORTAL UNTUK INFORMASI TATA RUANG</p>
      <h2>Menghubungkan <em>informasi wilayah</em> dengan kebutuhan masyarakat.</h2>
      <p class="intro-copy">SIMTARU merupakan portal informasi tata ruang Kabupaten Kutai Barat yang membantu masyarakat dan pemangku kepentingan menemukan informasi wilayah, memahami data spasial, serta mengakses dokumen dan layanan tata ruang melalui satu platform.</p>
      <RouterLink to="/profil" class="text-link">Kenali SIMTARU <ArrowUpRight :size="16"/></RouterLink>
    </div>
    <aside class="intro-section__aside"><div class="intro-aside-mark"><Compass :size="27"/></div><p>Informasi yang lebih terbuka. Perencanaan ruang yang lebih terarah.</p><span>KUTAI BARAT · KALIMANTAN TIMUR</span></aside>
  </section>

  <section id="wilayah" class="region-section">
    <div class="page-container region-layout">
      <div class="region-copy"><div class="section-overline section-overline--gold">MENGENAL DAERAH</div><h2>Kabupaten Kutai Barat dalam <em>satu pandangan.</em></h2><p>Temukan gambaran wilayah, informasi administrasi, dan data spasial yang menjadi bagian dari penyelenggaraan penataan ruang daerah.</p>
    </div>
      <div class="region-visual region-visual--3d">
        <GovernmentCampus3D />
      </div>
    </div>
  </section>

  <section id="layanan" class="services-section page-container">
    <div class="section-heading-row"><div><div class="section-overline">LAYANAN INFORMASI</div><h2>Jelajahi <em>layanan SIMTARU.</em></h2></div><p>Berbagai kanal informasi dan layanan tata ruang tersedia dalam satu portal.</p></div>
    <div class="services-grid">
      <RouterLink v-for="service in services" :key="service.number" :to="service.to" class="service-card">
        <div class="service-card__top"><span>{{service.number}}</span></div>
        <div class="service-card__icon"><component :is="service.icon" :size="30" :stroke-width="1.7"/></div>
        <div class="service-card__content"><h3>{{service.title}}</h3><p>{{service.text}}</p></div>
        <span class="service-card__arrow"><ArrowUpRight :size="18"/></span>
      </RouterLink>
    </div>
  </section>

  <section class="feature-band"><div class="page-container feature-band__inner">
    <div class="feature-band__visual"><div class="feature-band__circle"></div><div class="feature-band__circle feature-band__circle--two"></div><div class="feature-band__map"><Layers3 :size="74" stroke-width="1"/></div><span>SPATIAL DATA · PUBLIC ACCESS</span></div>
    <div class="feature-band__copy"><div class="section-overline section-overline--gold">PETA INTERAKTIF</div><h2>Pahami ruang melalui <em>data spasial.</em></h2><p>Jelajahi peta tematik, kenali informasi lokasi, dan lihat data wilayah melalui layanan WebGIS SIMTARU.</p><RouterLink to="/webgis" class="feature-link">Buka WebGIS <ArrowUpRight :size="17"/></RouterLink></div>
  </div></section>

  <section class="public-statistics page-container" aria-label="Statistik layanan SIMTARU">
    <div class="public-statistics__heading"><span>DATA PARTISIPASI PUBLIK</span><h2>SIMTARU dalam angka</h2><p>Ringkasan aktivitas masyarakat yang tercatat di sistem.</p></div>
    <div class="public-statistics__grid">
      <article class="public-statistics__item"><span class="public-statistics__icon"><Users :size="21"/></span><strong>{{ formatPublicCount(publicCounters.visitors) }}</strong><span>Total Pengunjung</span></article>
      <article class="public-statistics__item"><span class="public-statistics__icon"><ClipboardCheck :size="21"/></span><strong>{{ formatPublicCount(publicCounters.permits) }}</strong><span>Total Pengajuan Izin Usaha</span></article>
      <article class="public-statistics__item"><span class="public-statistics__icon"><MessageSquareText :size="21"/></span><strong>{{ formatPublicCount(publicCounters.interactions) }}</strong><span>Total Komentar & Pengaduan</span></article>
    </div>
    <small class="public-statistics__updated">{{ countersUpdatedAt ? `Diperbarui otomatis · ${countersUpdatedAt.toLocaleTimeString('id-ID')}` : 'Memuat statistik...' }}</small>
  </section>

  <section id="publikasi" class="news-section page-container">
    <div class="section-heading-row"><div><div class="section-overline">PUSAT INFORMASI</div><h2>Informasi <em>terkini.</em></h2></div><RouterLink to="/berita" class="text-link">Lihat seluruh informasi <ArrowRight :size="16"/></RouterLink></div>
    <div v-if="newsLoading" class="landing-news-state">Memuat informasi terbaru dari SIMTARU...</div>
    <div v-else-if="news.length" class="news-grid">
      <article v-for="(item, index) in news" :key="item.id || item.slug || index" class="news-card" :class="'news-card--'+item.tone">
        <div class="news-card__art">
          <img v-if="item.cover_url || item.image_url || item.thumbnail_url" :src="item.cover_url || item.image_url || item.thumbnail_url" :alt="item.title" loading="lazy">
          <template v-else><span>SIMTARU</span><strong>{{String(index + 1).padStart(2, '0')}}</strong><div class="news-card__symbol"><Newspaper :size="48"/></div></template>
        </div>
        <div class="news-card__body">
          <div class="news-meta"><span>{{item.categoryName}}</span><small>{{item.publishedDate}}</small></div>
          <h3>{{item.title}}</h3>
          <p v-if="item.excerptText">{{item.excerptText}}</p>
          <RouterLink :to="{ name: 'public.berita' }" class="news-more" :aria-label="`Baca ${item.title}`"><ArrowUpRight :size="18"/></RouterLink>
        </div>
      </article>
    </div>
    <div v-else class="landing-news-state">
      <Newspaper :size="25"/>
      <strong>{{newsError || 'Belum ada informasi yang dipublikasikan.'}}</strong>
      <span>Informasi akan ditampilkan di sini setelah tersedia pada publikasi SIMTARU.</span>
    </div>
  </section>

  <section class="public-cta"><div class="page-container public-cta__inner"><div><div class="section-overline section-overline--gold">MULAI JELAJAHI</div><h2>Ruang yang terencana,<br><em>masa depan bersama.</em></h2></div><RouterLink to="/webgis" class="btn-gold">Jelajahi SIMTARU <ArrowRight :size="17"/></RouterLink></div></section>
</main>
</template>
<style scoped>
.public-statistics{padding-top:58px;padding-bottom:58px}.public-statistics__heading{text-align:center;margin-bottom:25px}.public-statistics__heading>span{font-size:10px;letter-spacing:2px;font-weight:900;color:var(--color-accent)}.public-statistics__heading h2{font-size:clamp(24px,3vw,34px);margin:9px 0;color:var(--color-primary-dark)}.public-statistics__heading p{font-size:13px;color:#7b8a9b}.public-statistics__grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.public-statistics__item{display:flex;flex-direction:column;align-items:center;gap:8px;padding:25px 16px;border:1px solid #e5ebf1;border-radius:15px;background:#fff;box-shadow:0 8px 24px rgba(25,55,85,.045)}.public-statistics__icon{width:42px;height:42px;display:grid;place-items:center;border-radius:12px;background:#edf4f8;color:var(--color-primary)}.public-statistics__item strong{font-size:clamp(27px,4vw,38px);line-height:1.1;color:var(--color-primary-dark);font-variant-numeric:tabular-nums}.public-statistics__item>span:last-child{font-size:12px;color:#718197;font-weight:700;text-align:center}.public-statistics__updated{display:block;text-align:center;margin-top:13px;color:#98a4b2;font-size:10px}@media(max-width:650px){.public-statistics__grid{grid-template-columns:1fr}.public-statistics{padding-top:38px;padding-bottom:38px}}
</style>
