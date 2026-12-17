import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

// Konfigurasi khusus uji integrasi komponen (tidak memengaruhi build aplikasi).
export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'jsdom', include: ['tests/webgis/**/*.integration.test.js'], restoreMocks: true },
})
