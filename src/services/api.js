import axios from 'axios'
import { useLoadingStore } from '@/stores/loading'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  if (!config.skipGlobalLoading) {
    useLoadingStore().startRequest()
    config._globalLoadingStarted = true
  }

  // Jangan kirim Content-Type: application/json untuk FormData.
  // Browser/Axios harus menentukan multipart/form-data beserta boundary
  // agar Laravel dapat membaca upload sebagai UploadedFile yang valid.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    if (typeof config.headers?.delete === 'function') {
      config.headers.delete('Content-Type')
    } else if (config.headers) {
      for (const header of Object.keys(config.headers)) {
        if (header.toLowerCase() === 'content-type') delete config.headers[header]
      }
    }
  }

  const token = localStorage.getItem('simtaru_access_token') || sessionStorage.getItem('simtaru_access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function releaseLoading(config) {
  if (config?._globalLoadingStarted) {
    useLoadingStore().finishRequest()
    config._globalLoadingStarted = false
  }
}

api.interceptors.response.use(
  (response) => { releaseLoading(response.config); return response },
  (error) => {
    releaseLoading(error.config)
    if (error.response?.status === 401 && !error.config?.skipAuthRedirect) {
      localStorage.removeItem('simtaru_access_token')
      localStorage.removeItem('simtaru_user')
      if (window.location.pathname.startsWith('/admin')) window.location.assign('/login?expired=1')
    }
    return Promise.reject(error)
  },
)

export function unwrap(response) { return response?.data?.data ?? response?.data }
export function apiMessage(error, fallback = 'Permintaan gagal diproses.') {
  return error?.response?.data?.message || error?.response?.data?.errors && Object.values(error.response.data.errors).flat().join(' ') || error?.message || fallback
}
export default api
