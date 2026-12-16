<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'
import { FileArchive, MapPin, Send, ClipboardCheck, Clock3 } from 'lucide-vue-next'

const router=useRouter()
const loading=ref(false), sending=ref(false), error=ref(''), success=ref(null), applications=ref([]), hasShp=ref('')
const form=ref({business_name:'',applicant_name:'',phone:'',business_address:'',business_activity:'',business_scale:'',land_area:'',land_use:'',notes:'',coordinate_x:'',coordinate_y:''})
const shpFile=ref(null)
const statusLabel={submitted:'Diajukan',in_review:'Dalam pemeriksaan',approved:'Disetujui',rejected:'Ditolak'}
function getRows(response){const value=unwrap(response);return Array.isArray(value)?value:(value?.data||[])}
async function loadMine(){
 loading.value=true
 try{const response=await simtaruApi.permitApplications.mine({per_page:10});const payload=unwrap(response);applications.value=payload?.data||[]}
 catch(e){if(e?.response?.status===401)router.replace('/login');else error.value=apiMessage(e,'Riwayat pengajuan gagal dimuat.')}
 finally{loading.value=false}
}
function chooseFile(event){shpFile.value=event.target.files?.[0]||null}
async function submit(){
 error.value='';success.value=null
 if(hasShp.value!=='yes'){error.value=hasShp.value==='no'?'Layanan pengajuan tanpa SHP belum dibuka.':'Pilih terlebih dahulu apakah Anda sudah memiliki SHP.';return}
 if(!shpFile.value){error.value='Arsip SHP dalam format ZIP wajib diunggah.';return}
 sending.value=true
 const fd=new FormData()
 fd.append('application_type','shp');fd.append('has_shp','1')
 for(const key of ['business_name','applicant_name','phone','business_address','coordinate_x','coordinate_y'])fd.append(key,form.value[key])
 fd.append('coordinate_system','EPSG:4326')
 for(const key of ['business_activity','business_scale','land_area','land_use','notes'])fd.append(`answers[${key}]`,form.value[key]||'')
 fd.append('shp_archive',shpFile.value)
 try{
  const response=await simtaruApi.permitApplications.submit(fd)
  success.value=unwrap(response)
  form.value={business_name:'',applicant_name:'',phone:'',business_address:'',business_activity:'',business_scale:'',land_area:'',land_use:'',notes:'',coordinate_x:'',coordinate_y:''}
  shpFile.value=null
  await loadMine()
 }catch(e){error.value=apiMessage(e,'Pengajuan gagal dikirim. Periksa data dan berkas SHP.')}
 finally{sending.value=false}
}
onMounted(loadMine)
</script>
<template>
<main class="permit-page">
 <section class="permit-hero"><span>LAYANAN PERIZINAN</span><h1>Pengajuan Izin Usaha dengan SHP</h1><p>Isi informasi pemohon dan lokasi usaha, lalu unggah berkas SHP untuk proses pemeriksaan oleh petugas.</p></section>
 <div class="permit-wrap">
  <div class="permit-notice"><FileArchive/><div><strong>Persyaratan berkas SHP</strong><p>Unggah satu file ZIP yang berisi .shp, .shx, .dbf, dan .prj dengan nama dasar yang sama. Ukuran maksimal 50 MB. Pengajuan hanya menerima pemohon yang sudah memiliki SHP.</p></div></div>
  <section class="permit-form has-shp-choice">
   <h2>Apakah Anda sudah memiliki data SHP?</h2>
   <div class="choice-options">
    <label :class="{active:hasShp==='yes'}"><input v-model="hasShp" type="radio" value="yes"/> <span><strong>Sudah Punya SHP</strong><small>Saya memiliki berkas SHP dan siap mengunggahnya.</small></span></label>
    <label :class="{active:hasShp==='no'}"><input v-model="hasShp" type="radio" value="no"/> <span><strong>Belum Punya SHP</strong><small>Saya belum memiliki data SHP.</small></span></label>
   </div>
   <p v-if="hasShp==='no'" class="non-shp-hold">Layanan pengajuan Non-SHP saat ini belum dibuka. Pengajuan tidak dapat dilanjutkan melalui SIMTARU sampai layanan tersebut ditetapkan.</p>
  </section>
  <p v-if="error" class="permit-error">{{error}}</p>
  <div v-if="success" class="permit-success"><ClipboardCheck/><div><strong>Pengajuan berhasil dikirim</strong><p>Nomor referensi: <b>{{success?.reference_code}}</b>. Simpan nomor ini untuk komunikasi dengan petugas.</p></div></div>
  <form v-if="hasShp==='yes'" class="permit-form" @submit.prevent="submit">
   <h2>1. Identitas pemohon dan usaha</h2>
   <div class="permit-fields"><label>Nama usaha / kegiatan<input v-model="form.business_name" required maxlength="200"/></label><label>Nama pemohon<input v-model="form.applicant_name" required maxlength="200"/></label><label>Nomor telepon aktif<input v-model="form.phone" required maxlength="40" type="tel"/></label><label class="full">Alamat lokasi usaha<textarea v-model="form.business_address" required rows="2"/></label></div>
   <h2>2. Informasi kegiatan</h2>
   <div class="permit-fields"><label>Jenis kegiatan usaha<input v-model="form.business_activity" required placeholder="Contoh: perdagangan, jasa, industri"/></label><label>Skala usaha<select v-model="form.business_scale" required><option value="" disabled>Pilih skala usaha</option><option>Mikro</option><option>Kecil</option><option>Menengah</option><option>Besar</option></select></label><label>Perkiraan luas lahan (m²)<input v-model="form.land_area" required type="number" min="1" step="0.01"/></label><label>Rencana pemanfaatan ruang<input v-model="form.land_use" required placeholder="Jelaskan rencana pemanfaatan ruang"/></label><label class="full">Catatan tambahan (opsional)<textarea v-model="form.notes" rows="2"/></label></div>
   <h2>3. Koordinat lokasi usaha</h2>
   <div class="permit-coordinate"><MapPin/><div><strong>Koordinat wajib berada di Kabupaten Kutai Barat.</strong><p>Gunakan sistem koordinat geografis EPSG:4326. X adalah longitude/bujur dan Y adalah latitude/lintang. Sistem akan menolak titik di luar batas wilayah.</p></div></div>
   <div class="permit-fields"><label>X — Longitude<input v-model="form.coordinate_x" type="number" step="any" min="-180" max="180" required placeholder="Contoh: 115.700000"/></label><label>Y — Latitude<input v-model="form.coordinate_y" type="number" step="any" min="-90" max="90" required placeholder="Contoh: -0.500000"/></label></div>
   <h2>4. Unggah berkas SHP</h2>
   <label class="permit-file"><FileArchive/><span><strong>{{shpFile?.name||'Pilih arsip SHP (.zip)'}}</strong><small>ZIP · Maksimal 50 MB · Wajib memuat .shp, .shx, .dbf, .prj</small></span><input type="file" accept=".zip,application/zip" required @change="chooseFile"/></label>
   <label class="permit-confirm"><input type="checkbox" checked disabled/> Saya menyatakan sudah memiliki data SHP dan seluruh informasi yang diberikan benar.</label>
   <button class="permit-submit" :disabled="sending"><Send :size="17"/>{{sending?'Mengirim pengajuan...':'Kirim Pengajuan SHP'}}</button>
  </form>
  <section class="permit-history"><h2><Clock3/> Riwayat pengajuan saya</h2><p v-if="loading">Memuat riwayat...</p><p v-else-if="!applications.length" class="empty-history">Belum ada pengajuan.</p><article v-for="item in applications" :key="item.id" class="history-item"><div><strong>{{item.reference_code}} · {{item.business_name}}</strong><small>{{new Date(item.created_at).toLocaleString('id-ID')}}</small></div><span :class="`status-${item.status}`">{{statusLabel[item.status]||item.status}}</span><p v-if="item.admin_note">{{item.admin_note}}</p></article></section>
 </div>
</main>
</template>
<style scoped>
.permit-page{min-height:70vh;background:#f4f7fb;color:#213956}.permit-hero{padding:76px max(calc((100% - 1080px)/2),24px) 62px;background:linear-gradient(120deg,var(--color-primary-dark),var(--color-primary));color:white}.permit-hero span{font-size:10px;letter-spacing:2px;color:var(--color-accent);font-weight:900}.permit-hero h1{font-size:clamp(30px,4vw,46px);margin:12px 0}.permit-hero p{max-width:650px;color:#dce7f3;line-height:1.7}.permit-wrap{width:min(100% - 40px,980px);margin:30px auto 70px}.permit-notice,.permit-coordinate,.permit-success{display:flex;align-items:flex-start;gap:13px;padding:16px;border-radius:12px;background:#eaf1f8;color:#31587f;margin-bottom:18px}.permit-notice p,.permit-coordinate p,.permit-success p{margin:4px 0 0;font-size:12px;line-height:1.65;color:#687d96}.permit-form,.permit-history{background:#fff;border:1px solid #e4eaf1;border-radius:14px;padding:25px;margin-top:18px}.permit-form h2{font-size:16px;color:#294b70;margin:23px 0 13px}.permit-form h2:first-child{margin-top:0}.permit-fields{display:grid;grid-template-columns:1fr 1fr;gap:13px}.permit-fields label{display:grid;gap:6px;font-size:12px;font-weight:700;color:#516781}.permit-fields input,.permit-fields textarea,.permit-fields select{width:100%;border:1px solid #dbe3ec;border-radius:8px;padding:11px;color:#253c59;background:#fff;font:inherit;font-weight:400}.permit-fields .full{grid-column:1/-1}.permit-coordinate{margin:0 0 14px;background:#f0f5fa}.permit-file{display:flex;align-items:center;gap:12px;border:1px dashed #9db2ca;background:#f8fbfe;padding:16px;border-radius:10px;color:#3c6288;cursor:pointer;position:relative}.permit-file span{display:grid;gap:3px}.permit-file small{font-size:10px;color:#7d8fa5}.permit-file input{position:absolute;inset:0;opacity:0;cursor:pointer}.permit-confirm{display:flex;align-items:center;gap:8px;font-size:11px;color:#6b7d92;margin:17px 0}.permit-submit{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;border:0;border-radius:9px;padding:13px;background:var(--color-primary);color:white;font-weight:800}.permit-submit:disabled{opacity:.6}.permit-error{color:#b42318;font-size:12px}.choice-options{display:grid;grid-template-columns:1fr 1fr;gap:12px}.choice-options label{display:flex;align-items:flex-start;gap:10px;padding:14px;border:1px solid #dce5ee;border-radius:10px;cursor:pointer}.choice-options label.active{border-color:#3b6e9c;background:#f0f6fb}.choice-options span{display:grid;gap:4px}.choice-options strong{font-size:12px;color:#315575}.choice-options small{font-size:10px;color:#7b8da2}.non-shp-hold{margin:14px 0 0;padding:12px;border-radius:8px;background:#fff6df;color:#8a6818;font-size:11px;line-height:1.6}.permit-success{background:#eaf7ef;color:#20734b}.permit-history h2{display:flex;align-items:center;gap:9px;font-size:16px}.history-item{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 0;border-top:1px solid #edf1f5}.history-item>div{display:grid;gap:4px}.history-item strong{font-size:12px}.history-item small,.history-item p{font-size:10px;color:#8795a8}.history-item>span{font-size:10px;padding:5px 8px;border-radius:20px;background:#edf2f7}.status-approved{color:#19744b!important;background:#e7f6ed!important}.status-rejected{color:#b42318!important;background:#fff0f0!important}.status-in_review{color:#946200!important;background:#fff7df!important}.empty-history{font-size:12px;color:#8998aa}@media(max-width:650px){.choice-options{grid-template-columns:1fr}.permit-fields{grid-template-columns:1fr}.permit-fields .full{grid-column:auto}.permit-form,.permit-history{padding:17px}.history-item{align-items:flex-start;flex-direction:column}}
</style>
