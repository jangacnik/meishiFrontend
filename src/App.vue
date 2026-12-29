<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ConfirmDialog from 'primevue/confirmdialog'
import Toast from 'primevue/toast'
import AppIcon from './components/AppIcon.vue'
import { useAuthStore } from './stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const mainEl = useTemplateRef('main')

function signOut() {
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <ConfirmDialog :style="{ width: 'min(28rem, 92vw)' }" />
  <Toast :style="{ maxWidth: 'calc(100vw - 2.5rem)' }" />
  <a href="#main" class="skip-link" @click.prevent="mainEl?.focus()">Skip to content</a>
  <nav v-if="auth.isAuthenticated" class="dock" aria-label="Main">
    <RouterLink to="/"><AppIcon name="user" :size="22" /><span class="dock-name">Account</span></RouterLink>
    <RouterLink v-if="auth.isAdmin" to="/admin"><AppIcon name="users" :size="22" /><span class="dock-name">Users</span></RouterLink>
    <button type="button" @click="signOut"><AppIcon name="sign-out" :size="22" /><span class="dock-name">Sign out</span></button>
  </nav>
  <main id="main" ref="main" class="main" tabindex="-1">
    <RouterView />
  </main>
  <footer v-if="!route.meta.guestOnly" :class="['site-footer', { 'above-dock': auth.isAuthenticated }]">
    <p>A free hobby project, made to solve problems I have with my own card hobby.</p>
    <RouterLink to="/privacy">About, privacy and cookies</RouterLink>
    <RouterLink v-if="!auth.isAuthenticated" to="/login">Sign in</RouterLink>
  </footer>
</template>

<style scoped>
.dock {
  position: fixed;
  bottom: calc(1.25rem + env(safe-area-inset-bottom));
  left: 50%;
  z-index: 20;
  display: flex;
  gap: 0.25rem;
  padding: 0.5rem;
  border-radius: 1rem;
  background: var(--dock);
  color: var(--dock-ink);
  box-shadow: 0 4px 16px rgb(10 14 26 / 14%);
  translate: -50% 0;
}
.dock a,
.dock button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-width: 3.25rem;
  min-height: 3rem;
  padding: 0 1rem;
  border: 0;
  border-radius: 0.5rem;
  background: none;
  color: color-mix(in srgb, var(--dock-ink) 72%, var(--dock));
  font: inherit;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
.dock a:hover,
.dock button:hover {
  color: var(--dock-ink);
}
.dock .router-link-exact-active {
  background: color-mix(in srgb, var(--dock-ink) 18%, var(--dock));
  color: var(--dock-ink);
}
.dock :focus-visible {
  outline-color: var(--turquoise);
  outline-offset: -3px;
}
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.main:focus {
  outline: none;
}
.site-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0 1rem;
  padding: 0.75rem 1rem;
  color: var(--ink-soft);
  font-size: 0.875rem;
  text-align: center;
}
.above-dock {
  padding-bottom: calc(6.5rem + env(safe-area-inset-bottom));
}
.site-footer p {
  margin: 0;
}
.site-footer a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  color: inherit;
}

@media (max-width: 640px) {
  :not(.router-link-exact-active) > .dock-name {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
</style>
