<script setup>
import { useRoute, RouterLink } from 'vue-router'
import { computed } from 'vue'
import { ArrowLeft, Construction, Layers3 } from 'lucide-vue-next'
const route = useRoute()
const title = computed(() => route.meta.title || 'Modul Administrasi')
const description = computed(() => route.meta.description || 'Modul pengelolaan SIMTARU.')
</script>
<template>
  <section class="admin-module-placeholder"><div class="admin-placeholder-icon"><Construction :size="27"/></div><span class="admin-placeholder-kicker">MODUL ADMINISTRASI SIMTARU</span><h2>{{ title }}</h2><p>{{ description }}</p><div class="admin-placeholder-status"><Layers3 :size="15"/> Tahap pengembangan berikutnya</div><RouterLink to="/admin/dashboard"><ArrowLeft :size="15"/> Kembali ke Dashboard</RouterLink></section>
</template>
