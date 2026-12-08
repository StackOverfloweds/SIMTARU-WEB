# SIMTARU Frontend

Frontend aplikasi **Sistem Informasi Tata Ruang (SIMTARU) Kabupaten
Kutai Barat**. Repository ini dikembangkan secara terpisah dari backend
`SIMTARU-API` dan berkomunikasi dengan backend melalui REST API.

> **Status:** Inisialisasi project / tahap persiapan Foundation & Design
> System.

## 1. Gambaran Umum

SIMTARU Frontend menyediakan antarmuka untuk pengguna publik dan
administrator/pengelola dalam mengakses informasi tata ruang, mengelola
data, serta menggunakan fitur WebGIS.

Pengembangan frontend mengacu pada prototype SVG yang telah disiapkan
dan dokumen Metode Pelaksanaan Pekerjaan Pengembangan Sistem Informasi
Tata Ruang Kabupaten Kutai Barat.

Prinsip pengembangan:

-   Memisahkan frontend dan backend ke repository berbeda.
-   Mengembangkan fitur secara modular dan bertahap.
-   Menjaga konsistensi design system pada seluruh halaman.
-   Mengintegrasikan seluruh data melalui REST API backend.
-   Mengutamakan responsivitas, aksesibilitas, keamanan, dan performa.
-   Menggunakan animasi dan micro-interactions secara terukur agar
    pengalaman pengguna terasa modern tanpa mengganggu penggunaan
    aplikasi.

## 2. Repository dan Arsitektur

Struktur workspace yang direkomendasikan:

``` text
project/
├── SIMTARU-API/          # Backend Laravel
└── SIMTARU-FRONTEND/     # Frontend Vue
```

Arsitektur komunikasi:

``` text
Browser
   |
   v
SIMTARU FRONTEND
Vue 3 + Vite
   |
   | HTTPS / REST API / JSON
   | JWT authentication
   v
SIMTARU BACKEND
Laravel 13
   |
   +------ PostgreSQL / PostGIS
   |
   +------ Redis
```

Frontend bertanggung jawab atas tampilan, navigasi, interaksi pengguna,
validasi sisi klien, pengelolaan state, dan komunikasi API. Backend
tetap menjadi sumber kebenaran untuk autentikasi, otorisasi, validasi
bisnis, dan penyimpanan data.

## 3. Teknologi

  Teknologi                 Kegunaan
  ------------------------- ------------------------------------
  JavaScript (ES Modules)   Bahasa pemrograman frontend
  Vue 3                     Framework antarmuka
  Vite                      Development server dan build tool
  Vue Router                Routing halaman
  Pinia                     State management
  Axios                     HTTP client untuk REST API
  Tailwind CSS 4            Utility-first styling
  Lucide Vue Next           Icon
  GSAP                      Animasi dan scroll interaction
  VueUse / VueUse Motion    Composables dan micro-interactions
  MapLibre GL JS            Peta interaktif / WebGIS

**Standar bahasa:** JavaScript, bukan TypeScript. File source dan
konfigurasi menggunakan `.js`, sedangkan komponen menggunakan `.vue`.

## 4. Fitur dan Modul

Rencana modul frontend:

  -----------------------------------------------------------------------
  Modul                               Ruang lingkup
  ----------------------------------- -----------------------------------
  Public Landing                      Beranda publik, informasi sistem,
                                      navigasi, dan konten utama

  Authentication                      Login, register (jika diaktifkan
                                      backend), logout, dan profil
                                      pengguna

  Dashboard                           Ringkasan informasi, statistik,
                                      grafik, dan aktivitas

  News                                Daftar, detail, dan pengelolaan
                                      berita

  Documents                           Dokumen tata ruang, kategori,
                                      unggah, dan versi dokumen

  Spatial Data                        Pengelolaan dataset dan data
                                      spasial

  WebGIS                              Peta, layer, legenda, pencarian,
                                      identifikasi, dan pengukuran

  Wilayah                             Informasi wilayah dan informasi
                                      geografis terkait

  Complaints                          Pengiriman aduan publik dan
                                      moderasi admin

  Settings                            Pengaturan aplikasi dan pengelolaan
                                      sesuai hak akses
  -----------------------------------------------------------------------

Implementasi setiap modul mengikuti endpoint dan kemampuan yang tersedia
pada backend. Fitur yang belum didukung API perlu ditandai sebagai
kebutuhan backend, bukan disimulasikan menggunakan data produksi palsu.

## 5. Design Direction

Desain mengacu pada prototype SVG SIMTARU yang disediakan.

### Identitas visual awal

  Token              Nilai       Penggunaan
  ------------------ ----------- -------------------------------------------
  Primary Navy       `#17366B`   Identitas utama, navbar, sidebar, heading
  Accent Gold        `#F7C928`   Aksen, tombol utama, highlight
  Light Background   `#F4F7FC`   Latar halaman
  White              `#FFFFFF`   Card dan surface

Nilai warna dapat disempurnakan saat tahap Design System setelah seluruh
SVG diperiksa dan token final ditetapkan.

### Prinsip UI/UX

-   Tampilan premium, profesional, bersih, dan konsisten.
-   Navigasi publik dan admin memiliki layout yang sesuai konteks.
-   Hierarki tipografi dan spacing konsisten.
-   Card, tabel, form, modal, dropdown, dan notifikasi menggunakan
    komponen bersama.
-   Responsif untuk desktop, tablet, dan perangkat mobile.
-   Kontras warna dan fokus keyboard diperhatikan.

### Motion dan interaksi

Rencana pengalaman interaksi meliputi:

-   Sticky navigation sesuai kebutuhan halaman.
-   Section reveal dan parallax secara selektif pada halaman publik.
-   Page transition yang ringan.
-   Skeleton loading untuk konten asynchronous.
-   Loading state untuk proses API dan initial app loading.
-   Hover, focus, active, dan pressed state pada elemen interaktif.
-   Modal, dropdown, toast, dan sidebar dengan transisi yang halus.
-   Animasi peta dan layer yang tidak mengganggu navigasi.

Animasi tidak boleh menghalangi aksesibilitas, menghambat input, atau
menurunkan performa. Pertimbangkan `prefers-reduced-motion`.

## 6. Persyaratan Pengembangan

Pastikan perangkat pengembangan telah memiliki:

-   Node.js versi LTS yang kompatibel dengan Vite.
-   npm.
-   Git.
-   Backend `SIMTARU-API` yang dapat dijalankan secara lokal untuk
    integrasi API.

Periksa instalasi:

``` bash
node --version
npm --version
git --version
```

## 7. Instalasi

Clone repository:

``` bash
git clone https://github.com/StackOverfloweds/SIMTARU-FRONTEND.git
cd SIMTARU-FRONTEND
```

Install dependency:

``` bash
npm install
```

Jalankan development server:

``` bash
npm run dev
```

Buka alamat yang ditampilkan Vite, secara default:

``` text
http://localhost:5173
```

## 8. Environment Variables

Buat file `.env.development` pada root project:

``` env
VITE_APP_NAME=SIMTARU
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
```

Untuk production, siapkan `.env.production` dengan URL API production
yang benar:

``` env
VITE_APP_NAME=SIMTARU
VITE_API_BASE_URL=https://your-api-domain.example/api/v1
```

Ganti URL contoh dengan domain deployment sebenarnya.

**Keamanan environment:**

-   Semua variabel dengan prefix `VITE_` dapat terekspos ke browser.
-   Jangan menyimpan JWT secret, database password, Redis password,
    private key, atau kredensial server di frontend.
-   Token autentikasi harus dikelola sesuai rancangan keamanan aplikasi.
-   Konfigurasi CORS harus disesuaikan pada backend.

## 9. Struktur Direktori

Struktur target yang digunakan:

``` text
SIMTARU-FRONTEND/
├── public/
│   ├── images/
│   ├── logos/
│   └── maps/
│
├── design-reference/
│   └── svg/
│
├── src/
│   ├── assets/
│   │   └── styles/
│   │       ├── main.css
│   │       ├── tokens.css
│   │       └── animations.css
│   │
│   ├── components/
│   │   ├── common/
│   │   ├── layout/
│   │   ├── navigation/
│   │   └── feedback/
│   │
│   ├── layouts/
│   │   ├── PublicLayout.vue
│   │   └── AdminLayout.vue
│   │
│   ├── modules/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── news/
│   │   ├── documents/
│   │   ├── spatial/
│   │   ├── gis/
│   │   ├── wilayah/
│   │   ├── complaints/
│   │   └── settings/
│   │
│   ├── router/
│   │   └── index.js
│   │
│   ├── stores/
│   ├── services/
│   ├── composables/
│   ├── utils/
│   ├── App.vue
│   └── main.js
│
├── .env.development
├── .env.production
├── .gitignore
├── index.html
├── package.json
└── vite.config.js
```

Struktur ini merupakan target arsitektur dan dapat berkembang mengikuti
kebutuhan implementasi.

### Tanggung jawab direktori

-   `components/`: komponen UI yang dapat digunakan ulang.
-   `layouts/`: kerangka layout publik dan admin.
-   `modules/`: halaman dan komponen berdasarkan fitur/domain.
-   `router/`: definisi route dan navigation guard.
-   `stores/`: state global menggunakan Pinia.
-   `services/`: konfigurasi Axios dan pemanggilan endpoint API.
-   `composables/`: reusable Composition API logic.
-   `utils/`: helper umum.
-   `assets/styles/`: design tokens, global styles, dan animasi.
-   `design-reference/`: referensi SVG, bukan aset runtime aplikasi.

## 10. Standar Pengembangan

### Vue component

Gunakan Vue 3 Composition API dengan `<script setup>`:

``` vue
<script setup>
import { ref } from 'vue'

const pageTitle = ref('SIMTARU')
</script>

<template>
  <h1>{{ pageTitle }}</h1>
</template>
```

### Penamaan

-   Component: `PascalCase.vue`, contoh `AppButton.vue`.
-   Composable: `camelCase.js` dengan prefix `use`, contoh `useAuth.js`.
-   Store: `camelCase.js`, contoh `auth.js`.
-   Service: `camelCase.js`, contoh `documentService.js`.
-   Utility: `camelCase.js`.
-   Route name: konsisten dan deskriptif.
-   CSS class: mengikuti konvensi yang disepakati pada Design System.

### Prinsip implementasi

1.  Hindari duplikasi komponen dan business logic.
2.  Pisahkan API service dari komponen tampilan.
3.  Gunakan Pinia untuk state lintas halaman.
4.  Gunakan props dan emits untuk komunikasi antar-komponen.
5.  Tangani loading, empty, success, dan error state.
6.  Jangan menaruh URL API berulang kali di komponen.
7.  Validasi sisi frontend tidak menggantikan validasi backend.
8.  Terapkan permission berdasarkan data/otorisasi backend, bukan hanya
    menyembunyikan tombol.

## 11. API Integration

Gunakan satu Axios instance terpusat, misalnya:

``` text
src/services/
├── api.js
├── authService.js
├── newsService.js
├── documentService.js
├── spatialService.js
└── complaintService.js
```

Contoh dasar `src/services/api.js`:

``` javascript
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
  timeout: 30000,
})

export default api
```

Penanganan token, refresh/session, dan response interceptor akan
ditentukan berdasarkan kontrak autentikasi aktual backend. Jangan
mengasumsikan refresh-token endpoint tersedia sebelum diverifikasi.

## 12. Scripts

Scripts standar dari template Vite dapat dijalankan dengan:

``` bash
npm run dev
npm run build
npm run preview
```

Jika linting dan testing ditambahkan, dokumentasikan command-nya di
bagian ini.

## 13. Git Workflow

Branch yang direkomendasikan:

``` text
main
staging
on-dev
on-feature-<FeatureName>
```

Alur kerja:

``` text
on-feature-<FeatureName>
          |
          v
        on-dev
          |
          v
        staging
          |
          v
         main
```

Contoh:

``` bash
git checkout on-dev
git checkout -b on-feature-foundation

# implementasi dan commit

git add .
git commit -m "feat: build initial design system"
```

Gunakan commit message yang jelas, misalnya:

-   `feat:` fitur baru.
-   `fix:` perbaikan bug.
-   `refactor:` perubahan struktur tanpa mengubah perilaku.
-   `style:` perubahan visual/formatting.
-   `chore:` konfigurasi dan pekerjaan pemeliharaan.
-   `docs:` dokumentasi.

## 14. Roadmap Pengembangan

  Tahap   Pekerjaan
  ------- ------------------------------------------------------------
  1       Project setup dan Design System
  2       Public Landing Page dan navbar
  3       Authentication dan route protection
  4       Admin layout, sidebar, dan dashboard
  5       News management
  6       Document management
  7       Spatial data management
  8       Complaint dan moderation
  9       WebGIS dan layer management
  10      Integrasi menyeluruh, testing, responsive, dan performance

Setiap tahap perlu ditinjau terhadap prototype SVG, kontrak API backend,
dan kebutuhan pengguna sebelum dilanjutkan.

## 15. Catatan

-   Repository frontend ini berdiri sendiri dari `SIMTARU-API`.
-   Backend Laravel merupakan sumber data dan business logic utama.
-   Prototype SVG digunakan sebagai acuan visual.
-   Data dashboard harus berasal dari API atau sumber data yang
    terverifikasi.
-   URL, endpoint, permission, dan payload harus mengikuti implementasi
    backend aktual.
-   Dokumentasi ini akan diperbarui seiring perkembangan fitur.

------------------------------------------------------------------------

**SIMTARU --- Sistem Informasi Tata Ruang Kabupaten Kutai Barat**
