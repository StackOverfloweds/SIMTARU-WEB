<script setup>
import { ref } from 'vue'
import {
  ChevronDown,
  CircleHelp,
  FileText,
  MapPinned,
  MessageSquareText,
  UserRound,
} from 'lucide-vue-next'

const questions = [
  {
    category: 'Menggunakan peta',
    question: 'Bagaimana cara melihat informasi tata ruang pada peta?',
    answer:
      'Buka menu Layanan, pilih WebGIS Tata Ruang, lalu aktifkan dataset atau layer yang ingin dilihat. Gunakan pencarian lokasi dan kontrol zoom untuk menemukan area yang dibutuhkan.',
    icon: MapPinned,
  },
  {
    category: 'Dokumen tata ruang',
    question: 'Di mana saya dapat mengunduh dokumen tata ruang?',
    answer:
      'Buka Layanan → Dokumen Tata Ruang. Pilih dokumen yang tersedia, baca informasi dan versinya, kemudian gunakan tombol unduh apabila dokumen dipublikasikan untuk umum.',
    icon: FileText,
  },
  {
    category: 'Pengajuan izin usaha',
    question: 'Apakah saya harus masuk untuk mengajukan izin usaha?',
    answer:
      'Ya. Pengajuan layanan usaha memerlukan akun dan sesi masuk. Siapkan data usaha, koordinat lokasi X/Y, serta berkas SHP lengkap apabila Anda memilih jalur pengajuan dengan SHP.',
    icon: UserRound,
  },
  {
    category: 'Pengaduan',
    question: 'Bagaimana cara menyampaikan pengaduan?',
    answer:
      'Pilih Layanan → Layanan Pengaduan, isi informasi yang diminta, dan kirim laporan. Pastikan keterangan dan lokasi yang disampaikan cukup jelas agar dapat ditindaklanjuti.',
    icon: MessageSquareText,
  },
  {
    category: 'Panduan layanan',
    question: 'Apakah tersedia tutorial penggunaan setiap layanan?',
    answer:
      'Tersedia. Buka menu Panduan Layanan untuk melihat petunjuk penggunaan WebGIS Tata Ruang, dokumen, pengajuan SHP, dan layanan lainnya yang tersedia.',
    icon: CircleHelp,
  },
]

const expandedQuestion = ref(0)
</script>

<template>
  <main class="faq-page">
    <section class="faq-hero">
      <div class="faq-hero__orb faq-hero__orb--one"></div>
      <div class="faq-hero__orb faq-hero__orb--two"></div>
      <div class="faq-hero__content">
        <span class="faq-eyebrow">PUSAT INFORMASI SIMTARU</span>
        <h1>Ada yang ingin Anda ketahui?</h1>
        <p>Temukan jawaban singkat untuk membantu Anda menggunakan layanan informasi tata ruang Kabupaten Kutai Barat.</p>
      </div>
    </section>

    <section class="faq-content page-container">
      <div class="faq-intro">
        <span class="faq-intro__icon"><CircleHelp :size="24" /></span>
        <div>
          <h2>Pertanyaan yang sering diajukan</h2>
          <p>Pilih pertanyaan untuk melihat penjelasan dan langkah yang dapat Anda lakukan.</p>
        </div>
      </div>

      <div class="faq-list">
        <article
          v-for="(item, index) in questions"
          :key="item.question"
          class="faq-item"
          :class="{ 'faq-item--open': expandedQuestion === index }"
        >
          <button
            class="faq-item__trigger"
            type="button"
            :aria-expanded="expandedQuestion === index"
            @click="expandedQuestion = expandedQuestion === index ? -1 : index"
          >
            <span class="faq-item__icon"><component :is="item.icon" :size="19" /></span>
            <span class="faq-item__question">
              <small>{{ item.category }}</small>
              <strong>{{ item.question }}</strong>
            </span>
            <ChevronDown :size="19" class="faq-item__chevron" />
          </button>
          <Transition name="faq-answer">
            <p v-if="expandedQuestion === index" class="faq-item__answer">
              {{ item.answer }}
            </p>
          </Transition>
        </article>
      </div>

      <div class="faq-help-card">
        <div>
          <span>MASIH MEMBUTUHKAN BANTUAN?</span>
          <h2>Jelajahi panduan layanan SIMTARU</h2>
          <p>Ikuti tutorial langkah demi langkah untuk menggunakan fitur-fitur portal publik.</p>
        </div>
        <RouterLink to="/panduan-layanan">Buka Panduan Layanan</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.faq-page {
  min-height: 70vh;
  padding-bottom: 80px;
  background: var(--color-background, #f4f7fc);
}

.faq-hero {
  position: relative;
  display: grid;
  min-height: 330px;
  place-items: center;
  overflow: hidden;
  padding: 120px 24px 65px;
  background: linear-gradient(125deg, var(--color-primary-dark), var(--color-primary));
  color: #fff;
  text-align: center;
}

.faq-hero__content {
  position: relative;
  z-index: 1;
  max-width: 700px;
}

.faq-eyebrow,
.faq-help-card span {
  color: var(--color-accent);
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.16em;
}

.faq-hero h1 {
  margin: 14px 0 12px;
  font-size: clamp(30px, 5vw, 48px);
  font-weight: 900;
  letter-spacing: -0.04em;
}

.faq-hero p {
  margin: 0;
  color: rgba(255, 255, 255, 0.76);
  font-size: 14px;
  line-height: 1.8;
}

.faq-hero__orb {
  position: absolute;
  width: 380px;
  height: 380px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 50%;
}

.faq-hero__orb--one {
  top: -230px;
  left: -90px;
}

.faq-hero__orb--two {
  right: -100px;
  bottom: -280px;
  width: 500px;
  height: 500px;
}

.faq-content {
  max-width: 900px;
  padding-top: 55px;
}

.faq-intro {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 24px;
}

.faq-intro__icon,
.faq-item__icon {
  display: grid;
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  place-items: center;
  border-radius: 14px;
  background: color-mix(in srgb, var(--color-primary) 9%, white);
  color: var(--color-primary);
}

.faq-intro h2,
.faq-help-card h2 {
  margin: 0 0 5px;
  color: var(--color-primary-dark);
  font-size: 21px;
  font-weight: 850;
}

.faq-intro p,
.faq-help-card p {
  margin: 0;
  color: #77869b;
  font-size: 12px;
  line-height: 1.7;
}

.faq-list {
  display: grid;
  gap: 10px;
}

.faq-item {
  border: 1px solid #e5eaf1;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 8px 25px rgba(20, 42, 76, 0.035);
}

.faq-item__trigger {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 14px;
  border: 0;
  padding: 17px;
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.faq-item__icon {
  flex-basis: 42px;
  width: 42px;
  height: 42px;
  border-radius: 12px;
}

.faq-item__question {
  display: grid;
  flex: 1;
  gap: 5px;
}

.faq-item__question small {
  color: #8998aa;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.faq-item__question strong {
  color: #293d59;
  font-size: 13px;
  font-weight: 800;
}

.faq-item__chevron {
  color: #8796a9;
  transition: transform 180ms ease;
}

.faq-item--open .faq-item__chevron {
  transform: rotate(180deg);
}

.faq-item__answer {
  margin: 0 20px 19px 73px;
  color: #64748b;
  font-size: 12px;
  line-height: 1.85;
}

.faq-answer-enter-active,
.faq-answer-leave-active {
  transition: opacity 160ms ease;
}

.faq-answer-enter-from,
.faq-answer-leave-to {
  opacity: 0;
}

.faq-help-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-top: 28px;
  border-radius: 18px;
  padding: 25px;
  background: linear-gradient(120deg, #fff, #f0f5fb);
}

.faq-help-card h2 {
  margin-top: 8px;
}

.faq-help-card a {
  flex: 0 0 auto;
  border-radius: 999px;
  padding: 12px 17px;
  background: var(--color-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  text-decoration: none;
}

@media (max-width: 640px) {
  .faq-content {
    padding-right: 18px;
    padding-left: 18px;
  }

  .faq-item__trigger {
    gap: 10px;
    padding: 13px;
  }

  .faq-item__answer {
    margin: 0 16px 17px;
  }

  .faq-help-card {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
