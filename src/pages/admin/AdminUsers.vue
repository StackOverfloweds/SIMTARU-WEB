<script setup>
import { computed, onMounted, ref } from 'vue'
import { Search, Plus, RefreshCw, Users, ShieldCheck, Pencil, Trash2, X, Save, AlertCircle, CheckCircle2 } from 'lucide-vue-next'
import { simtaruApi } from '../../services/simtaru'
import { unwrap, apiMessage } from '../../services/api'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const users = ref([])
const assignableRoles = ref([])
const query = ref('')
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const modal = ref('')
const selectedUser = ref(null)
const selectedRoleIds = ref([])
const form = ref({ username: '', email: '', password: '', password_confirmation: '', full_name: '', phone: '', address: '', role_ids: [], is_active: true })
const canCreate = computed(() => auth.can('users.create'))
const canAssignRoles = computed(() => auth.can('users.roles.manage'))
const filteredUsers = computed(() => users.value.filter(user => `${user.username} ${user.email} ${user.profile?.full_name || ''}`.toLowerCase().includes(query.value.toLowerCase())))

async function loadUsers() {
  loading.value = true; error.value = ''; notice.value = ''
  try {
    const requests = [simtaruApi.users.list({ search: query.value, per_page: 100 })]
    if (canAssignRoles.value) requests.push(simtaruApi.roles.list({ per_page: 100 }))
    const [usersResponse, rolesResponse] = await Promise.all(requests)
    const payload = unwrap(usersResponse)
    const userRows = Array.isArray(payload) ? payload : (Array.isArray(payload?.data) ? payload.data : [])
    users.value = userRows.filter(user => user && typeof user === 'object' && user.id != null)
      .map(user => ({ ...user, roles: Array.isArray(user.roles) ? user.roles.filter(role => role && role.id != null) : [] }))
    const rolePayload = rolesResponse ? unwrap(rolesResponse) : []
    const roleRows = Array.isArray(rolePayload) ? rolePayload : (Array.isArray(rolePayload?.data) ? rolePayload.data : [])
    assignableRoles.value = roleRows.filter(role => role && typeof role === 'object' && role.id != null)
  } catch (err) { error.value = apiMessage(err, 'Data pengguna gagal dimuat.') }
  finally { loading.value = false }
}
function openCreate() {
  form.value = { username: '', email: '', password: '', password_confirmation: '', full_name: '', phone: '', address: '', role_ids: [], is_active: true }
  modal.value = 'create'
}

function openEdit(user) {
  selectedUser.value = user
  form.value = { username: user.username || '', email: user.email || '', password: '', password_confirmation: '', full_name: user.profile?.full_name || '', phone: user.profile?.phone || '', address: user.profile?.address || '', is_active: !!user.is_active }
  modal.value = 'edit'
}
async function updateUser() {
  if (!selectedUser.value) return
  saving.value = true; error.value = ''; notice.value = ''
  try {
    const payload = { username: form.value.username, email: form.value.email, is_active: form.value.is_active, profile: { full_name: form.value.full_name, phone: form.value.phone, address: form.value.address } }
    if (form.value.password) { payload.password = form.value.password; payload.password_confirmation = form.value.password_confirmation }
    if (selectedUser.value?.id == null) throw new Error('ID pengguna tidak ditemukan. Muat ulang daftar pengguna lalu coba kembali.')
    await simtaruApi.users.update(selectedUser.value.id, payload)
    modal.value = ''; notice.value = 'Data pengguna berhasil diperbarui.'; await loadUsers()
  } catch (err) { error.value = apiMessage(err, 'Data pengguna gagal diperbarui.') }
  finally { saving.value = false }
}
function openRoles(user) {
  selectedUser.value = user
  selectedRoleIds.value = (Array.isArray(user?.roles) ? user.roles : []).filter(role => role && role.id != null).map(role => role.id).filter(id => assignableRoles.value.some(role => role?.id === id))
  modal.value = 'roles'
}
function toggleRole(id, checked) {
  if (checked && !selectedRoleIds.value.includes(id)) selectedRoleIds.value.push(id)
  if (!checked) selectedRoleIds.value = selectedRoleIds.value.filter(item => item !== id)
}
async function saveUser() {
  if (canAssignRoles.value && !form.value.role_ids.length) { error.value = 'Pilih minimal satu role untuk pengguna baru.'; return }
  saving.value = true; error.value = ''; notice.value = ''
  try {
    const payload = { username: form.value.username, email: form.value.email, password: form.value.password, password_confirmation: form.value.password_confirmation, role_ids: form.value.role_ids, profile: { full_name: form.value.full_name, phone: form.value.phone, address: form.value.address } }
    await simtaruApi.users.create(payload)
    modal.value = ''; notice.value = 'Pengguna berhasil dibuat.'; await loadUsers()
  } catch (err) { error.value = apiMessage(err, 'Pengguna gagal dibuat.') }
  finally { saving.value = false }
}
async function saveRoles() {
  if (!selectedUser.value) return
  saving.value = true; error.value = ''; notice.value = ''
  try {
    if (selectedUser.value?.id == null) throw new Error('ID pengguna tidak ditemukan. Muat ulang daftar pengguna lalu coba kembali.')
    await simtaruApi.users.syncRoles(selectedUser.value.id, selectedRoleIds.value)
    modal.value = ''; notice.value = 'Role pengguna berhasil diperbarui.'; await loadUsers()
  } catch (err) { error.value = apiMessage(err, 'Role pengguna gagal diperbarui.') }
  finally { saving.value = false }
}
async function removeUser(user) {
  if (!window.confirm(`Hapus akun ${user.username}? Tindakan ini tidak dapat dibatalkan.`)) return
  error.value = ''; notice.value = ''
  try { if (user?.id == null) throw new Error('ID pengguna tidak ditemukan.'); await simtaruApi.users.remove(user.id); notice.value = 'Pengguna berhasil dihapus.'; await loadUsers() }
  catch (err) { error.value = apiMessage(err, 'Pengguna gagal dihapus.') }
}
onMounted(loadUsers)
</script>

<template>
  <section class="users-page">
    <div class="users-summary"><div><Users/><span>Total pengguna terdaftar</span><b>{{ users.length }}</b></div><div><ShieldCheck/><span>Role yang dapat ditetapkan</span><b>{{ assignableRoles.length }}</b></div></div>
    <div v-if="error" class="users-alert users-alert--error"><AlertCircle :size="16"/>{{ error }}</div>
    <div v-if="notice" class="users-alert users-alert--success"><CheckCircle2 :size="16"/>{{ notice }}</div>
    <div class="users-toolbar"><label><Search :size="16"/><input v-model="query" placeholder="Cari username, nama, atau email..." @keyup.enter="loadUsers"></label><div><button class="users-light" @click="loadUsers" :disabled="loading"><RefreshCw :size="14"/> Muat ulang</button><button v-if="canCreate" class="users-primary" @click="openCreate"><Plus :size="15"/> Tambah pengguna</button></div></div>
    <div class="users-table"><table><thead><tr><th>PENGGUNA</th><th>EMAIL</th><th>ROLE</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody><tr v-for="user in filteredUsers" :key="user.id"><td><b>{{ user.profile?.full_name || user.username }}</b><small>@{{ user.username }}</small></td><td>{{ user.email }}</td><td><span v-for="role in user.roles || []" :key="role.id" class="users-role">{{ role.name }}</span></td><td><span class="users-status" :class="user.is_active ? 'is-active' : 'is-inactive'">{{ user.is_active ? 'Aktif' : 'Nonaktif' }}</span></td><td><div class="users-actions"><button v-if="auth.can('users.update')" title="Ubah pengguna" @click="openEdit(user)"><Pencil :size="15"/></button><button v-if="canAssignRoles" title="Atur role" @click="openRoles(user)"><ShieldCheck :size="15"/></button><button v-if="auth.can('users.delete')" title="Hapus pengguna" @click="removeUser(user)"><Trash2 :size="15"/></button></div></td></tr><tr v-if="!loading && !filteredUsers.length"><td colspan="5" class="users-empty">{{ query ? 'Tidak ada pengguna yang cocok.' : 'Belum ada data pengguna.' }}</td></tr><tr v-if="loading"><td colspan="5" class="users-empty">Memuat data pengguna...</td></tr></tbody></table></div>
    <p class="users-note">Pengaturan role hanya menampilkan role yang boleh ditetapkan oleh akun aktif. Backend tetap mencegah admin menetapkan role super-admin.</p>

    <div v-if="modal" class="users-overlay" @click.self="modal = ''"><form v-if="modal === 'create'" class="users-modal" @submit.prevent="saveUser"><header><div><b>Tambah pengguna</b><small>Buat akun pengelola SIMTARU.</small></div><button type="button" @click="modal = ''"><X :size="18"/></button></header><div class="users-form-grid"><label>Nama lengkap<input v-model="form.full_name" required/></label><label>Username<input v-model="form.username" required/></label><label>Email<input v-model="form.email" type="email" required/></label><label>Nomor telepon<input v-model="form.phone"/></label><label>Password<input v-model="form.password" type="password" minlength="10" required/></label><label>Konfirmasi password<input v-model="form.password_confirmation" type="password" minlength="10" required/></label></div><label class="users-full">Alamat<textarea v-model="form.address" rows="2"/></label><div v-if="canAssignRoles" class="users-role-select"><b>Role awal</b><label v-for="role in assignableRoles" :key="role.id"><input v-model="form.role_ids" type="checkbox" :value="role.id"/> {{ role.name }}</label></div><footer><button type="button" class="users-light" @click="modal = ''">Batal</button><button class="users-primary" :disabled="saving"><Save :size="14"/> {{ saving ? 'Menyimpan...' : 'Simpan pengguna' }}</button></footer></form>
      <form v-else-if="modal === 'edit'" class="users-modal" @submit.prevent="updateUser"><header><div><b>Ubah pengguna</b><small>{{ selectedUser?.username }}</small></div><button type="button" @click="modal = ''"><X :size="18"/></button></header><div class="users-form-grid"><label>Nama lengkap<input v-model="form.full_name"/></label><label>Username<input v-model="form.username" required/></label><label>Email<input v-model="form.email" type="email" required/></label><label>Nomor telepon<input v-model="form.phone"/></label><label>Password baru (opsional)<input v-model="form.password" type="password" minlength="10"/></label><label>Konfirmasi password<input v-model="form.password_confirmation" type="password" minlength="10"/></label></div><label class="users-full">Alamat<textarea v-model="form.address" rows="2"/></label><label class="users-full"><input v-model="form.is_active" type="checkbox"/> Akun aktif</label><footer><button type="button" class="users-light" @click="modal = ''">Batal</button><button class="users-primary" :disabled="saving"><Save :size="14"/> {{ saving ? 'Menyimpan...' : 'Simpan perubahan' }}</button></footer></form>
      <form v-else class="users-modal" @submit.prevent="saveRoles"><header><div><b>Atur role pengguna</b><small>{{ selectedUser?.username }}</small></div><button type="button" @click="modal = ''"><X :size="18"/></button></header><div class="users-role-select"><label v-for="role in assignableRoles" :key="role.id"><input type="checkbox" :checked="selectedRoleIds.includes(role.id)" @change="toggleRole(role.id, $event.target.checked)"/> {{ role.name }} <small>({{ role.slug }})</small></label></div><footer><button type="button" class="users-light" @click="modal = ''">Batal</button><button class="users-primary" :disabled="saving"><Save :size="14"/> {{ saving ? 'Menyimpan...' : 'Simpan role' }}</button></footer></form></div>
  </section>
</template>

<style scoped>
.users-page{display:grid;gap:15px;color:#405773}.users-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.users-summary>div{display:grid;grid-template-columns:32px 1fr;align-items:center;gap:3px 10px;padding:14px;border:1px solid #e7ecf3;border-radius:10px;background:white}.users-summary svg{grid-row:span 2;color:#4e729a}.users-summary span{font-size:10px;color:#8797aa}.users-summary b{font-size:21px;color:#203e66}.users-alert{display:flex;align-items:center;gap:8px;padding:11px;border-radius:8px;font-size:10px}.users-alert--error{background:#fff1f0;color:#a43f36}.users-alert--success{background:#eef8f1;color:#367a52}.users-toolbar{display:flex;justify-content:space-between;gap:10px}.users-toolbar>label{display:flex;align-items:center;gap:8px;width:min(420px,100%);padding:10px 12px;border:1px solid #e3e9f1;border-radius:8px;background:white;color:#91a0b2}.users-toolbar input{width:100%;border:0;outline:0;font:inherit;font-size:10px}.users-toolbar>div,.users-actions{display:flex;gap:7px}.users-primary,.users-light{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 12px;border:1px solid #173e73;border-radius:7px;background:#173e73;color:white;font-size:10px;font-weight:800;cursor:pointer}.users-light{border-color:#e1e8f0;background:white;color:#526781}.users-primary:disabled{opacity:.5}.users-table{overflow:auto;border:1px solid #e7ecf3;border-radius:10px;background:white}.users-table table{width:100%;border-collapse:collapse;text-align:left;white-space:nowrap}.users-table th{padding:12px;background:#f8fafc;color:#8b99aa;font-size:8px}.users-table td{padding:13px 12px;border-top:1px solid #eff2f6;color:#73849a;font-size:10px}.users-table td b,.users-table td small{display:block}.users-table td b{color:#3a526f}.users-table td small{margin-top:4px;color:#9aa6b4}.users-role{display:inline-block;margin:2px;padding:4px 7px;border-radius:20px;background:#edf3fa;color:#46678e;font-size:8px}.users-status{padding:4px 8px;border-radius:20px;font-size:8px;font-weight:800}.is-active{background:#e8f6ee;color:#37845c}.is-inactive{background:#fff1f0;color:#a43f36}.users-actions button{border:0;background:none;color:#7890aa;cursor:pointer}.users-empty{text-align:center;padding:35px!important}.users-note{margin:0;color:#9aa6b4;font-size:9px}.users-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:18px;background:#10243b80}.users-modal{display:grid;gap:15px;width:min(620px,100%);max-height:90vh;overflow:auto;padding:20px;border-radius:12px;background:white}.users-modal header,.users-modal footer{display:flex;align-items:center;justify-content:space-between;gap:10px}.users-modal header b,.users-modal header small{display:block}.users-modal header b{color:#244366;font-size:14px}.users-modal header small{margin-top:4px;color:#8999ab;font-size:10px}.users-modal header button{border:0;background:none;color:#8190a2}.users-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.users-modal label{display:grid;gap:6px;color:#526982;font-size:9px;font-weight:800}.users-modal input:not([type=checkbox]),.users-modal textarea{width:100%;padding:10px;border:1px solid #e1e8f0;border-radius:7px;outline:none;color:#405773;font:inherit;font-size:10px}.users-full{display:grid;gap:6px}.users-role-select{display:grid;gap:9px;padding:12px;border:1px solid #e8edf4;border-radius:8px}.users-role-select>b{font-size:10px;color:#526982}.users-role-select label{display:flex;align-items:center;gap:8px;font-weight:500}.users-role-select small{color:#91a0b2}.users-modal footer{justify-content:flex-end}@media(max-width:650px){.users-toolbar{flex-direction:column}.users-toolbar>div{justify-content:flex-end}.users-form-grid,.users-summary{grid-template-columns:1fr}}
</style>
