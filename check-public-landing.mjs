
import { onMounted, onUnmounted, ref } from 'vue'
import { ArrowRight, ArrowUpRight, MapPinned, FileText, Newspaper, MessageSquareText, Building2, Layers3, ShieldCheck, Compass } from 'lucide-vue-next'
import GovernmentCampus3D from '@/components/public/GovernmentCampus3D.vue'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, API_BASE_URL } from '@/services/api'

const services = [
  { icon: MapPinned, number: '01', title: 'WebGIS Tata Ruang', text: 'Jelajahi informasi tata ruang melalui peta interaktif dan layer tematik.', to: '/webgis' },
  { icon: FileText, number: '02', title: 'Dokumen Tata Ruang', text: 'Akses dokumen dan publikasi resmi terkait perencanaan tata ruang.', to: '/dokumen' },
  { icon: Building2, number: '03', title: 'Informasi Wilayah', text: 'Kenali profil wilayah dan informasi administrasi Kabupaten Kutai Barat.', to: '/wilayah' },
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
  cardOrder.value = heroSlides.value.slice(0, 5).map((_, index) => index)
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
  cardOrder.value = cardOrder.value.filter((item) => item !== index).concat(index)
}

function startCollageRotation() {
  if (collageTimer) window.clearInterval(collageTimer)
  collageTimer = window.setInterval(() => {
    if (!collagePaused.value) rotateCollage()
  }, 3500)
}

function collageCardStyle(index) {
  const slot = cardOrder.value.indexOf(index)
  const mappedSlot = cardOrder.value.length <= 1
    ? 4
    : Math.round(slot * 4 / (cardOrder.value.length - 1))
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

onMounted(() => {
  loadLandingNews()
  loadHeroSlides()
  startLandingIntro()
})

onUnmounted(() => {
  if (collageTimer) window.clearInterval(collageTimer)
  clearIntroTimers()
})
