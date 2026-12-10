<script setup>
import { computed, onMounted, ref } from 'vue'
import { ShieldCheck, Save, RotateCcw, RefreshCw, AlertCircle, CheckCircle2, LockKeyhole, Plus, Pencil, Trash2 } from 'lucide-vue-next'
import api, { unwrap, apiMessage } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const roles = ref([])
const permissionGroups = ref({})
const selectedRoleId = ref('')
const selectedPermissionIds = ref([])
const originalPermissionIds = ref([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const selectedRole = computed(() => roles.value.find(role => role.id === selectedRoleId.value))
const isSuperAdminRole = computed(() => selectedRole.value?.slug === 'super-admin')
const permissionCount = computed(() => Object.values(permissionGroups.value).flat().length)
const selectedCount = computed(() => selectedPermissionIds.value.length)
const dirty = computed(() => [...selectedPermissionIds.value].sort().join('|') !== [...originalPermissionIds.value].sort().join('|'))

function extractList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  return []
}
async function loadData() {
  loading.value = true; error.value = ''; notice.value = ''
  try {
    const [roleResponse, permissionResponse] = await Promise.all([api.get('/auth/roles'), api.get('/auth/permissions')])
    const rolePayload = unwrap(roleResponse)
    roles.value = extractList(rolePayload)
    permissionGroups.value = unwrap(permissionResponse) || {}
    if (!selectedRoleId.value && roles.value.length) selectedRoleId.value = roles.value[0].id
    syncSelectedRole()
  } catch (err) { error.value = apiMessage(err, 'Gagal memuat data role dan permission.') }
  finally { loading.value = false }
}
function syncSelectedRole() {
  const ids = (selectedRole.value?.permissions || []).map(permission => permission.id)
  selectedPermissionIds.value = [...ids]
  originalPermissionIds.value = [...ids]
}
function togglePermission(id, checked) {
  if (checked && !selectedPermissionIds.value.includes(id)) selectedPermissionIds.value.push(id)
  if (!checked) selectedPermissionIds.value = selectedPermissionIds.value.filter(item => item !== id)
}
function isChecked(id) { return selectedPermissionIds.value.includes(id) }
async function save() {
  if (!selectedRole.value || !dirty.value || isSuperAdminRole.value) return
  saving.value = true; error.value = ''; notice.value = ''
  try {
    const response = await api.put(`/auth/roles/${selectedRoleId.value}/permissions`, { permission_ids: selectedPermissionIds.value })
    const updated = unwrap(response)
    const index = roles.value.findIndex(role => role.id === selectedRoleId.value)
    if (index >= 0) roles.value[index] = updated
    syncSelectedRole()
    notice.value = 'Hak akses role berhasil diperbarui.'
  } catch (err) { error.value = apiMessage(err, 'Gagal menyimpan hak akses.') }
  finally { saving.value = false }
}
function resetChanges() { syncSelectedRole() }
async function createPermission() {
  const name = window.prompt('Nama permission:'); if (!name?.trim()) return
  const slug = window.prompt('Slug permission (contoh: documents.create):'); if (!slug?.trim()) return
  const module = window.prompt('Nama modul (contoh: documents):', slug.split(/[.-]/)[0]); if (!module?.trim()) return
  try { await api.post('/auth/permissions', { name: name.trim(), slug: slug.trim(), module: module.trim(), description: '' }); notice.value = 'Permission berhasil dibuat.'; await loadData() }
  catch (err) { error.value = apiMessage(err, 'Permission gagal dibuat.') }
}
async function editPermission(permission) {
  const name = window.prompt('Nama permission:', permission.name); if (name === null || !name.trim()) return
  const slug = window.prompt('Slug permission:', permission.slug); if (slug === null || !slug.trim()) return
  const module = window.prompt('Nama modul:', permission.module); if (module === null || !module.trim()) return
  try { await api.put(`/auth/permissions/${permission.id}`, { name: name.trim(), slug: slug.trim(), module: module.trim(), description: permission.description || '' }); notice.value = 'Permission berhasil diperbarui.'; await loadData() }
  catch (err) { error.value = apiMessage(err, 'Permission gagal diperbarui.') }
}
async function deletePermission(permission) {
  if (!window.confirm(`Hapus permission ${permission.slug}?`)) return
  try { await api.delete(`/auth/permissions/${permission.id}`); notice.value = 'Permission berhasil dihapus.'; await loadData() }
  catch (err) { error.value = apiMessage(err, 'Permission gagal dihapus.') }
}
async function createRole() {
  const name = window.prompt('Nama role baru:'); if (!name?.trim()) return
  const slug = window.prompt('Slug role (huruf kecil, angka, tanda - atau _):', name.toLowerCase().trim().replace(/\s+/g, '-')); if (!slug?.trim()) return
  try { await api.post('/auth/roles', { name: name.trim(), slug: slug.trim(), description: '' }); notice.value = 'Role berhasil dibuat.'; await loadData() }
  catch (err) { error.value = apiMessage(err, 'Role gagal dibuat.') }
}
async function editRole() {
  if (!selectedRole.value || selectedRole.value.slug === 'super-admin') return
  const name = window.prompt('Nama role:', selectedRole.value.name); if (name === null || !name.trim()) return
  const slug = window.prompt('Slug role:', selectedRole.value.slug); if (slug === null || !slug.trim()) return
  try { await api.put(`/auth/roles/${selectedRoleId.value}`, { name: name.trim(), slug: slug.trim(), description: selectedRole.value.description || '' }); notice.value = 'Role berhasil diperbarui.'; await loadData() }
  catch (err) { error.value = apiMessage(err, 'Role gagal diperbarui.') }
}
async function deleteRole() {
  if (!selectedRole.value || !window.confirm(`Hapus role ${selectedRole.value.name}?`)) return
  try { await api.delete(`/auth/roles/${selectedRoleId.value}`); selectedRoleId.value = ''; notice.value = 'Role berhasil dihapus.'; await loadData() }
  catch (err) { error.value = apiMessage(err, 'Role gagal dihapus.') }
}
onMounted(loadData)
</script>

<template>
  <section class="pm-page">
    <div class="pm-intro"><ShieldCheck/><div><b>Matriks Hak Akses dari Backend</b><p>Daftar role dan permission diambil langsung dari API SIMTARU. Perubahan disimpan ke database melalui endpoint otorisasi backend.</p></div><div class="pm-intro-actions"><button v-if="auth.can('permissions.create')" class="pm-reset" @click="createPermission"><Plus :size="14"/> Tambah permission</button></div></div>
    <div v-if="error" class="pm-alert pm-alert--error"><AlertCircle :size="17"/>{{ error }}</div>
    <div v-if="notice" class="pm-alert pm-alert--success"><CheckCircle2 :size="17"/>{{ notice }}</div>
    <div class="pm-toolbar">
      <label>Role yang dikelola
        <select v-model="selectedRoleId" :disabled="loading" @change="syncSelectedRole">
          <option v-for="role in roles" :key="role.id" :value="role.id">{{ role.name }} ({{ role.slug }})</option>
        </select>
      </label>
      <div class="pm-toolbar__actions">
        <button v-if="auth.can('roles.create')" class="pm-reset" @click="createRole"><Plus :size="14"/> Tambah role</button>
        <button v-if="auth.can('roles.update')" class="pm-reset" :disabled="!selectedRole || isSuperAdminRole" @click="editRole"><Pencil :size="14"/> Ubah role</button>
        <button v-if="auth.can('roles.delete')" class="pm-reset" :disabled="!selectedRole || ['super-admin','admin','operator','public'].includes(selectedRole.slug)" @click="deleteRole"><Trash2 :size="14"/> Hapus role</button>
        <span class="pm-counter">{{ selectedCount }} / {{ permissionCount }} izin aktif</span>
        <button class="pm-reset" :disabled="!dirty || saving" @click="resetChanges"><RotateCcw :size="14"/> Batalkan</button>
        <button class="pm-save" :disabled="!dirty || saving || isSuperAdminRole" @click="save"><Save :size="14"/> {{ saving ? 'Menyimpan...' : 'Simpan perubahan' }}</button>
        <button class="pm-refresh" :disabled="loading" title="Muat ulang" @click="loadData"><RefreshCw :size="15"/></button>
      </div>
    </div>
    <div v-if="isSuperAdminRole" class="pm-locked"><LockKeyhole :size="17"/><span>Super Admin memiliki seluruh permission secara otomatis dan tidak dapat dibatasi melalui matriks ini.</span></div>
    <div v-if="loading" class="pm-empty">Memuat role dan permission dari backend...</div>
    <div v-else-if="!roles.length" class="pm-empty">Tidak ada role yang dapat ditampilkan.</div>
    <template v-else>
      <section v-for="(permissions, moduleName) in permissionGroups" :key="moduleName" class="pm-module">
        <header><strong>{{ moduleName }}</strong><span>{{ permissions.length }} permission</span></header>
        <div class="pm-permission-grid">
          <label v-for="permission in permissions" :key="permission.id" class="pm-permission" :class="{ 'is-disabled': isSuperAdminRole }">
            <input type="checkbox" :checked="isChecked(permission.id)" :disabled="isSuperAdminRole" @change="togglePermission(permission.id, $event.target.checked)">
            <span><b>{{ permission.name }}</b><small>{{ permission.slug }}</small></span><span class="pm-item-actions"><button v-if="auth.can('permissions.update')" type="button" title="Ubah permission" @click.prevent="editPermission(permission)"><Pencil :size="13"/></button><button v-if="auth.can('permissions.delete')" type="button" title="Hapus permission" @click.prevent="deletePermission(permission)"><Trash2 :size="13"/></button></span>
          </label>
        </div>
      </section>
    </template>
    <p class="pm-foot">Hak akses pada tampilan ini hanya untuk administrasi. Backend tetap memvalidasi setiap request melalui middleware permission.</p>
  </section>
</template>

<style scoped>
.pm-page{display:grid;gap:14px;color:#405773}.pm-intro{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px;border:1px solid #dce8f4;border-radius:10px;background:#f5f9fd;color:#47709b}.pm-intro svg{flex:none}.pm-intro-actions{margin-left:auto}.pm-item-actions{display:flex;gap:5px;margin-left:auto}.pm-item-actions button{display:grid;place-items:center;padding:5px;border:1px solid #e4eaf1;border-radius:5px;background:#fff;color:#7890aa;cursor:pointer}.pm-intro b{font-size:11px;color:#315577}.pm-intro p{margin:5px 0 0;font-size:10px;line-height:1.6;color:#8293a7}.pm-alert{display:flex;align-items:center;gap:9px;padding:11px 13px;border-radius:8px;font-size:11px}.pm-alert--error{background:#fff1f0;color:#a43f36}.pm-alert--success{background:#eef8f1;color:#367a52}.pm-toolbar{display:flex;align-items:end;justify-content:space-between;gap:12px;padding:14px;border:1px solid #e7ecf3;border-radius:10px;background:#fff}.pm-toolbar label{display:grid;gap:6px;color:#8292a6;font-size:10px;font-weight:800}.pm-toolbar select{min-width:260px;max-width:100%;padding:10px;border:1px solid #e1e8f0;border-radius:7px;background:#fff;color:#405773;font:inherit}.pm-toolbar__actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.pm-counter{font-size:10px;color:#8292a6;margin-right:5px}.pm-reset,.pm-save,.pm-refresh{display:inline-flex;align-items:center;gap:7px;padding:10px 12px;border:1px solid #e1e8f0;border-radius:7px;background:#fff;color:#526781;font-size:10px;font-weight:800}.pm-save{border-color:#173e73;background:#173e73;color:white}.pm-reset:disabled,.pm-save:disabled,.pm-refresh:disabled{opacity:.45;cursor:not-allowed}.pm-locked{display:flex;align-items:center;gap:9px;padding:12px;border:1px solid #f1e3b5;border-radius:8px;background:#fffaf0;color:#8b6b20;font-size:10px}.pm-module{overflow:hidden;border:1px solid #e7ecf3;border-radius:10px;background:#fff}.pm-module>header{display:flex;justify-content:space-between;padding:12px 15px;background:#f8fafc;border-bottom:1px solid #edf1f5;text-transform:uppercase;letter-spacing:.08em;font-size:10px;color:#526781}.pm-module>header span{font-weight:500;color:#98a5b4;text-transform:none;letter-spacing:0}.pm-permission-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0}.pm-permission{display:flex;align-items:center;gap:10px;padding:12px 15px;border-bottom:1px solid #f0f3f6;cursor:pointer}.pm-permission input{width:15px;height:15px;accent-color:#244e7b;flex:none}.pm-permission span{display:grid;gap:4px;min-width:0}.pm-permission b{font-size:10px;color:#405875}.pm-permission small{font-size:9px;color:#98a5b4;overflow-wrap:anywhere}.pm-permission.is-disabled{opacity:.65;cursor:not-allowed}.pm-foot,.pm-empty{margin:0;padding:13px;color:#98a5b4;font-size:10px}.pm-empty{border:1px dashed #dce4ed;border-radius:9px;text-align:center}.pm-foot{padding:0}@media(max-width:700px){.pm-toolbar{align-items:stretch;flex-direction:column}.pm-toolbar select{min-width:0;width:100%}.pm-toolbar__actions{justify-content:flex-end}}
</style>
