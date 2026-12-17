<script setup>
import { onMounted, ref } from 'vue'
import { useRouter, useRoute, RouterLink } from 'vue-router'
import { Layers3, Eye, EyeOff, ArrowLeft, ArrowRight, ShieldCheck, LockKeyhole, UserRound, Sparkles } from 'lucide-vue-next'
import AuthFeedback from '../components/common/AuthFeedback.vue'
import { useLoadingStore } from '../stores/loading'
import { useAuthStore } from '../stores/auth'
import { apiMessage, unwrap } from '../services/api'
import { simtaruApi } from '../services/simtaru'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const loadingStore = useLoadingStore()
const form = ref({ identity: '', password: '', remember: true })
const showPassword = ref(false)
const loading = ref(false)
const errors = ref({})
const feedback = ref({ open: false, type: 'error', title: '', message: '' })
const logoUrl = ref('')

async function loadBranding() {
  try {
    const content = unwrap(await simtaruApi.siteContent.publicIndex()) || {}
    logoUrl.value = content['branding.logo']?.url || ''
  } catch {
    logoUrl.value = ''
  }
}

onMounted(loadBranding)
function validate() {
  const next = {}
  if (!form.value.identity.trim()) next.identity = 'Username wajib diisi.'
  if (!form.value.password) next.password = 'Password wajib diisi.'
  errors.value = next
  return Object.keys(next).length === 0
}
async function submit() {
  if (loading.value || !validate()) return
  loading.value = true
  loadingStore.setManualLoading(true)
  try {
    await auth.login({ username: form.value.identity.trim(), password: form.value.password, remember: form.value.remember })
    feedback.value = { open: true, type: 'success', title: 'Berhasil masuk!', message: `Selamat datang, ${auth.user?.profile?.full_name || auth.user?.username || 'Pengguna SIMTARU'}.` }
  } catch (error) {
    feedback.value = { open: true, type: 'error', title: 'Login belum berhasil', message: apiMessage(error, 'Periksa username dan password Anda.') }
  } finally {
    loading.value = false
    loadingStore.setManualLoading(false)
  }
}
function closeFeedback() {
  feedback.value.open = false
  if (feedback.value.type === 'success') {
    const isPublic = auth.hasRole('public')
    const defaultRoute = isPublic ? '/' : auth.isSuperAdmin ? '/admin/pengguna' : '/admin/dashboard'
    const requestedRoute = typeof route.query.redirect === 'string' ? route.query.redirect : defaultRoute
    router.replace(requestedRoute)
  }
}
</script>
<template>
<main class="auth-page">
  <section class="auth-visual auth-visual--login">
    <div class="auth-visual__image"></div><div class="auth-visual__shade"></div>
    <RouterLink to="/" class="auth-back"><ArrowLeft :size="17"/> Kembali ke Beranda</RouterLink>
    <div class="auth-visual__content">
      <div class="auth-brand">
        <span class="auth-brand__mark">
          <img
            v-if="logoUrl"
            :src="logoUrl"
            alt="Logo SIMTARU"
            class="auth-brand__logo"
            @error="logoUrl = ''"
          />
          <Layers3 v-else :size="27" />
        </span>
        <div>
          <strong>SIMTARU</strong>
          <small>KABUPATEN KUTAI BARAT</small>
        </div>
      </div>
      <div class="auth-visual__message"><span class="auth-eyebrow"><Sparkles :size="14"/> RUANG UNTUK MASA DEPAN</span><h1>Kelola ruang,<br/><em>bangun masa depan.</em></h1><p>Platform informasi tata ruang Kabupaten Kutai Barat yang terintegrasi, transparan, dan mudah diakses.</p></div>
      <div class="auth-visual__foot"><ShieldCheck :size="17"/> Sistem Informasi Tata Ruang · Pemerintah Kabupaten Kutai Barat</div>
    </div>
  </section>
  <section class="auth-panel">
    <div class="auth-panel__top"><span>Belum memiliki akun?</span><RouterLink to="/register">Daftar sekarang <ArrowRight :size="15"/></RouterLink></div>
    <div class="auth-form-wrap">
      <div class="auth-form-heading"><span class="auth-form-icon"><LockKeyhole :size="21"/></span><p class="auth-eyebrow auth-eyebrow--dark">SELAMAT DATANG KEMBALI</p><h2>Masuk ke akun Anda</h2><p>Silakan masukkan kredensial untuk melanjutkan.</p></div>
      <form class="auth-form" @submit.prevent="submit" novalidate>
        <label class="auth-label" for="identity">Username</label>
        <div class="auth-input-wrap" :class="{ 'has-error': errors.identity }"><UserRound :size="18"/><input id="identity" v-model="form.identity" type="text" autocomplete="username" placeholder="Masukkan username" @input="errors.identity = ''"/><span v-if="errors.identity" class="auth-input-error">!</span></div>
        <p v-if="errors.identity" class="auth-error-text">{{ errors.identity }}</p>
        <div class="auth-label-row"><label class="auth-label" for="password">Password</label><RouterLink to="/forgot-password">Lupa password?</RouterLink></div>
        <div class="auth-input-wrap" :class="{ 'has-error': errors.password }"><LockKeyhole :size="18"/><input id="password" v-model="form.password" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" placeholder="Masukkan password" @input="errors.password = ''"/><button type="button" class="auth-eye" :aria-label="showPassword ? 'Sembunyikan password' : 'Tampilkan password'" @click="showPassword = !showPassword"><EyeOff v-if="showPassword" :size="18"/><Eye v-else :size="18"/></button></div>
        <p v-if="errors.password" class="auth-error-text">{{ errors.password }}</p>
        <label class="auth-check"><input v-model="form.remember" type="checkbox"/><span class="auth-checkmark"></span> Ingat saya</label>
        <button class="auth-btn auth-btn--primary auth-submit" type="submit" :disabled="loading"><span v-if="loading" class="auth-spinner"></span>{{ loading ? 'Memverifikasi...' : 'Masuk ke SIMTARU' }}<ArrowRight v-if="!loading" :size="17"/></button>
      </form>
      <div class="auth-demo"><div><ShieldCheck :size="16"/><strong>Autentikasi SIMTARU</strong></div><p>Masuk menggunakan username dan password yang telah didaftarkan pada server SIMTARU.</p></div>
      <p class="auth-legal">Dengan masuk, Anda menyetujui <a href="#ketentuan">Ketentuan Layanan</a> dan <a href="#privasi">Kebijakan Privasi</a> SIMTARU.</p>
    </div>
    <div class="auth-panel__bottom">© 2026 Pemerintah Kabupaten Kutai Barat <span>•</span> SIMTARU v1.0</div>
  </section>
  <AuthFeedback v-model="feedback.open" :type="feedback.type" :title="feedback.title" :message="feedback.message" :action-label="feedback.type === 'success' ? 'Lanjutkan' : 'Coba lagi'" @action="closeFeedback"/>
</main>
</template>

<style scoped>
.auth-brand__mark {
  display: grid;
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  place-items: center;
  overflow: hidden;
}

.auth-brand__logo {
  width: 100%;
  height: 100%;
  padding: 4px;
  object-fit: contain;
}
</style>
