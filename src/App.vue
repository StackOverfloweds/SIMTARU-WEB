<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Layers3 } from 'lucide-vue-next'
import { useLoadingStore } from './stores/loading'
import AppGlobalLoader from './components/common/AppGlobalLoader.vue'
import PublicNavbar from './components/public/PublicNavbar.vue'
import PublicFooter from './components/public/PublicFooter.vue'

const route = useRoute()
const loadingStore = useLoadingStore()
const showSplash = ref(true)
const splashProgress = ref(0)
const showPublicChrome = computed(() => route.meta.layout === 'public')

onMounted(async () => {
  for (const stage of [{value:18,delay:120},{value:36,delay:180},{value:57,delay:220},{value:76,delay:220},{value:92,delay:180}]) {
    await new Promise(resolve => window.setTimeout(resolve, stage.delay))
    splashProgress.value = stage.value
  }
  await nextTick()
  splashProgress.value = 100
  loadingStore.finishBoot()
  await new Promise(resolve => window.setTimeout(resolve, 280))
  showSplash.value = false
})
</script>
<template>
<div class="min-h-screen bg-page">
  <Transition name="splash">
    <div v-if="showSplash" class="splash-screen">
      <div class="splash-orb splash-orb--one"></div><div class="splash-orb splash-orb--two"></div>
      <div class="splash-content"><div class="splash-logo"><Layers3 :size="34" stroke-width="1.8"/></div><p class="splash-kicker">PEMERINTAH KABUPATEN KUTAI BARAT</p><h1>SIMTARU</h1><p class="splash-subtitle">Sistem Informasi Tata Ruang</p>
        <div class="splash-progress" role="progressbar" aria-label="Progres persiapan aplikasi" :aria-valuenow="splashProgress" aria-valuemin="0" aria-valuemax="100"><span :style="{width:`${splashProgress}%`}"></span></div>
        <div class="splash-progress-meta"><p class="splash-loading">{{splashProgress===100?'Aplikasi siap digunakan':'Menyiapkan lingkungan aplikasi...'}}</p><strong>{{splashProgress}}%</strong></div>
      </div><span class="splash-version">SISTEM INFORMASI TATA RUANG · 1.0</span>
    </div>
  </Transition>
  <AppGlobalLoader/>
  <PublicNavbar v-if="showPublicChrome"/>
  <RouterView/>
  <PublicFooter v-if="showPublicChrome"/>
</div>
</template>
<style>
@import './assets/styles/public.css';
#app > .min-h-screen { padding-top: 0 !important; }
</style>
