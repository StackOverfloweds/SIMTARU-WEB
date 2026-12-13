<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { ArrowLeft, ArrowRight, LockKeyhole, Layers3, ShieldCheck, Eye, EyeOff } from 'lucide-vue-next'
import AuthFeedback from '../components/common/AuthFeedback.vue'
import { simtaruApi } from '../services/simtaru'
import { apiMessage } from '../services/api'

const route = useRoute()
const router = useRouter()
const token = computed(() => String(route.query.token || ''))
const email = computed(() => String(route.query.email || ''))
const form = ref({ password: '', password_confirmation: '' })
const showPassword = ref(false)
const showConfirmation = ref(false)
const loading = ref(false)
const feedback = ref({ open: false, type: 'error', title: '', message: '' })
const invalidLink = computed(() => token.value.length !== 64 || !email.value)
watch(invalidLink, (invalid) => {
  if (invalid) feedback.value = { open: true, type: 'error', title: 'Tautan tidak valid', message: 'Tautan pengaturan ulang tidak lengkap atau rusak. Silakan ajukan permintaan tautan baru melalui halaman Lupa Password.' }
}, { immediate: true })
async function submit() {
  if (loading.value || invalidLink.value) return
  if (form.value.password !== form.value.password_confirmation) {
    feedback.value = { open: true, type: 'error', title: 'Konfirmasi tidak cocok', message: 'Password dan konfirmasi password harus sama.' }
    return
  }
  loading.value = true
  try {
    await simtaruApi.auth.resetPassword({ email: email.value, token: token.value, ...form.value })
    feedback.value = { open: true, type: 'success', title: 'Password berhasil diubah', message: 'Password akun SIMTARU Anda telah diperbarui. Silakan masuk kembali menggunakan password baru.' }
  } catch (error) {
    feedback.value = { open: true, type: 'error', title: 'Reset password gagal', message: apiMessage(error, 'Tautan tidak valid, sudah digunakan, atau telah kedaluwarsa. Silakan minta tautan baru.') }
  } finally { loading.value = false }
}
function closeFeedback() {
  const success = feedback.value.type === 'success'
  feedback.value.open = false
  if (success) router.push('/login')
  else if (invalidLink.value) router.push('/forgot-password')
}
</script>
<template>
<main class="auth-page"><section class="auth-visual auth-visual--login"><div class="auth-visual__image"></div><div class="auth-visual__shade"></div><RouterLink to="/login" class="auth-back"><ArrowLeft :size="17"/> Kembali ke Login</RouterLink><div class="auth-visual__content"><div class="auth-brand"><span><Layers3 :size="27"/></span><div><strong>SIMTARU</strong><small>KABUPATEN KUTAI BARAT</small></div></div><div class="auth-visual__message"><span class="auth-eyebrow"><ShieldCheck :size="14"/> KEAMANAN AKUN</span><h1>Password baru,<br/><em>akses terlindungi.</em></h1><p>Buat password baru untuk melanjutkan penggunaan layanan SIMTARU.</p></div><div class="auth-visual__foot"><ShieldCheck :size="17"/> Sistem Informasi Tata Ruang · Pemerintah Kabupaten Kutai Barat</div></div></section>
<section class="auth-panel"><div class="auth-panel__top"><span>Sudah ingat password?</span><RouterLink to="/login">Masuk <ArrowRight :size="15"/></RouterLink></div><div class="auth-form-wrap"><div class="auth-form-heading"><span class="auth-form-icon"><LockKeyhole :size="21"/></span><p class="auth-eyebrow auth-eyebrow--dark">PASSWORD BARU</p><h2>Atur ulang password</h2><p>Buat password baru yang kuat dan belum pernah digunakan.</p></div>
<form class="auth-form" @submit.prevent="submit" novalidate><label class="auth-label" for="new-password">Password baru</label><div class="auth-input-wrap"><LockKeyhole :size="18"/><input id="new-password" v-model="form.password" :type="showPassword ? 'text' : 'password'" required autocomplete="new-password" placeholder="Minimal 10 karakter"/><button type="button" class="auth-eye" @click="showPassword = !showPassword"><EyeOff v-if="showPassword" :size="18"/><Eye v-else :size="18"/></button></div><label class="auth-label" for="confirm-password">Konfirmasi password</label><div class="auth-input-wrap"><LockKeyhole :size="18"/><input id="confirm-password" v-model="form.password_confirmation" :type="showConfirmation ? 'text' : 'password'" required autocomplete="new-password" placeholder="Ulangi password baru"/><button type="button" class="auth-eye" @click="showConfirmation = !showConfirmation"><EyeOff v-if="showConfirmation" :size="18"/><Eye v-else :size="18"/></button></div><p class="auth-password-hint">Gunakan minimal 10 karakter, huruf besar, huruf kecil, dan angka.</p><button class="auth-btn auth-btn--primary auth-submit" type="submit" :disabled="loading || invalidLink"><span v-if="loading" class="auth-spinner"></span>{{ loading ? 'Menyimpan password...' : 'Simpan password baru' }}<ArrowRight v-if="!loading" :size="17"/></button></form></div><div class="auth-panel__bottom">© 2026 Pemerintah Kabupaten Kutai Barat <span>•</span> SIMTARU v1.0</div></section>
<AuthFeedback v-model="feedback.open" :type="feedback.type" :title="feedback.title" :message="feedback.message" :action-label="feedback.type === 'success' ? 'Ke halaman Login' : invalidLink ? 'Minta tautan baru' : 'Coba lagi'" @action="closeFeedback"/>
</main>
</template>
