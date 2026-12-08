<script setup>
import { useRoute, RouterLink } from 'vue-router'
import { ArrowLeft, Layers3 } from 'lucide-vue-next'
import { computed } from 'vue'
const route = useRoute()
const titles = {'/webgis':'WebGIS','/dokumen':'Dokumen Tata Ruang','/berita':'Informasi & Berita','/pengaduan':'Layanan Pengaduan','/wilayah':'Informasi Wilayah','/profil':'Profil SIMTARU','/login':'Masuk ke SIMTARU'}
const title = computed(() => titles[route.path] || 'Halaman')
</script>
<template><section class="min-h-[70vh] grid place-items-center bg-page px-6 py-24 text-center"><div class="max-w-xl"><div class="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-brand text-gold"><Layers3 :size="30"/></div><p class="text-xs font-extrabold tracking-[.18em] text-amber-700">SIMTARU · KUTAI BARAT</p><h1 class="mt-4 text-4xl font-black text-brand">{{title}}</h1><p class="mt-4 text-sm leading-7 text-slate-500">Halaman ini akan dikembangkan pada tahap implementasi modul berikutnya.</p><RouterLink to="/" class="mt-8 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-bold text-white"><ArrowLeft :size="16"/> Kembali ke beranda</RouterLink></div></section></template>
