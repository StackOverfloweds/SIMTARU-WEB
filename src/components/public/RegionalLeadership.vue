<script setup>
import { Quote } from 'lucide-vue-next'

// Sumber: potret resmi Pemkab Kutai Barat diunggah ke Wikimedia Commons,
// berstatus domain publik di Indonesia (UU No. 28/2014 Pasal 43 — hasil
// karya pemerintah). Kutipan diambil dari pidato/sambutan resmi masing-masing.
const leaders = [
  {
    name: 'Frederick Edwin',
    role: 'Bupati Kutai Barat',
    photo: '/officials/frederick-edwin.jpg',
    quote: 'Mari kita satukan langkah kita, bersinergi demi pembangunan Kutai Barat yang lebih baik, lebih sejahtera, dan lebih berkelanjutan.',
    source: 'Pidato perdana sebagai Bupati Kutai Barat',
  },
  {
    name: 'Nanang Adriani',
    role: 'Wakil Bupati Kutai Barat',
    photo: '/officials/nanang-adriani.jpg',
    quote: 'Kemenangan sejati tidak hanya diukur dari hasil akhir, tetapi juga dari proses, kerja keras, dan semangat pantang menyerah.',
    source: 'Sambutan pelepasan kontingen POPDA Kaltim XVII',
  },
]
</script>

<template>
  <section id="pimpinan" class="leadership-section page-container">
    <div class="section-heading-row">
      <div>
        <div class="section-overline section-overline--gold">PIMPINAN DAERAH</div>
        <h2>Bupati dan Wakil Bupati <em>Kutai Barat.</em></h2>
      </div>
      <p>Masa jabatan 2025 &ndash; 2030</p>
    </div>

    <div class="leadership-grid">
      <article v-for="leader in leaders" :key="leader.name" class="leadership-card">
        <div class="leadership-card__photo-wrap">
          <div class="leadership-card__photo">
            <img :src="leader.photo" :alt="`Foto resmi ${leader.role} Kutai Barat, ${leader.name}`" loading="lazy">
          </div>
        </div>
        <div class="leadership-card__body">
          <span class="leadership-card__role">{{ leader.role }}</span>
          <h3>{{ leader.name }}</h3>
          <blockquote class="leadership-card__quote">
            <Quote class="leadership-card__quote-mark" :size="22" stroke-width="2.4"/>
            <p>{{ leader.quote }}</p>
            <cite>&mdash; {{ leader.source }}</cite>
          </blockquote>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.leadership-section { padding-block: 56px 30px; }

.leadership-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 28px;
  margin-top: 36px;
}

.leadership-card {
  position: relative;
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 26px;
  padding: 30px 28px 26px;
  border-radius: 22px;
  background: var(--color-surface, #fff);
  border: 1px solid rgba(23, 54, 107, .08);
  box-shadow: 0 22px 50px rgba(16, 38, 75, .08);
  overflow: hidden;
  isolation: isolate;
}

.leadership-card::before {
  content: "";
  position: absolute;
  inset: -40% -40% auto auto;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--color-accent) 0%, transparent 70%);
  opacity: .14;
  z-index: -1;
}

.leadership-card__photo-wrap {
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.leadership-card__photo {
  position: relative;
  width: 100%;
  max-width: 180px;
  aspect-ratio: 3 / 4;
  border-radius: 16px;
  padding: 5px;
  background: linear-gradient(155deg, var(--color-accent), var(--color-primary));
  box-shadow: 0 14px 30px rgba(16, 38, 75, .18);
}

.leadership-card__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
  border-radius: 12px;
  background: #eef1f6;
}

.leadership-card__body { display: grid; align-content: start; gap: 4px; min-width: 0; }

.leadership-card__role {
  color: var(--color-accent);
  font-size: 10px;
  font-weight: 850;
  letter-spacing: .14em;
  text-transform: uppercase;
}

.leadership-card__body h3 {
  margin: 2px 0 14px;
  color: var(--color-primary);
  font-size: 22px;
  font-weight: 850;
  letter-spacing: -.01em;
}

.leadership-card__quote {
  position: relative;
  margin: 0;
  padding-left: 16px;
  border-left: 2px solid var(--color-accent);
}

.leadership-card__quote-mark {
  color: var(--color-accent);
  opacity: .55;
  margin-bottom: 4px;
}

.leadership-card__quote p {
  margin: 0;
  color: #44536c;
  font-size: 14px;
  font-style: italic;
  line-height: 1.65;
}

.leadership-card__quote cite {
  display: block;
  margin-top: 10px;
  color: #93a1b4;
  font-size: 10px;
  font-style: normal;
  font-weight: 700;
  letter-spacing: .02em;
}

@media (max-width: 860px) {
  .leadership-grid { grid-template-columns: 1fr; gap: 20px; }
}

@media (max-width: 540px) {
  .leadership-card { grid-template-columns: 1fr; justify-items: center; text-align: center; padding: 26px 20px; }
  .leadership-card__photo { max-width: 150px; }
  .leadership-card__quote { border-left: 0; padding-left: 0; }
  .leadership-card__quote-mark { margin-inline: auto; }
}
</style>
