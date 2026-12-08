<script setup>
import { ArrowRight, ArrowUpRight, MapPinned, FileText, Newspaper, MessageSquareText, Building2, Map, Layers3, ShieldCheck, Compass } from 'lucide-vue-next'

const services = [
  { icon: MapPinned, number: '01', title: 'WebGIS Tata Ruang', text: 'Jelajahi informasi tata ruang melalui peta interaktif dan layer tematik.', to: '/webgis' },
  { icon: FileText, number: '02', title: 'Dokumen Tata Ruang', text: 'Akses dokumen dan publikasi resmi terkait perencanaan tata ruang.', to: '/dokumen' },
  { icon: Building2, number: '03', title: 'Informasi Wilayah', text: 'Kenali profil wilayah dan informasi administrasi Kabupaten Kutai Barat.', to: '/wilayah' },
  { icon: MessageSquareText, number: '04', title: 'Layanan Pengaduan', text: 'Sampaikan aspirasi dan laporan terkait informasi tata ruang.', to: '/pengaduan' },
]
const news = [
  { category: 'Informasi', title: 'Informasi dan kebijakan penataan ruang Kabupaten Kutai Barat', symbol: '01', tone: 'forest' },
  { category: 'Dokumen', title: 'Pusat akses dokumen perencanaan dan pemanfaatan ruang', symbol: '02', tone: 'gold' },
  { category: 'WebGIS', title: 'Eksplorasi data spasial melalui peta interaktif', symbol: '03', tone: 'blue' },
]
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
      <div class="region-visual"><div class="region-map-grid"></div><div class="region-map-art">
        <svg viewBox="0 0 500 440" role="img" aria-label="Ilustrasi peta wilayah">
          <defs><linearGradient id="regionLand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E7D9A6"/><stop offset="1" stop-color="#A8B98A"/></linearGradient></defs>
          <path d="M118 28 190 42 236 20 287 53 346 42 389 91 421 143 398 194 432 243 394 302 337 324 292 389 237 365 190 402 141 365 99 322 68 270 85 220 55 170 83 116Z" fill="url(#regionLand)" stroke="#F7EBCB" stroke-width="3"/>
          <path d="m83 116 112 46 41-142m0 142 53 84 100-155m-100 155 48 124m-48-124-99 28-49 92m49-92-105-74m105 74 45 203m-45-203 153-3 90 73" fill="none" stroke="#758A69" stroke-width="2" stroke-dasharray="5 7"/>
          <path d="M111 274c61-69 94-68 143-22s92 44 140-18" fill="none" stroke="#F7C928" stroke-width="4" stroke-linecap="round"/><circle cx="254" cy="252" r="9" fill="#17366B" stroke="#fff" stroke-width="5"/>
        </svg></div><div class="map-caption"><MapPinned :size="17"/><span><strong>KUTAI BARAT</strong><small>INFORMASI GEOSPASIAL DAERAH</small></span></div><div class="region-coordinate">KALIMANTAN TIMUR<br>INDONESIA</div></div>
    </div>
  </section>

  <section id="layanan" class="services-section page-container">
    <div class="section-heading-row"><div><div class="section-overline">LAYANAN INFORMASI</div><h2>Jelajahi <em>layanan SIMTARU.</em></h2></div><p>Berbagai kanal informasi dan layanan tata ruang tersedia dalam satu portal.</p></div>
    <div class="services-grid">
      <RouterLink v-for="service in services" :key="service.number" :to="service.to" class="service-card">
        <div class="service-card__top"><span>{{service.number}}</span><component :is="service.icon" :size="23"/></div>
        <div><h3>{{service.title}}</h3><p>{{service.text}}</p></div><span class="service-card__arrow"><ArrowUpRight :size="18"/></span>
      </RouterLink>
    </div>
  </section>

  <section class="feature-band"><div class="page-container feature-band__inner">
    <div class="feature-band__visual"><div class="feature-band__circle"></div><div class="feature-band__circle feature-band__circle--two"></div><div class="feature-band__map"><Layers3 :size="74" stroke-width="1"/></div><span>SPATIAL DATA · PUBLIC ACCESS</span></div>
    <div class="feature-band__copy"><div class="section-overline section-overline--gold">PETA INTERAKTIF</div><h2>Pahami ruang melalui <em>data spasial.</em></h2><p>Jelajahi peta tematik, kenali informasi lokasi, dan lihat data wilayah melalui layanan WebGIS SIMTARU.</p><RouterLink to="/webgis" class="feature-link">Buka WebGIS <ArrowUpRight :size="17"/></RouterLink></div>
  </div></section>

  <section id="publikasi" class="news-section page-container">
    <div class="section-heading-row"><div><div class="section-overline">PUSAT INFORMASI</div><h2>Informasi <em>terkini.</em></h2></div><RouterLink to="/berita" class="text-link">Lihat seluruh informasi <ArrowRight :size="16"/></RouterLink></div>
    <div class="news-grid"><article v-for="item in news" :key="item.symbol" class="news-card" :class="'news-card--'+item.tone">
      <div class="news-card__art"><span>SIMTARU</span><strong>{{item.symbol}}</strong><div class="news-card__symbol"><Newspaper v-if="item.tone==='forest'" :size="48"/><FileText v-else-if="item.tone==='gold'" :size="48"/><Map v-else :size="48"/></div></div>
      <div class="news-card__body"><div class="news-meta"><span>{{item.category}}</span><small>Informasi publik</small></div><h3>{{item.title}}</h3><RouterLink to="/berita" class="news-more" aria-label="Baca informasi"><ArrowUpRight :size="18"/></RouterLink></div>
    </article></div>
  </section>

  <section class="public-cta"><div class="page-container public-cta__inner"><div><div class="section-overline section-overline--gold">MULAI JELAJAHI</div><h2>Ruang yang terencana,<br><em>masa depan bersama.</em></h2></div><RouterLink to="/webgis" class="btn-gold">Jelajahi SIMTARU <ArrowRight :size="17"/></RouterLink></div></section>
</main>
</template>
