<script setup>
import { onMounted, ref } from 'vue'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'
import { Images, Plus, Trash2, Upload, RefreshCw } from 'lucide-vue-next'

const rows=ref([]), categories=ref([]), loading=ref(false), saving=ref(false), message=ref(''), error=ref('')
const categoryName=ref(''), categoryDescription=ref(''), categoryOrder=ref(0)
const form=ref({category_id:'',type:'photo',title:'',description:'',documented_at:'',status:'draft',sort_order:0})
const files=ref([]), thumbnail=ref(null)
function listOf(r){const v=unwrap(r);return Array.isArray(v)?v:(v?.data||[])}
async function load(){
 loading.value=true;error.value=''
 try{const [m,c]=await Promise.all([simtaruApi.gallery.list({per_page:100}),simtaruApi.gallery.categories()]);rows.value=listOf(m);categories.value=listOf(c);if(!form.value.category_id&&categories.value[0])form.value.category_id=categories.value[0].id}
 catch(e){error.value=apiMessage(e,'Data galeri gagal dimuat.')}finally{loading.value=false}
}
async function addCategory(){
 if(!categoryName.value.trim())return
 try{await simtaruApi.gallery.createCategory({name:categoryName.value,description:categoryDescription.value,sort_order:categoryOrder.value,is_active:true});categoryName.value='';categoryDescription.value='';categoryOrder.value=0;message.value='Kategori ditambahkan.';await load()}
 catch(e){error.value=apiMessage(e,'Kategori gagal dibuat.')}
}
async function uploadFiles(){
 if(!files.value.length||!form.value.category_id||!form.value.title.trim())return
 saving.value=true;error.value='';message.value=''
 try{
  for(const file of files.value){
   const payload=new FormData()
   Object.entries(form.value).forEach(([k,v])=>{if(v!==''&&v!==null)payload.append(k,v)})
   payload.set('title',files.value.length>1?`${form.value.title} - ${file.name.replace(/\.[^.]+$/,'')}`:form.value.title)
   payload.append('file',file)
   if(thumbnail.value)payload.append('thumbnail',thumbnail.value)
   await simtaruApi.gallery.create(payload)
  }
  message.value=`${files.value.length} media berhasil diunggah.`;files.value=[];thumbnail.value=null;await load()
 }catch(e){error.value=apiMessage(e,'Upload gagal. Periksa format dan ukuran file.')}finally{saving.value=false}
}
async function editCategory(cat){
 const name=prompt('Nama kategori:',cat.name); if(name===null||!name.trim())return
 const order=prompt('Urutan tampilan (angka):',String(cat.sort_order||0)); if(order===null)return
 try{await simtaruApi.gallery.updateCategory(cat.id,{name:name.trim(),sort_order:Math.max(0,Number(order)||0)});await load()}catch(e){error.value=apiMessage(e,'Kategori gagal diperbarui.')}
}
async function toggleCategory(cat){
 try{await simtaruApi.gallery.updateCategory(cat.id,{is_active:!cat.is_active});await load()}catch(e){error.value=apiMessage(e,'Kategori gagal diperbarui.')}
}
async function deleteCategory(cat){
 if(!confirm(`Hapus kategori "${cat.name}"?`))return
 try{await simtaruApi.gallery.removeCategory(cat.id);await load()}catch(e){error.value=apiMessage(e,'Kategori tidak dapat dihapus jika masih digunakan.')}
}
async function editMedia(item){
 const title=prompt('Judul media:',item.title); if(title===null||!title.trim())return
 const description=prompt('Deskripsi media:',item.description||''); if(description===null)return
 const status=prompt('Status (draft/published/archived):',item.status); if(status===null)return
 const categoryId=prompt('ID kategori (kosongkan untuk tidak mengubah):',item.category?.id||''); if(categoryId===null)return
 const payload=new FormData();payload.append('title',title.trim());payload.append('description',description);payload.append('status',['draft','published','archived'].includes(status)?status:item.status)
 if(categoryId.trim())payload.append('category_id',categoryId.trim())
 try{await simtaruApi.gallery.update(item.id,payload);await load()}catch(e){error.value=apiMessage(e,'Media gagal diperbarui.')}
}
async function remove(item){
 if(!confirm(`Hapus "${item.title}"?`))return
 try{await simtaruApi.gallery.remove(item.id);await load();message.value='Media dihapus.'}catch(e){error.value=apiMessage(e,'Media gagal dihapus.')}
}
async function setStatus(item,status){
 try{const fd=new FormData();fd.append('status',status);await simtaruApi.gallery.update(item.id,fd);await load()}catch(e){error.value=apiMessage(e,'Status gagal diperbarui.')}
}
onMounted(load)
</script>
<template>
<section class="gallery-admin">
 <header><div><span>PUBLIKASI</span><h1>Galeri Foto & Video</h1><p>Kelola kategori, dokumentasi foto, dan koleksi video SIMTARU.</p></div><button @click="load"><RefreshCw :size="16"/> Muat ulang</button></header>
 <p v-if="message" class="success">{{ message }}</p><p v-if="error" class="error">{{ error }}</p>
 <div class="admin-grid">
  <article class="panel"><h2>Kategori Galeri</h2><form @submit.prevent="addCategory"><label>Nama kategori<input v-model="categoryName" required maxlength="150" placeholder="Contoh: Kegiatan Lapangan"/></label><label>Deskripsi<textarea v-model="categoryDescription" rows="2"/></label><label>Urutan tampilan<input v-model.number="categoryOrder" type="number" min="0"/></label><button class="primary"><Plus :size="16"/> Tambah kategori</button></form><ul><li v-for="cat in categories" :key="cat.id"><span>{{ cat.name }} <small>{{ cat.is_active?"Aktif":"Nonaktif" }}</small></span><span class="cat-actions"><button type="button" @click="editCategory(cat)">Edit</button><button type="button" @click="toggleCategory(cat)">{{ cat.is_active?"Nonaktifkan":"Aktifkan" }}</button><button type="button" class="delete" @click="deleteCategory(cat)">Hapus</button></span></li></ul></article>
  <article class="panel"><h2>Unggah Media</h2><form @submit.prevent="uploadFiles">
   <label>Kategori<select v-model="form.category_id" required><option value="" disabled>Pilih kategori</option><option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option></select></label>
   <div class="two"><label>Jenis media<select v-model="form.type"><option value="photo">Foto</option><option value="video">Video</option></select></label><label>Status<select v-model="form.status"><option value="draft">Draft</option><option value="published">Publikasikan</option><option value="archived">Arsip</option></select></label></div>
   <label>Judul<input v-model="form.title" required maxlength="255"/></label><label>Deskripsi<textarea v-model="form.description" rows="2"/></label>
   <div class="two"><label>Tanggal dokumentasi<input v-model="form.documented_at" type="date"/></label><label>Urutan<input v-model.number="form.sort_order" type="number" min="0"/></label></div>
   <label>File {{ form.type==='video'?'video (MP4, WebM, MOV; maks. 200 MB)':'foto (JPG, PNG, WebP, GIF; maks. 20 MB)' }}<input type="file" :multiple="form.type==='photo'" :accept="form.type==='video'?'video/mp4,video/webm,video/quicktime':'image/jpeg,image/png,image/webp,image/gif'" required @change="files=Array.from($event.target.files||[])"/></label>
   <label>Thumbnail opsional (disarankan untuk video)<input type="file" accept="image/jpeg,image/png,image/webp" @change="thumbnail=$event.target.files?.[0]||null"/></label>
   <p class="hint">{{ files.length }} file dipilih. Setiap foto akan disimpan sebagai item galeri terpisah.</p>
   <button class="primary" :disabled="saving||!categories.length"><Upload :size="16"/> {{ saving?'Mengunggah...':'Unggah media' }}</button>
  </form></article>
 </div>
 <article class="panel media-panel"><h2>Media Tersimpan <small>{{ rows.length }} item</small></h2><div v-if="loading">Memuat data...</div><div v-else-if="!rows.length" class="empty"><Images/>Belum ada media.</div><div v-else class="media-list"><div v-for="item in rows" :key="item.id" class="media-row"><img v-if="item.thumbnail_url" :src="item.thumbnail_url"/><div v-else class="placeholder"><Images/></div><div class="media-info"><strong>{{ item.title }}</strong><small>{{ item.category?.name }} · {{ item.type }} · {{ item.status }}</small></div><button type="button" @click="editMedia(item)">Edit</button><select :value="item.status" @change="setStatus(item,$event.target.value)"><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select><button class="delete" aria-label="Hapus" @click="remove(item)"><Trash2 :size="17"/></button></div></div></article>
</section>
</template>
<style scoped>
.gallery-admin{padding:28px;color:#203451}.gallery-admin header{display:flex;justify-content:space-between;align-items:center;gap:15px;margin-bottom:22px}.gallery-admin header span{font-size:10px;letter-spacing:.16em;color:#6882a7;font-weight:800}.gallery-admin h1{font-size:27px;margin:5px 0}.gallery-admin header p{color:#73819a;margin:0}.gallery-admin button{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid #dbe3ed;border-radius:9px;padding:10px 13px;background:#fff;color:#344967;cursor:pointer}.admin-grid{display:grid;grid-template-columns:.8fr 1.2fr;gap:18px}.panel{background:#fff;border:1px solid #e5eaf1;border-radius:14px;padding:20px;margin-bottom:18px}.panel h2{font-size:16px;margin:0 0 16px}.panel h2 small{font-size:12px;color:#8190a5;font-weight:400;margin-left:8px}.panel form{display:grid;gap:12px}.panel label{display:grid;gap:6px;font-size:12px;font-weight:700;color:#4b5c75}.panel input,.panel select,.panel textarea{width:100%;padding:10px;border:1px solid #dce3ec;border-radius:8px;background:#fff;color:#273a56;font:inherit;font-weight:400}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.primary{background:var(--color-primary)!important;color:#fff!important;border-color:var(--color-primary)!important}.primary:disabled{opacity:.55}.panel ul{padding-left:18px;color:#536783;font-size:13px}.panel li{padding:6px 0}.panel li>span{display:flex;justify-content:space-between;gap:8px}.panel li small{color:#8492a6}.cat-actions{display:flex;gap:6px}.cat-actions button{padding:4px 7px;font-size:10px}.hint{font-size:11px;color:#7b8ba1;margin:0}.success{color:#16804b}.error{color:#b42318}.media-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #edf0f4}.media-row img,.placeholder{width:64px;height:52px;object-fit:cover;border-radius:7px;background:#edf2f8;display:grid;place-items:center;color:#789}.media-info{flex:1;min-width:0;display:grid;gap:5px}.media-info strong{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.media-info small{font-size:11px;color:#7c8ba0}.media-row select{width:auto}.delete{color:#b42318!important}.empty{padding:25px;text-align:center;color:#8290a4;display:grid;justify-items:center;gap:8px}@media(max-width:850px){.admin-grid{grid-template-columns:1fr}}@media(max-width:550px){.gallery-admin{padding:16px}.two{grid-template-columns:1fr}.media-row{flex-wrap:wrap}.media-row select{margin-left:76px}}
</style>
