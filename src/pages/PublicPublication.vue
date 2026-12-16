<script setup>
import { FileText, Images, Video, ArrowUpRight } from 'lucide-vue-next'
const links=[
 {title:'Dokumen Tata Ruang',description:'Temukan dan unduh dokumen perencanaan tata ruang yang telah dipublikasikan.',to:'/dokumen',icon:FileText,label:'Dokumen & Download'},
 {title:'Galeri Foto',description:'Lihat dokumentasi kegiatan dan informasi penataan ruang berdasarkan kategori.',to:'/galeri',icon:Images,label:'Koleksi Foto'},
 {title:'Video',description:'Saksikan koleksi video dokumentasi dan publikasi SIMTARU.',to:'/video',icon:Video,label:'Koleksi Video'},
]
</script>
<template>
<main class="publication-page"><section class="publication-hero"><span>PUBLIKASI RESMI</span><h1>Publikasi SIMTARU</h1><p>Akses dokumen tata ruang, dokumentasi foto, dan video informasi penataan ruang Kabupaten Kutai Barat.</p></section><section class="publication-wrap"><article v-for="item in links" :key="item.title"><component :is="item.icon"/><small>{{item.label}}</small><h2>{{item.title}}</h2><p>{{item.description}}</p><RouterLink :to="item.to">Buka publikasi <ArrowUpRight :size="16"/></RouterLink></article></section></main>
</template>
<style scoped>
.publication-page{min-height:70vh;background:#f4f7fb;color:#233b59}.publication-hero{padding:80px max(calc((100% - 1100px)/2),24px) 65px;background:linear-gradient(120deg,var(--color-primary-dark),var(--color-primary));color:#fff}.publication-hero span{font-size:10px;letter-spacing:2px;color:var(--color-accent);font-weight:900}.publication-hero h1{font-size:clamp(34px,4vw,50px);margin:12px 0}.publication-hero p{max-width:640px;color:#dce7f2;line-height:1.7}.publication-wrap{width:min(100% - 40px,1100px);margin:36px auto 75px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.publication-wrap article{padding:24px;background:#fff;border:1px solid #e3eaf1;border-radius:14px}.publication-wrap article>svg{width:32px;height:32px;color:#416d9a;margin-bottom:18px}.publication-wrap small{display:block;font-size:9px;letter-spacing:1px;color:#9c873d;font-weight:900}.publication-wrap h2{font-size:18px;color:var(--color-primary);margin:8px 0}.publication-wrap p{font-size:12px;line-height:1.7;color:#78889b;min-height:60px}.publication-wrap a{display:inline-flex;align-items:center;gap:7px;color:#315f8c;font-size:11px;font-weight:800}@media(max-width:750px){.publication-wrap{grid-template-columns:1fr}}
</style>
