<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Check,
  Eye,
  Instagram,
  Music2,
  Image as ImageIcon,
  MapPinned,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  Users,
} from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'

const loading = ref(false)
const saving = ref(false)
const error = ref('')
const success = ref('')
// Alert lokal khusus panel Visi & Misi, supaya terlihat tanpa perlu scroll ke
// atas halaman (pesan `success`/`error` global ada di paling atas halaman).
const visionFeedback = ref('')
const visionFeedbackMessage = ref('')
let visionFeedbackTimer = null
const logoUrl = ref('')
const logoInput = ref(null)
const activeTheme = ref('samudra')
const vision = ref('')
const mission = ref([''])
const organization = ref([])
const boundaryLayerId = ref('')
const boundaryLayers = ref([])
const socialContact = ref({ instagram: '', tiktok: '' })

const themes = [
  {
    id: 'samudra',
    name: 'Samudra',
    desc: 'Biru institusional dan emas',
    primary: '#17366B',
    dark: '#10264B',
    light: '#244B88',
    accent: '#F7C928',
    accentHover: '#E9B916',
    background: '#F4F7FC',
    surface: '#FFFFFF',
  },
  {
    id: 'rimba',
    name: 'Rimba',
    desc: 'Hijau hutan Kutai Barat',
    primary: '#245B45',
    dark: '#153D2D',
    light: '#34785B',
    accent: '#D7B85A',
    accentHover: '#C6A448',
    background: '#F3F7F3',
    surface: '#FFFFFF',
  },
  {
    id: 'emas',
    name: 'Nusantara',
    desc: 'Biru gelap dan tembaga',
    primary: '#34445F',
    dark: '#202D43',
    light: '#526782',
    accent: '#D69A55',
    accentHover: '#C1843F',
    background: '#F7F5F1',
    surface: '#FFFFFF',
  },
  {
    id: 'minimal',
    name: 'Minimal',
    desc: 'Monokrom modern',
    primary: '#343B45',
    dark: '#1F252D',
    light: '#59636F',
    accent: '#8EA6BE',
    accentHover: '#7895B1',
    background: '#F4F5F6',
    surface: '#FFFFFF',
  },
  {
    id: 'terang',
    name: 'Terang',
    desc: 'Biru cerah dan putih',
    primary: '#1769AA',
    dark: '#104B7A',
    light: '#2C87C9',
    accent: '#F4C542',
    accentHover: '#E2B62F',
    background: '#F2F8FD',
    surface: '#FFFFFF',
  },
]

const customPalette = ref({
  primary: '#17366B',
  dark: '#10264B',
  light: '#244B88',
  accent: '#F7C928',
  accentHover: '#E9B916',
  background: '#F4F7FC',
  surface: '#FFFFFF',
})

const customThemePreview = computed(() => ({
  primary: customPalette.value.primary,
  dark: customPalette.value.dark,
  light: customPalette.value.light,
  accent: customPalette.value.accent,
  accentHover: customPalette.value.accentHover,
  background: customPalette.value.background,
  surface: customPalette.value.surface,
}))

function getSetting(items, key) {
  return items.find((item) => item.key === key)?.value
}

function applyPalette(palette, themeName = 'custom') {
  const root = document.documentElement

  root.dataset.theme = themeName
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
}

async function load() {
  loading.value = true
  error.value = ''

  try {
    const [response, datasetsResponse] = await Promise.all([
      simtaruApi.siteContent.adminList(),
      simtaruApi.gis.datasets({ per_page: 100 }).catch(() => null),
    ])
    const rows = unwrap(response) || []
    const datasetsPayload = unwrap(datasetsResponse) || {}
    const datasets = Array.isArray(datasetsPayload)
      ? datasetsPayload
      : datasetsPayload.data || []
    const layerGroups = await Promise.all(
      datasets.map((dataset) => simtaruApi.gis.layers(dataset.id)
        .then((result) => ({ dataset, layers: unwrap(result) || [] }))
        .catch(() => ({ dataset, layers: [] }))),
    )

    boundaryLayerId.value = getSetting(rows, 'permit.boundary_layer_id') || ''
    boundaryLayers.value = layerGroups.flatMap((group) => {
      const layers = Array.isArray(group.layers)
        ? group.layers
        : group.layers.data || []

      return layers
        .filter((layer) => (
          layer.is_active !== false
          && String(layer.geometry_type || '').toLowerCase().includes('polygon')
        ))
        .map((layer) => ({ ...layer, dataset_name: group.dataset.name }))
    })

    activeTheme.value = getSetting(rows, 'theme.active') || 'samudra'
    const savedPalette = getSetting(rows, 'theme.custom')

    if (savedPalette) {
      customPalette.value = { ...customPalette.value, ...savedPalette }
    }

    const selectedPreset = themes.find((theme) => theme.id === activeTheme.value)
    applyPalette(
      activeTheme.value === 'custom'
        ? customPalette.value
        : selectedPreset || themes[0],
      activeTheme.value,
    )

    logoUrl.value = getSetting(rows, 'branding.logo')?.url || ''
    socialContact.value = {
      instagram: getSetting(rows, 'contact.social')?.instagram || '',
      tiktok: getSetting(rows, 'contact.social')?.tiktok || '',
    }

    const visionMission = getSetting(rows, 'profile.vision_mission') || {}
    vision.value = visionMission.vision || ''
    mission.value = Array.isArray(visionMission.mission) && visionMission.mission.length
      ? visionMission.mission
      : ['']

    const savedOrganization = getSetting(rows, 'profile.organization')
    organization.value = Array.isArray(savedOrganization) ? savedOrganization : []
  } catch (exception) {
    error.value = apiMessage(exception, 'Pengaturan situs gagal dimuat.')
  } finally {
    loading.value = false
  }
}

async function save(key, value, message) {
  saving.value = true
  error.value = ''
  success.value = ''

  try {
    await simtaruApi.siteContent.update({ key, value })
    success.value = message
  } catch (exception) {
    error.value = apiMessage(exception, 'Perubahan gagal disimpan.')
  } finally {
    saving.value = false
  }
}

function addMission() {
  mission.value.push('')
}

function removeMission(index) {
  mission.value.splice(index, 1)

  if (!mission.value.length) {
    mission.value.push('')
  }
}

function addMember() {
  organization.value.push({
    id: `org-${Date.now()}`,
    name: '',
    position: '',
    parent_id: '',
    sort_order: organization.value.length + 1,
    is_active: true,
    photo_path: null,
    photo_url: null,
  })
}

function removeMember(index) {
  organization.value.splice(index, 1)
  organization.value.forEach((member, memberIndex) => {
    member.sort_order = memberIndex + 1
  })
}

async function uploadPhoto(member, event) {
  const file = event.target.files?.[0]

  if (!file) {
    return
  }

  const formData = new FormData()
  formData.append('photo', file)

  try {
    await simtaruApi.siteContent.uploadOrganizationPhoto(member.id, formData)
    await load()
    success.value = 'Foto struktur organisasi berhasil diperbarui.'
  } catch (exception) {
    error.value = apiMessage(exception, 'Foto gagal diunggah.')
  }

  event.target.value = ''
}

async function uploadLogo(event) {
  const file = event.target.files?.[0]

  if (!file) {
    return
  }

  const formData = new FormData()
  formData.append('logo', file)

  try {
    await simtaruApi.siteContent.uploadLogo(formData)
    await load()
    success.value = 'Logo navbar berhasil diperbarui.'
  } catch (exception) {
    error.value = apiMessage(exception, 'Logo gagal diunggah.')
  }

  event.target.value = ''
}

async function removeLogo() {
  saving.value = true
  error.value = ''
  success.value = ''

  try {
    await simtaruApi.siteContent.removeLogo()
    logoUrl.value = ''
    success.value = 'Logo bawaan SIMTARU berhasil digunakan kembali.'
  } catch (exception) {
    error.value = apiMessage(exception, 'Logo gagal dikembalikan.')
  } finally {
    saving.value = false
  }
}

async function saveBoundaryLayer() {
  await save(
    'permit.boundary_layer_id',
    boundaryLayerId.value || null,
    'Layer batas wilayah berhasil disimpan.',
  )
}

async function saveSocialContact() {
  await save(
    'contact.social',
    {
      instagram: socialContact.value.instagram.trim(),
      tiktok: socialContact.value.tiktok.trim(),
    },
    'Tautan Instagram dan TikTok berhasil disimpan.',
  )
}

async function saveOrganization() {
  const ids = new Set(organization.value.map((member) => member.id))
  const hasInvalidParent = organization.value.some((member) => (
    member.parent_id === member.id
    || (member.parent_id && !ids.has(member.parent_id))
  ))

  if (hasInvalidParent) {
    error.value = 'Periksa kembali hubungan atasan. Atasan harus tersedia dan tidak boleh menunjuk dirinya sendiri.'
    return
  }

  await save(
    'profile.organization',
    organization.value,
    'Struktur organisasi berhasil disimpan.',
  )
}

async function saveVision() {
  await save(
    'profile.vision_mission',
    {
      vision: vision.value,
      mission: mission.value.filter((item) => item.trim()),
    },
    'Visi dan misi berhasil disimpan.',
  )

  clearTimeout(visionFeedbackTimer)
  if (error.value) {
    visionFeedback.value = 'error'
    visionFeedbackMessage.value = error.value
  } else {
    visionFeedback.value = 'success'
    visionFeedbackMessage.value = success.value
  }
  visionFeedbackTimer = setTimeout(() => { visionFeedback.value = '' }, 4000)
}

async function chooseTheme(theme) {
  activeTheme.value = theme.id
  applyPalette(theme, theme.id)
  await save(
    'theme.active',
    theme.id,
    'Tema sistem berhasil diterapkan pada halaman publik dan admin.',
  )
}

async function saveCustomTheme() {
  const hasInvalidColor = Object.values(customPalette.value).some((color) => (
    !/^#[0-9A-Fa-f]{6}$/.test(color)
  ))

  if (hasInvalidColor) {
    error.value = 'Setiap warna harus menggunakan format HEX enam digit, misalnya #17366B.'
    return
  }

  activeTheme.value = 'custom'
  applyPalette(customPalette.value)
  await save(
    'theme.custom',
    customThemePreview.value,
    'Kombinasi warna kustom berhasil disimpan.',
  )

  if (!error.value) {
    await save(
      'theme.active',
      'custom',
      'Tema kustom berhasil diterapkan pada halaman publik dan admin.',
    )
  }
}

onMounted(load)
onBeforeUnmount(() => clearTimeout(visionFeedbackTimer))
</script>
<template>
  <section class="site-admin">
    <header class="site-head">
      <div>
        <span>PENGATURAN KONTEN PUBLIK</span>
        <h1>Tampilan & Profil Instansi</h1>
        <p>Atur identitas visual, tema warna, visi-misi, dan struktur organisasi portal publik.</p>
      </div>
      <button type="button" @click="load">
        <RefreshCw :size="16" />
        Muat ulang
      </button>
    </header>

    <p v-if="error" class="feedback error">{{ error }}</p>
    <p v-if="success" class="feedback success">
      <Check :size="15" />
      {{ success }}
    </p>

    <article class="site-panel">
      <div class="panel-title">
        <Users />
        <div>
          <h2>Kontak & Media Sosial</h2>
          <p>Atur tautan resmi Instagram dan TikTok yang akan ditampilkan pada bagian Kontak di footer halaman publik.</p>
        </div>
      </div>

      <label class="social-field">
        <span><Instagram :size="16" /> Instagram</span>
        <input
          v-model.trim="socialContact.instagram"
          type="url"
          maxlength="500"
          placeholder="https://www.instagram.com/akun-resmi"
        />
      </label>

      <label class="social-field">
        <span><Music2 :size="16" /> TikTok</span>
        <input
          v-model.trim="socialContact.tiktok"
          type="url"
          maxlength="500"
          placeholder="https://www.tiktok.com/@akun-resmi"
        />
      </label>

      <p class="social-hint">Kosongkan jika akun belum tersedia. Gunakan tautan akun resmi instansi.</p>

      <button
        type="button"
        class="primary"
        :disabled="saving"
        @click="saveSocialContact"
      >
        <Save :size="16" />
        Simpan Kontak & Media Sosial
      </button>
    </article>

    <article class="site-panel branding-panel">
      <div class="panel-title">
        <ImageIcon />
        <div>
          <h2>Logo Navbar</h2>
          <p>Unggah logo instansi yang akan ditampilkan di kiri atas navbar publik tanpa mengubah kode aplikasi.</p>
        </div>
      </div>
      <div class="branding-editor">
        <div class="branding-preview">
          <img v-if="logoUrl" :src="logoUrl" alt="Logo SIMTARU saat ini" />
          <span v-else>SIMTARU</span>
        </div>
        <div class="branding-actions">
          <label class="upload-control">
            <Upload :size="16" />
            Pilih Logo
            <input
              ref="logoInput"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              @change="uploadLogo"
            />
          </label>
          <button
            v-if="logoUrl"
            type="button"
            class="secondary-action"
            :disabled="saving"
            @click="removeLogo"
          >
            <Trash2 :size="15" />
            Gunakan Logo Bawaan
          </button>
          <small>Format PNG, JPG, atau WebP. Maksimal 5 MB. Gunakan gambar transparan agar hasil navbar lebih rapi.</small>
        </div>
      </div>
    </article>

    <article class="site-panel">
      <div class="panel-title">
        <Palette />
        <div>
          <h2>Tema Warna Sistem</h2>
          <p>Pilih salah satu preset atau buat kombinasi warna sendiri. Tema aktif diterapkan pada halaman publik dan administrasi.</p>
        </div>
      </div>
      <div class="theme-grid">
        <button
          v-for="theme in themes"
          :key="theme.id"
          type="button"
          class="theme-option"
          :class="{ selected: activeTheme === theme.id }"
          @click="chooseTheme(theme)"
        >
          <div class="swatches">
            <i :style="{ background: theme.primary }"></i>
            <i :style="{ background: theme.dark }"></i>
            <i :style="{ background: theme.accent }"></i>
            <i :style="{ background: theme.background }"></i>
          </div>
          <strong>{{ theme.name }}</strong>
          <small>{{ theme.desc }}</small>
          <span v-if="activeTheme === theme.id" class="active-check">
            <Check :size="14" />
            Aktif
          </span>
        </button>
      </div>

      <div class="custom-theme">
        <div class="custom-theme__heading">
          <div>
            <h3>Kombinasi Warna Kustom</h3>
            <p>Tentukan sendiri warna utama, variasi, aksen, dan latar belakang sistem.</p>
          </div>
          <span class="custom-theme__badge">Bebas dikustomisasi</span>
        </div>
        <div class="custom-theme__grid">
          <label v-for="field in [
            { key: 'primary', label: 'Warna Utama' },
            { key: 'dark', label: 'Warna Utama Gelap' },
            { key: 'light', label: 'Warna Utama Terang' },
            { key: 'accent', label: 'Warna Aksen' },
            { key: 'accentHover', label: 'Aksen Saat Hover' },
            { key: 'background', label: 'Latar Halaman' },
            { key: 'surface', label: 'Latar Panel / Kartu' },
          ]" :key="field.key">
            <span>{{ field.label }}</span>
            <div class="color-input">
              <input v-model="customPalette[field.key]" type="color" />
              <input
                v-model="customPalette[field.key]"
                type="text"
                maxlength="7"
                placeholder="#17366B"
                aria-label="Kode warna HEX"
              />
            </div>
          </label>
        </div>
        <div class="custom-theme__preview">
          <span :style="{ background: customPalette.primary }">Utama</span>
          <span :style="{ background: customPalette.dark }">Gelap</span>
          <span :style="{ background: customPalette.accent, color: customPalette.dark }">Aksen</span>
          <span :style="{ background: customPalette.background, color: customPalette.dark }">Latar</span>
        </div>
        <button
          type="button"
          class="primary"
          :disabled="saving"
          @click="saveCustomTheme"
        >
          <Save :size="16" />
          Simpan dan Terapkan Warna Kustom
        </button>
      </div>
    </article>

    <article class="site-panel">
      <div class="panel-title">
        <MapPinned />
        <div>
          <h2>Validasi Wilayah Pengajuan SHP</h2>
          <p>Pilih layer Polygon/MultiPolygon yang memuat batas administrasi Kabupaten Kutai Barat. Pengajuan SHP akan ditolak sampai layer ini dikonfigurasi.</p>
        </div>
      </div>
      <label>
        Layer batas Kabupaten Kutai Barat
        <select v-model="boundaryLayerId">
          <option value="">Pilih layer batas wilayah</option>
          <option v-for="layer in boundaryLayers" :key="layer.id" :value="layer.id">
            {{ layer.dataset_name }} — {{ layer.name }} ({{ layer.geometry_type }})
          </option>
        </select>
      </label>
      <p class="boundary-hint">{{ boundaryLayers.length }} layer polygon ditemukan. Pilih layer batas kabupaten yang benar, bukan layer zonasi, pola ruang, atau batas kecamatan.</p>
      <button type="button" class="primary" :disabled="saving" @click="saveBoundaryLayer">
        <Save :size="16" />
        Simpan Layer Batas
      </button>
    </article>

    <article class="site-panel">
      <div class="panel-title">
        <Eye />
        <div>
          <h2>Visi & Misi</h2>
          <p>Konten ini ditampilkan pada halaman Profil Publik SIMTARU.</p>
        </div>
      </div>
      <p v-if="loading" class="field-loading-hint">Memuat data visi &amp; misi yang tersimpan...</p>
      <label>
        Visi
        <textarea v-model="vision" rows="3" placeholder="Masukkan visi instansi..." :disabled="loading" />
      </label>
      <div class="mission-head">
        <strong>Misi</strong>
        <button type="button" :disabled="loading" @click="addMission">
          <Plus :size="15" />
          Tambah misi
        </button>
      </div>
      <!-- Nomor "Misi N" otomatis mengikuti urutan baris — jangan diketik manual di isinya. -->
      <div v-for="(item, index) in mission" :key="index" class="mission-row">
        <span>Misi {{ index + 1 }}</span>
        <textarea v-model="mission[index]" rows="2" placeholder="Tuliskan misi..." :disabled="loading" />
        <button type="button" class="icon-danger" :disabled="loading" @click="removeMission(index)">
          <Trash2 :size="16" />
        </button>
      </div>
      <button type="button" class="primary" :disabled="saving || loading" @click="saveVision">
        <Save :size="16" />
        Simpan Visi & Misi
      </button>
      <p v-if="visionFeedback === 'success'" class="feedback success inline">
        <Check :size="15" />
        {{ visionFeedbackMessage }}
      </p>
      <p v-if="visionFeedback === 'error'" class="feedback error inline">
        {{ visionFeedbackMessage }}
      </p>
    </article>

    <article class="site-panel">
      <div class="panel-title">
        <Users />
        <div>
          <h2>Struktur Organisasi</h2>
          <p>Atur nama, jabatan, atasan langsung, urutan, dan foto. Hubungan atasan menentukan susunan hierarki pada halaman publik.</p>
        </div>
      </div>
      <div v-if="!organization.length" class="empty-org">
        Belum ada data organisasi. Tambahkan anggota untuk mulai menyusun struktur.
      </div>
      <div v-for="(member, index) in organization" :key="member.id" class="member-editor">
        <div class="member-photo">
          <img v-if="member.photo_url" :src="member.photo_url" :alt="member.name" />
          <Users v-else />
          <label>
            <Upload :size="13" />
            Foto
            <input type="file" accept="image/jpeg,image/png,image/webp" @change="uploadPhoto(member, $event)" />
          </label>
        </div>
        <div class="member-fields">
          <label>Nama<input v-model="member.name" maxlength="200" /></label>
          <label>Jabatan<input v-model="member.position" maxlength="200" /></label>
          <label>
            Atasan langsung
            <select v-model="member.parent_id">
              <option value="">Pimpinan / tanpa atasan</option>
              <option v-for="other in organization.filter((item) => item.id !== member.id)" :key="other.id" :value="other.id">
                {{ other.name || 'Anggota baru' }} — {{ other.position || 'Jabatan belum diisi' }}
              </option>
            </select>
          </label>
          <label>Urutan<input v-model.number="member.sort_order" type="number" min="0" /></label>
        </div>
        <button type="button" class="icon-danger member-remove" @click="removeMember(index)">
          <Trash2 :size="17" />
        </button>
      </div>
      <div class="org-actions">
        <button type="button" @click="addMember">
          <Plus :size="16" />
          Tambah anggota
        </button>
        <button type="button" class="primary" :disabled="saving" @click="saveOrganization">
          <Save :size="16" />
          Simpan Struktur Organisasi
        </button>
      </div>
    </article>
  </section>
</template>
<style scoped>
.site-admin {
  display: grid;
  gap: 18px;
  padding: 26px;
  color: #253a57;
}

.site-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.site-head span {
  color: #8495aa;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 1.5px;
}

.site-head h1 {
  margin: 5px 0;
  font-size: 27px;
}

.site-head p,
.panel-title p {
  margin: 0;
  color: #7a899e;
  font-size: 12px;
  line-height: 1.6;
}

.site-head button,
.mission-head button,
.org-actions > button:first-child,
.secondary-action {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: 1px solid #dce4ed;
  border-radius: 9px;
  padding: 10px 13px;
  background: #fff;
  color: #385371;
}

.site-panel {
  border: 1px solid #e5ebf2;
  border-radius: 14px;
  padding: 21px;
  background: #fff;
}

.panel-title {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 18px;
  color: #426b98;
}

.panel-title h2 {
  margin: 0 0 5px;
  color: #263d5b;
  font-size: 16px;
}

.branding-editor {
  display: flex;
  align-items: center;
  gap: 20px;
}

.branding-preview {
  display: grid;
  width: 120px;
  height: 100px;
  flex: 0 0 120px;
  place-items: center;
  border: 1px dashed #d4deea;
  border-radius: 13px;
  padding: 12px;
  background: #f6f8fb;
  color: var(--color-primary);
  font-size: 18px;
  font-weight: 900;
}

.branding-preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.branding-actions {
  display: grid;
  justify-items: start;
  gap: 9px;
}

.upload-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
  border-radius: 9px;
  padding: 10px 14px;
  background: var(--color-primary);
  color: #fff;
  cursor: pointer;
  font-size: 12px;
  font-weight: 800;
}

.upload-control input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}

.branding-actions small {
  max-width: 560px;
  color: #8492a5;
  font-size: 10px;
  line-height: 1.6;
}

.secondary-action {
  padding: 8px 11px;
  color: #9c3b3b;
  cursor: pointer;
  font-size: 11px;
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.theme-option {
  position: relative;
  display: grid;
  gap: 7px;
  border: 1px solid #e0e7ef;
  border-radius: 11px;
  padding: 12px;
  background: #fff;
  color: #2b405e;
  text-align: left;
}

.theme-option.selected {
  border: 2px solid var(--color-primary-light);
  padding: 11px;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary-light) 12%, transparent);
}

.swatches {
  display: flex;
  height: 37px;
  overflow: hidden;
  border-radius: 7px;
}

.swatches i {
  flex: 1;
}

.theme-option small {
  color: #8190a4;
  font-size: 10px;
}

.active-check {
  display: flex;
  align-items: center;
  gap: 4px;
  color: #26734e;
  font-size: 10px;
}

.custom-theme {
  margin-top: 24px;
  border: 1px solid #e4eaf2;
  border-radius: 13px;
  padding: 18px;
  background: #f9fbfd;
}

.custom-theme__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 17px;
}

.custom-theme__heading h3 {
  margin: 0 0 5px;
  color: #263d5b;
  font-size: 14px;
}

.custom-theme__heading p {
  margin: 0;
  color: #7a899e;
  font-size: 11px;
}

.custom-theme__badge {
  border-radius: 999px;
  padding: 6px 9px;
  background: #eaf2fb;
  color: #315e8d;
  font-size: 9px;
  font-weight: 800;
  white-space: nowrap;
}

.custom-theme__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 13px;
}

.custom-theme__grid label {
  display: grid;
  gap: 7px;
  color: #52657e;
  font-size: 11px;
  font-weight: 700;
}

.color-input {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid #dce4ed;
  border-radius: 8px;
  padding: 5px 8px;
  background: #fff;
}

.color-input input {
  width: 28px;
  height: 28px;
  border: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
}

.color-input input[type='text'] {
  min-width: 0;
  border: 0;
  padding: 4px;
  background: transparent;
  color: #52657e;
  font-family: monospace;
  font-size: 10px;
}

.custom-theme__preview {
  display: flex;
  overflow: hidden;
  height: 38px;
  margin-top: 17px;
  border-radius: 8px;
}

.custom-theme__preview span {
  display: grid;
  flex: 1;
  place-items: center;
  font-size: 9px;
  font-weight: 800;
}

.social-field {
  display: grid;
  gap: 7px;
  margin: 12px 0;
  color: #52657e;
  font-size: 12px;
  font-weight: 700;
}

.social-field span {
  display: flex;
  align-items: center;
  gap: 8px;
}

.social-field input {
  width: 100%;
  border: 1px solid #dce4ed;
  border-radius: 8px;
  padding: 10px;
  background: #fff;
  color: #2d415d;
  font: inherit;
  font-weight: 400;
}

.social-hint {
  margin: 8px 0;
  color: #8492a5;
  font-size: 10px;
}

.site-panel > label,
.member-fields label {
  display: grid;
  gap: 6px;
  margin: 10px 0;
  color: #52657e;
  font-size: 12px;
  font-weight: 700;
}

.site-panel textarea,
.member-fields input,
.member-fields select,
.site-panel select {
  width: 100%;
  border: 1px solid #dce4ed;
  border-radius: 8px;
  padding: 10px;
  background: #fff;
  color: #2d415d;
  font: inherit;
  font-weight: 400;
}

.mission-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 0 8px;
  font-size: 12px;
}

.mission-head button {
  padding: 6px 9px;
}

.mission-row {
  display: grid;
  grid-template-columns: 56px 1fr 34px;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
}

.mission-row > span {
  color: #8a9ab0;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.field-loading-hint {
  margin: 0 0 10px;
  color: #8a9ab0;
  font-size: 12px;
  font-style: italic;
}

.icon-danger {
  border: 0;
  border-radius: 8px;
  padding: 8px;
  background: #fff1f1;
  color: #b42318;
}

.primary {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
  border: 0;
  border-radius: 8px;
  padding: 10px 14px;
  background: var(--color-primary);
  color: #fff;
}

.member-editor {
  display: grid;
  grid-template-columns: 110px 1fr 36px;
  gap: 15px;
  border-top: 1px solid #edf1f5;
  padding: 15px 0;
}

.member-photo {
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 7px;
  color: #8a9bb0;
}

.member-photo img,
.member-photo > svg {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  padding: 4px;
  background: #edf2f7;
  object-fit: cover;
}

.member-photo label {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  color: #315e8d;
  cursor: pointer;
  font-size: 10px;
}

.member-photo input {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
}

.member-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 12px;
}

.member-remove {
  align-self: start;
}

.org-actions {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 15px;
}

.boundary-hint {
  margin: 8px 0;
  color: #8998aa;
  font-size: 11px;
}

.empty-org {
  padding: 20px;
  color: #8998aa;
  font-size: 12px;
  text-align: center;
}

.feedback {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.error {
  color: #b42318;
}

.success {
  color: #18834f;
}

.feedback.inline {
  margin-top: 12px;
  padding: 9px 12px;
  border-radius: 9px;
  font-weight: 600;
}

.feedback.inline.success {
  background: #e9f7f1;
}

.feedback.inline.error {
  background: #fff1f1;
}

@media (max-width: 800px) {
  .theme-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .custom-theme__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .member-editor {
    grid-template-columns: 80px 1fr 30px;
  }

  .member-fields {
    grid-template-columns: 1fr;
  }

  .site-admin {
    padding: 16px;
  }
}

@media (max-width: 520px) {
  .site-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .branding-editor,
  .custom-theme__heading,
  .org-actions {
    align-items: flex-start;
    flex-direction: column;
  }

  .member-editor {
    grid-template-columns: 1fr 30px;
  }

  .member-photo {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
  }

  .member-fields {
    grid-column: 1 / -1;
  }

  .member-remove {
    grid-column: 2;
    grid-row: 1;
  }
}
</style>
