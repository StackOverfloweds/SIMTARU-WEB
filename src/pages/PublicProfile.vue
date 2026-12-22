<script setup>
import { computed, onMounted, ref } from 'vue'
import { Building2, Eye, Target, Users, UserRound } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap } from '@/services/api'

const loading = ref(false)
const vision = ref('')
const mission = ref([])
const organization = ref([])

const hierarchy = computed(() => {
  const activeMembers = organization.value.filter((member) => member.is_active !== false)
  const membersByParent = new Map()

  activeMembers.forEach((member) => {
    const parentId = member.parent_id || ''

    if (!membersByParent.has(parentId)) {
      membersByParent.set(parentId, [])
    }

    membersByParent.get(parentId).push(member)
  })

  for (const members of membersByParent.values()) {
    members.sort((first, second) => (first.sort_order || 0) - (second.sort_order || 0))
  }

  const result = []
  const visited = new Set()

  const walk = (parentId, depth) => {
    const children = membersByParent.get(parentId) || []

    children.forEach((member) => {
      if (visited.has(member.id)) {
        return
      }

      visited.add(member.id)
      result.push({ ...member, depth })
      walk(member.id, depth + 1)
    })
  }

  walk('', 0)

  activeMembers
    .filter((member) => !visited.has(member.id))
    .sort((first, second) => (first.sort_order || 0) - (second.sort_order || 0))
    .forEach((member) => {
      result.push({ ...member, depth: 0 })
    })

  return result
})

async function load() {
  loading.value = true

  try {
    const data = unwrap(await simtaruApi.siteContent.publicIndex()) || {}
    const visionMission = data['profile.vision_mission'] || {}

    vision.value = visionMission.vision || ''
    mission.value = visionMission.mission || []
    organization.value = data['profile.organization'] || []
  } catch {
    // Public profile content can remain empty while the API is unavailable.
  } finally {
    loading.value = false
  }
}

function photo(member) {
  return member.photo_url || (member.photo_path ? `/storage/${member.photo_path}` : '')
}

onMounted(load)
</script>

<template>
  <main class="profile-page">
    <section class="profile-hero">
      <span>PROFIL INSTANSI</span>
      <h1>
        Visi & Misi<br />
        <em>Penataan Ruang Kutai Barat</em>
      </h1>
      <p>
        Informasi arah pembangunan dan susunan organisasi pengelola layanan informasi tata ruang
        Kabupaten Kutai Barat.
      </p>
    </section>

    <section class="profile-content">
      <article class="vision-card">
        <div class="section-icon">
          <Eye />
        </div>
        <div>
          <span class="section-kicker">ARAH DAN TUJUAN</span>
          <h2>Visi</h2>
          <p v-if="vision">{{ vision }}</p>
          <p v-else class="empty-copy">Konten visi belum diisi oleh administrator.</p>
        </div>
      </article>

      <article class="mission-card">
        <div class="section-icon">
          <Target />
        </div>
        <div>
          <span class="section-kicker">LANGKAH STRATEGIS</span>
          <h2>Misi</h2>
          <ul v-if="mission.length" class="mission-list">
            <li v-for="(item, index) in mission" :key="index">
              <span class="mission-list__index">{{ index + 1 }}.</span>
              <span class="mission-list__text">{{ item }}</span>
            </li>
          </ul>
          <p v-else class="empty-copy">Konten misi belum diisi oleh administrator.</p>
        </div>
      </article>

      <section id="struktur-organisasi" class="org-section">
        <div class="org-heading">
          <Users />
          <div>
            <span class="section-kicker">TATA KELOLA</span>
            <h2>Struktur Organisasi</h2>
            <p>
              Susunan jabatan dan hubungan koordinasi yang dikelola melalui administrasi SIMTARU.
            </p>
          </div>
        </div>

        <div v-if="loading" class="empty-copy">Memuat struktur organisasi...</div>
        <div v-else-if="!hierarchy.length" class="empty-org">
          <Building2 />
          <p>Struktur organisasi belum dipublikasikan.</p>
        </div>
        <div v-else class="org-list">
          <article
            v-for="member in hierarchy"
            :key="member.id"
            class="org-member"
            :style="{ marginLeft: `${Math.min(member.depth, 4) * 28}px` }"
          >
            <div class="org-photo">
              <img v-if="photo(member)" :src="photo(member)" :alt="member.name" />
              <UserRound v-else />
            </div>
            <div>
              <strong>{{ member.name }}</strong>
              <small>{{ member.position }}</small>
            </div>
          </article>
        </div>
      </section>
    </section>
  </main>
</template>

<style scoped>
.profile-page {
  min-height: 70vh;
  background: #f4f7fb;
  color: #203a58;
}

.profile-hero {
  padding: 85px max(calc((100% - 1100px) / 2), 24px) 72px;
  background: linear-gradient(120deg, var(--color-primary-dark), var(--color-primary));
  color: #fff;
}

.profile-hero > span,
.section-kicker {
  color: var(--color-accent);
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 1.8px;
}

.profile-hero h1 {
  margin: 15px 0;
  font-size: clamp(35px, 5vw, 56px);
  line-height: 1.15;
}

.profile-hero h1 em {
  color: #f2d778;
  font-style: normal;
}

.profile-hero p {
  max-width: 650px;
  color: #dce7f3;
  line-height: 1.8;
}

.profile-content {
  display: grid;
  width: min(100% - 40px, 1040px);
  gap: 20px;
  margin: 38px auto 75px;
}

.vision-card,
.mission-card {
  display: grid;
  grid-template-columns: 56px 1fr;
  gap: 18px;
  border: 1px solid #e4eaf1;
  border-radius: 14px;
  padding: 25px;
  background: #fff;
}

.section-icon {
  display: grid;
  width: 52px;
  height: 52px;
  place-items: center;
  border-radius: 13px;
  background: #eaf1f8;
  color: #3e6994;
}

.vision-card h2,
.mission-card h2,
.org-heading h2 {
  margin: 6px 0 10px;
  color: var(--color-primary);
  font-size: 22px;
}

.vision-card p,
.mission-card p {
  color: #667b93;
  font-size: 13px;
  line-height: 1.85;
  white-space: pre-line;
}

.mission-list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mission-list li {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  gap: 10px;
}

.mission-list__index {
  display: grid;
  place-items: center;
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #eaf1f8;
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 800;
}

.mission-list__text {
  color: #667b93;
  font-size: 13px;
  line-height: 1.9;
}

.empty-copy {
  color: #91a0b1 !important;
  font-style: italic;
}

.org-section {
  border: 1px solid #e4eaf1;
  border-radius: 14px;
  padding: 26px;
  background: #fff;
}

.org-heading {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  color: #426f9d;
}

.org-heading > svg {
  width: 30px;
  height: 30px;
}

.org-heading h2 {
  margin: 5px 0;
}

.org-heading p {
  margin: 0;
  color: #7b8ca1;
  font-size: 12px;
  line-height: 1.6;
}

.org-list {
  display: grid;
  gap: 10px;
  margin-top: 25px;
}

.org-member {
  position: relative;
  display: flex;
  max-width: calc(100% - 8px);
  align-items: center;
  gap: 13px;
  border: 1px solid #edf1f5;
  border-radius: 11px;
  padding: 12px;
  background: #fbfcfd;
}

.org-member::before {
  position: absolute;
  top: 50%;
  left: -16px;
  width: 12px;
  border-top: 1px solid #cbd6e2;
  content: '';
}

.org-photo {
  display: grid;
  width: 52px;
  height: 52px;
  flex: none;
  place-items: center;
  overflow: hidden;
  border-radius: 50%;
  background: #eaf0f6;
  color: #7791aa;
}

.org-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.org-member > div:last-child {
  display: grid;
  gap: 4px;
}

.org-member strong {
  color: #2b4b6b;
  font-size: 13px;
}

.org-member small {
  color: #7a8da2;
  font-size: 11px;
}

.empty-org {
  padding: 35px;
  color: #91a0b1;
  text-align: center;
}

.empty-org svg {
  margin: auto;
}

@media (max-width: 600px) {
  .vision-card,
  .mission-card {
    grid-template-columns: 1fr;
  }

  .org-section {
    padding: 18px;
  }

  .org-member {
    margin-left: 0 !important;
  }

  .org-member::before {
    display: none;
  }
}
</style>
