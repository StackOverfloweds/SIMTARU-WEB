<script setup>
import { computed, ref } from 'vue'
import { Search, BookOpen, LayoutDashboard, Database, Newspaper, FileText, Tags, MessageSquareWarning, MapPinned, Map, Users, ShieldCheck, ClipboardList, ScrollText, Settings, AlertCircle, CheckCircle2, ArrowRight, Images, Palette, ClipboardCheck, ChevronDown, Layers3 } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()
const query = ref('')
const selectedGroup = ref('Semua')
const groups = computed(() => ['Semua', ...new Set(filteredGuides.value.map(item => item.group))])
const guides = [
  { group:'Konten & layanan', title:'Dashboard', path:'/admin/dashboard', icon:LayoutDashboard, state:'Tersedia', purpose:'Melihat ringkasan dan pemantauan aktivitas SIMTARU.', steps:['Buka Dashboard dari menu samping Admin.','Tinjau ringkasan, indikator, dan aktivitas yang ditampilkan.','Gunakan menu modul terkait untuk menindaklanjuti data.'], note:'Angka dan panel mengikuti data yang disediakan masing-masing modul.' },
  { group:'Peta & tata ruang', title:'Data Spasial', path:'/admin/data-spasial', icon:Database, state:'Terhubung API', purpose:'Mengimpor dataset geospasial sebagai sumber layer dan informasi peta.', steps:['Pilih menu Data Spasial lalu tekan Tambah Dataset.','Isi Nama Dataset. Kode Dataset bersifat opsional.','Pilih file ZIP yang berisi satu direktori FileGDB sesuai ketentuan pada form.','Simpan dan tunggu proses impor dari backend selesai.','Gunakan pencarian dan filter status untuk menemukan dataset.'], note:'Halaman saat ini menyediakan impor ZIP FileGDB dan daftar dataset. Pastikan file sudah benar dan ukuran sesuai batas yang tertera pada form.' },
  { group:'Konten & layanan', title:'Berita (News)', path:'/admin/berita', icon:Newspaper, state:'Terhubung API', purpose:'Menyusun, mengirim untuk review, menerbitkan, dan mengarsipkan informasi publik SIMTARU.', steps:['Pilih News lalu klik Buat Berita.','Isi Judul Berita, pilih Kategori, dan isi konten berita. Slug dapat dikosongkan agar dibuat otomatis oleh backend.','Pilih thumbnail JPG, PNG, atau WEBP bila diperlukan. Ukuran maksimal 5 MB. Saat mengedit, gambar baru akan mengganti thumbnail lama setelah disimpan.','Simpan berita. Berita baru dibuat dalam status Draft.','Untuk mengajukan, gunakan tombol kirim/review pada kartu berita. Admin reviewer dapat menyetujui atau meminta revisi.','Berita yang disetujui dapat diterbitkan. Berita terbit dapat diarsipkan oleh admin.'], note:'Status yang digunakan backend antara lain draft, in_review, revision, published, dan archived. Hanya berita published yang aktif ditampilkan sesuai pengaturan backend.' },
  { group:'Konten & layanan', title:'Dokumen', path:'/admin/dokumen', icon:FileText, state:'Terhubung API', purpose:'Mengelola arsip dokumen tata ruang dan menentukan apakah dokumen dapat diakses publik atau bersifat internal.', steps:['Buka Document lalu klik Tambah Dokumen.','Isi Nama Dokumen dan pilih Kategori Dokumen.','Tentukan Visibilitas: public atau private.','Tentukan status dokumen sesuai pilihan yang tersedia.','Tambahkan deskripsi dan pilih file dokumen bila tersedia.','Simpan, lalu gunakan pencarian, detail, edit, atau hapus sesuai hak akses.'], note:'Jenis file dan batas ukuran mengikuti keterangan pada form. Dokumen private tidak dimaksudkan untuk ditampilkan sebagai dokumen publik.' },
  { group:'Konten & layanan', title:'Kategori', path:'/admin/kategori', icon:Tags, state:'Terhubung API', purpose:'Menyusun klasifikasi agar berita dan dokumen lebih mudah dikelompokkan.', steps:['Buka Category dan klik Tambah Kategori.','Pilih Jenis Kategori: news atau documents.','Isi Nama Kategori. Slug dapat diisi sendiri atau mengikuti mekanisme backend.','Tambahkan deskripsi bila diperlukan, lalu simpan.','Gunakan filter tab News atau Document untuk melihat kelompok kategori.'], note:'Kategori berita dan dokumen dikelola melalui endpoint yang berbeda. Pastikan jenis kategori sesuai dengan konten yang akan menggunakan kategori tersebut.' },
  { group:'Konten & layanan', title:'Pengaduan Masyarakat', path:'/admin/pengaduan', icon:MessageSquareWarning, state:'Terhubung API', purpose:'Memeriksa laporan yang dikirim masyarakat dan mengelola visibilitas laporan.', steps:['Komentar publik dikirim tanpa login dan langsung tampil setelah lolos complaint_word_filter.','Aduan Tata Ruang dikirim tanpa login dengan kategori, deskripsi, lokasi/koordinat, dan lampiran opsional.','Simpan nomor referensi dan kode pelacakan yang diberikan setelah pengiriman aduan.','Admin membuka Detail untuk memeriksa lokasi, lampiran, dan riwayat aduan.','Admin memperbarui status tindak lanjut: Diajukan, Terverifikasi, Diproses, Selesai, atau Ditolak.','Gunakan Sembunyikan/Pulihkan untuk mengatur visibilitas komentar atau aduan.'], note:'Kode pelacakan hanya ditampilkan saat pengiriman berhasil. Masyarakat perlu menyimpan nomor referensi dan kode tersebut untuk memeriksa status tanpa akun. Catatan internal petugas tidak ditampilkan pada halaman pelacakan publik.' },
  { group:'Peta & tata ruang', title:'Peta & Layer', path:'/admin/layers', icon:Layers3, state:'Peta terhubung API', purpose:'Menampilkan peta interaktif, mengelola visibilitas dan style layer, mencari objek berdasarkan nama atau atribut, mengidentifikasi objek, serta mengukur jarak dan luas.', steps:['Buka Peta & Layer. Dataset, layer aktif, dan layer yang diizinkan untuk publik dimuat dari backend.','Gunakan panel Layer untuk mengaktifkan atau menonaktifkan layer.','Gunakan kolom Cari objek / atribut untuk mencari fitur pada layer yang tersedia, lalu pilih hasil untuk memusatkan peta ke objek.','Klik objek pada peta untuk melihat seluruh atribut yang dikirim backend pada panel Identifikasi.','Gunakan alat Ukur Jarak atau Ukur Luas pada sisi kanan peta. Klik titik-titik pada peta dan klik dua kali untuk menyelesaikan pengukuran.','Gunakan Reset Peta, Muat Ulang, atau Layar Penuh sesuai kebutuhan.','Pada halaman administrasi layer, ubah metadata, visibilitas, dan konfigurasi style. Perubahan disimpan melalui API backend.'], note:'Pencarian fitur menggunakan filter atribut dari API. Pengukuran jarak dan luas dihitung sementara pada sisi peta dan tidak disimpan sebagai fitur GIS.' },
  { group:'Peta & tata ruang', title:'RTRW', path:'/admin/rtrw', icon:Map, state:'Terhubung API', purpose:'Mengelola komponen Rencana Tata Ruang Wilayah dan menghubungkannya dengan dataset serta layer geospasial.', steps:['Buka menu RTRW. Daftar komponen dimuat dari endpoint backend berdasarkan jenis rencana RTRW.','Gunakan tab Struktur Ruang, Pola Ruang, dan Kawasan Strategis untuk memfilter klasifikasi.','Klik Tambah Data, isi nama, kode, klasifikasi, wilayah, bulan dan tahun mulai hingga akhir periode rencana, status, dan sumber.','Pilih dataset dan layer geospasial bila komponen memiliki data peta yang sudah diimpor.','Simpan untuk membuat data di database. Gunakan aksi lihat, ubah, atau hapus untuk mengelola data.','Gunakan Ekspor untuk mengunduh daftar yang sedang ditampilkan.'], note:'Metadata komponen disimpan pada tabel spatial_plans. Relasi dataset/layer mengacu ke data GIS yang sudah ada; file geospasial tidak diduplikasi.' },
  { group:'Peta & tata ruang', title:'RDTR', path:'/admin/rdtr', icon:MapPinned, state:'Terhubung API', purpose:'Mengelola wilayah perencanaan, blok, zona, subzona, dan ketentuan pemanfaatan ruang dengan referensi dataset/layer GIS.', steps:['Buka menu RDTR. Daftar data diambil dari backend berdasarkan jenis rencana RDTR.','Gunakan tab Wilayah Perencanaan, Zonasi, dan Ketentuan untuk memfilter data.','Klik Tambah Data, lalu isi nama, kode, klasifikasi, area, bulan dan tahun mulai hingga akhir periode rencana, status, dan sumber.','Hubungkan dataset serta layer geospasial yang relevan jika tersedia.','Simpan untuk menyimpan data ke database. Aksi lihat, ubah, dan hapus juga memproses data melalui API.','Gunakan Ekspor untuk mengunduh data yang sedang ditampilkan.'], note:'Metadata komponen tersimpan pada spatial_plans dan dapat merujuk ke spatial_datasets serta spatial_layers. Data spasial aslinya tetap dikelola melalui modul Data Spasial.' },
  { group:'Administrasi sistem', title:'Pengguna', path:'/admin/pengguna', icon:Users, state:'Terhubung API', purpose:'Mengelola akun pengguna, informasi profil, status akun, dan penetapan role sesuai izin.', steps:['Buka Pengguna (khusus Super Admin sesuai konfigurasi akses saat ini).','Gunakan pencarian untuk menemukan username, email, atau nama lengkap.','Untuk membuat akun, isi identitas dan kredensial yang diminta form.','Pilih role yang memang boleh diberikan oleh akun Anda.','Periksa kembali email, role, dan status sebelum menyimpan.'], note:'Aksi yang tampil bergantung permission akun. Jangan membagikan password kepada pengguna lain. Perubahan status akun dapat belum tersedia jika endpoint terkait belum disediakan.' },
  { group:'Administrasi sistem', title:'Role & Hak Akses', path:'/admin/hak-akses', icon:ShieldCheck, state:'Terhubung API', purpose:'Mengatur permission yang dimiliki masing-masing role.', steps:['Buka Role & Hak Akses (khusus Super Admin).','Pilih role yang ingin ditinjau.','Periksa kelompok permission berdasarkan modul.','Centang atau lepaskan permission sesuai kebutuhan tugas role.','Simpan perubahan dan tinjau kembali hasilnya.'], note:'Perubahan permission berdampak pada menu dan tindakan yang dapat dilakukan pengguna. Berikan akses minimum yang diperlukan dan jangan mengubah role super-admin tanpa prosedur internal.' },
  { group:'Administrasi sistem', title:'Audit Log', path:'/admin/audit-log', icon:ScrollText, state:'Terhubung API', purpose:'Menelusuri catatan aktivitas pengguna dan log integrasi sistem.', steps:['Buka Audit Log (khusus Super Admin sesuai konfigurasi akses saat ini).','Pilih jenis log: aktivitas atau integrasi.','Gunakan pencarian untuk menemukan pengguna, aksi, modul, endpoint, atau status.','Periksa waktu, aktor, target, respons, dan pesan kesalahan.','Gunakan ekspor untuk mengunduh data log yang dimuat.'], note:'Audit log bersifat penelusuran. Gunakan informasi ini untuk pemeriksaan dan tindak lanjut, bukan untuk mengubah data transaksi.' },
  ,{ group:'Konten & layanan', title:'Galeri Foto & Video', path:'/admin/galeri', icon:Images, state:'Terhubung API', purpose:'Mengelola kategori, koleksi foto, video, dan status publikasi dokumentasi.', steps:['Buka menu Galeri Foto & Video.','Buat kategori sesuai jenis kegiatan atau dokumentasi.','Pilih jenis Foto atau Video, kategori, judul, tanggal, dan deskripsi.','Unggah satu atau beberapa foto, atau satu video MP4/WebM/MOV.','Atur status Draft, Published, atau Archived. Hanya media Published dalam kategori aktif yang muncul untuk publik.','Gunakan edit untuk memperbarui metadata/status dan hapus untuk menghapus media.'], note:'Foto dibatasi 20 MB dan video 200 MB. Foto JPG/PNG/WebP dioptimasi menjadi WebP dan thumbnail dibuat otomatis jika PHP GD dengan dukungan WebP tersedia. Thumbnail video dapat diunggah manual.' }
  ,{ group:'Administrasi sistem', title:'Tampilan & Profil Instansi', path:'/admin/tampilan-situs', icon:Palette, state:'Terhubung API', purpose:'Mengubah preset warna sistem, visi-misi, dan susunan organisasi yang tampil pada portal publik.', steps:['Pilih satu dari lima preset tema warna.','Isi visi instansi dan daftar misi, lalu simpan.','Tambahkan anggota organisasi, nama, jabatan, atasan langsung, dan urutan.','Unggah foto anggota organisasi bila tersedia.','Simpan struktur organisasi. Hierarki ditampilkan mengikuti hubungan atasan langsung.'], note:'Perubahan tema berlaku pada tampilan publik dan admin setelah pengaturan tersimpan. Gunakan data resmi yang telah disetujui instansi.' }
  ,{ group:'Konten & layanan', title:'Pengajuan Izin Usaha SHP', path:'/admin/pengajuan-izin', icon:ClipboardCheck, state:'Terhubung API', purpose:'Memeriksa pengajuan izin usaha yang dilengkapi data spasial SHP dari pengguna terautentikasi.', steps:['Buka Pengajuan Izin Usaha.','Cari nomor referensi, nama usaha, atau pemohon dan gunakan filter status.','Buka Periksa untuk melihat data usaha, jawaban, dan koordinat X/Y.','Unduh arsip ZIP untuk memeriksa data SHP.','Ubah status menjadi Dalam pemeriksaan, Disetujui, atau Ditolak.','Tambahkan catatan petugas dan simpan hasil pemeriksaan.'], note:'Pengajuan hanya menerima SHP. Pastikan layer batas Kabupaten Kutai Barat sudah diimpor dan dipilih pada menu Tampilan & Profil Instansi. Validasi koordinat menggunakan polygon terpilih dan menolak titik di luar batas.' }

]
const superAdminOnlyGuides = ['Pengguna', 'Role & Hak Akses', 'Audit Log']
const filteredGuides = computed(() => guides.filter(item => {
  const roleAllowed = auth.isSuperAdmin || !superAdminOnlyGuides.includes(item.title)
  const matchesGroup = selectedGroup.value === 'Semua' || item.group === selectedGroup.value
  const needle = query.value.trim().toLowerCase()
  const haystack = [item.title, item.purpose, item.group, item.state, ...item.steps, item.note].join(' ').toLowerCase()
  return roleAllowed && matchesGroup && (!needle || haystack.includes(needle))
}))
function openModule(path) { router.push(path) }
</script>

<template>
  <section class="guide-page">
    <header class="guide-hero">
      <div class="guide-hero-icon"><BookOpen :size="25"/></div>
      <div><span>PUSAT BANTUAN ADMINISTRATOR</span><h2>Panduan Pengelolaan SIMTARU</h2><p>Pahami tujuan setiap modul, langkah pengisian, alur kerja, dan batasan fitur yang tersedia.</p></div>
    </header>
    <div class="guide-toolbar">
      <label class="guide-search"><Search :size="17"/><input v-model="query" placeholder="Cari panduan, fitur, atau langkah pengisian..."/></label>
      <div class="guide-filters"><button v-for="group in groups" :key="group" :class="{active:selectedGroup===group}" @click="selectedGroup=group">{{ group }}</button></div>
    </div>
    <div class="guide-summary"><BookOpen :size="16"/> <span>Menampilkan <strong>{{ filteredGuides.length }}</strong> panduan fitur. Buka bagian untuk membaca tutorial.</span></div>
    <div class="guide-list">
      <details v-for="item in filteredGuides" :key="item.title" class="guide-item">
        <summary>
          <span class="guide-item-icon"><component :is="item.icon" :size="18"/></span>
          <span class="guide-item-title"><strong>{{ item.title }}</strong><small>{{ item.purpose }}</small></span>
          <span class="guide-state" :class="item.state.includes('Menunggu') || item.state.includes('Simulasi') || item.state.includes('verifikasi') ? 'muted' : 'ready'">{{ item.state }}</span>
          <ChevronDown :size="17" class="guide-chevron"/>
        </summary>
        <div class="guide-detail">
          <div class="guide-purpose"><strong>Tujuan fitur</strong><p>{{ item.purpose }}</p></div>
          <div class="guide-steps"><strong>Tutorial penggunaan</strong><ol><li v-for="step in item.steps" :key="step">{{ step }}</li></ol></div>
          <div class="guide-note"><AlertCircle :size="16"/><p>{{ item.note }}</p></div>
          <button class="guide-open" type="button" @click="openModule(item.path)">Buka halaman {{ item.title }} <ArrowRight :size="15"/></button>
        </div>
      </details>
      <div v-if="!filteredGuides.length" class="guide-empty">Panduan tidak ditemukan. Coba kata kunci atau kelompok lain.</div>
    </div>
    <footer class="guide-footer"><CheckCircle2 :size="17"/><p>Panduan ini mengikuti kemampuan frontend dan kontrak backend yang tersedia pada versi saat ini. Bagian yang berstatus simulasi atau menunggu endpoint belum boleh dianggap sebagai proses produksi yang sudah aktif.</p></footer>
  </section>
</template>

<style scoped>
.guide-page{display:grid;gap:17px;color:#34445e}
.guide-hero{display:flex;align-items:center;gap:16px;padding:22px 24px;border:1px solid #e3ebf4;border-radius:14px;background:linear-gradient(115deg,#f8fbff,#eef4fb)}
.guide-hero-icon{display:grid;place-items:center;width:52px;height:52px;flex:none;border-radius:14px;background:#e0eaf6;color:#315b91}
.guide-hero span{color:#a18a36;font-size:8px;font-weight:900;letter-spacing:1.3px}
.guide-hero h2{margin:5px 0;color:#19365f;font-size:19px;font-weight:900}
.guide-hero p{margin:0;color:#8492a6;font-size:10px;line-height:1.6}
.guide-toolbar{display:grid;gap:11px}
.guide-search{display:flex;align-items:center;gap:9px;padding:11px 13px;border:1px solid #e4eaf2;border-radius:9px;background:#fff;color:#91a0b3}
.guide-search input{width:100%;border:0;outline:0;color:#34445e;font:inherit;font-size:10px}
.guide-filters{display:flex;gap:7px;flex-wrap:wrap}
.guide-filters button{padding:8px 11px;border:1px solid #e4eaf2;border-radius:20px;background:#fff;color:#77869b;font-size:9px;font-weight:800;cursor:pointer}
.guide-filters button.active{border-color:#c3d3e5;background:#edf3fa;color:#315b91}
.guide-summary{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:8px;background:#f7f9fc;color:#8291a5;font-size:9px}
.guide-summary strong{color:#315b91}
.guide-list{display:grid;gap:9px}
.guide-item{overflow:hidden;border:1px solid #e7edf4;border-radius:10px;background:#fff}
.guide-item summary{display:flex;align-items:center;gap:12px;padding:13px;cursor:pointer;list-style:none}
.guide-item summary::-webkit-details-marker{display:none}
.guide-item-icon{display:grid;place-items:center;width:37px;height:37px;flex:none;border-radius:9px;background:#eef3fa;color:#456d9b}
.guide-item-title{display:grid;min-width:0;flex:1;gap:4px}
.guide-item-title strong{color:#344965;font-size:10px}
.guide-item-title small{overflow:hidden;color:#8c9aab;font-size:8px;line-height:1.5;text-overflow:ellipsis}
.guide-state{padding:5px 8px;border-radius:20px;font-size:8px;font-weight:850;white-space:nowrap}
.guide-state.ready{background:#eaf7f0;color:#39845e}
.guide-state.muted{background:#f1f3f6;color:#7f8c9d}
.guide-chevron{flex:none;color:#98a5b5;transition:transform .18s}
.guide-item[open] .guide-chevron{transform:rotate(180deg)}
.guide-detail{display:grid;gap:13px;padding:0 16px 16px 62px}
.guide-purpose strong,.guide-steps>strong{color:#405775;font-size:9px}
.guide-purpose p{margin:5px 0 0;color:#78899e;font-size:9px;line-height:1.7}
.guide-steps ol{display:grid;gap:7px;margin:8px 0 0;padding-left:17px;color:#687b94;font-size:9px;line-height:1.65}
.guide-steps li{padding-left:3px}
.guide-note{display:flex;align-items:flex-start;gap:8px;padding:10px;border-radius:8px;background:#fff8e9;color:#9b7b37}
.guide-note svg{flex:none;margin-top:1px}
.guide-note p{margin:0;color:#8d7749;font-size:8px;line-height:1.7}
.guide-open{display:inline-flex;align-items:center;gap:7px;justify-self:start;padding:8px 11px;border:1px solid #dce6f1;border-radius:7px;background:#fff;color:#315b91;font-size:9px;font-weight:850;cursor:pointer}
.guide-open:hover{background:#f2f6fb}
.guide-empty{padding:35px;text-align:center;color:#95a2b2;font-size:10px}
.guide-footer{display:flex;align-items:flex-start;gap:9px;padding:12px;border:1px solid #e3ecf4;border-radius:9px;background:#f7fafc;color:#68819d}
.guide-footer svg{flex:none}
.guide-footer p{margin:0;color:#7e8fa3;font-size:9px;line-height:1.7}
@media(max-width:650px){.guide-hero{align-items:flex-start;padding:17px}.guide-hero-icon{width:42px;height:42px}.guide-hero h2{font-size:16px}.guide-item summary{gap:8px;padding:10px}.guide-item-title small{display:none}.guide-state{font-size:7px;padding:4px 6px}.guide-detail{padding:0 12px 13px}.guide-item-icon{width:32px;height:32px}}
</style>
