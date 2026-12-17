<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Map, MapPinned, FileArchive, ClipboardList, LockKeyhole, ArrowUpRight, BookOpen } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const router=useRouter(), auth=useAuthStore()
const guides=ref([]), loading=ref(false), expanded=ref('webgis-rtrw')
const iconMap={'webgis-rtrw':MapPinned,'webgis-rdtr':Map,'shp':FileArchive,'non-shp':LockKeyhole}
const publicGuides=computed(()=>guides.value.length?guides.value:[
 {id:'webgis-rtrw',type:'webgis-rtrw',title:'Panduan WebGIS RTRW',description:'Panduan melihat informasi Rencana Tata Ruang Wilayah.',steps:['Buka Peta Wilayah.','Pilih data RTRW yang tersedia.','Aktifkan layer untuk menampilkan informasi peta.'],enabled:true},
 {id:'webgis-rdtr',type:'webgis-rdtr',title:'Panduan WebGIS RDTR',description:'Panduan melihat informasi Rencana Detail Tata Ruang.',steps:['Buka Peta Wilayah.','Pilih data RDTR yang tersedia.','Aktifkan layer dan klik objek untuk melihat atribut.'],enabled:true},
 {id:'shp',type:'shp',title:'Pengajuan Izin Usaha dengan SHP',description:'Ajukan permohonan dengan melampirkan berkas SHP.',steps:['Masuk ke akun SIMTARU.','Siapkan arsip ZIP yang berisi .shp, .shx, .dbf, dan .prj dengan nama dasar yang sama.','Isi data usaha dan koordinat X/Y EPSG:4326.','Kirim pengajuan untuk diperiksa petugas.'],enabled:true},
 {id:'non-shp',type:'non-shp',title:'Pengajuan Tanpa SHP',description:'Layanan ini belum dibuka.',steps:[],enabled:false},
])
async function load(){loading.value=true;try{const d=unwrap(await simtaruApi.siteContent.publicIndex());guides.value=d?.['service.guides']||[]}catch{}finally{loading.value=false}}
function action(item){
 if(item.type==='webgis-rtrw'||item.type==='webgis-rdtr')router.push('/webgis')
 else if(item.type==='shp')router.push(auth.isAuthenticated?'/pengajuan-izin-usaha':{path:'/login',query:{redirect:'/pengajuan-izin-usaha'}})
}
onMounted(load)
</script>
<template>
<main class="service-page">
 <section class="service-hero"><span>PUSAT INFORMASI LAYANAN</span><h1>Panduan Layanan SIMTARU</h1><p>Pelajari penggunaan WebGIS, informasi rencana tata ruang, dan prosedur pengajuan layanan izin usaha.</p></section>
 <section class="service-wrap">
  <div class="service-intro"><BookOpen/><div><h2>Petunjuk penggunaan layanan</h2><p>Pilih panduan untuk membaca tahapan dan persyaratan. Layanan pengajuan izin usaha dengan SHP memerlukan akun SIMTARU.</p></div></div>
  <div v-if="loading" class="service-loading">Memuat panduan layanan...</div>
  <div class="service-cards">
   <article v-for="item in publicGuides" :key="item.id" class="service-card" :class="{disabled:!item.enabled}">
    <div class="service-card-head"><component :is="iconMap[item.type]||ClipboardList"/><span v-if="!item.enabled">Belum tersedia</span></div>
    <h2>{{item.title}}</h2><p>{{item.description}}</p>
    <button v-if="item.enabled" @click="expanded=expanded===item.id?'':item.id">{{expanded===item.id?'Tutup panduan':'Lihat panduan'}}</button>
    <button v-else disabled>Belum dibuka</button>
    <div v-if="expanded===item.id&&item.enabled" class="service-steps"><ol><li v-for="step in item.steps" :key="step">{{step}}</li></ol><button v-if="item.type==='shp'" class="service-apply" @click="action(item)">Mulai Pengajuan <ArrowUpRight :size="15"/></button><button v-else-if="item.type.startsWith('webgis')" class="service-apply" @click="action(item)">Buka WebGIS <ArrowUpRight :size="15"/></button></div>
   </article>
  </div>
  <aside class="service-note"><LockKeyhole/><p><strong>Informasi layanan Non-SHP:</strong> pengajuan tanpa SHP belum dibuka. Sistem tidak menerima atau memproses pengajuan Non-SHP sampai ada kebijakan pembukaan layanan.</p></aside>
 </section>
</main>
</template>
<style scoped>
.service-page{background:#f4f7fb;min-height:70vh;color:#203956}.service-hero{padding:78px max(calc((100% - 1100px)/2),24px) 65px;background:linear-gradient(120deg,var(--color-primary-dark),var(--color-primary));color:white}.service-hero span{font-size:10px;letter-spacing:2px;font-weight:900;color:var(--color-accent)}.service-hero h1{font-size:clamp(32px,4vw,48px);margin:12px 0}.service-hero p{max-width:680px;color:#dce7f3;line-height:1.7}.service-wrap{width:min(100% - 40px,1100px);margin:32px auto 70px}.service-intro{display:flex;align-items:center;gap:14px;padding:18px;background:#eaf1f8;border-radius:12px;color:#315b83}.service-intro h2{font-size:17px;margin:0 0 4px}.service-intro p{font-size:12px;margin:0;color:#72859b;line-height:1.6}.service-cards{display:grid;grid-template-columns:repeat(2,1fr);gap:17px;margin-top:20px}.service-card{padding:21px;background:#fff;border:1px solid #e3eaf1;border-radius:13px}.service-card.disabled{opacity:.72;background:#f8f9fb}.service-card-head{display:flex;align-items:center;justify-content:space-between;color:#3f6d9b}.service-card-head svg{width:27px;height:27px}.service-card-head span{font-size:10px;padding:5px 8px;border-radius:20px;background:#f0f1f3;color:#8993a0}.service-card h2{font-size:17px;margin:13px 0 7px;color:var(--color-primary)}.service-card p{font-size:12px;line-height:1.7;color:#78899e;min-height:40px}.service-card>button,.service-apply{display:inline-flex;align-items:center;gap:7px;border:1px solid #d8e2ec;border-radius:8px;background:#fff;color:#315c86;padding:9px 12px;font-size:11px;font-weight:800}.service-card>button:disabled{color:#8d98a6}.service-steps{margin-top:14px;padding:13px;background:#f5f8fb;border-radius:9px}.service-steps ol{padding-left:18px;margin:0 0 12px;color:#61758c;font-size:12px;line-height:1.9}.service-apply{background:#234f7d!important;color:#fff!important;border-color:#234f7d!important}.service-note{display:flex;align-items:flex-start;gap:10px;margin-top:22px;padding:15px;border-radius:10px;background:#fff8e6;color:#8a6a1e}.service-note p{margin:0;font-size:11px;line-height:1.7}.service-loading{font-size:12px;color:#8593a5;margin-top:15px}@media(max-width:650px){.service-cards{grid-template-columns:1fr}}
</style>
