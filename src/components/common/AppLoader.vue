<script setup>
defineProps({
  fullscreen: Boolean,
  label: { type: String, default: 'Sedang memuat...' },
})
</script>

<template>
  <div class="app-loader" :class="{ 'app-loader--fullscreen': fullscreen }" role="status" aria-live="polite">
    <div class="loader-brand">
      <span class="loader-symbol" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="loader-name">SIMTARU</span>
    </div>
    <div class="loader-track" aria-hidden="true"><span></span></div>
    <p>{{ label }}</p>
    <small v-if="fullscreen" class="loader-hint">Mohon tunggu, proses sedang disiapkan.</small>
  </div>
</template>

<style scoped>
.app-loader { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px; padding:32px 20px; color:var(--color-text-secondary); }
.app-loader--fullscreen { position:fixed; z-index:2000; inset:0; background:radial-gradient(circle at 50% 35%,#244B88 0%,#17366B 42%,#10264B 100%); color:rgba(255,255,255,.78); }
.loader-brand { display:flex; align-items:center; gap:11px; color:#17366b; }
.app-loader--fullscreen .loader-brand { color:#fff; }
.loader-symbol { display:flex; align-items:center; gap:3px; height:28px; }
.loader-symbol i { display:block; width:5px; height:22px; border-radius:5px; background:#f7c928; animation:loader-pulse 850ms ease-in-out infinite; }
.loader-symbol i:nth-child(2) { animation-delay:130ms; height:28px; }
.loader-symbol i:nth-child(3) { animation-delay:260ms; }
.loader-name { font-size:18px; font-weight:850; letter-spacing:.12em; }
.loader-track { width:150px; height:3px; overflow:hidden; border-radius:10px; background:rgba(23,54,107,.12); }
.loader-track span { display:block; width:42%; height:100%; border-radius:inherit; background:#e7b916; animation:loading-progress 1.2s ease-in-out infinite; }
.app-loader p { margin:0; font-size:12px; letter-spacing:.025em; text-align:center; }
.loader-hint { color:rgba(255,255,255,.58); font-size:10px; }
@keyframes loading-progress { from { transform:translateX(-110%); } to { transform:translateX(250%); } }
@keyframes loader-pulse { 0%,100% { transform:scaleY(.45); opacity:.55; } 50% { transform:scaleY(1); opacity:1; } }
@media (prefers-reduced-motion: reduce) { .loader-symbol i,.loader-track span { animation-duration:2s; } }
</style>
