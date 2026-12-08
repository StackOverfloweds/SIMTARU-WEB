import axios from 'axios'
import { useLoadingStore } from '@/stores/loading'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1',
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  if (!config.skipGlobalLoading) {
    useLoadingStore().startRequest()
    config._globalLoadingStarted = true
  }
  // Token JWT akan dipasang dari auth store ketika modul autentikasi dibuat.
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
  (error) => { releaseLoading(error.config); return Promise.reject(error) },
)

export default api
