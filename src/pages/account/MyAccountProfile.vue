<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { simtaruApi } from '@/services/simtaru'
import { apiMessage, unwrap } from '@/services/api'
import { UserRound, LockKeyhole, Save, ShieldCheck, Mail, Phone, MapPin, AtSign, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-vue-next'

const auth = useAuthStore()
const activeTab = ref('profile')
const loading = ref(false)
const savingProfile = ref(false)
const savingPassword = ref(false)
const success = ref('')
const error = ref('')
const profileForm = reactive({ username: '', email: '', full_name: '', phone: '', address: '' })
const passwordForm = reactive({ current_password: '', password: '', password_confirmation: '' })
const displayName = computed(() => profileForm.full_name || auth.user?.username || 'Pengguna SIMTARU')
const initials = computed(() => displayName.value.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'U')
const roleLabel = computed(() => auth.roleSlugs.map(role => role.replaceAll('-', ' ')).join(', ') || 'Pengguna')

function clearMessages() { success.value = ''; error.value = '' }
function fillForm(user) {
  const profile = user?.profile || {}
  profileForm.username = user?.username || ''
  profileForm.email = user?.email || ''
  profileForm.full_name = profile.full_name || user?.full_name || ''
  profileForm.phone = profile.phone || ''
  profileForm.address = profile.address || ''
}

async function loadProfile() {
  loading.value = true
  clearMessages()
  try {
    const response = await simtaruApi.auth.myProfile()
    const user = unwrap(response)
    fillForm(user)
    auth.user = user
    const storage = localStorage.getItem('simtaru_access_token') ? localStorage : sessionStorage
    storage.setItem('simtaru_user', JSON.stringify(user))
  } catch (err) {
    error.value = apiMessage(err, 'Gagal memuat profil akun.')
    if (auth.user) fillForm(auth.user)
  } finally { loading.value = false }
}

async function saveProfile() {
  savingProfile.value = true
  clearMessages()
  try {
    const response = await simtaruApi.auth.updateMyProfile({ ...profileForm })
    const user = unwrap(response)
    auth.user = user
    fillForm(user)
    const storage = localStorage.getItem('simtaru_access_token') ? localStorage : sessionStorage
    storage.setItem('simtaru_user', JSON.stringify(user))
    success.value = 'Data profil berhasil diperbarui.'
  } catch (err) { error.value = apiMessage(err, 'Profil gagal diperbarui.') }
  finally { savingProfile.value = false }
}

async function savePassword() {
  savingPassword.value = true
  clearMessages()
  try {
    await simtaruApi.auth.updateMyPassword({ ...passwordForm })
    passwordForm.current_password = ''
    passwordForm.password = ''
    passwordForm.password_confirmation = ''
    success.value = 'Password berhasil diganti. Sesi Anda tetap aktif.'
  } catch (err) { error.value = apiMessage(err, 'Password gagal diperbarui.') }
  finally { savingPassword.value = false }
}

onMounted(loadProfile)
</script>

<template>
  <main class="account-page">
    <section class="account-hero">
      <div class="account-hero__inner">
        <span class="account-eyebrow">PENGATURAN AKUN</span>
        <h1>Profil <em>Saya</em></h1>
        <p>Kelola informasi pribadi dan keamanan akun SIMTARU Anda.</p>
      </div>
    </section>

    <section class="account-content">
      <aside class="account-summary">
        <div class="account-avatar">{{ initials }}</div>
        <h2>{{ displayName }}</h2>
        <p>{{ profileForm.email || auth.user?.email }}</p>
        <span class="account-role"><ShieldCheck :size="13"/> {{ roleLabel }}</span>
        <div class="account-summary__note">Informasi akun hanya dapat dilihat dan diubah oleh pemilik akun yang sedang masuk.</div>
      </aside>

      <div class="account-panel">
        <div class="account-tabs">
          <button :class="{ active: activeTab === 'profile' }" @click="activeTab = 'profile'; clearMessages()"><UserRound :size="16"/> Informasi Profil</button>
          <button :class="{ active: activeTab === 'password' }" @click="activeTab = 'password'; clearMessages()"><LockKeyhole :size="16"/> Keamanan</button>
        </div>

        <div v-if="success" class="account-alert account-alert--success"><CheckCircle2 :size="17"/> {{ success }}</div>
        <div v-if="error" class="account-alert account-alert--error"><AlertCircle :size="17"/> {{ error }}</div>

        <form v-if="activeTab === 'profile'" class="account-form" @submit.prevent="saveProfile">
          <div class="account-section-heading"><div><h3>Informasi pribadi</h3><p>Perbarui identitas dan informasi kontak Anda.</p></div><span v-if="loading" class="account-loading"><RefreshCw :size="15"/> Memuat</span></div>
          <div class="account-fields">
            <label><span><AtSign :size="14"/> Username</span><input v-model.trim="profileForm.username" required minlength="3" maxlength="50" autocomplete="username" placeholder="username" /></label>
            <label><span><Mail :size="14"/> Email</span><input v-model.trim="profileForm.email" type="email" required maxlength="150" autocomplete="email" placeholder="nama@email.com" /></label>
            <label class="field-full"><span><UserRound :size="14"/> Nama lengkap</span><input v-model.trim="profileForm.full_name" required maxlength="150" autocomplete="name" placeholder="Nama lengkap Anda" /></label>
            <label><span><Phone :size="14"/> Nomor telepon</span><input v-model.trim="profileForm.phone" maxlength="30" autocomplete="tel" placeholder="08xxxxxxxxxx" /></label>
            <label class="field-full"><span><MapPin :size="14"/> Alamat</span><textarea v-model.trim="profileForm.address" rows="3" maxlength="2000" autocomplete="street-address" placeholder="Alamat domisili"></textarea></label>
          </div>
          <div class="account-form-footer"><p>Username dan email harus unik di SIMTARU.</p><button type="submit" :disabled="savingProfile || loading"><Save :size="16"/> {{ savingProfile ? 'Menyimpan...' : 'Simpan Perubahan' }}</button></div>
        </form>

        <form v-else class="account-form" @submit.prevent="savePassword">
          <div class="account-section-heading"><div><h3>Ubah password</h3><p>Gunakan password saat ini untuk memverifikasi perubahan keamanan.</p></div></div>
          <div class="account-fields account-fields--password">
            <label class="field-full"><span><LockKeyhole :size="14"/> Password saat ini</span><input v-model="passwordForm.current_password" type="password" required autocomplete="current-password" placeholder="Masukkan password saat ini" /></label>
            <label><span><LockKeyhole :size="14"/> Password baru</span><input v-model="passwordForm.password" type="password" required minlength="8" autocomplete="new-password" placeholder="Minimal 8 karakter" /></label>
            <label><span><LockKeyhole :size="14"/> Konfirmasi password baru</span><input v-model="passwordForm.password_confirmation" type="password" required minlength="8" autocomplete="new-password" placeholder="Ulangi password baru" /></label>
          </div>
          <div class="account-security-note"><ShieldCheck :size="18"/><p>Password baru minimal 8 karakter dan harus sama dengan kolom konfirmasi. Password saat ini tidak akan ditampilkan atau disimpan di profil.</p></div>
          <div class="account-form-footer"><p>Jika lupa password saat ini, gunakan proses pemulihan akun.</p><button type="submit" :disabled="savingPassword"><LockKeyhole :size="16"/> {{ savingPassword ? 'Memperbarui...' : 'Ganti Password' }}</button></div>
        </form>
      </div>
    </section>
  </main>
</template>

<style scoped>
.account-page{min-height:75vh;background:#f4f7fc;color:#1b3557}.account-hero{padding:66px 24px 72px;background:linear-gradient(115deg,#10294e,var(--color-primary) 65%,#244d83);color:#fff}.account-hero__inner{max-width:1160px;margin:auto}.account-eyebrow{font-size:10px;font-weight:900;letter-spacing:2px;color:var(--color-accent)}.account-hero h1{margin:12px 0 8px;font-size:clamp(34px,5vw,48px);font-weight:900;letter-spacing:-1.5px}.account-hero h1 em{color:var(--color-accent);font-style:normal}.account-hero p{margin:0;color:#d2deed;font-size:13px}.account-content{display:grid;grid-template-columns:280px minmax(0,1fr);gap:22px;max-width:1160px;margin:-30px auto 70px;padding:0 24px;position:relative}.account-summary,.account-panel{border:1px solid #e5ebf3;border-radius:17px;background:#fff;box-shadow:0 15px 40px rgba(20,48,85,.06)}.account-summary{align-self:start;padding:28px 22px;text-align:center}.account-avatar{display:grid;place-items:center;width:76px;height:76px;margin:0 auto 15px;border:4px solid #edf2f9;border-radius:50%;background:linear-gradient(135deg,var(--color-primary),var(--color-primary-light));color:var(--color-accent);font-size:23px;font-weight:900}.account-summary h2{margin:0;color:#1b3557;font-size:18px;font-weight:900}.account-summary>p{margin:6px 0 13px;color:#8291a5;font-size:11px;overflow-wrap:anywhere}.account-role{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:30px;background:#edf3fa;color:#315b86;font-size:10px;font-weight:800;text-transform:capitalize}.account-summary__note{margin-top:22px;padding-top:17px;border-top:1px solid #edf1f5;color:#91a0b2;font-size:10px;line-height:1.7}.account-panel{overflow:hidden}.account-tabs{display:flex;gap:4px;padding:15px 20px;border-bottom:1px solid #edf1f5;background:#fbfcfe}.account-tabs button{display:inline-flex;align-items:center;gap:8px;padding:11px 14px;border:0;border-radius:9px;background:transparent;color:#7d8da2;font-size:11px;font-weight:800;cursor:pointer}.account-tabs button.active{background:#eaf0f8;color:var(--color-primary)}.account-form{padding:25px}.account-section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:22px}.account-section-heading h3{margin:0;color:#1b3557;font-size:18px;font-weight:900}.account-section-heading p{margin:6px 0 0;color:#8795a8;font-size:11px}.account-loading{display:flex;align-items:center;gap:6px;color:#8191a6;font-size:10px}.account-fields{display:grid;grid-template-columns:1fr 1fr;gap:17px}.account-fields label{display:flex;flex-direction:column;gap:8px}.account-fields label>span{display:flex;align-items:center;gap:7px;color:#526a87;font-size:11px;font-weight:800}.account-fields input,.account-fields textarea{width:100%;box-sizing:border-box;border:1px solid #dfe7f0;border-radius:9px;padding:12px 13px;outline:none;background:#fff;color:#243f62;font:inherit;font-size:12px;transition:border-color .2s,box-shadow .2s}.account-fields input:focus,.account-fields textarea:focus{border-color:#6385b0;box-shadow:0 0 0 3px rgba(49,91,134,.09)}.account-fields textarea{resize:vertical}.field-full{grid-column:1/-1}.account-form-footer{display:flex;justify-content:space-between;align-items:center;gap:15px;margin-top:27px;padding-top:20px;border-top:1px solid #edf1f5}.account-form-footer p{margin:0;color:#8a99ab;font-size:10px;line-height:1.6}.account-form-footer button{display:inline-flex;align-items:center;justify-content:center;gap:8px;flex-shrink:0;padding:12px 17px;border:0;border-radius:9px;background:var(--color-primary);color:#fff;font-size:11px;font-weight:800;cursor:pointer}.account-form-footer button:disabled{opacity:.55;cursor:not-allowed}.account-alert{display:flex;align-items:center;gap:9px;margin:18px 24px 0;padding:12px 14px;border-radius:9px;font-size:11px;line-height:1.5}.account-alert--success{background:#edf8f1;color:#237346}.account-alert--error{background:#fff0ef;color:#b33b34}.account-security-note{display:flex;gap:12px;margin-top:22px;padding:14px;border-radius:10px;background:#f0f5fb;color:#527297}.account-security-note svg{flex-shrink:0}.account-security-note p{margin:0;font-size:10px;line-height:1.7}.account-fields--password{max-width:760px}@media(max-width:760px){.account-content{grid-template-columns:1fr;margin-top:-25px}.account-summary{display:grid;grid-template-columns:60px 1fr;column-gap:14px;text-align:left;align-items:center;padding:18px}.account-avatar{grid-row:span 3;width:58px;height:58px;margin:0;font-size:18px}.account-summary h2{align-self:end;font-size:15px}.account-summary>p{margin:2px 0}.account-role{justify-self:start}.account-summary__note{grid-column:1/-1;margin-top:13px;padding-top:12px}.account-form{padding:20px}.account-form-footer{align-items:stretch;flex-direction:column}.account-form-footer button{width:100%}}@media(max-width:520px){.account-fields{grid-template-columns:1fr}.field-full{grid-column:auto}.account-tabs{padding:12px}.account-tabs button{flex:1;justify-content:center;padding:10px 7px;font-size:10px}.account-section-heading h3{font-size:16px}}
</style>
