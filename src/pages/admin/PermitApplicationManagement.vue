<script setup>
import { onMounted, ref } from 'vue'
import { Search, RefreshCw, Download, ClipboardList, CheckCircle2, XCircle, Clock3 } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'

const rows=ref([]),loading=ref(false),error=ref(''),search=ref(''),status=ref(''),page=ref(1),meta=ref({})
const selected=ref(null),adminNote=ref(''),nextStatus=ref('in_review'),saving=ref(false)
const labels={submitted:'Diajukan',in_review:'Dalam pemeriksaan',approved:'Disetujui',rejected:'Ditolak'}
async function load(){
 loading.value=true;error.value=''
 try{const response=await simtaruApi.permitApplications.list({search:search.value,status:status.value,page:page.value,per_page:20});const payload=unwrap(response);rows.value=payload?.data||[];meta.value=payload?.meta||{}}
 catch(e){error.value=apiMessage(e,'Data pengajuan gagal dimuat.')}
 finally{loading.value=false}
}
function open(item){selected.value=item;adminNote.value=item.admin_note||'';nextStatus.value=item.status==='submitted'?'in_review':item.status}
async function update(){
 if(!selected.value)return
 saving.value=true;error.value=''
 try{await simtaruApi.permitApplications.updateStatus(selected.value.id,{status:nextStatus.value,admin_note:adminNote.value});selected.value=null;await load()}
 catch(e){error.value=apiMessage(e,'Status pengajuan gagal diperbarui.')}finally{saving.value=false}
}
async function download(item){
 try{const response=await simtaruApi.permitApplications.download(item.id);const url=URL.createObjectURL(response.data);const a=document.createElement('a');a.href=url;a.download=item.original_filename||'shp.zip';a.click();URL.revokeObjectURL(url)}
 catch(e){error.value=apiMessage(e,'Berkas SHP gagal diunduh.')}
}
function fmt(value){return value?new Date(value).toLocaleString('id-ID'):'—'}
onMounted(load)
</script>
<template>
<section class="permit-admin">
 <header><div><span>LAYANAN PERIZINAN</span><h1>Pengajuan Izin Usaha SHP</h1><p>Periksa berkas dan kelola status pengajuan masyarakat.</p></div><button @click="load"><RefreshCw :size="16"/> Muat ulang</button></header>
 <p v-if="error" class="error">{{error}}</p>
 <div class="filters"><label><Search/><input v-model="search" placeholder="Cari nomor referensi, usaha, pemohon..." @keyup.enter="page=1;load()"/></label><select v-model="status" @change="page=1;load()"><option value="">Semua status</option><option value="submitted">Diajukan</option><option value="in_review">Dalam pemeriksaan</option><option value="approved">Disetujui</option><option value="rejected">Ditolak</option></select><button @click="page=1;load()">Cari</button></div>
 <div class="permit-table-wrap"><table><thead><tr><th>Nomor Referensi</th><th>Usaha / Pemohon</th><th>Koordinat X/Y</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr v-for="item in rows" :key="item.id"><td><strong>{{item.reference_code}}</strong><small>{{item.original_filename}}</small></td><td>{{item.business_name}}<small>{{item.applicant_name}} · {{item.phone}}</small></td><td>{{item.coordinate_x}}, {{item.coordinate_y}}</td><td>{{fmt(item.created_at)}}</td><td><span :class="`badge ${item.status}`">{{labels[item.status]||item.status}}</span></td><td><div class="actions"><button @click="open(item)">Periksa</button><button class="download" @click="download(item)" title="Unduh SHP"><Download :size="15"/></button></div></td></tr><tr v-if="!loading&&!rows.length"><td colspan="6" class="empty">Belum ada pengajuan.</td></tr><tr v-if="loading"><td colspan="6" class="empty">Memuat data...</td></tr></tbody></table></div>
 <div v-if="meta.last_page>1" class="pagination"><button :disabled="page<=1" @click="page--;load()">Sebelumnya</button><span>Halaman {{page}} / {{meta.last_page}}</span><button :disabled="page>=meta.last_page" @click="page++;load()">Berikutnya</button></div>
 <div v-if="selected" class="modal" @click.self="selected=null"><section class="detail">
  <header><div><small>DETAIL PENGAJUAN</small><h2>{{selected.reference_code}}</h2></div><button @click="selected=null">Tutup</button></header>
  <div class="detail-grid"><div><small>Nama usaha</small><strong>{{selected.business_name}}</strong></div><div><small>Pemohon</small><strong>{{selected.applicant_name}}</strong></div><div><small>Telepon</small><strong>{{selected.phone}}</strong></div><div><small>Koordinat EPSG:4326</small><strong>{{selected.coordinate_x}}, {{selected.coordinate_y}}</strong></div><div class="wide"><small>Alamat lokasi</small><strong>{{selected.business_address}}</strong></div><div class="wide"><small>Informasi kegiatan</small><pre>{{JSON.stringify(selected.answers||{},null,2)}}</pre></div></div>
  <button class="file-download" @click="download(selected)"><Download :size="16"/> Unduh berkas SHP: {{selected.original_filename}}</button>
  <label>Status pemeriksaan<select v-model="nextStatus"><option value="in_review">Dalam pemeriksaan</option><option value="approved">Disetujui</option><option value="rejected">Ditolak</option></select></label>
  <label>Catatan petugas<textarea v-model="adminNote" rows="3" placeholder="Catatan pemeriksaan atau alasan penolakan..."/></label>
  <button class="save" :disabled="saving" @click="update"><CheckCircle2 :size="16"/> {{saving?'Menyimpan...':'Simpan hasil pemeriksaan'}}</button>
 </section></div>
</section>
</template>
<style scoped>
.permit-admin{padding:26px;color:#273c58}.permit-admin>header{display:flex;justify-content:space-between;align-items:center;gap:15px;margin-bottom:20px}.permit-admin>header span{font-size:10px;letter-spacing:1.5px;font-weight:900;color:#8494a8}.permit-admin h1{font-size:26px;margin:5px 0}.permit-admin>header p{margin:0;color:#8190a4;font-size:12px}.permit-admin>header button,.filters button{display:flex;align-items:center;gap:7px;padding:10px 13px;border:1px solid #dce4ec;border-radius:8px;background:#fff;color:#365473}.filters{display:flex;gap:10px;margin-bottom:15px}.filters label{display:flex;align-items:center;gap:8px;flex:1;padding:0 12px;border:1px solid #dce4ec;border-radius:8px;background:#fff}.filters label svg{width:16px;color:#8192a6}.filters input{width:100%;border:0;outline:0;padding:11px 0}.filters select,.detail label select,.detail textarea{padding:10px;border:1px solid #dce4ec;border-radius:8px;background:#fff;color:#314761}.permit-table-wrap{overflow:auto;background:#fff;border:1px solid #e5eaf0;border-radius:12px}.permit-table-wrap table{width:100%;border-collapse:collapse;min-width:850px}.permit-table-wrap th{text-align:left;background:#f7f9fb;color:#74859a;font-size:10px;padding:13px}.permit-table-wrap td{padding:13px;border-top:1px solid #edf0f4;font-size:11px;vertical-align:middle}.permit-table-wrap td small{display:block;color:#8493a6;margin-top:4px}.badge{padding:5px 8px;border-radius:20px;background:#edf2f7;font-size:10px}.badge.approved{background:#e7f6ed;color:#19744b}.badge.rejected{background:#fff0f0;color:#b42318}.badge.in_review{background:#fff6dd;color:#8b680c}.actions{display:flex;gap:6px}.actions button{border:1px solid #dce4ec;border-radius:7px;background:#fff;padding:7px 9px;color:var(--color-primary)}.actions .download{display:grid;place-items:center}.empty{text-align:center;color:#8291a4;padding:30px!important}.pagination{display:flex;justify-content:center;align-items:center;gap:15px;margin:15px;font-size:11px}.pagination button{padding:7px 10px;border:1px solid #dce4ec;border-radius:7px;background:#fff}.modal{position:fixed;inset:0;z-index:4000;display:grid;place-items:center;padding:20px;background:#0c1c30b8}.detail{width:min(680px,100%);max-height:90vh;overflow:auto;padding:22px;border-radius:14px;background:#fff}.detail header{display:flex;justify-content:space-between;align-items:center}.detail header small,.detail-grid small{font-size:10px;color:#8392a6}.detail h2{margin:5px 0 16px}.detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.detail-grid>div{display:grid;gap:5px}.detail-grid strong{font-size:12px;color:#314862}.detail-grid .wide{grid-column:1/-1}.detail-grid pre{white-space:pre-wrap;font-size:11px;color:#6f8095}.detail label{display:grid;gap:7px;margin-top:15px;font-size:12px;color:#53677f}.file-download,.save{display:flex;align-items:center;gap:8px;margin-top:15px;padding:10px 12px;border:0;border-radius:8px;background:#edf4fa;color:#315d87}.save{background:var(--color-primary);color:#fff}.error{color:#b42318;font-size:12px}@media(max-width:650px){.permit-admin{padding:15px}.permit-admin>header{align-items:flex-start;flex-direction:column}.filters{flex-wrap:wrap}.filters label{flex-basis:100%}.detail-grid{grid-template-columns:1fr}.detail-grid .wide{grid-column:auto}}
</style>
