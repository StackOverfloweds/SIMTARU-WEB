<script setup>
defineProps({ variant: { type: String, default: 'info', validator: (v) => ['success','warning','danger','info','neutral'].includes(v) } })
</script>
<template><span class="app-badge" :class="`app-badge--${variant}`"><slot /></span></template>
<style scoped>
.app-badge { display:inline-flex; align-items:center; padding:5px 10px; border-radius:999px; font-size:11px; font-weight:750; letter-spacing:.02em; }
.app-badge--success { color:#087A54; background:#E7F7EF; }.app-badge--warning { color:#946200; background:#FFF5D9; }.app-badge--danger { color:#B42318; background:#FEECEB; }.app-badge--info { color:#2165AE; background:#EAF3FF; }.app-badge--neutral { color:#526078; background:#EEF2F8; }
</style>
