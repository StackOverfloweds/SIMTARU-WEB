<script setup>
import { onMounted, ref } from 'vue'
import { Search, CalendarDays, ArrowUpRight, Newspaper, Tag, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { simtaruApi } from '../services/simtaru'
import { unwrap, apiMessage, API_BASE_URL } from '../services/api'

const search = ref('')
const category = ref('Semua')
const categories = ref(['Semua'])
const categorySlugs = ref({})
const articles = ref([])
const selected = ref(null)
const loading = ref(false)
const error = ref('')
const page = ref(1)
const lastPage = ref(1)
const total = ref(0)
const perPage = 9

function resolveImageUrl(value) {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin
  return `${apiOrigin}${value.startsWith('/') ? value : `/${value}`}`
}

function mapArticle(item) {
  const plain = (item.content || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
  return { ...item, thumbnail_url: resolveImageUrl(item.thumbnail_url), categoryName: item.category?.name || 'Informasi', excerpt: plain.slice(0, 220), date: item.published_at ? new Date(item.published_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }) : '-', authorName: item.author?.username || 'Admin SIMTARU' }
}

async function loadNews(targetPage = 1) {
  loading.value = true
  error.value = ''
  try {
    const [newsResponse, categoryResponse] = await Promise.all([
      simtaruApi.news.publicList({ page: targetPage, per_page: perPage, search: search.value.trim() || undefined, category: category.value !== 'Semua' ? categorySlugs.value[category.value] : undefined }),
      simtaruApi.news.publicCategories(),
    ])
    const payload = unwrap(newsResponse) || {}
    articles.value = (payload.data || payload.items || (Array.isArray(payload) ? payload : [])).map(mapArticle)
    const meta = payload.meta || newsResponse?.data?.meta || {}
    page.value = meta.current_page || targetPage
    lastPage.value = meta.last_page || 1
    total.value = meta.total || articles.value.length
    const categoryItems = unwrap(categoryResponse) || []
    categories.value = ['Semua', ...categoryItems.map(item => item.name)]
    categorySlugs.value = Object.fromEntries(categoryItems.map(item => [item.name, item.slug]))
  } catch (err) { error.value = apiMessage(err, 'Berita publik belum dapat dimuat.') }
  finally { loading.value = false }
}

function searchNews() { selected.value = null; loadNews(1) }
function changeCategory(value) { category.value = value; searchNews() }

async function openArticle(article) {
  selected.value = article
  if (!article.slug) return
  try { selected.value = mapArticle(unwrap(await simtaruApi.news.publicDetail(article.slug))) }
  catch (err) { error.value = apiMessage(err, 'Detail berita gagal dimuat.') }
}
onMounted(() => loadNews(1))
</script>
<template>
<section class="pub-news"><div class="pub-news-hero"><div class="pub-news-container"><span class="pub-kicker"><Newspaper :size="14"/> INFORMASI RESMI SIMTARU</span><h1>Berita & Informasi</h1><p>Ikuti informasi, kegiatan, dan pengumuman penataan ruang Kabupaten Kutai Barat.</p><div class="pub-breadcrumb">Beranda <span>/</span> Berita</div></div></div><div class="pub-news-container pub-news-body"><div class="pub-news-toolbar"><div class="pub-search"><Search :size="17"/><input v-model="search" placeholder="Cari berita atau informasi..." @keyup.enter="searchNews"/><button class="pub-search-submit" aria-label="Cari berita" @click="searchNews"><Search :size="15"/></button></div><div class="pub-categories"><button v-for="item in categories" :key="item" :class="{active:category===item}" @click="changeCategory(item)">{{ item }}</button></div></div><article v-if="selected" class="pub-article-detail"><button class="pub-back" @click="selected=null">← Kembali ke daftar berita</button><span class="pub-article-tag">{{ selected.categoryName }}</span><h2>{{ selected.title }}</h2><div class="pub-article-meta"><CalendarDays :size="14"/> {{ selected.date }} · {{ selected.authorName }}</div><p>{{ selected.excerpt }}</p><p>Informasi lengkap mengenai kegiatan dan kebijakan tata ruang akan ditampilkan pada halaman ini setelah data publikasi tersedia.</p></article><p v-if="error" class="pub-demo-note">{{ error }}</p><div v-if="loading" class="pub-empty">Memuat berita dari server...</div><div v-else-if="!selected" class="pub-news-grid"><article v-for="article in articles" :key="article.id" class="pub-news-card" :class="{'featured':article.featured}"><div class="pub-news-art"><img v-if="article.thumbnail_url" :src="article.thumbnail_url" :alt="article.title" loading="lazy" @error="$event.target.style.display='none'"/><span><Newspaper :size="30"/></span><small v-if="!article.thumbnail_url">SIMTARU · KUTAI BARAT</small></div><div class="pub-news-card-body"><span class="pub-article-tag"><Tag :size="11"/> {{ article.categoryName }}</span><h2>{{ article.title }}</h2><p>{{ article.excerpt }}</p><div class="pub-news-card-foot"><span><CalendarDays :size="13"/> {{ article.date }}</span><button @click="openArticle(article)">Baca selengkapnya <ArrowUpRight :size="14"/></button></div></div></article><div v-if="!articles.length" class="pub-empty">Tidak ada berita yang sesuai dengan pencarian.</div></div>
      <div v-if="!selected && lastPage > 1" class="pub-pagination"><button :disabled="page <= 1 || loading" @click="loadNews(page - 1)"><ChevronLeft :size="15"/> Sebelumnya</button><span>Halaman <strong>{{ page }}</strong> dari <strong>{{ lastPage }}</strong> · {{ total }} berita</span><button :disabled="page >= lastPage || loading" @click="loadNews(page + 1)">Berikutnya <ChevronRight :size="15"/></button></div>
      <div class="pub-demo-note">Informasi ditampilkan dari endpoint berita publik SIMTARU.</div></div></section>
</template>
<style scoped>
.pub-news{min-height:70vh;background:#f5f7fb;color:#263d5c}.pub-news-container{width:min(1160px,calc(100% - 44px));margin:auto}.pub-news-hero{padding:76px 0 58px;background:linear-gradient(115deg,#17366b,#244d85);color:white}.pub-kicker{display:inline-flex;align-items:center;gap:8px;color:#f7d66a;font-size:9px;font-weight:900;letter-spacing:1.6px}.pub-news-hero h1{margin:13px 0 9px;color:#fff;font-size:clamp(30px,4vw,46px);font-weight:900;letter-spacing:-1px}.pub-news-hero p{max-width:620px;color:#d3deed;font-size:13px;line-height:1.8}.pub-breadcrumb{margin-top:25px;color:#afc1d8;font-size:10px}.pub-breadcrumb span{padding:0 8px;color:#f7c928}.pub-news-body{padding:30px 0 65px}.pub-news-toolbar{display:flex;align-items:center;justify-content:space-between;gap:15px;margin-bottom:22px}.pub-search{display:flex;align-items:center;gap:9px;width:min(330px,100%);padding:11px 13px;border:1px solid #e3e9f1;border-radius:8px;background:#fff;color:#9aa8b9}.pub-search input{width:100%;border:0;outline:0;color:#40516a;font:inherit;font-size:11px}.pub-categories{display:flex;gap:6px;flex-wrap:wrap}.pub-categories button{padding:9px 12px;border:1px solid #e5eaf1;border-radius:20px;background:#fff;color:#78889d;font-size:9px;font-weight:800;cursor:pointer}.pub-categories button.active{border-color:#244d85;background:#244d85;color:#fff}.pub-news-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:17px}.pub-news-card{overflow:hidden;border:1px solid #e7ecf3;border-radius:12px;background:#fff;box-shadow:0 6px 22px #1b35550a}.pub-news-card.featured{grid-column:span 2;display:grid;grid-template-columns:.85fr 1.15fr}.pub-news-art{position:relative;display:grid;min-height:150px;place-items:center;overflow:hidden;background:linear-gradient(135deg,#e6edf7,#d7e2f0);color:#55749d}.pub-news-art:before,.pub-news-art:after{position:absolute;width:190px;height:190px;border:1px solid #fff8;border-radius:50%;content:''}.pub-news-art:after{width:260px;height:260px}.pub-news-art span{z-index:1;display:grid;width:60px;height:60px;place-items:center;border:1px solid #fff9;border-radius:18px;background:#ffffff75}.pub-news-art small{position:absolute;bottom:12px;color:#7086a1;font-size:7px;font-weight:900;letter-spacing:1.4px}.pub-news-card-body{padding:17px}.pub-article-tag{display:inline-flex;align-items:center;gap:5px;color:#a1832e;font-size:8px;font-weight:900;text-transform:uppercase;letter-spacing:.6px}.pub-news-card h2{margin:9px 0;color:#233d61;font-size:15px;font-weight:900;line-height:1.45}.pub-news-card p{color:#8291a4;font-size:10px;line-height:1.8}.pub-news-card-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:17px;padding-top:12px;border-top:1px solid #edf0f4}.pub-news-card-foot span,.pub-news-card-foot button,.pub-article-meta{display:inline-flex;align-items:center;gap:5px;color:#94a1b1;font-size:8px}.pub-news-card-foot button{border:0;background:none;color:#315b91;font-weight:900;cursor:pointer}.pub-demo-note{margin-top:22px;padding:12px 14px;border-radius:8px;background:#edf2f8;color:#8494a8;font-size:9px;line-height:1.6}.pub-article-detail{max-width:820px;margin:0 auto;padding:30px;border:1px solid #e7ecf3;border-radius:12px;background:#fff}.pub-back{margin-bottom:25px;border:0;background:none;color:#315b91;font-size:10px;font-weight:800;cursor:pointer}.pub-article-detail h2{margin:10px 0;color:#203b61;font-size:26px;font-weight:900}.pub-article-meta{margin-bottom:22px}.pub-article-detail p{margin-top:14px;color:#708198;font-size:12px;line-height:2}.pub-empty{grid-column:1/-1;padding:50px;text-align:center;color:#8998aa;font-size:12px}@media(max-width:850px){.pub-news-toolbar{align-items:flex-start;flex-direction:column}.pub-news-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.pub-news-card.featured{grid-column:span 2}}@media(max-width:560px){.pub-news-container{width:calc(100% - 30px)}.pub-news-hero{padding:58px 0 42px}.pub-news-grid{grid-template-columns:1fr}.pub-news-card.featured{grid-column:auto;display:block}.pub-categories{gap:5px}.pub-categories button{padding:8px 10px}}
.pub-news-art img{position:absolute;inset:0;z-index:2;width:100%;height:100%;object-fit:cover}
.pub-search-submit{display:grid;place-items:center;flex:none;border:0;background:transparent;color:#315b91;cursor:pointer}
.pub-pagination{display:flex;align-items:center;justify-content:center;gap:18px;margin:28px 0 8px;color:#8492a5;font-size:10px}
.pub-pagination button{display:inline-flex;align-items:center;gap:5px;padding:9px 13px;border:1px solid #e1e8f0;border-radius:7px;background:#fff;color:#315b91;font-size:10px;font-weight:800;cursor:pointer}
.pub-pagination button:disabled{opacity:.4;cursor:not-allowed}.pub-pagination strong{color:#294b75}
@media(max-width:560px){.pub-pagination{gap:8px;flex-wrap:wrap}.pub-pagination button{padding:8px 10px}}
</style>
