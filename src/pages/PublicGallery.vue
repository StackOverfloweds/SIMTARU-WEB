<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Search, Images, Play, X, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap, apiMessage } from '@/services/api'

const route = useRoute()
const categories = ref([])
const items = ref([])
const loading = ref(false)
const error = ref('')
const search = ref('')
const categoryId = ref('')
const type = ref(route.name === 'public.video' ? 'video' : '')
const page = ref(1)
const pagination = ref({})
const selected = ref(null)
const categoryOptions = computed(() => [{ id: '', name: 'Semua kategori' }, ...categories.value])
function rowsOf(response) { const v=unwrap(response); return Array.isArray(v) ? v : (v?.data || []) }
async function loadCategories() {
  try { categories.value = rowsOf(await simtaruApi.gallery.publicCategories()) } catch { categories.value=[] }
}
async function loadItems() {
  loading.value=true; error.value=''
  try {
    const response=await simtaruApi.gallery.publicList({ per_page: 18, page: page.value, ...(categoryId.value?{category_id:categoryId.value}:{}), ...(type.value?{type:type.value}:{}), ...(search.value?{search:search.value}:{}) })
    const raw=response?.data || {}
    items.value=Array.isArray(raw?.data)?raw.data:rowsOf(response)
    pagination.value=raw?.meta || {}
  } catch(e) { error.value=apiMessage(e,'Galeri gagal dimuat.'); items.value=[] }
  finally { loading.value=false }
}
let searchTimer
watch([categoryId,type],()=>{page.value=1;loadItems()})
watch(()=>route.name,(name)=>{type.value=name==='public.video'?'video':'';page.value=1})
watch(search,()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{page.value=1;loadItems()},350)})
watch(page,loadItems)
onMounted(async()=>{await loadCategories();await loadItems()})
function changePage(next) { if(next>=1 && next<=Number(pagination.value.last_page||1)) page.value=next }
</script>

<template>
<main class="gallery-page">
  <section class="gallery-hero"><div class="gallery-wrap"><span class="gallery-kicker">PUBLIKASI SIMTARU</span><h1>{{ type==='video'?'Koleksi Video':'Galeri Foto & Dokumentasi' }}</h1><p>{{ type==='video'?'Video publikasi dan dokumentasi kegiatan penataan ruang Kabupaten Kutai Barat.':'Dokumentasi foto, informasi, dan perkembangan penataan ruang Kabupaten Kutai Barat.' }}</p></div></section>
  <section class="gallery-wrap gallery-content">
    <div class="gallery-toolbar">
      <div class="gallery-filters">
        <select v-model="categoryId" aria-label="Filter kategori"><option v-for="c in categoryOptions" :key="c.id" :value="c.id">{{ c.name }}</option></select>
        <select v-if="route.name !== 'public.video'" v-model="type" aria-label="Jenis media"><option value="">Semua media</option><option value="photo">Foto</option><option value="video">Video</option></select>
      </div>
      <label class="gallery-search"><Search :size="17"/><input v-model="search" placeholder="Cari judul galeri..." /></label>
    </div>
    <p v-if="error" class="gallery-error">{{ error }}</p>
    <div v-if="loading" class="gallery-grid"><div v-for="n in 6" :key="n" class="gallery-skeleton"></div></div>
    <div v-else-if="items.length" class="gallery-grid">
      <button v-for="item in items" :key="item.id" class="gallery-card" @click="selected=item">
        <div class="gallery-media">
          <img v-if="item.thumbnail_url || item.type==='photo'" :src="item.thumbnail_url || item.media_url" :alt="item.title" loading="lazy"/>
          <div v-else class="gallery-video-thumb"><Play :size="36"/></div>
          <span v-if="item.type==='video'" class="gallery-type"><Play :size="12"/> VIDEO</span>
        </div>
        <div class="gallery-card-body"><small>{{ item.category?.name || 'Dokumentasi' }} · {{ item.documented_at || 'Tanggal tidak tersedia' }}</small><h2>{{ item.title }}</h2><p>{{ item.description || 'Dokumentasi SIMTARU Kabupaten Kutai Barat.' }}</p></div>
      </button>
    </div>
    <div v-else-if="!loading" class="gallery-empty"><Images :size="34"/><h2>Belum ada dokumentasi</h2><p>Koleksi galeri akan ditampilkan di halaman ini setelah dipublikasikan.</p></div>
    <div v-if="Number(pagination.last_page)>1" class="gallery-pagination"><button :disabled="page<=1" @click="changePage(page-1)"><ChevronLeft :size="17"/> Sebelumnya</button><span>Halaman {{ page }} dari {{ pagination.last_page }}</span><button :disabled="page>=pagination.last_page" @click="changePage(page+1)">Berikutnya <ChevronRight :size="17"/></button></div>
  </section>
  <div v-if="selected" class="gallery-lightbox" @click.self="selected=null" @keydown.esc="selected=null">
    <button class="gallery-close" aria-label="Tutup" @click="selected=null"><X/></button>
    <div class="gallery-detail">
      <video v-if="selected.type==='video'" :src="selected.media_url" :poster="selected.thumbnail_url || undefined" controls playsinline></video>
      <img v-else :src="selected.media_url" :alt="selected.title"/>
      <div><small>{{ selected.category?.name }} · {{ selected.documented_at || '' }}</small><h2>{{ selected.title }}</h2><p>{{ selected.description }}</p></div>
    </div>
  </div>
</main>
</template>

<style scoped>
.gallery-page{min-height:70vh;background:#f5f7fb;color:#1c2b45}.gallery-wrap{width:min(1160px,calc(100% - 40px));margin:auto}.gallery-hero{padding:92px 0 76px;background:linear-gradient(125deg,var(--color-primary-dark),var(--color-primary-dark));color:#fff}.gallery-kicker{font-size:11px;letter-spacing:.18em;font-weight:800;color:var(--color-accent)}.gallery-hero h1{font-size:clamp(34px,5vw,54px);margin:14px 0 10px}.gallery-hero p{max-width:620px;color:#dbe6f5;line-height:1.7}.gallery-content{padding:34px 0 72px}.gallery-toolbar{display:flex;justify-content:space-between;gap:14px;margin-bottom:24px;flex-wrap:wrap}.gallery-filters{display:flex;gap:10px}.gallery-filters select,.gallery-search{height:44px;border:1px solid #dce3ed;border-radius:10px;background:#fff;padding:0 13px;color:#34445e}.gallery-search{display:flex;align-items:center;gap:8px;min-width:250px}.gallery-search input{border:0;outline:0;min-width:0}.gallery-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px}.gallery-card{padding:0;text-align:left;border:1px solid #e5eaf1;border-radius:16px;overflow:hidden;background:#fff;cursor:pointer;transition:transform .2s,box-shadow .2s}.gallery-card:hover{transform:translateY(-3px);box-shadow:0 14px 32px #18365d18}.gallery-media{height:220px;background:#dce5f0;position:relative}.gallery-media img{width:100%;height:100%;object-fit:cover}.gallery-video-thumb{height:100%;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#1c3c68,#4776a8)}.gallery-type{position:absolute;bottom:12px;left:12px;display:flex;gap:5px;align-items:center;background:#122b50dd;color:#fff;padding:5px 9px;border-radius:6px;font-size:10px;font-weight:800}.gallery-card-body{padding:17px}.gallery-card-body small,.gallery-detail small{color:#73819a;font-size:11px}.gallery-card-body h2{font-size:17px;margin:8px 0;color:var(--color-primary)}.gallery-card-body p{font-size:13px;line-height:1.6;color:#69778d;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.gallery-empty{padding:65px 20px;text-align:center;color:#728099}.gallery-empty h2{color:#243b5e}.gallery-error{color:#b42318}.gallery-skeleton{height:330px;border-radius:16px;background:linear-gradient(90deg,#e9edf3,#f6f8fb,#e9edf3);background-size:200% 100%;animation:pulse 1.2s infinite}.gallery-pagination{display:flex;justify-content:center;align-items:center;gap:20px;margin-top:30px;font-size:13px}.gallery-pagination button{display:flex;align-items:center;gap:5px;padding:9px 13px;border:1px solid #d8e0eb;border-radius:9px;background:#fff;color:#25456f}.gallery-pagination button:disabled{opacity:.4}.gallery-lightbox{position:fixed;inset:0;z-index:3000;background:#081629eF;display:grid;place-items:center;padding:24px}.gallery-close{position:absolute;right:24px;top:20px;color:#fff;background:#ffffff22;border:0;border-radius:50%;width:42px;height:42px}.gallery-detail{width:min(1000px,100%);max-height:90vh;overflow:auto;background:#fff;border-radius:16px}.gallery-detail img,.gallery-detail video{display:block;width:100%;max-height:68vh;object-fit:contain;background:#071321}.gallery-detail>div{padding:22px}.gallery-detail h2{margin:7px 0;color:#1c3152}.gallery-detail p{color:#60718a;line-height:1.7}@keyframes pulse{to{background-position:-200% 0}}@media(max-width:850px){.gallery-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:580px){.gallery-grid{grid-template-columns:1fr}.gallery-media{height:230px}.gallery-toolbar,.gallery-filters{width:100%}.gallery-filters>*{flex:1;min-width:0}.gallery-search{width:100%}.gallery-pagination{gap:8px;font-size:11px}}
</style>
