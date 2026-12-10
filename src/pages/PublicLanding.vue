<script setup>
import { onMounted, ref } from 'vue'
import { ArrowRight, ArrowUpRight, MapPinned, FileText, Newspaper, MessageSquareText, Building2, Layers3, ShieldCheck, Compass } from 'lucide-vue-next'
import GovernmentCampus3D from '@/components/public/GovernmentCampus3D.vue'
import { simtaruApi } from '@/services/simtaru'
import { unwrap } from '@/services/api'

const services = [
  { icon: MapPinned, number: '01', title: 'WebGIS Tata Ruang', text: 'Jelajahi informasi tata ruang melalui peta interaktif dan layer tematik.', to: '/webgis' },
  { icon: FileText, number: '02', title: 'Dokumen Tata Ruang', text: 'Akses dokumen dan publikasi resmi terkait perencanaan tata ruang.', to: '/dokumen' },
  { icon: Building2, number: '03', title: 'Informasi Wilayah', text: 'Kenali profil wilayah dan informasi administrasi Kabupaten Kutai Barat.', to: '/wilayah' },
  { icon: MessageSquareText, number: '04', title: 'Layanan Pengaduan', text: 'Sampaikan aspirasi dan laporan terkait informasi tata ruang.', to: '/pengaduan' },
]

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

onMounted(loadLandingNews)
</script>

<template>
<main id="beranda" class="public-landing" v-reveal-all>
  <section class="landing-hero">
    <div class="landing-hero__image"></div><div class="landing-hero__shade"></div>
    <div class="landing-hero__content page-container">
      <div class="landing-eyebrow"><span></span> PEMERINTAH KABUPATEN KUTAI BARAT</div>
      <h1>Menata ruang,<br><em>membangun masa depan.</em></h1>
      <p class="landing-hero__lead">Portal informasi tata ruang Kabupaten Kutai Barat untuk akses data, peta, dokumen, dan layanan publik yang terintegrasi.</p>
      <div class="landing-hero__actions">
        <RouterLink to="/webgis" class="btn-gold">Jelajahi WebGIS <ArrowRight :size="17"/></RouterLink>
        <a href="#layanan" class="btn-hero-outline">Jelajahi layanan <ArrowUpRight :size="16"/></a>
      </div>
      <div class="landing-hero__meta"><span><ShieldCheck :size="16"/> Informasi resmi pemerintah daerah</span><i></i><span>Terbuka untuk masyarakat</span></div>
    </div>
    <div class="landing-hero__bottom page-container"><span>SIMTARU · SISTEM INFORMASI TATA RUANG</span><a href="#profil">GULIR UNTUK MENJELAJAHI ↓</a></div>
    <div class="hero-index"><strong>01</strong> / PORTAL PUBLIK</div>
  </section>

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
      <div class="region-copy"><div class="section-overline section-overline--gold">MENGENAL DAERAH</div><h2>Kabupaten Kutai Barat dalam <em>satu pandangan.</em></h2><p>Temukan gambaran wilayah, informasi administrasi, dan data spasial yang menjadi bagian dari penyelenggaraan penataan ruang daerah.</p><RouterLink to="/wilayah" class="region-link">Lihat informasi wilayah <ArrowRight :size="17"/></RouterLink></div>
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
