<script setup>
import { onMounted, ref } from 'vue'
import { Layers3, MapPin, Mail } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap } from '@/services/api'

const logoUrl = ref('')

async function loadBranding() {
  try {
    const content = unwrap(await simtaruApi.siteContent.publicIndex()) || {}
    logoUrl.value = content['branding.logo']?.url || ''
  } catch {
    logoUrl.value = ''
  }
}

onMounted(loadBranding)
</script>

<template>
  <footer id="kontak" class="public-footer">
    <div class="page-container public-footer__main">
      <div>
        <div class="public-footer__brand">
          <span class="public-footer__brand-mark">
            <img
              v-if="logoUrl"
              :src="logoUrl"
              alt="Logo SIMTARU"
              class="public-footer__brand-logo"
              @error="logoUrl = ''"
            />
            <Layers3 v-else :size="22" />
          </span>
          <strong>SIMTARU</strong>
        </div>
        <p class="public-footer__intro">
          Sistem Informasi Tata Ruang Kabupaten Kutai Barat. Portal informasi untuk mendukung
          keterbukaan data dan layanan tata ruang daerah.
        </p>
      </div>

      <div>
        <h4>NAVIGASI</h4>
        <RouterLink to="/#profil">Tentang SIMTARU</RouterLink>
        <RouterLink to="/#wilayah">Informasi Wilayah</RouterLink>
        <RouterLink to="/webgis">WebGIS Tata Ruang</RouterLink>
        <RouterLink to="/dokumen">Dokumen Tata Ruang</RouterLink>
      </div>

      <div>
        <h4>LAYANAN</h4>
        <RouterLink to="/berita">Berita & Informasi</RouterLink>
        <RouterLink to="/pengaduan">Pengaduan Masyarakat</RouterLink>
        <RouterLink to="/login">Login Pengelola</RouterLink>
      </div>

      <div>
        <h4>PEMERINTAH DAERAH</h4>
        <p>
          <MapPin :size="14" />
          Kabupaten Kutai Barat, Kalimantan Timur
        </p>
        <p>
          <Mail :size="14" />
          cikadpuprkubar@gmail.com
        </p>
      </div>
    </div>

    <div class="page-container public-footer__bottom">
      <span>© {{ new Date().getFullYear() }} SIMTARU Kabupaten Kutai Barat</span>
      <span>Sistem Informasi Tata Ruang · Portal Publik</span>
    </div>
  </footer>
</template>

<style scoped>
.public-footer__brand-logo {
  width: 100%;
  height: 100%;
  padding: 5px;
  border-radius: inherit;
  object-fit: contain;
}
</style>
