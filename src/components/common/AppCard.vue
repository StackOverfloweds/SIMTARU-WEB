<script setup>
defineProps({ padding: { type: String, default: '22px' }, hoverable: Boolean, as: { type: String, default: 'section' } })
</script>
<template>
  <component :is="as" class="app-card" :class="{ 'app-card--hoverable': hoverable }" :style="{ padding }"><slot /></component>
</template>
<style scoped>
.app-card { min-width:0; background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-lg); box-shadow:var(--shadow-sm); transition:transform var(--transition-normal),box-shadow var(--transition-normal),border-color var(--transition-normal); }
.app-card--hoverable:hover { transform:translateY(-4px); border-color:rgba(23,54,107,.2); box-shadow:var(--shadow-md); }
</style>
