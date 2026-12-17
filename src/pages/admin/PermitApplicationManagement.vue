<script setup>
import { onMounted, ref } from 'vue'
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileText,
  RefreshCw,
  Search,
} from 'lucide-vue-next'
import { apiMessage, unwrap } from '@/services/api'
import { simtaruApi } from '@/services/simtaru'

const rows = ref([])
const loading = ref(false)
const error = ref('')
const search = ref('')
const status = ref('')
const page = ref(1)
const meta = ref({})
const selected = ref(null)
const adminNote = ref('')
const nextStatus = ref('in_review')
const saving = ref(false)

const statusLabels = {
  submitted: 'Diajukan',
  in_review: 'Dalam pemeriksaan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
}

const answerLabels = [
  ['requested_location', 'Lokasi yang dimohonkan'],
  ['planned_activity', 'Rencana kegiatan'],
  ['land_area', 'Kebutuhan luas lahan'],
  ['land_area_unit', 'Satuan luas lahan'],
  ['land_ownership', 'Informasi penguasaan tanah'],
  ['activity_type', 'Informasi jenis kegiatan'],
  ['building_floor_count', 'Rencana jumlah lantai bangunan'],
  ['building_floor_area', 'Rencana luas lantai bangunan'],
  ['street', 'Jalan'],
  ['rt_rw', 'RT / RW'],
  ['village', 'Kelurahan / Kampung'],
  ['district', 'Kecamatan'],
  ['notes', 'Catatan tambahan'],
]

async function load() {
  loading.value = true
  error.value = ''

  try {
    const response = await simtaruApi.permitApplications.list({
      search: search.value,
      status: status.value,
      page: page.value,
      per_page: 20,
    })
    const payload = unwrap(response)

    rows.value = payload?.data || []
    meta.value = payload?.meta || {}
  } catch (requestError) {
    error.value = apiMessage(
      requestError,
      'Data permohonan gagal dimuat.',
    )
  } finally {
    loading.value = false
  }
}

function open(item) {
  selected.value = item
  adminNote.value = item.admin_note || ''
  nextStatus.value = item.status === 'submitted'
    ? 'in_review'
    : item.status
}

function formatDate(value) {
  return value
    ? new Date(value).toLocaleString('id-ID')
    : '—'
}

function formatAnswer(key, value) {
  if (value === null || value === undefined || value === '') {
    return '—'
  }

  if (key === 'land_area_unit') {
    return value === 'ha' ? 'Hektare' : 'm²'
  }

  return value
}

async function update() {
  if (!selected.value) {
    return
  }

  saving.value = true
  error.value = ''

  try {
    await simtaruApi.permitApplications.updateStatus(
      selected.value.id,
      {
        status: nextStatus.value,
        admin_note: adminNote.value,
      },
    )

    selected.value = null
    await load()
  } catch (requestError) {
    error.value = apiMessage(
      requestError,
      'Status permohonan gagal diperbarui.',
    )
  } finally {
    saving.value = false
  }
}

async function downloadFile(item, type, index = 0, fallbackName = 'dokumen') {
  try {
    const response = type === 'shp'
      ? await simtaruApi.permitApplications.download(item.id)
      : await simtaruApi.permitApplications.downloadAttachment(
        item.id,
        type,
        index,
      )

    const objectUrl = URL.createObjectURL(response.data)
    const link = document.createElement('a')

    link.href = objectUrl
    link.download = fallbackName
    link.click()

    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl)
    }, 1000)
  } catch (requestError) {
    error.value = apiMessage(
      requestError,
      'Dokumen gagal diunduh.',
    )
  }
}

onMounted(load)
</script>

<template>
  <section class="permit-admin">
    <header class="permit-admin__header">
      <div>
        <span>LAYANAN PERIZINAN</span>
        <h1>Permohonan Informasi Tata Ruang</h1>
        <p>Periksa data permohonan dan kelola hasil pemeriksaan.</p>
      </div>

      <button type="button" @click="load">
        <RefreshCw :size="16" />
        Muat ulang
      </button>
    </header>

    <p v-if="error" class="permit-admin__error" role="alert">
      {{ error }}
    </p>

    <div class="permit-admin__filters">
      <label>
        <Search :size="16" />
        <input
          v-model="search"
          type="search"
          placeholder="Cari nomor referensi, usaha, atau pemohon..."
          @keyup.enter="page = 1; load()"
        />
      </label>

      <select v-model="status" @change="page = 1; load()">
        <option value="">Semua status</option>
        <option value="submitted">Diajukan</option>
        <option value="in_review">Dalam pemeriksaan</option>
        <option value="approved">Disetujui</option>
        <option value="rejected">Ditolak</option>
      </select>

      <button type="button" @click="page = 1; load()">
        Cari
      </button>
    </div>

    <div class="permit-admin__table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nomor Referensi</th>
            <th>Pemohon / Kegiatan</th>
            <th>Metode Lokasi</th>
            <th>Koordinat</th>
            <th>Tanggal</th>
            <th>Status</th>
            <th>Aksi</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="item in rows" :key="item.id">
            <td>
              <strong>{{ item.reference_code }}</strong>
            </td>
            <td>
              {{ item.applicant_name }}
              <small>{{ item.business_name }}</small>
            </td>
            <td>
              {{ item.application_type === 'shp' ? 'Shapefile' : 'Koordinat' }}
              <small v-if="item.original_filename">
                {{ item.original_filename }}
              </small>
            </td>
            <td>
              <span v-if="item.coordinate_x !== null && item.coordinate_y !== null">
                {{ item.coordinate_x }}, {{ item.coordinate_y }}
              </span>
              <span v-else>Melalui SHP</span>
            </td>
            <td>{{ formatDate(item.created_at) }}</td>
            <td>
              <span :class="`permit-badge permit-badge--${item.status}`">
                {{ statusLabels[item.status] || item.status }}
              </span>
            </td>
            <td>
              <button
                class="permit-admin__action"
                type="button"
                @click="open(item)"
              >
                Periksa
              </button>
            </td>
          </tr>

          <tr v-if="!loading && !rows.length">
            <td colspan="7" class="permit-admin__empty">
              Belum ada permohonan.
            </td>
          </tr>

          <tr v-if="loading">
            <td colspan="7" class="permit-admin__empty">
              Memuat data...
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="meta.last_page > 1" class="permit-admin__pagination">
      <button
        type="button"
        :disabled="page <= 1"
        @click="page -= 1; load()"
      >
        Sebelumnya
      </button>

      <span>Halaman {{ page }} / {{ meta.last_page }}</span>

      <button
        type="button"
        :disabled="page >= meta.last_page"
        @click="page += 1; load()"
      >
        Berikutnya
      </button>
    </div>

    <div
      v-if="selected"
      class="permit-admin__modal"
      @click.self="selected = null"
    >
      <section class="permit-admin__detail">
        <header>
          <div>
            <small>DETAIL PERMOHONAN</small>
            <h2>{{ selected.reference_code }}</h2>
          </div>

          <button type="button" @click="selected = null">
            Tutup
          </button>
        </header>

        <div class="permit-admin__detail-grid">
          <div>
            <small>Nama pemohon</small>
            <strong>{{ selected.applicant_name }}</strong>
          </div>

          <div>
            <small>Nama usaha / kegiatan</small>
            <strong>{{ selected.business_name }}</strong>
          </div>

          <div>
            <small>Nomor telepon</small>
            <strong>{{ selected.phone }}</strong>
          </div>

          <div>
            <small>E-mail</small>
            <strong>{{ selected.contact_email || '—' }}</strong>
          </div>

          <div class="permit-admin__wide">
            <small>Alamat pemohon</small>
            <strong>{{ selected.business_address }}</strong>
          </div>

          <div>
            <small>Metode data lokasi</small>
            <strong>
              {{ selected.application_type === 'shp' ? 'Shapefile' : 'Koordinat' }}
            </strong>
          </div>

          <div>
            <small>Koordinat EPSG:4326</small>
            <strong>
              {{ selected.coordinate_x ?? '—' }},
              {{ selected.coordinate_y ?? '—' }}
            </strong>
          </div>

          <div
            v-for="answer in answerLabels"
            :key="answer[0]"
            class="permit-admin__wide"
          >
            <small>{{ answer[1] }}</small>
            <strong>{{ formatAnswer(answer[0], selected.answers?.[answer[0]]) }}</strong>
          </div>
        </div>

        <section class="permit-admin__attachments">
          <h3>Dokumen permohonan</h3>

          <button
            v-if="selected.application_type === 'shp' && selected.original_filename"
            type="button"
            @click="downloadFile(selected, 'shp', 0, selected.original_filename)"
          >
            <FileArchive :size="16" />
            Unduh SHP: {{ selected.original_filename }}
          </button>

          <button
            v-if="selected.identity_document_name"
            type="button"
            @click="downloadFile(selected, 'identity', 0, selected.identity_document_name)"
          >
            <FileText :size="16" />
            Unduh KTP: {{ selected.identity_document_name }}
          </button>

          <button
            v-for="(name, index) in selected.supporting_document_names || []"
            :key="`${name}-${index}`"
            type="button"
            @click="downloadFile(selected, 'supporting', index, name)"
          >
            <FileText :size="16" />
            Unduh dokumen pendukung: {{ name }}
          </button>
        </section>

        <label class="permit-admin__field">
          Status pemeriksaan
          <select v-model="nextStatus">
            <option value="in_review">Dalam pemeriksaan</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </select>
        </label>

        <label class="permit-admin__field">
          Catatan petugas
          <textarea
            v-model="adminNote"
            rows="3"
            placeholder="Catatan pemeriksaan atau alasan penolakan..."
          />
        </label>

        <button
          class="permit-admin__save"
          type="button"
          :disabled="saving"
          @click="update"
        >
          <CheckCircle2 :size="16" />
          {{ saving ? 'Menyimpan...' : 'Simpan hasil pemeriksaan' }}
        </button>
      </section>
    </div>
  </section>
</template>

<style scoped>
.permit-admin {
  padding: 26px;
  color: #273c58;
}

.permit-admin__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 20px;
}

.permit-admin__header span {
  color: #8494a8;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 1.5px;
}

.permit-admin__header h1 {
  margin: 5px 0;
  font-size: 26px;
}

.permit-admin__header p {
  margin: 0;
  color: #8190a4;
  font-size: 12px;
}

.permit-admin__header button,
.permit-admin__filters > button {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 10px 13px;
  border: 1px solid #dce4ec;
  border-radius: 8px;
  background: #fff;
  color: #365473;
  cursor: pointer;
}

.permit-admin__filters {
  display: flex;
  gap: 10px;
  margin-bottom: 15px;
}

.permit-admin__filters label {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid #dce4ec;
  border-radius: 8px;
  background: #fff;
}

.permit-admin__filters label svg {
  color: #8192a6;
}

.permit-admin__filters input {
  width: 100%;
  border: 0;
  outline: 0;
  padding: 11px 0;
}

.permit-admin__filters select,
.permit-admin__detail select,
.permit-admin__detail textarea {
  padding: 10px;
  border: 1px solid #dce4ec;
  border-radius: 8px;
  background: #fff;
  color: #314761;
}

.permit-admin__table-wrap {
  overflow: auto;
  border: 1px solid #e5eaf0;
  border-radius: 12px;
  background: #fff;
}

.permit-admin__table-wrap table {
  width: 100%;
  min-width: 1050px;
  border-collapse: collapse;
}

.permit-admin__table-wrap th {
  padding: 13px;
  background: #f7f9fb;
  color: #74859a;
  font-size: 10px;
  text-align: left;
}

.permit-admin__table-wrap td {
  padding: 13px;
  border-top: 1px solid #edf0f4;
  font-size: 11px;
  vertical-align: middle;
}

.permit-admin__table-wrap td small {
  display: block;
  margin-top: 4px;
  color: #8493a6;
}

.permit-badge {
  padding: 5px 8px;
  border-radius: 20px;
  background: #edf2f7;
  font-size: 10px;
}

.permit-badge--approved {
  background: #e7f6ed;
  color: #19744b;
}

.permit-badge--rejected {
  background: #fff0f0;
  color: #b42318;
}

.permit-badge--in_review {
  background: #fff6dd;
  color: #8b680c;
}

.permit-admin__action {
  padding: 7px 9px;
  border: 1px solid #dce4ec;
  border-radius: 7px;
  background: #fff;
  color: var(--color-primary);
  cursor: pointer;
}

.permit-admin__empty {
  padding: 30px !important;
  color: #8291a4;
  text-align: center;
}

.permit-admin__pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
  margin: 15px;
  font-size: 11px;
}

.permit-admin__pagination button {
  padding: 7px 10px;
  border: 1px solid #dce4ec;
  border-radius: 7px;
  background: #fff;
  cursor: pointer;
}

.permit-admin__pagination button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.permit-admin__modal {
  position: fixed;
  z-index: 4000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  background: #0c1c30b8;
}

.permit-admin__detail {
  width: min(760px, 100%);
  max-height: 90vh;
  overflow: auto;
  padding: 22px;
  border-radius: 14px;
  background: #fff;
}

.permit-admin__detail > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.permit-admin__detail > header small,
.permit-admin__detail-grid small {
  color: #8392a6;
  font-size: 10px;
}

.permit-admin__detail h2 {
  margin: 5px 0 16px;
}

.permit-admin__detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.permit-admin__detail-grid > div {
  display: grid;
  gap: 5px;
}

.permit-admin__detail-grid strong {
  color: #314862;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.permit-admin__wide {
  grid-column: 1 / -1;
}

.permit-admin__attachments {
  display: grid;
  gap: 8px;
  margin-top: 20px;
  padding-top: 17px;
  border-top: 1px solid #edf0f4;
}

.permit-admin__attachments h3 {
  margin: 0 0 4px;
  color: #314862;
  font-size: 13px;
}

.permit-admin__attachments button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: fit-content;
  max-width: 100%;
  padding: 9px 11px;
  border: 1px solid #dce4ec;
  border-radius: 8px;
  background: #f8fbfe;
  color: #315d87;
  font-size: 11px;
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.permit-admin__field {
  display: grid;
  gap: 7px;
  margin-top: 15px;
  color: #53677f;
  font-size: 12px;
}

.permit-admin__detail textarea {
  resize: vertical;
}

.permit-admin__save {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 15px;
  padding: 10px 12px;
  border: 0;
  border-radius: 8px;
  background: var(--color-primary);
  color: #fff;
  cursor: pointer;
}

.permit-admin__save:disabled {
  opacity: 0.6;
  cursor: wait;
}

.permit-admin__error {
  color: #b42318;
  font-size: 12px;
}

@media (max-width: 650px) {
  .permit-admin {
    padding: 15px;
  }

  .permit-admin__header {
    align-items: flex-start;
    flex-direction: column;
  }

  .permit-admin__filters {
    flex-wrap: wrap;
  }

  .permit-admin__filters label {
    flex-basis: 100%;
  }

  .permit-admin__detail-grid {
    grid-template-columns: 1fr;
  }

  .permit-admin__wide {
    grid-column: auto;
  }
}
</style>
