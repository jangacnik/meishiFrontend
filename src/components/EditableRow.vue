<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue'
import Button from 'primevue/button'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ label: string; value: string; open: boolean; saving: boolean }>()
defineEmits<{ open: []; cancel: []; save: [] }>()

const row = useTemplateRef('row')

// Opening or closing replaces the focused element, so hand focus on. A row that closes because
// another one opened must not take the focus away from that one.
watch(
  () => props.open,
  async (open) => {
    await nextTick()
    if (open) row.value?.querySelector('input')?.focus()
    else if (document.activeElement === document.body) row.value?.querySelector('button')?.focus()
  },
)
</script>

<template>
  <li ref="row">
    <form v-if="open" class="row-open" novalidate @submit.prevent="$emit('save')" @keydown.esc="$emit('cancel')">
      <slot />
      <div class="row">
        <Button type="submit" label="Save" :loading="saving" />
        <Button type="button" severity="secondary" label="Cancel" :disabled="saving" @click="$emit('cancel')" />
      </div>
    </form>
    <button v-else type="button" class="row-button" @click="$emit('open')">
      <span class="muted"><span class="sr-only">Change </span>{{ label }}</span>
      <span>{{ value }}</span>
      <AppIcon name="pencil" :size="18" />
    </button>
  </li>
</template>

<style scoped>
.row-button {
  grid-template-columns: minmax(6rem, 12rem) minmax(0, 1fr) 1.25rem;
}
.row-open {
  padding-top: 1rem;
}
@media (max-width: 640px) {
  .row-button {
    grid-template-columns: 6rem minmax(0, 1fr) 1.25rem;
  }
}
</style>
