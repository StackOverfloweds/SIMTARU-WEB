<script setup>
import { computed, onMounted, ref } from 'vue'
import { MessageSquare, Send, RefreshCw, UserCircle2, LogIn } from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'
import { simtaruApi } from '../services/simtaru'
import { unwrap, apiMessage } from '../services/api'

const auth = useAuthStore()
const comments = ref([])
const message = ref('')
const loading = ref(false)
const submitting = ref(false)
const error = ref('')
const success = ref('')
const page = ref(1)
const lastPage = ref(1)
const canComment = computed(() => auth.isAuthenticated)

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}
async function loadComments(targetPage = 1) {
  loading.value = true; error.value = ''
  try {
    const response = await simtaruApi.complaints.publicList({ page: targetPage, per_page: 20 })
    const payload = unwrap(response)
    comments.value = payload?.data || payload?.items || []
    const meta = payload?.meta || response?.data?.meta || {}
    page.value = meta.current_page || targetPage
    lastPage.value = meta.last_page || 1
  } catch (e) { error.value = apiMessage(e, 'Komentar belum dapat dimuat.') }
  finally { loading.value = false }
}
async function postComment() {
  if (!canComment.value) { window.location.assign('/login?redirect=%2Fpengaduan'); return }
  if (!message.value.trim()) return
  submitting.value = true; error.value = ''; success.value = ''
  try {
    await simtaruApi.complaints.publicSubmit(message.value.trim())
    message.value = ''
    success.value = 'Komentar berhasil dikirim.'
    await loadComments(1)
  } catch (e) { error.value = apiMessage(e, 'Komentar gagal dikirim.') }
  finally { submitting.value = false }
}
onMounted(() => loadComments())
</script>
<template>
<section class="complaint-page">
  <div class="complaint-hero"><div class="complaint-container">
    <span class="complaint-kicker"><MessageSquare :size="14"/> RUANG DISKUSI PUBLIK</span>
    <h1>Pengaduan & Komentar</h1>
    <p>Sampaikan masukan, pertanyaan, atau pengaduan terkait tata ruang Kabupaten Kutai Barat. Komentar yang lolos moderasi akan tampil di halaman ini.</p>
    <div class="complaint-hero-points"><span>Diskusi terbuka untuk masyarakat</span><span>Gunakan bahasa yang sopan dan jelas</span></div>
  </div></div>
  <div class="complaint-container complaint-content">
    <form class="comment-composer" @submit.prevent="postComment">
      <div class="composer-avatar"><UserCircle2 :size="26"/></div>
      <div class="composer-main">
        <div class="composer-title">{{ auth.isAuthenticated ? (auth.user?.name || auth.user?.username || 'Pengguna SIMTARU') : 'Bergabung dalam diskusi' }}</div>
        <textarea v-model="message" rows="3" maxlength="5000" :disabled="!canComment" :placeholder="canComment ? 'Tulis komentar atau pengaduan Anda...' : 'Silakan login untuk menulis komentar.'"></textarea>
        <div class="composer-footer"><small>{{ message.length }}/5000 karakter · Hindari data pribadi dan kata-kata tidak pantas.</small>
          <button type="submit" :disabled="!canComment || !message.trim() || submitting"><Send :size="15"/> {{ submitting ? 'Mengirim...' : 'Komentar' }}</button>
        </div>
        <a v-if="!canComment" class="comment-login" href="/login?redirect=%2Fpengaduan"><LogIn :size="14"/> Login untuk berkomentar</a>
      </div>
    </form>
    <p v-if="success" class="comment-success">{{ success }}</p>
    <p v-if="error" class="comment-error">{{ error }}</p>
    <div class="comments-heading"><div><span>PARTISIPASI MASYARAKAT</span><h2>Komentar masyarakat</h2></div><button @click="loadComments(page)" :disabled="loading"><RefreshCw :size="14"/> Muat ulang</button></div>
    <div v-if="loading && !comments.length" class="comments-state">Memuat komentar...</div>
    <div v-else-if="!comments.length" class="comments-state">Belum ada komentar. Jadilah yang pertama menyampaikan pendapat.</div>
    <article v-for="item in comments" :key="item.id" class="public-comment">
      <div class="comment-avatar">{{ (item.display_name || 'W').slice(0,1).toUpperCase() }}</div>
      <div class="comment-body"><header><strong>{{ item.display_name || 'Warga' }}</strong><time>{{ formatDate(item.created_at) }}</time></header><p>{{ item.message }}</p></div>
    </article>
    <div v-if="lastPage > 1" class="comment-pagination"><button :disabled="page <= 1 || loading" @click="loadComments(page - 1)">Sebelumnya</button><span>Halaman {{ page }} dari {{ lastPage }}</span><button :disabled="page >= lastPage || loading" @click="loadComments(page + 1)">Berikutnya</button></div>
  </div>
</section>
</template>
<style scoped>
.complaint-page{min-height:75vh;background:#f5f7fb;color:#2d4260}.complaint-container{width:min(900px,calc(100% - 36px));margin:auto}.complaint-hero{padding:65px 0 50px;background:linear-gradient(115deg,#17366b,#244d85);color:#fff}.complaint-kicker{display:inline-flex;align-items:center;gap:8px;color:#f7d66a;font-size:9px;font-weight:900;letter-spacing:1.5px}.complaint-hero h1{margin:12px 0 8px;color:#fff;font-size:clamp(30px,4vw,43px);font-weight:900}.complaint-hero p{max-width:650px;color:#d2deed;font-size:12px;line-height:1.8}.complaint-hero-points{display:flex;gap:18px;flex-wrap:wrap;margin-top:20px}.complaint-hero-points span{display:inline-flex;align-items:center;gap:7px;color:#e6edf7;font-size:9px}.complaint-content{padding:32px 0 65px}.complaint-form{padding:25px;border:1px solid #e6ebf2;border-radius:13px;background:#fff;box-shadow:0 12px 35px #18385c0a}.complaint-form>header{display:flex;align-items:flex-start;justify-content:space-between;gap:15px;margin-bottom:22px}.complaint-form-kicker{color:#a18435;font-size:8px;font-weight:900;letter-spacing:1.2px}.complaint-form h2{margin:5px 0;color:#203d63;font-size:20px;font-weight:900}.complaint-form header p{color:#8997a9;font-size:10px}.complaint-form-icon{display:grid;width:45px;height:45px;place-items:center;border-radius:12px;background:#edf3fa;color:#315b91}.complaint-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px}.complaint-field{display:grid;gap:7px;color:#64758d;font-size:9px;font-weight:850}.complaint-field b{color:#d65d54}.complaint-field input,.complaint-field select,.complaint-field textarea{width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #e3e9f0;border-radius:7px;outline:0;background:#fff;color:#40516a;font:inherit;font-size:10px;font-weight:500}.complaint-field input:focus,.complaint-field select:focus,.complaint-field textarea:focus{border-color:#9db4d1;box-shadow:0 0 0 3px #315b9110}.complaint-field textarea{resize:vertical;line-height:1.7}.wide{grid-column:1/-1}.complaint-upload{display:flex;align-items:center;gap:8px;padding:12px;border:1px dashed #cbd6e4;border-radius:8px;color:#71839a;font-size:9px;cursor:pointer}.complaint-upload input{display:none}.complaint-divider{display:flex;align-items:center;gap:10px;margin-top:5px;color:#526680;font-size:9px;font-weight:900}.complaint-divider:after{height:1px;flex:1;background:#edf0f4;content:''}.complaint-anonymous{display:flex;align-items:center;gap:8px;color:#64758d;font-size:10px}.complaint-anonymous input{accent-color:#244d85}.complaint-privacy{display:flex;align-items:flex-start;gap:9px;margin-top:18px;padding:12px;border-radius:8px;background:#f4f7fb;color:#8392a6}.complaint-privacy svg{flex-shrink:0;color:#6585ac}.complaint-privacy p{font-size:9px;line-height:1.7}.complaint-error{margin-top:12px;color:#c45b55;font-size:10px}.complaint-form footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:18px;padding-top:16px;border-top:1px solid #edf0f4}.complaint-form footer>span{display:inline-flex;align-items:center;gap:6px;color:#8a98aa;font-size:8px}.complaint-form footer button,.complaint-success button{display:inline-flex;align-items:center;gap:7px;padding:11px 16px;border:0;border-radius:8px;background:#1d4779;color:#fff;font-size:10px;font-weight:850;cursor:pointer}.complaint-success{display:grid;justify-items:center;gap:10px;padding:50px 20px;border:1px solid #e4ece8;border-radius:13px;background:#fff;text-align:center}.complaint-success>span{display:grid;width:60px;height:60px;place-items:center;border-radius:18px;background:#eaf7f0;color:#39966b}.complaint-success h2{margin:5px 0;color:#234466;font-size:22px;font-weight:900}.complaint-success p,.complaint-success small{color:#8594a7;font-size:10px}.complaint-success>strong{padding:10px 15px;border-radius:8px;background:#f1f5fa;color:#254b78;font-size:18px;letter-spacing:1px}.complaint-success small{max-width:440px;line-height:1.7}.complaint-success button{margin-top:10px}@media(max-width:640px){.complaint-form{padding:17px}.complaint-grid{grid-template-columns:1fr}.complaint-field,.wide{grid-column:1}.complaint-form footer{align-items:flex-start;flex-direction:column}.complaint-form footer button{width:100%;justify-content:center}}
 
.comment-composer{display:flex;gap:14px;padding:22px;border:1px solid #e6ebf2;border-radius:13px;background:#fff;box-shadow:0 12px 35px #18385c0a}
.composer-avatar,.comment-avatar{display:grid;flex:none;width:40px;height:40px;place-items:center;border-radius:50%;background:#eaf0f8;color:#315b91;font-weight:900}
.composer-main{flex:1;min-width:0}.composer-title{margin:2px 0 10px;color:#294666;font-size:12px;font-weight:900}
.composer-main textarea{box-sizing:border-box;width:100%;padding:12px;border:1px solid #e3e9f0;border-radius:8px;resize:vertical;font:inherit;font-size:11px;outline:0}
.composer-main textarea:focus{border-color:#9db4d1;box-shadow:0 0 0 3px #315b9110}
.composer-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}
.composer-footer small{color:#8a99ab;font-size:9px}.composer-footer button,.comments-heading button,.comment-pagination button{display:inline-flex;align-items:center;gap:6px;padding:9px 13px;border:0;border-radius:7px;background:#1d4779;color:#fff;font-size:10px;font-weight:800;cursor:pointer}
.composer-footer button:disabled,.comment-pagination button:disabled{opacity:.45;cursor:not-allowed}
.comment-login{display:inline-flex;align-items:center;gap:6px;margin-top:10px;color:#315b91;font-size:10px;font-weight:800;text-decoration:none}
.comments-heading{display:flex;align-items:center;justify-content:space-between;margin:30px 0 14px}.comments-heading span{color:#a18437;font-size:8px;font-weight:900;letter-spacing:1.2px}.comments-heading h2{margin:5px 0;color:#244366;font-size:20px;font-weight:900}
.comments-heading button{background:#eaf0f8;color:#315b91}.public-comment{display:flex;gap:12px;padding:17px 4px;border-bottom:1px solid #e8edf3}
.comment-avatar{width:36px;height:36px;font-size:13px}.comment-body{flex:1;min-width:0}.comment-body header{display:flex;align-items:center;gap:10px}.comment-body strong{color:#294666;font-size:11px}.comment-body time{color:#9aa6b4;font-size:8px}.comment-body p{margin:7px 0 0;color:#61738a;font-size:11px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere}
.comments-state{padding:30px;text-align:center;color:#8998aa;font-size:10px}.comment-success{color:#27845a;font-size:10px}.comment-pagination{display:flex;align-items:center;justify-content:center;gap:14px;padding:20px;color:#8190a2;font-size:9px}.comment-pagination button{background:#edf2f8;color:#315b91}
</style>
