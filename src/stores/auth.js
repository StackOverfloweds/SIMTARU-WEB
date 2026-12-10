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
  const normalizeRole = (role) => {
    const value = typeof role === 'string' ? role : (role?.slug || role?.name || '')
    return String(value).trim().toLowerCase().replace(/[_\s]+/g, '-')
  }
  const roleSlugs = computed(() => roles.value.map(normalizeRole).filter(Boolean))
  const isSuperAdmin = computed(() => roleSlugs.value.some(role => ['super-admin', 'superadmin'].includes(role)))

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
    const accessToken = result?.access_token || result?.token
    const account = result?.user || result?.account || null
    if (!accessToken) throw new Error('Token tidak ditemukan pada respons login backend.')

    setSession(accessToken, account, remember)
    roles.value = account?.roles || result?.roles || []
    permissions.value = result?.permissions || []

    // Login dianggap berhasil setelah token diterbitkan. Pengambilan profil dan
    // permission dilakukan setelahnya agar endpoint pendukung yang gagal tidak
    // membuat Super Admin kembali tertahan di halaman login.
    await loadIdentity()
    return result
  }
  async function loadIdentity() {
    if (!token.value) { initialized.value = true; return null }

    const [meResult, accessResult] = await Promise.allSettled([
      api.get('/auth/me', { skipAuthRedirect: true }),
      api.get('/auth/auth/permissions', { skipAuthRedirect: true }),
    ])

    if (meResult.status === 'rejected' && meResult.reason?.response?.status === 401) {
      clearSession()
      initialized.value = true
      throw meResult.reason
    }

    const me = meResult.status === 'fulfilled' ? unwrap(meResult.value) : null
    const access = accessResult.status === 'fulfilled' ? unwrap(accessResult.value) : null
    const identity = me?.user || me?.data?.user || me?.data || me
    const accessData = access?.data || access

    if (identity && typeof identity === 'object') user.value = identity
    roles.value = accessData?.roles || identity?.roles || roles.value || []
    permissions.value = accessData?.permissions || permissions.value || []

    const storage = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage
    if (user.value) storage.setItem(USER_KEY, JSON.stringify(user.value))
    initialized.value = true
    return user.value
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
