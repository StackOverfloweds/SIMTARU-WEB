<script setup>
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-vue-next'
const props = defineProps({ modelValue: { type: Boolean, default: false }, type: { type: String, default: 'error' }, title: { type: String, default: '' }, message: { type: String, default: '' }, actionLabel: { type: String, default: 'Mengerti' }, secondaryLabel: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue', 'action', 'secondary'])
</script>
<template>
  <Teleport to="body">
    <Transition name="auth-modal">
      <div v-if="modelValue" class="auth-feedback-backdrop" @click.self="emit('update:modelValue', false)" @keydown.esc="emit('update:modelValue', false)">
        <section class="auth-feedback" role="alertdialog" aria-modal="true" :aria-label="title">
          <button class="auth-feedback__close" type="button" aria-label="Tutup" @click="emit('update:modelValue', false)"><X :size="18" /></button>
          <div class="auth-feedback__icon" :class="`is-${type}`"><CheckCircle2 v-if="type === 'success'" :size="30"/><AlertCircle v-else-if="type === 'error'" :size="30"/><Info v-else :size="30"/></div>
          <h2>{{ title }}</h2><p>{{ message }}</p>
          <div class="auth-feedback__actions">
            <button v-if="secondaryLabel" class="auth-btn auth-btn--soft" type="button" @click="emit('secondary')">{{ secondaryLabel }}</button>
            <button class="auth-btn auth-btn--primary" type="button" @click="emit('action')">{{ actionLabel }}</button>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
