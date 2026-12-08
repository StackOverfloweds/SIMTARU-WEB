<script setup>
defineProps({ variant: { type: String, default: 'card', validator: (v) => ['card', 'text', 'circle', 'table-row'].includes(v) }, width: { type: String, default: '100%' }, height: { type: String, default: '14px' }, lines: { type: Number, default: 3 } })
</script>
<template>
  <div v-if="variant === 'card'" class="skeleton-card">
    <div class="skeleton" style="height:42px;width:42px;border-radius:12px"></div>
    <div class="skeleton" style="height:18px;width:54%;margin-top:22px"></div>
    <div v-for="line in lines" :key="line" class="skeleton" :style="{ height:'10px', width: line === lines ? '68%' : '92%', marginTop:'12px' }"></div>
  </div>
  <div v-else-if="variant === 'text'" class="skeleton" :style="{ width, height }"></div>
  <div v-else-if="variant === 'circle'" class="skeleton" :style="{ width, height, borderRadius:'50%' }"></div>
  <div v-else class="skeleton" :style="{ width, height, borderRadius:'8px' }"></div>
</template>
<style scoped>
.skeleton-card { padding:20px; border:1px solid var(--color-border); border-radius:var(--radius-lg); background:#fff; }
</style>
