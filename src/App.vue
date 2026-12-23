<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ConfirmDialog from 'primevue/confirmdialog'
import Toast from 'primevue/toast'
import BrandMark from './components/BrandMark.vue'
import { useAuthStore } from './stores/auth'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const menuOpen = ref(false)
const mainEl = useTemplateRef('main')

watch(() => route.fullPath, () => (menuOpen.value = false))

/** The guest links keep the page's `redirect`, so signing up from a hosted login still ends back at the app. */
function withRedirect(path: string) {
  const redirect = route.query.redirect
  return typeof redirect === 'string' ? { path, query: { redirect } } : path
}

function logout() {
  auth.logout()
  menuOpen.value = false
  router.push('/login')
}
</script>

<template>
  <ConfirmDialog />
  <Toast />
  <a href="#main" class="skip-link" @click.prevent="mainEl?.focus()">Skip to content</a>
  <header class="nav" @keydown.esc="menuOpen = false">
    <div class="nav-bar">
      <RouterLink to="/" class="brand" @click="menuOpen = false">
        <BrandMark />
        Meishi
      </RouterLink>

      <nav class="links links-desktop" aria-label="Main">
        <template v-if="auth.isAuthenticated">
          <RouterLink to="/">Account ({{ auth.nickname }})</RouterLink>
          <RouterLink v-if="auth.isAdmin" to="/admin">Users</RouterLink>
          <button type="button" class="ghost" @click="logout">Log out</button>
        </template>
        <template v-else>
          <RouterLink :to="withRedirect('/login')">Log in</RouterLink>
          <RouterLink :to="withRedirect('/register')">Register</RouterLink>
        </template>
      </nav>

      <button
        type="button"
        class="menu-btn"
        :aria-expanded="menuOpen"
        :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
        @click="menuOpen = !menuOpen"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path v-if="menuOpen" d="M6 6 L18 18 M18 6 L6 18" />
          <path v-else d="M4 7 H20 M4 12 H20 M4 17 H20" />
        </svg>
      </button>
    </div>

    <nav v-if="menuOpen" class="links links-mobile" aria-label="Main">
      <template v-if="auth.isAuthenticated">
        <RouterLink to="/" @click="menuOpen = false">Account ({{ auth.nickname }})</RouterLink>
        <RouterLink v-if="auth.isAdmin" to="/admin" @click="menuOpen = false">Users</RouterLink>
        <button type="button" class="ghost" @click="logout">Log out</button>
      </template>
      <template v-else>
        <RouterLink :to="withRedirect('/login')" @click="menuOpen = false">Log in</RouterLink>
        <RouterLink :to="withRedirect('/register')" @click="menuOpen = false">Register</RouterLink>
      </template>
    </nav>
  </header>
  <main id="main" ref="main" class="main" tabindex="-1">
    <RouterView />
  </main>
  <footer class="site-footer">
    <p>A free hobby project, made to solve problems I have with my own card hobby.</p>
    <RouterLink to="/privacy">About, privacy and cookies</RouterLink>
  </footer>
</template>

<style scoped>
.nav {
  background: var(--ink);
  color: var(--ice);
  position: sticky;
  top: 0;
  z-index: 10;
}
.nav-bar {
  max-width: 60rem;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.8rem 1.25rem;
}
.brand {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.05rem;
  color: var(--ice);
  text-decoration: none;
  min-height: 2.75rem;
}
.links {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}
.links a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  text-decoration: none;
  color: var(--nav-muted);
  font-weight: 500;
}
.links a:hover,
.links a.router-link-active {
  color: var(--ice);
}
.links a.router-link-active {
  border-bottom: 2px solid var(--mint);
}
/* Log out is an action, not a destination — no underline, a quiet outline instead. */
.links .ghost {
  background: none;
  color: var(--nav-muted);
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  min-height: 2.75rem;
  padding: 0.3rem 0.7rem;
  border: 1px solid rgba(232, 241, 242, 0.25);
  border-radius: 0.5rem;
  font-size: 0.9rem;
}
.links .ghost:hover {
  background: rgba(232, 241, 242, 0.1);
}

.links-desktop {
  margin-left: auto;
}
.menu-btn {
  display: none;
  margin-left: auto;
  background: none;
  border: none;
  color: var(--ice);
  padding: 0.4rem;
  min-width: 2.75rem;
  min-height: 2.75rem;
  border-radius: 0.5rem;
  cursor: pointer;
}
.menu-btn:hover {
  background: rgba(232, 241, 242, 0.1);
}
.links-mobile a {
  display: flex;
  align-items: center;
  min-height: 2.75rem;
}
.links-mobile {
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  padding: 0.25rem 1.25rem 1.1rem;
  border-top: 1px solid rgba(232, 241, 242, 0.15);
  margin-top: 0.25rem;
  padding-top: 0.9rem;
}

.main {
  flex: 1;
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
  padding: 0.75rem 1.25rem;
  border-top: 1px solid var(--line);
  color: var(--ink-soft);
  font-size: 0.875rem;
}
.site-footer p {
  margin: 0;
}
.site-footer a {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
}

@media (max-width: 640px) {
  .links-desktop {
    display: none;
  }
  .menu-btn {
    display: block;
  }
}
</style>
