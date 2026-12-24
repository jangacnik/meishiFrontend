<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <div class="split">
    <div class="panel">
      <h1>{{ title }}</h1>
      <p v-if="$slots.intro" class="muted"><slot name="intro" /></p>
      <slot />
    </div>
    <div class="art" aria-hidden="true">
      <div class="blank-card"></div>
    </div>
  </div>
</template>

<style scoped>
.split {
  flex: 1;
  display: grid;
}
.panel {
  place-self: center;
  width: 100%;
  max-width: 28rem;
  padding: 2rem 1.5rem;
}
.panel > .muted {
  margin: 0 0 1.5rem;
}
.art {
  display: none;
}
@media (min-width: 800px) {
  .split {
    grid-template-columns: 1fr 1fr;
  }
  .art {
    display: grid;
    place-items: center;
    background: var(--turquoise);
  }
}
.blank-card {
  width: 56%;
  max-width: 24rem;
  aspect-ratio: 91 / 55;
  border-radius: 0.65rem;
  background:
    linear-gradient(#17191d 0 0) 14% 30% / 42% 0.8rem no-repeat,
    linear-gradient(#e3e5e9 0 0) 11% 48% / 26% 0.8rem no-repeat,
    #ffffff;
}
</style>
