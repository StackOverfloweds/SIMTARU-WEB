import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import api, { unwrap } from '@/services/api'

const TOKEN_KEY = 'simtaru_access_token'
const USER_KEY = 'simtaru_user'
const readStored = (key) => localStorage.getItem(key) ?? sessionStorage.getItem(key)

export const useAuthStore = defineStore('auth', () => {
  const token = ref(readStored(TOKEN_KEY) || '')
  const user = ref(JSON.parse(readStored(USER_KEY) || 'null'))
  const roles = ref([])
  const permissions = ref([])
  const initialized = ref(false)
  const isAuthenticated = computed(() => Boolean(token.value))
  const roleSlugs = computed(() => roles.value.map(role => typeof role === 'string' ? role : role.slug).filter(Boolean))
  const isSuperAdmin = computed(() => roleSlugs.value.includes('super-admin'))

  function setSession(accessToken, account, remember = true) {
    token.value = accessToken
    user.value = account
    const storage = remember ? localStorage : sessionStorage
    const otherStorage = remember ? sessionStorage : localStorage
    otherStorage.removeItem(TOKEN_KEY); otherStorage.removeItem(USER_KEY)
    storage.setItem(TOKEN_KEY, accessToken)
    storage.setItem(USER_KEY, JSON.stringify(account))
  }
  function clearSession() {
    token.value = ''; user.value = null; roles.value = []; permissions.value = []
    localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(USER_KEY)
  }
  function can(permission) { return isSuperAdmin.value || permissions.value.includes(permission) }
  function canAny(list = []) { return isSuperAdmin.value || list.some(permission => can(permission)) }
  function canAll(list = []) { return isSuperAdmin.value || list.every(permission => can(permission)) }
  function hasRole(slug) { return roleSlugs.value.includes(slug) }

  async function login(credentials) {
    const { remember = true, ...payload } = credentials
    const { data } = await api.post('/auth/login', payload, { skipAuthRedirect: true })
    const result = unwrap({ data })
    if (!result?.access_token) throw new Error('Token tidak ditemukan pada respons login backend.')
    setSession(result.access_token, result.user, remember)
    roles.value = result.user?.roles || []
    await loadIdentity()
    return result
  }
  async function loadIdentity() {
    if (!token.value) { initialized.value = true; return null }
    try {
      const [meResponse, permissionResponse] = await Promise.all([
        api.get('/auth/me', { skipAuthRedirect: true }),
        api.get('/auth/auth/permissions', { skipAuthRedirect: true }),
      ])
      const me = unwrap(meResponse)
      const access = unwrap(permissionResponse)
      user.value = me
      roles.value = access?.roles || me?.roles || []
      permissions.value = access?.permissions || [];
      (localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage).setItem(USER_KEY, JSON.stringify(me))
      return me
    } catch (error) {
      if (error.response?.status === 401) clearSession()
      throw error
    } finally { initialized.value = true }
  }
  async function ensureIdentity() {
    if (initialized.value) return
    if (!token.value) { initialized.value = true; return }
    await loadIdentity()
  }
  async function logout() {
    try { if (token.value) await api.post('/auth/logout', {}, { skipAuthRedirect: true }) }
    finally { clearSession(); initialized.value = true }
  }
  return { token, user, roles, permissions, initialized, isAuthenticated, roleSlugs, isSuperAdmin, can, canAny, canAll, hasRole, login, loadIdentity, ensureIdentity, logout, clearSession }
})
