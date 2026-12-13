<script setup>
import { ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { ArrowLeft, ArrowRight, Mail, UserRound, Layers3, ShieldCheck } from 'lucide-vue-next'
import AuthFeedback from '../components/common/AuthFeedback.vue'
import { simtaruApi } from '../services/simtaru'
import { apiMessage } from '../services/api'

const router = useRouter()
const form = ref({ username: '', email: '' })
const loading = ref(false)
const feedback = ref({ open: false, type: 'info', title: '', message: '' })
async function submit() {
  if (loading.value) return
  if (!form.value.username.trim() || !form.value.email.trim()) {
    feedback.value = { open: true, type: 'error', title: 'Data belum lengkap', message: 'Username dan email terdaftar wajib diisi.' }
    return
  }
  loading.value = true
  try {
    await simtaruApi.auth.requestPasswordReset({ username: form.value.username.trim(), email: form.value.email.trim() })
    // Backend sengaja memberi respons generik agar keberadaan akun tidak dapat ditebak.
    feedback.value = { open: true, type: 'success', title: 'Permintaan berhasil diproses', message: 'Jika username dan email cocok dengan akun SIMTARU yang aktif, tautan pengaturan ulang password telah dikirim ke email Anda. Periksa juga folder Spam atau Promosi.' }
  } catch (error) {
    feedback.value = { open: true, type: 'error', title: 'Email belum dapat dikirim', message: apiMessage(error, 'Permintaan pemulihan belum dapat diproses. Periksa koneksi dan coba kembali.') }
  } finally { loading.value = false }
}
function closeFeedback() {
  const wasSuccess = feedback.value.type === 'success'
  feedback.value.open = false
  if (wasSuccess) router.push('/login')
}
</script>
<template>
<main class="auth-page">
  <section class="auth-visual auth-visual--login"><div class="auth-visual__image"></div><div class="auth-visual__shade"></div><RouterLink to="/login" class="auth-back"><ArrowLeft :size="17"/> Kembali ke Login</RouterLink><div class="auth-visual__content"><div class="auth-brand"><span><Layers3 :size="27"/></span><div><strong>SIMTARU</strong><small>KABUPATEN KUTAI BARAT</small></div></div><div class="auth-visual__message"><span class="auth-eyebrow"><ShieldCheck :size="14"/> KEAMANAN AKUN</span><h1>Akses kembali,<br/><em>dengan aman.</em></h1><p>Gunakan email yang terdaftar untuk menerima tautan pengaturan ulang password.</p></div><div class="auth-visual__foot"><ShieldCheck :size="17"/> Sistem Informasi Tata Ruang · Pemerintah Kabupaten Kutai Barat</div></div></section>
  <section class="auth-panel"><div class="auth-panel__top"><span>Ingat password Anda?</span><RouterLink to="/login">Masuk <ArrowRight :size="15"/></RouterLink></div><div class="auth-form-wrap">
    <div class="auth-form-heading"><span class="auth-form-icon"><Mail :size="21"/></span><p class="auth-eyebrow auth-eyebrow--dark">PEMULIHAN AKUN</p><h2>Lupa password?</h2><p>Masukkan username dan email yang terhubung dengan akun SIMTARU.</p></div>
    <form class="auth-form" @submit.prevent="submit" novalidate><label class="auth-label" for="recovery-username">Username</label><div class="auth-input-wrap"><UserRound :size="18"/><input id="recovery-username" v-model="form.username" required autocomplete="username" placeholder="Masukkan username"/></div><label class="auth-label" for="recovery-email">Email terdaftar</label><div class="auth-input-wrap"><Mail :size="18"/><input id="recovery-email" v-model="form.email" required type="email" autocomplete="email" placeholder="nama@email.com"/></div><button class="auth-btn auth-btn--primary auth-submit" type="submit" :disabled="loading"><span v-if="loading" class="auth-spinner"></span>{{ loading ? 'Mengirim permintaan...' : 'Kirim tautan pemulihan' }}<ArrowRight v-if="!loading" :size="17"/></button></form>
    <p class="auth-legal">Demi keamanan, sistem tidak mengungkap apakah username atau email terdaftar. Jika data cocok, tautan akan dikirim ke email.</p></div><div class="auth-panel__bottom">© 2026 Pemerintah Kabupaten Kutai Barat <span>•</span> SIMTARU v1.0</div></section>
  <AuthFeedback v-model="feedback.open" :type="feedback.type" :title="feedback.title" :message="feedback.message" :action-label="feedback.type === 'success' ? 'Kembali ke Login' : 'Mengerti'" @action="closeFeedback"/>
</main>
</template>
