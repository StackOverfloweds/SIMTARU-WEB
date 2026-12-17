<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileArchive,
  FileText,
  MapPin,
  Send,
  Upload,
} from 'lucide-vue-next'
import { apiMessage, unwrap } from '@/services/api'
import { simtaruApi } from '@/services/simtaru'

const router = useRouter()

const loading = ref(false)
const sending = ref(false)
const error = ref('')
const success = ref(null)
const applications = ref([])
const locationMethod = ref('')

const form = ref({
  business_name: '',
  applicant_name: '',
  phone: '',
  contact_email: '',
  business_address: '',
  requested_location: '',
  planned_activity: '',
  land_area: '',
  land_area_unit: 'm2',
  land_ownership: '',
  activity_type: '',
  building_floor_count: '',
  building_floor_area: '',
  street: '',
  rt_rw: '',
  village: '',
  district: '',
  coordinate_x: '',
  coordinate_y: '',
  notes: '',
})

const shpFile = ref(null)
const identityFile = ref(null)
const supportingFiles = ref([])

const statusLabel = {
  submitted: 'Diajukan',
  in_review: 'Dalam pemeriksaan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
}


function resetForm() {
  form.value = {
    business_name: '',
    applicant_name: '',
    phone: '',
    contact_email: '',
    business_address: '',
    requested_location: '',
    planned_activity: '',
    land_area: '',
    land_area_unit: 'm2',
    land_ownership: '',
    activity_type: '',
    building_floor_count: '',
    building_floor_area: '',
    street: '',
    rt_rw: '',
    village: '',
    district: '',
    coordinate_x: '',
    coordinate_y: '',
    notes: '',
  }
  locationMethod.value = ''
  shpFile.value = null
  identityFile.value = null
  supportingFiles.value = []

  const fileInputs = document.querySelectorAll('.permit-file-input')
  fileInputs.forEach((input) => {
    input.value = ''
  })
}

async function loadMine() {
  loading.value = true

  try {
    const response = await simtaruApi.permitApplications.mine({
      per_page: 10,
    })
    const payload = unwrap(response)

    applications.value = payload?.data || []
  } catch (requestError) {
    if (requestError?.response?.status === 401) {
      router.replace('/login')
      return
    }

    error.value = apiMessage(
      requestError,
      'Riwayat pengajuan gagal dimuat.',
    )
  } finally {
    loading.value = false
  }
}

function chooseShpFile(event) {
  shpFile.value = event.target.files?.[0] || null
}

function chooseIdentityFile(event) {
  identityFile.value = event.target.files?.[0] || null
}

function chooseSupportingFiles(event) {
  supportingFiles.value = Array.from(event.target.files || [])
}

function appendAnswer(formData, key) {
  const value = form.value[key]

  if (value !== '' && value !== null && value !== undefined) {
    formData.append(`answers[${key}]`, String(value))
  }
}

function validateForm() {
  if (!locationMethod.value) {
    return 'Pilih metode penyampaian data lokasi terlebih dahulu.'
  }

  if (locationMethod.value === 'shp' && !shpFile.value) {
    return 'Unggah arsip SHP dalam format ZIP.'
  }

  if (locationMethod.value === 'coordinates') {
    if (form.value.coordinate_x === '' || form.value.coordinate_y === '') {
      return 'Koordinat X dan Y wajib diisi.'
    }
  }

  if (!identityFile.value) {
    return 'Fotokopi KTP pemohon wajib dilampirkan.'
  }

  if (supportingFiles.value.length > 5) {
    return 'Dokumen pendukung maksimal 5 file.'
  }

  return ''
}

async function submit() {
  error.value = ''
  success.value = null

  const validationMessage = validateForm()

  if (validationMessage) {
    error.value = validationMessage
    return
  }

  sending.value = true

  const formData = new FormData()

  formData.append('location_method', locationMethod.value)
  formData.append(
    'application_type',
    locationMethod.value === 'shp' ? 'shp' : 'coordinates',
  )

  for (const key of [
    'business_name',
    'applicant_name',
    'phone',
    'contact_email',
    'business_address',
  ]) {
    formData.append(key, form.value[key])
  }

  for (const key of [
    'requested_location',
    'planned_activity',
    'land_area',
    'land_area_unit',
    'land_ownership',
    'activity_type',
    'building_floor_count',
    'building_floor_area',
    'street',
    'rt_rw',
    'village',
    'district',
    'notes',
  ]) {
    appendAnswer(formData, key)
  }

  if (locationMethod.value === 'coordinates') {
    formData.append('coordinate_x', form.value.coordinate_x)
    formData.append('coordinate_y', form.value.coordinate_y)
    formData.append('coordinate_system', 'EPSG:4326')
  }

  if (locationMethod.value === 'shp' && shpFile.value) {
    formData.append('shp_archive', shpFile.value)
  }

  formData.append('identity_document', identityFile.value)

  supportingFiles.value.forEach((file) => {
    formData.append('supporting_documents[]', file)
  })

  try {
    const response = await simtaruApi.permitApplications.submit(formData)

    success.value = unwrap(response)
    resetForm()
    await loadMine()
  } catch (requestError) {
    error.value = apiMessage(
      requestError,
      'Pengajuan gagal dikirim. Periksa kembali data dan dokumen Anda.',
    )
  } finally {
    sending.value = false
  }
}

onMounted(loadMine)
</script>

<template>
  <main class="permit-page">
    <section class="permit-hero">
      <span class="permit-eyebrow">LAYANAN PERIZINAN</span>
      <h1>Permohonan Informasi Tata Ruang</h1>
      <p>
        Lengkapi informasi pemohon, rencana kegiatan, dan lokasi yang dimohonkan
        untuk membantu proses pemeriksaan oleh petugas.
      </p>
    </section>

    <div class="permit-wrap">
      <div class="permit-notice">
        <FileText :size="22" />
        <div>
          <strong>Persiapkan dokumen permohonan</strong>
          <p>
            Siapkan fotokopi KTP pemohon dan dokumen pendukung lainnya.
            Untuk informasi lokasi, Anda dapat mengunggah Shapefile atau
            mengisi koordinat secara manual.
          </p>
        </div>
      </div>

      <div v-if="error" class="permit-alert permit-alert--error" role="alert">
        <AlertCircle :size="18" />
        <span>{{ error }}</span>
      </div>

      <div v-if="success" class="permit-alert permit-alert--success">
        <CheckCircle2 :size="20" />
        <div>
          <strong>Permohonan berhasil dikirim</strong>
          <p>
            Nomor referensi:
            <b>{{ success?.reference_code }}</b>.
            Simpan nomor ini untuk komunikasi dengan petugas.
          </p>
        </div>
      </div>

      <form class="permit-form" @submit.prevent="submit">
        <section class="permit-section">
          <div class="permit-section__heading">
            <span>01</span>
            <div>
              <h2>Identitas pemohon</h2>
              <p>Masukkan data diri dan informasi kontak pemohon.</p>
            </div>
          </div>

          <div class="permit-fields">
            <label>
              Nama lengkap pemohon
              <input
                v-model.trim="form.applicant_name"
                type="text"
                maxlength="200"
                autocomplete="name"
                required
              />
            </label>

            <label>
              Nomor telepon
              <input
                v-model.trim="form.phone"
                type="tel"
                maxlength="40"
                autocomplete="tel"
                required
              />
            </label>

            <label>
              E-mail
              <input
                v-model.trim="form.contact_email"
                type="email"
                maxlength="255"
                autocomplete="email"
                required
              />
            </label>

            <label>
              Nama usaha / kegiatan
              <input
                v-model.trim="form.business_name"
                type="text"
                maxlength="200"
                required
              />
            </label>

            <label class="permit-field--full">
              Alamat pemohon
              <textarea
                v-model.trim="form.business_address"
                rows="3"
                maxlength="3000"
                required
              />
            </label>
          </div>
        </section>

        <section class="permit-section">
          <div class="permit-section__heading">
            <span>02</span>
            <div>
              <h2>Informasi permohonan dan rencana kegiatan</h2>
              <p>Jelaskan lokasi serta rencana pemanfaatan ruang.</p>
            </div>
          </div>

          <div class="permit-fields">
            <label>
              Lokasi yang dimohonkan
              <input
                v-model.trim="form.requested_location"
                type="text"
                maxlength="1000"
                placeholder="Contoh: Kampung ..., Kecamatan ..."
                required
              />
            </label>

            <label>
              Rencana kegiatan
              <input
                v-model.trim="form.planned_activity"
                type="text"
                maxlength="1000"
                placeholder="Jelaskan rencana kegiatan"
                required
              />
            </label>

            <label>
              Kebutuhan luas lahan
              <div class="permit-input-group">
                <input
                  v-model="form.land_area"
                  type="number"
                  min="0.01"
                  step="any"
                  required
                />
                <select v-model="form.land_area_unit" aria-label="Satuan luas lahan">
                  <option value="m2">m²</option>
                  <option value="ha">Hektare</option>
                </select>
              </div>
            </label>

            <label>
              Informasi penguasaan tanah
              <input
                v-model.trim="form.land_ownership"
                type="text"
                maxlength="1000"
                placeholder="Contoh: Hak milik, sewa, dan sebagainya"
                required
              />
            </label>

            <label>
              Informasi jenis kegiatan
              <input
                v-model.trim="form.activity_type"
                type="text"
                maxlength="1000"
                placeholder="Contoh: Perdagangan, jasa, industri"
                required
              />
            </label>

            <label>
              Rencana jumlah lantai bangunan
              <input
                v-model="form.building_floor_count"
                type="number"
                min="0"
                max="200"
                step="1"
                required
              />
            </label>

            <label>
              Rencana luas lantai bangunan (m²)
              <input
                v-model="form.building_floor_area"
                type="number"
                min="0"
                step="any"
                required
              />
            </label>
          </div>
        </section>

        <section class="permit-section">
          <div class="permit-section__heading">
            <span>03</span>
            <div>
              <h2>Lokasi bangunan</h2>
              <p>Isi alamat lokasi kegiatan secara lebih terperinci.</p>
            </div>
          </div>

          <div class="permit-fields">
            <label class="permit-field--full">
              Jalan
              <input
                v-model.trim="form.street"
                type="text"
                maxlength="500"
                required
              />
            </label>

            <label>
              RT / RW
              <input
                v-model.trim="form.rt_rw"
                type="text"
                maxlength="100"
                required
              />
            </label>

            <label>
              Kelurahan / Kampung
              <input
                v-model.trim="form.village"
                type="text"
                maxlength="200"
                required
              />
            </label>

            <label>
              Kecamatan
              <input
                v-model.trim="form.district"
                type="text"
                maxlength="200"
                required
              />
            </label>
          </div>
        </section>

        <section class="permit-section">
          <div class="permit-section__heading">
            <span>04</span>
            <div>
              <h2>Data lokasi yang dimohonkan</h2>
              <p>Pilih salah satu metode penyampaian data lokasi.</p>
            </div>
          </div>

          <div class="location-methods">
            <label
              class="location-method"
              :class="{ 'location-method--active': locationMethod === 'shp' }"
            >
              <input
                v-model="locationMethod"
                type="radio"
                name="location_method"
                value="shp"
                required
              />
              <span class="location-method__icon">
                <FileArchive :size="23" />
              </span>
              <span class="location-method__content">
                <strong>Sudah memiliki Shapefile (SHP)</strong>
                <small>
                  Unggah data SHP dalam satu arsip ZIP. Tidak perlu mengisi
                  koordinat secara manual.
                </small>
              </span>
            </label>

            <label
              class="location-method"
              :class="{ 'location-method--active': locationMethod === 'coordinates' }"
            >
              <input
                v-model="locationMethod"
                type="radio"
                name="location_method"
                value="coordinates"
                required
              />
              <span class="location-method__icon">
                <MapPin :size="23" />
              </span>
              <span class="location-method__content">
                <strong>Belum memiliki Shapefile</strong>
                <small>
                  Masukkan koordinat lokasi X dan Y secara manual.
                </small>
              </span>
            </label>
          </div>

          <div v-if="locationMethod === 'shp'" class="permit-method-panel">
            <div class="permit-method-panel__title">
              <FileArchive :size="20" />
              <div>
                <strong>Unggah arsip Shapefile</strong>
                <p>
                  ZIP harus memuat .shp, .shx, .dbf, dan .prj dengan nama dasar
                  yang sama. Maksimal 50 MB.
                </p>
              </div>
            </div>

            <label class="permit-file">
              <Upload :size="20" />
              <span>
                <strong>{{ shpFile?.name || 'Pilih arsip SHP (.zip)' }}</strong>
                <small>ZIP · Maksimal 50 MB</small>
              </span>
              <input
                class="permit-file-input"
                type="file"
                accept=".zip,application/zip"
                required
                @change="chooseShpFile"
              />
            </label>
          </div>

          <div v-else-if="locationMethod === 'coordinates'" class="permit-method-panel">
            <div class="permit-coordinate">
              <MapPin :size="20" />
              <div>
                <strong>Koordinat wajib berada di Kabupaten Kutai Barat.</strong>
                <p>
                  Gunakan sistem koordinat geografis EPSG:4326.
                  X adalah longitude/bujur dan Y adalah latitude/lintang.
                  Sistem akan memeriksa titik terhadap batas wilayah.
                </p>
              </div>
            </div>

            <div class="permit-fields">
              <label>
                X — Longitude / Bujur
                <input
                  v-model.trim="form.coordinate_x"
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  placeholder="Contoh: 115.700000"
                  required
                />
              </label>

              <label>
                Y — Latitude / Lintang
                <input
                  v-model.trim="form.coordinate_y"
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  placeholder="Contoh: -0.500000"
                  required
                />
              </label>
            </div>
          </div>
        </section>

        <section class="permit-section">
          <div class="permit-section__heading">
            <span>05</span>
            <div>
              <h2>Dokumen persyaratan</h2>
              <p>Fotokopi KTP wajib dilampirkan bersama permohonan.</p>
            </div>
          </div>

          <label class="permit-file">
            <FileText :size="20" />
            <span>
              <strong>
                {{ identityFile?.name || 'Unggah fotokopi KTP pemohon' }}
              </strong>
              <small>PDF, JPG, JPEG, atau PNG · Maksimal 10 MB · Wajib</small>
            </span>
            <input
              class="permit-file-input"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              required
              @change="chooseIdentityFile"
            />
          </label>

          <label class="permit-file permit-file--supporting">
            <Upload :size="20" />
            <span>
              <strong>
                {{ supportingFiles.length
                  ? `${supportingFiles.length} dokumen pendukung dipilih`
                  : 'Unggah dokumen pendukung lainnya (opsional)' }}
              </strong>
              <small>
                PDF, JPG, PNG, DOC, DOCX, XLS, XLSX · Maksimal 5 file,
                masing-masing 20 MB
              </small>
            </span>
            <input
              class="permit-file-input"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
              multiple
              @change="chooseSupportingFiles"
            />
          </label>

          <label class="permit-notes">
            Catatan tambahan (opsional)
            <textarea
              v-model.trim="form.notes"
              rows="3"
              maxlength="3000"
            />
          </label>
        </section>

        <label class="permit-confirm">
          <input type="checkbox" required />
          Saya menyatakan bahwa seluruh informasi dan dokumen yang disampaikan
          adalah benar dan dapat dipertanggungjawabkan.
        </label>

        <button class="permit-submit" type="submit" :disabled="sending">
          <Send :size="17" />
          {{ sending ? 'Mengirim permohonan...' : 'Kirim Permohonan ITR' }}
        </button>
      </form>

      <section class="permit-history">
        <h2>
          <Clock3 :size="19" />
          Riwayat permohonan saya
        </h2>

        <p v-if="loading">Memuat riwayat...</p>
        <p v-else-if="!applications.length" class="empty-history">
          Belum ada permohonan.
        </p>

        <article
          v-for="item in applications"
          :key="item.id"
          class="history-item"
        >
          <div>
            <strong>
              {{ item.reference_code }} · {{ item.business_name }}
            </strong>
            <small>
              {{ new Date(item.created_at).toLocaleString('id-ID') }}
            </small>
            <small>
              Metode lokasi:
              {{ item.application_type === 'shp' ? 'Shapefile' : 'Koordinat' }}
            </small>
          </div>
          <span :class="`status-${item.status}`">
            {{ statusLabel[item.status] || item.status }}
          </span>
          <p v-if="item.admin_note">{{ item.admin_note }}</p>
        </article>
      </section>
    </div>
  </main>
</template>

<style scoped>
.permit-page {
  min-height: 70vh;
  background: #f4f7fb;
  color: #213956;
}

.permit-hero {
  padding: 76px max(calc((100% - 1080px) / 2), 24px) 62px;
  background: linear-gradient(
    120deg,
    var(--color-primary-dark),
    var(--color-primary)
  );
  color: #fff;
}

.permit-eyebrow {
  color: var(--color-accent);
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 2px;
}

.permit-hero h1 {
  margin: 12px 0;
  font-size: clamp(30px, 4vw, 46px);
}

.permit-hero p {
  max-width: 650px;
  color: #dce7f3;
  line-height: 1.7;
}

.permit-wrap {
  width: min(100% - 40px, 980px);
  margin: 30px auto 70px;
}

.permit-notice,
.permit-coordinate,
.permit-alert {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-bottom: 18px;
  padding: 16px;
  border-radius: 12px;
  background: #eaf1f8;
  color: #31587f;
}

.permit-notice p,
.permit-coordinate p,
.permit-alert p {
  margin: 4px 0 0;
  color: #687d96;
  font-size: 12px;
  line-height: 1.65;
}

.permit-alert--error {
  align-items: center;
  background: #fff0f0;
  color: #b42318;
}

.permit-alert--success {
  background: #eaf7ef;
  color: #20734b;
}

.permit-alert--success p {
  color: #477c61;
}

.permit-form,
.permit-history {
  margin-top: 18px;
  padding: 25px;
  border: 1px solid #e4eaf1;
  border-radius: 14px;
  background: #fff;
}

.permit-section + .permit-section {
  margin-top: 32px;
  padding-top: 27px;
  border-top: 1px solid #edf1f5;
}

.permit-section__heading {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-bottom: 19px;
}

.permit-section__heading > span {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 10px;
  background: #f3f0dc;
  color: #9b8128;
  font-size: 11px;
  font-weight: 800;
}

.permit-section__heading h2 {
  margin: 0;
  color: #294b70;
  font-size: 17px;
}

.permit-section__heading p {
  margin: 5px 0 0;
  color: #8291a4;
  font-size: 12px;
  line-height: 1.5;
}

.permit-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
}

.permit-fields label,
.permit-notes {
  display: grid;
  gap: 7px;
  color: #516781;
  font-size: 12px;
  font-weight: 700;
}

.permit-fields input,
.permit-fields textarea,
.permit-fields select,
.permit-notes textarea,
.permit-input-group select {
  width: 100%;
  min-width: 0;
  border: 1px solid #dbe3ec;
  border-radius: 8px;
  padding: 11px;
  background: #fff;
  color: #253c59;
  font: inherit;
  font-weight: 400;
}

.permit-fields textarea,
.permit-notes textarea {
  resize: vertical;
}

.permit-field--full {
  grid-column: 1 / -1;
}

.permit-input-group {
  display: flex;
  gap: 8px;
}

.permit-input-group select {
  width: 120px;
  flex: 0 0 120px;
}

.location-methods {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.location-method {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-height: 120px;
  padding: 16px;
  border: 1px solid #dce5ee;
  border-radius: 11px;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background-color 160ms ease;
}

.location-method--active {
  border-color: var(--color-primary);
  background: #f0f6fb;
}

.location-method > input {
  margin-top: 4px;
  accent-color: var(--color-primary);
}

.location-method__icon {
  display: grid;
  flex: 0 0 42px;
  width: 42px;
  height: 42px;
  place-items: center;
  border-radius: 10px;
  background: #f3f0dc;
  color: #a58b31;
}

.location-method__content {
  display: grid;
  gap: 6px;
}

.location-method__content strong {
  color: #315575;
  font-size: 13px;
}

.location-method__content small {
  color: #7b8da2;
  font-size: 11px;
  line-height: 1.55;
}

.permit-method-panel {
  margin-top: 15px;
  padding: 17px;
  border: 1px solid #e3eaf1;
  border-radius: 11px;
  background: #fbfcfe;
}

.permit-method-panel__title {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 13px;
  color: #3c6288;
}

.permit-method-panel__title p {
  margin: 4px 0 0;
  color: #7d8fa5;
  font-size: 11px;
  line-height: 1.6;
}

.permit-coordinate {
  margin: 0 0 15px;
  background: #f0f5fa;
}

.permit-file {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  padding: 16px;
  border: 1px dashed #9db2ca;
  border-radius: 10px;
  background: #f8fbfe;
  color: #3c6288;
  cursor: pointer;
}

.permit-file span {
  display: grid;
  gap: 4px;
}

.permit-file small {
  color: #7d8fa5;
  font-size: 10px;
  line-height: 1.5;
}

.permit-file input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.permit-file--supporting {
  margin-top: 10px;
}

.permit-notes {
  margin-top: 18px;
}

.permit-confirm {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin: 22px 0 17px;
  color: #6b7d92;
  font-size: 11px;
  line-height: 1.6;
}

.permit-confirm input {
  margin-top: 2px;
  accent-color: var(--color-primary);
}

.permit-submit {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  gap: 9px;
  border: 0;
  border-radius: 9px;
  padding: 14px;
  background: var(--color-primary);
  color: #fff;
  font-weight: 800;
  cursor: pointer;
}

.permit-submit:disabled {
  opacity: 0.6;
  cursor: wait;
}

.permit-history h2 {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #294b70;
  font-size: 16px;
}

.history-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 0;
  border-top: 1px solid #edf1f5;
}

.history-item > div {
  display: grid;
  gap: 4px;
}

.history-item strong {
  color: #314862;
  font-size: 12px;
}

.history-item small,
.history-item p,
.empty-history {
  color: #8795a8;
  font-size: 10px;
}

.history-item > span {
  flex: 0 0 auto;
  padding: 5px 8px;
  border-radius: 20px;
  background: #edf2f7;
  font-size: 10px;
}

.status-approved {
  background: #e7f6ed !important;
  color: #19744b !important;
}

.status-rejected {
  background: #fff0f0 !important;
  color: #b42318 !important;
}

.status-in_review {
  background: #fff7df !important;
  color: #946200 !important;
}

@media (max-width: 650px) {
  .permit-fields,
  .location-methods {
    grid-template-columns: 1fr;
  }

  .permit-field--full {
    grid-column: auto;
  }

  .permit-form,
  .permit-history {
    padding: 17px;
  }

  .history-item {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
