<script setup>
import { onMounted, ref } from 'vue'
import { Eye, Target } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap } from '@/services/api'

const vision = ref('')
const mission = ref([])

async function load() {
  try {
    const data = unwrap(await simtaruApi.siteContent.publicIndex()) || {}
    const visionMission = data['profile.vision_mission'] || {}
    vision.value = visionMission.vision || ''
    mission.value = Array.isArray(visionMission.mission) ? visionMission.mission : []
  } catch {
    // Konten opsional: biarkan section ini tidak tampil kalau API gagal.
  }
}

onMounted(load)
</script>

<template>
  <section v-if="vision || mission.length" id="visi-misi" class="vm-section page-container">
    <div class="section-heading-row">
      <div>
        <div class="section-overline section-overline--gold">ARAH DAN TUJUAN</div>
        <h2>Visi dan <em>Misi.</em></h2>
      </div>
    </div>

    <div class="vm-grid">
      <article v-if="vision" class="vm-card vm-card--vision">
        <div class="vm-card__icon"><Eye :size="22" stroke-width="1.8"/></div>
        <h3>Visi</h3>
        <p>{{ vision }}</p>
      </article>

      <article v-if="mission.length" class="vm-card vm-card--mission">
        <div class="vm-card__icon"><Target :size="22" stroke-width="1.8"/></div>
        <h3>Misi</h3>
        <!-- Nomor "Misi N" otomatis mengikuti urutan data dari admin —
             tidak perlu diketik manual, dan ikut bertambah saat admin
             menambah misi baru. -->
        <ol class="vm-mission-list">
          <li v-for="(item, index) in mission" :key="index">
            <span class="vm-mission-list__index">{{ index + 1 }}.</span>
            <span class="vm-mission-list__text">{{ item }}</span>
          </li>
        </ol>
      </article>
    </div>
  </section>
</template>

<style scoped>
.vm-section { padding-block: 10px 30px; }

.vm-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
  margin-top: 32px;
}

.vm-card {
  padding: 32px 30px;
  border-radius: 20px;
  background: var(--color-surface, #fff);
  border: 1px solid rgba(23, 54, 107, .08);
  box-shadow: 0 18px 44px rgba(16, 38, 75, .07);
}

.vm-card__icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  margin-bottom: 14px;
  border-radius: 13px;
  background: var(--color-accent);
  color: var(--color-primary);
}

.vm-card h3 {
  margin: 0 0 12px;
  color: var(--color-primary);
  font-size: 18px;
  font-weight: 850;
}

.vm-card--vision p {
  margin: 0;
  color: #44536c;
  font-size: 15px;
  font-style: italic;
  line-height: 1.8;
}

.vm-mission-list {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.vm-mission-list li {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  gap: 10px;
}

.vm-mission-list__index {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(23, 54, 107, .07);
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 850;
}

.vm-mission-list__text {
  color: #44536c;
  font-size: 14px;
  line-height: 1.7;
}

@media (max-width: 860px) {
  .vm-grid { grid-template-columns: 1fr; gap: 18px; }
}

@media (max-width: 540px) {
  .vm-card { padding: 24px 20px; }
}
</style>
