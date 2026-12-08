<script setup>
defineProps({
  variant: { type: String, default: 'primary', validator: (v) => ['primary', 'secondary', 'outline', 'ghost', 'danger'].includes(v) },
  size: { type: String, default: 'md', validator: (v) => ['sm', 'md', 'lg'].includes(v) },
  loading: Boolean,
  disabled: Boolean,
  block: Boolean,
  type: { type: String, default: 'button' },
})
</script>

<template>
  <button :type="type" :disabled="disabled || loading" class="app-button" :class="[`app-button--${variant}`, `app-button--${size}`, { 'app-button--block': block }]" :aria-busy="loading">
    <span v-if="loading" class="button-spinner" aria-hidden="true"></span>
    <slot />
  </button>
</template>

<style scoped>
.app-button { display:inline-flex; align-items:center; justify-content:center; gap:9px; border:1px solid transparent; border-radius:11px; font-weight:700; transition:transform var(--transition-fast),background var(--transition-fast),box-shadow var(--transition-fast),border-color var(--transition-fast); }
.app-button:hover:not(:disabled) { transform:translateY(-2px); }
.app-button:active:not(:disabled) { transform:scale(.97); }
.app-button--block { width:100%; }
.app-button--md { min-height:44px; padding:0 18px; font-size:13px; }
.app-button--sm { min-height:36px; padding:0 13px; font-size:12px; }
.app-button--lg { min-height:52px; padding:0 24px; font-size:14px; }
.app-button--primary { color:#fff; background:var(--color-primary); box-shadow:0 5px 14px rgba(23,54,107,.18); }
.app-button--primary:hover:not(:disabled) { background:var(--color-primary-light); box-shadow:var(--shadow-md); }
.app-button--secondary { color:var(--color-primary-dark); background:var(--color-accent); }
.app-button--secondary:hover:not(:disabled) { background:var(--color-accent-hover); }
.app-button--outline { color:var(--color-primary); background:#fff; border-color:var(--color-border); }
.app-button--outline:hover:not(:disabled) { border-color:var(--color-primary); background:#F8FAFC; }
.app-button--ghost { color:var(--color-primary); background:transparent; }
.app-button--ghost:hover:not(:disabled) { background:var(--color-surface-muted); }
.app-button--danger { color:#fff; background:var(--color-danger); }
.button-spinner { width:15px; height:15px; border:2px solid rgba(255,255,255,.4); border-top-color:#fff; border-radius:50%; animation:spin 700ms linear infinite; }
</style>
