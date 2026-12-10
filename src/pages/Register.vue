<script setup>
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { Layers3, Eye, EyeOff, ArrowLeft, ArrowRight, ShieldCheck, UserRound, Mail, Phone, LockKeyhole, Check, Sparkles } from 'lucide-vue-next'
import AuthFeedback from '../components/common/AuthFeedback.vue'
import { useLoadingStore } from '../stores/loading'
import api, { apiMessage } from '../services/api'
const router = useRouter()
const loadingStore = useLoadingStore()
const form = ref({ name:'', username:'', email:'', phone:'', password:'', confirm:'', agree:false })
const showPassword = ref(false)
const showConfirm = ref(false)
const loading = ref(false)
const errors = ref({})
const feedback = ref({ open:false, type:'error', title:'', message:'' })
const strength = computed(() => { const p=form.value.password; let n=0; if(p.length>=8)n++; if(/[A-Z]/.test(p)&&/[a-z]/.test(p))n++; if(/\d/.test(p))n++; if(/[^A-Za-z0-9]/.test(p))n++; return n })
const strengthLabel = computed(() => ['','Lemah','Cukup','Baik','Kuat'][strength.value])
function validate(){
 const e={}
 if(form.value.name.trim().length<3)e.name='Nama minimal 3 karakter.'
 if(!/^[a-zA-Z0-9_.-]{3,50}$/.test(form.value.username))e.username='Username 3–50 karakter; gunakan huruf, angka, titik, garis bawah, atau strip.'
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.email))e.email='Masukkan alamat email yang valid.'
 if(form.value.phone && !/^[0-9+\-\s]{9,16}$/.test(form.value.phone))e.phone='Nomor telepon tidak valid.'
 if(form.value.password.length<8)e.password='Password minimal 8 karakter.'
 if(form.value.confirm!==form.value.password)e.confirm='Konfirmasi password belum sesuai.'
 if(!form.value.agree)e.agree='Anda perlu menyetujui ketentuan terlebih dahulu.'
 errors.value=e; return !Object.keys(e).length
}
async function submit(){ if(loading.value||!validate())return; loading.value=true; loadingStore.setManualLoading(true); try { await api.post('/auth/register',{ username:form.value.username.trim(), email:form.value.email.trim(), password:form.value.password, password_confirmation:form.value.confirm, full_name:form.value.name.trim(), phone:form.value.phone || null }); feedback.value={open:true,type:'success',title:'Pendaftaran berhasil!',message:'Akun berhasil dibuat dan mendapatkan role Public. Silakan masuk menggunakan username dan password Anda.'} } catch(error) { feedback.value={open:true,type:'error',title:'Pendaftaran gagal',message:apiMessage(error,'Periksa kembali data pendaftaran Anda.')} } finally { loading.value=false; loadingStore.setManualLoading(false) } }
function finish(){ feedback.value.open=false; if(feedback.value.type==='success')router.push('/login') }
</script>
<template>
<main class="auth-page auth-page--register">
 <section class="auth-visual auth-visual--register"><div class="auth-visual__image"></div><div class="auth-visual__shade"></div><RouterLink to="/" class="auth-back"><ArrowLeft :size="17"/> Kembali ke Beranda</RouterLink><div class="auth-visual__content"><div class="auth-brand"><span><Layers3 :size="27"/></span><div><strong>SIMTARU</strong><small>KABUPATEN KUTAI BARAT</small></div></div><div class="auth-visual__message"><span class="auth-eyebrow"><Sparkles :size="14"/> TERHUBUNG DENGAN INFORMASI</span><h1>Kenali wilayah,<br/><em>ambil bagian.</em></h1><p>Bergabunglah untuk mengakses informasi tata ruang dan layanan publik Kabupaten Kutai Barat.</p><div class="auth-benefits"><span><Check :size="16"/> Akses informasi tata ruang</span><span><Check :size="16"/> Jelajahi data spasial</span><span><Check :size="16"/> Pantau layanan dan publikasi</span></div></div><div class="auth-visual__foot"><ShieldCheck :size="17"/> Data Anda dikelola dengan memperhatikan keamanan dan privasi</div></div></section>
 <section class="auth-panel auth-panel--register"><div class="auth-panel__top"><span>Sudah memiliki akun?</span><RouterLink to="/login">Masuk <ArrowRight :size="15"/></RouterLink></div>
 <div class="auth-form-wrap auth-form-wrap--register"><div class="auth-form-heading"><span class="auth-form-icon"><UserRound :size="21"/></span><p class="auth-eyebrow auth-eyebrow--dark">MULAI BERGABUNG</p><h2>Buat akun SIMTARU</h2><p>Lengkapi informasi berikut untuk membuat akun.</p></div>
 <form class="auth-form auth-form--register" @submit.prevent="submit" novalidate>
  <div class="auth-field"><label class="auth-label" for="name">Nama lengkap</label><div class="auth-input-wrap" :class="{'has-error':errors.name}"><UserRound :size="18"/><input id="name" v-model="form.name" autocomplete="name" placeholder="Nama sesuai identitas" @input="errors.name=''"/></div><p v-if="errors.name" class="auth-error-text">{{errors.name}}</p></div>
  <div class="auth-field"><label class="auth-label" for="username">Username</label><div class="auth-input-wrap" :class="{'has-error':errors.username}"><UserRound :size="18"/><input id="username" v-model="form.username" autocomplete="username" placeholder="username" @input="errors.username=''"/></div><p v-if="errors.username" class="auth-error-text">{{errors.username}}</p></div>
  <div class="auth-field"><label class="auth-label" for="email">Email</label><div class="auth-input-wrap" :class="{'has-error':errors.email}"><Mail :size="18"/><input id="email" v-model="form.email" type="email" autocomplete="email" placeholder="nama@email.com" @input="errors.email=''"/></div><p v-if="errors.email" class="auth-error-text">{{errors.email}}</p></div>
  <div class="auth-field"><label class="auth-label" for="phone">Nomor telepon <span>(opsional)</span></label><div class="auth-input-wrap" :class="{'has-error':errors.phone}"><Phone :size="18"/><input id="phone" v-model="form.phone" type="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" @input="errors.phone=''"/></div><p v-if="errors.phone" class="auth-error-text">{{errors.phone}}</p></div>
  <div class="auth-field"><label class="auth-label" for="new-password">Password</label><div class="auth-input-wrap" :class="{'has-error':errors.password}"><LockKeyhole :size="18"/><input id="new-password" v-model="form.password" :type="showPassword?'text':'password'" autocomplete="new-password" placeholder="Minimal 8 karakter" @input="errors.password=''"/><button type="button" class="auth-eye" @click="showPassword=!showPassword" :aria-label="showPassword?'Sembunyikan password':'Tampilkan password'"><EyeOff v-if="showPassword" :size="18"/><Eye v-else :size="18"/></button></div><div class="auth-strength" v-if="form.password"><div><i v-for="n in 4" :key="n" :class="{'active':strength>=n}"></i></div><small>Kekuatan password: <b>{{strengthLabel}}</b></small></div><p v-if="errors.password" class="auth-error-text">{{errors.password}}</p></div>
  <div class="auth-field"><label class="auth-label" for="confirm-password">Konfirmasi password</label><div class="auth-input-wrap" :class="{'has-error':errors.confirm}"><LockKeyhole :size="18"/><input id="confirm-password" v-model="form.confirm" :type="showConfirm?'text':'password'" autocomplete="new-password" placeholder="Ulangi password" @input="errors.confirm=''"/><button type="button" class="auth-eye" @click="showConfirm=!showConfirm" :aria-label="showConfirm?'Sembunyikan password':'Tampilkan password'"><EyeOff v-if="showConfirm" :size="18"/><Eye v-else :size="18"/></button></div><p v-if="errors.confirm" class="auth-error-text">{{errors.confirm}}</p></div>
  <div><label class="auth-check auth-check--terms"><input v-model="form.agree" type="checkbox"/><span class="auth-checkmark"></span><span>Saya menyetujui <a href="#ketentuan">Ketentuan Layanan</a> dan <a href="#privasi">Kebijakan Privasi</a>.</span></label><p v-if="errors.agree" class="auth-error-text">{{errors.agree}}</p></div>
  <button class="auth-btn auth-btn--primary auth-submit" type="submit" :disabled="loading"><span v-if="loading" class="auth-spinner"></span>{{loading?'Memproses pendaftaran...':'Buat akun' }}<ArrowRight v-if="!loading" :size="17"/></button>
 </form><p class="auth-legal">Pendaftaran dikirim ke server SIMTARU. Akun baru otomatis memperoleh role Public.</p></div><div class="auth-panel__bottom">© 2026 Pemerintah Kabupaten Kutai Barat <span>•</span> SIMTARU v1.0</div></section>
 <AuthFeedback v-model="feedback.open" :type="feedback.type" :title="feedback.title" :message="feedback.message" action-label="Kembali ke Login" @action="finish"/>
</main>
</template>
