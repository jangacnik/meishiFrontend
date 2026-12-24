<script setup lang="ts">
export type IconName =
  | 'copy'
  | 'check'
  | 'arrow-up-right'
  | 'pencil'
  | 'x'
  | 'eye'
  | 'eye-off'
  | 'user'
  | 'users'
  | 'sign-out'
  | 'chevron-down'

withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 14 })

const PATHS: Record<IconName, string[]> = {
  copy: ['M9 9 h9 a2 2 0 0 1 2 2 v9 a2 2 0 0 1-2 2 h-9 a2 2 0 0 1-2-2 v-9 a2 2 0 0 1 2-2', 'M5 15 V5 a2 2 0 0 1 2-2 h8'],
  check: ['M5 13 L9 17 L19 7'],
  'arrow-up-right': ['M8 16 L16 8 M9 8 H16 V15'],
  pencil: ['M4 20 L4 17 L15 6 a2.121 2.121 0 0 1 3 3 L7 20 H4', 'M13 8 L16 11'],
  x: ['M6 6 L18 18', 'M18 6 L6 18'],
  eye: ['M2 12 C5 6 8.5 5 12 5 s7 1 10 7 c-3 6-6.5 7-10 7 s-7-1-10-7', 'M15 12 a3 3 0 1 0-6 0 a3 3 0 0 0 6 0'],
  'eye-off': ['M2 12 C5 6 8.5 5 12 5 s7 1 10 7 c-3 6-6.5 7-10 7 s-7-1-10-7', 'M15 12 a3 3 0 1 0-6 0 a3 3 0 0 0 6 0', 'M4 4 L20 20'],
  user: ['M12 4 a4 4 0 1 0 0 8 a4 4 0 0 0 0-8', 'M5 20 c.6-3.4 3.4-5 7-5 s6.4 1.6 7 5'],
  users: ['M9 5 a3.5 3.5 0 1 0 0 7 a3.5 3.5 0 0 0 0-7', 'M2.5 19 c0-3.5 2.8-5 6.5-5 s6.5 1.5 6.5 5', 'M16 5.5 a3.3 3.3 0 0 1 0 6.3 M18 14.5 c2.3 .6 3.5 2 3.5 4.5'],
  'sign-out': ['M10 4 H5 V20 H10', 'M14 8 L18 12 L14 16 M18 12 H9'],
  'chevron-down': ['M6 9 L12 15 L18 9'],
}
</script>

<template>
  <svg
    :viewBox="'0 0 24 24'"
    :width="size"
    :height="size"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="(d, i) in PATHS[name]" :key="i" :d="d" />
  </svg>
</template>
