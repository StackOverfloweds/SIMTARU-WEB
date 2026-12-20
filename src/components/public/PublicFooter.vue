<script setup>
import { onMounted, ref } from 'vue'
import { Layers3, MapPin, Mail, Instagram, Music2 } from 'lucide-vue-next'
import { simtaruApi } from '@/services/simtaru'
import { unwrap } from '@/services/api'

const logoUrl = ref('')
const socialContact = ref({ instagram: '', tiktok: '' })

async function loadBranding() {
  try {
    const content = unwrap(await simtaruApi.siteContent.publicIndex()) || {}
    logoUrl.value = content['branding.logo']?.url || ''
    socialContact.value = {
      instagram: content['contact.social']?.instagram || '',
      tiktok: content['contact.social']?.tiktok || '',
    }
  } catch {
    logoUrl.value = ''
    socialContact.value = { instagram: '', tiktok: '' }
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
        <RouterLink :to="{ name: 'public.home' }">Beranda</RouterLink>
        <RouterLink :to="{ name: 'public.profil' }">Profil Instansi</RouterLink>
        <RouterLink :to="{ name: 'public.webgis' }">WebGIS Tata Ruang</RouterLink>
        <RouterLink :to="{ name: 'public.publications' }">Publikasi</RouterLink>
        <RouterLink :to="{ name: 'public.dokumen' }">Dokumen Tata Ruang</RouterLink>
        <RouterLink :to="{ name: 'public.gallery' }">Galeri Foto</RouterLink>
        <RouterLink :to="{ name: 'public.service-guide' }">Panduan Layanan</RouterLink>
        <RouterLink :to="{ name: 'public.faq' }">FAQ</RouterLink>
      </div>

      <div>
        <h4>LAYANAN</h4>
        <RouterLink :to="{ name: 'public.permit-application' }">Layanan Pengajuan Izin Usaha</RouterLink>
        <RouterLink :to="{ name: 'public.pengaduan' }">Komentar & Pengaduan</RouterLink>
        <RouterLink :to="{ name: 'public.video' }">Video</RouterLink>
        <RouterLink :to="{ name: 'auth.login' }">Login Pengelola</RouterLink>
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
        <div v-if="socialContact.instagram || socialContact.tiktok" class="public-footer__social">
          <a
            v-if="socialContact.instagram"
            :href="socialContact.instagram"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram resmi SIMTARU"
          >
            <Instagram :size="15" />
            Instagram
          </a>
          <a
            v-if="socialContact.tiktok"
            :href="socialContact.tiktok"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="TikTok resmi SIMTARU"
          >
            <Music2 :size="15" />
            TikTok
          </a>
        </div>
      </div>
    </div>

    <div class="page-container public-footer__bottom">
      <span>© {{ new Date().getFullYear() }} SIMTARU Kabupaten Kutai Barat</span>
      <span>Sistem Informasi Tata Ruang · Portal Publik</span>
    </div>
  </footer>
</template>

<style scoped>
.public-footer__social {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 13px;
}

.public-footer__social a {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  padding: 7px 10px;
  color: inherit;
  font-size: 11px;
  text-decoration: none;
  transition: background 160ms ease, border-color 160ms ease;
}

.public-footer__social a:hover {
  border-color: var(--color-accent);
  background: rgba(255, 255, 255, 0.08);
}

.public-footer__brand-logo {
  width: 100%;
  height: 100%;
  padding: 5px;
  border-radius: inherit;
  object-fit: contain;
}
</style>
