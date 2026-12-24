<script setup lang="ts">
import Button from 'primevue/button'
import type { UserSummary } from '../lib/api'

defineProps<{ user: UserSummary; busy: boolean; isSelf: boolean }>()
defineEmits<{
  edit: []
  setPassword: []
  changeRole: []
  freeze: []
  unfreeze: []
  remove: []
}>()
</script>

<template>
  <div class="row-open">
    <p v-if="isSelf" class="self-note">This is you. Another admin has to change your role, freeze or delete you.</p>
    <div class="row">
      <Button severity="secondary" label="Edit" :disabled="busy" @click="$emit('edit')" />
      <Button severity="secondary" label="Set password" :disabled="busy" @click="$emit('setPassword')" />
      <template v-if="!isSelf">
        <Button
          severity="secondary"
          :label="user.role === 'ADMIN' ? 'Make member' : 'Make admin'"
          :disabled="busy"
          @click="$emit('changeRole')"
        />
        <Button v-if="user.status === 'FROZEN'" severity="secondary" label="Unfreeze" :disabled="busy" @click="$emit('unfreeze')" />
        <Button v-else severity="secondary" label="Freeze" :disabled="busy" @click="$emit('freeze')" />
        <Button class="delete" severity="secondary" label="Delete" :disabled="busy" @click="$emit('remove')" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.row {
  gap: 0.5rem;
}
.self-note {
  margin: 0 0 0.75rem;
}
.delete {
  color: var(--danger);
}
.delete:hover {
  color: var(--danger) !important;
}
</style>
