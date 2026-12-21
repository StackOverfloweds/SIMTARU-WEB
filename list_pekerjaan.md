# List Pekerjaan — Navbar Production & Hero Image Backend

Dokumen ini adalah single source of truth untuk audit dan perbaikan navbar production serta migrasi hero image ke backend. Diperbarui: 2026-12-21.

## 1. Branch dan commit yang diperiksa

- Repo: `StackOverfloweds/SIMTARU-WEB` (frontend), branch kerja `2-on-dev`, alur merge `2-on-dev` → `1-staging` → `main`.
- `main` saat audit ini: `a8658e0` (merge PR #47), sudah ter-deploy otomatis via `.github/workflows/deploy.yml` ke VPS (`https://simtarukubar.my.id/`).
- Commit terkait navbar, urut kronologis:
  - `047f3c9` update: css for public UI
  - `b87f840` update: fix css public resolution (ubah breakpoint 1180px→940px, memperbaiki nav yang overflow/hamburger di lebar menengah)
  - `61028a3` fix: navbar White bug
  - `fbdf57f` fix: force compositor layer on public navbar to prevent stale paint over animated hero (percobaan `translateZ(0)` — **tidak menyelesaikan masalah**, sudah digantikan oleh commit berikut)
  - `bed43a1` update: change style navbar (desain ulang: transparan ikut tema saat di atas, solid warna tema saat scroll, pakai `color-mix()`)
  - `9bb2f79` fix: navbar stady white (root-cause fix: inline script sinkron di `index.html` + cache `localStorage` tema, menghilangkan race condition async theme loading)
  - `a48afe8` delete: public image (menghapus 4 file hero statis dari `public/` sesuai keputusan arsitektur baru — **mengekspos** bahwa kode masih fallback ke file-file ini)
- Backend: `StackOverfloweds/SIMTARU-API` — tidak di-clone di sesi ini, diperiksa hanya lewat endpoint publik (read-only, lihat §5).

## 2. Akar masalah navbar (sudah diperbaiki)

Navbar production tampil putih solid padahal masih di posisi scroll paling atas (seharusnya transparan menimpa hero). Investigasi membuktikan, berurutan:

1. **Bukan masalah deploy** — commit yang membawa fix sempat belum ter-merge ke `main` (hanya di `2-on-dev`), sehingga deploy otomatis (trigger `push: main`) belum jalan. Setelah di-merge, deploy terbukti sukses dan CSS/JS yang live MD5-identik dengan hasil build lokal dari commit yang sama.
2. **Bukan masalah cache/CDN** — tidak ada reverse-proxy cache di depan origin; `curl` langsung ke origin selalu mengembalikan versi ter-fresh sesuai commit yang di-deploy.
3. **Bukan CSS cascade/specificity** — `.public-nav` adalah satu-satunya rule yang match, tidak ada rule lain (termasuk dari `PublicNavbar.vue`'s scoped style) yang override dengan specificity lebih tinggi.
4. **Root cause sebenarnya**: warna tema (`--color-primary`, `--color-primary-dark`, `--color-accent`, dst — dikonfigurasi lewat Admin Panel/site-content API) di-apply **secara asynchronous** oleh `src/App.vue` di dalam `onMounted() → loadPublicTheme()`, yaitu **setelah** render pertama (first paint) terjadi. Dibuktikan lewat screen recording: begitu halaman discroll ke bawah, tile render baru muncul BENAR (warna tema solid); begitu discroll balik ke posisi paling atas, tile LAMA (dari sebelum tema ter-apply) muncul lagi — bukti nyata Chromium gagal me-raster ulang tile fixed-header paling atas saat variabel CSS berubah di belakang layar (`root.style.setProperty(...)`), sementara tile-tile yang baru pertama kali di-raster setelah tema siap selalu benar.
5. Production rentan terhadap race ini karena latensi jaringan (fetch tema + gambar hero besar) jauh lebih tinggi dari localhost, memperlebar jendela waktu sebelum tema ter-apply.

## 3. Kenapa bug ini HANYA terjadi di production, tidak di local

- Di local (`localhost:5173`), fetch tema ke backend dan load gambar hero nyaris instan (API lokal + aset kecil/cached), sehingga tema sudah ter-apply sebelum browser sempat merender frame pertama yang akan di-cache sebagai tile.
- Di production, permintaan tema melewati jaringan publik (domain berbeda, `api.simtarukubar.my.id`) dan hero mem-load foto resolusi tinggi secara bersamaan — jendela waktu antara "render pertama" dan "tema selesai di-apply" jauh lebih lebar, sehingga race condition di compositor browser (khususnya pada kombinasi GPU hybrid Intel+NVIDIA/Wayland yang diuji) jauh lebih mudah terpicu secara konsisten.
- Ini murni timing/compositing issue pada BROWSER, bukan perbedaan source code, config Nginx, atau permission — seluruhnya sudah diverifikasi identik lewat `curl` dan perbandingan MD5 build lokal vs live.

## 4. File yang diubah (sesi ini)

| File | Perubahan |
|---|---|
| `index.html` | Tambah inline `<script>` sinkron di `<head>` yang membaca cache `localStorage` (`simtaru-theme-cache`) dan apply CSS vars tema **sebelum** first paint, menghilangkan race condition di atas. |
| `src/App.vue` | `applyTheme()` sekarang menulis `{ theme, palette }` hasil resolve ke `localStorage` setiap kali berhasil, agar load berikutnya bisa dipakai oleh inline script di `index.html`. |
| `src/assets/styles/tokens.css` | Perbaiki custom property yang sebelumnya circular/self-referencing (`--color-primary: var(--color-primary)` dst — CSS invalid) jadi default value valid (match tema "samudra" bawaan). |
| `src/assets/styles/public.css` | `.public-nav` didesain ulang: transparan mengikuti `color-mix(in srgb, var(--color-primary-dark) 18%, transparent)`, solid `var(--color-primary-dark)` saat `--scrolled`/`--open`, teks putih konsisten di kedua state. Menghapus `backdrop-filter`/`translateZ(0)` eksperimen yang terbukti tidak relevan. |
| `src/pages/PublicLanding.vue` | **(baru, sesi ini)** Hapus `fallbackHeroSlides` yang mereferensikan 4 file statis di `public/` yang sudah dihapus (`a48afe8`). Hero collage sekarang 100% backend-driven: kosong (tanpa foto, hero tetap tampil dengan gradient `.landing-hero__shade`) jika API gagal/kosong/semua gambar gagal preload — tidak ada lagi broken image maupun fallback statis. |

Belum di-commit — menunggu review kamu sebelum push/PR (sesuai batasan: tidak deploy langsung ke production).

## 5. Endpoint backend yang digunakan

- `GET /api/v1/public/hero-slides` — dipakai `PublicLanding.vue` via `simtaruApi.heroSlides.publicList()`. **Sudah benar**, tidak perlu endpoint baru. Response production (diverifikasi langsung, read-only):
  ```json
  { "success": true, "data": [ { "id":1, "title":"Golden Hero Campus", "image_url":"https://api.simtarukubar.my.id/storage/hero-slides/....png", ... }, ... 6 item aktif ... ] }
  ```
- `GET /api/v1/public/site-content` — dipakai untuk tema (`theme.active`/`theme.custom`) dan branding logo. Berfungsi normal, CORS sudah benar (`Access-Control-Allow-Origin: https://simtarukubar.my.id`).

## 6. TEMUAN BARU (belum teratasi — butuh akses backend/VPS, di luar scope repo frontend)

**Seluruh 6 file gambar hero-slides di production mengembalikan HTTP 404**, padahal API mengembalikan `image_url` yang valid:

```
https://api.simtarukubar.my.id/storage/hero-slides/NAJTa8fMAEW1QTSsyuAYh5Xa6AxBBlnrzxlZgl62.png  -> 404 (Laravel "Not Found" page)
... (5 file hero-slides lain, semua -> 404)
```

Sebagai pembanding, file branding logo di `/storage/branding/...png` **berhasil** diakses (200). Ini membuktikan symlink `public/storage` Laravel secara umum BERFUNGSI (bukan symlink hilang total) — masalahnya spesifik di folder `storage/app/public/hero-slides/`: kemungkinan besar **file fisiknya tidak ada di disk VPS** (baris database ter-restore dari backup, tapi file upload aslinya tidak ikut ter-restore/ter-copy ke server production).

**Dampak penting**: SELURUH foto hero "golden hour" yang terlihat benar di setiap screenshot/video sepanjang sesi debugging navbar (sebelum commit `a48afe8`) ternyata adalah file **fallback statis** dari `public/`, BUKAN gambar dari backend — kebetulan keduanya terlihat identik (nama file & tema foto sama) sehingga bug 404 backend ini tidak pernah disadari sampai sekarang. Setelah `a48afe8` menghapus file statis tersebut DAN setelah fix hero-image session ini di-deploy, hero collage di production akan tampil **kosong tanpa foto** (hanya gradient) sampai masalah file hilang ini diperbaiki di backend/VPS.

**Rekomendasi (butuh akses VPS backend, tidak bisa saya eksekusi dari repo frontend ini):**
1. Cek `storage/app/public/hero-slides/` di server backend (`/opt/simtaru/backend/storage/app/public/hero-slides/` menurut dokumentasi VPS) — pastikan 6 file dengan nama persis sesuai `image_path` di atas benar-benar ada.
2. Jika tidak ada: re-upload ulang 6 foto tersebut lewat Admin Panel (`Background Beranda` / `HeroSlideManagement`), atau restore file dari backup storage (terpisah dari backup database).
3. Setelah file tersedia, tidak perlu ubah kode apa pun — `resolveHeroImageUrl` dan preload-check di frontend sudah benar menangani ini.

## 7. Hasil build dan testing

- `npm run build` — **sukses**, tidak ada error, tidak ada warning baru selain peringatan ukuran chunk yang sudah ada sebelumnya (tidak terkait perubahan ini).
- Navbar: diverifikasi lewat `curl` (CSS live cocok persis dengan source), `getComputedStyle` di browser (benar), dan screen recording (state scrolled sudah benar sesuai tema; state top-of-page masih menunggu konfirmasi ulang setelah fix `9bb2f79` dengan metodologi test yang benar — reload di tab yang sama, bukan incognito baru setiap kali, supaya `localStorage` cache sempat terisi).
- Hero image: endpoint API, CORS, dan field mapping (`image_url`, `is_active`) sudah diverifikasi benar dari sisi frontend. **Belum bisa diklaim foto hero tampil di production** — menunggu file fisik di backend diperbaiki (§6), DAN menunggu perubahan `PublicLanding.vue` di atas di-push/deploy.
- Belum sempat diuji manual: tablet breakpoint, dropdown mobile menu, halaman WebGIS — tidak ada perubahan kode yang menyentuh area itu pada sesi ini, risiko regresi rendah, tapi belum ada screenshot pengujian eksplisit.

## 8. Hal yang masih belum terselesaikan

1. **Backend**: file fisik hero-slides hilang di server (§6) — di luar kendali repo frontend, butuh akses VPS/backend.
2. **Konfirmasi final navbar**: perlu screenshot ulang di production dengan metodologi reload-di-tab-yang-sama (bukan incognito baru tiap kali) untuk memastikan fix `9bb2f79` benar-benar menghilangkan bug di percobaan pertama maupun berikutnya.
3. Perubahan `PublicLanding.vue` (hapus fallback hero statis) **belum di-commit/push** — menunggu review kamu.
4. Observasi tambahan (bukan blocker): saat pengecekan, file statis lama (`Golden-Hour Circular Campus Masterplan.png`) masih sempat terdeteksi "200 OK" di production beberapa saat setelah dihapus dari git — mengindikasikan proses deploy di VPS (`deploy-frontend.sh`) mungkin tidak selalu membersihkan file lama di folder `dist` secara menyeluruh saat swap build baru. Tidak mendesak, tapi layak diperiksa oleh pengelola VPS agar tidak ada asset basi yang nyangkut di masa depan.
