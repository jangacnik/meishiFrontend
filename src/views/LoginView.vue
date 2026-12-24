<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InputText from 'primevue/inputtext'
import PasswordInput from '../components/PasswordInput.vue'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { errorMessage } from '../lib/messages'
import { ApiError } from '../lib/api'
import AuthLayout from '../components/AuthLayout.vue'
import OAuthCancelLink from '../components/OAuthCancelLink.vue'
import { useAuthStore } from '../stores/auth'
import { localPath } from '../lib/navigation'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()

const nickname = ref('')
const password = ref('')
const nicknameError = ref<string | null>(null)
const passwordError = ref<string | null>(null)
const error = ref<string | null>(null)
const loading = ref(false)
const appName = ref('')

watch(nickname, () => (nicknameError.value = null))
watch(password, () => (passwordError.value = null))

const sessionExpired = route.query.expired === '1'

async function submit() {
  error.value = null
  nicknameError.value = nickname.value.trim() ? null : 'Enter your nickname.'
  passwordError.value = password.value ? null : 'Enter your password.'
  if (nicknameError.value || passwordError.value) return
  loading.value = true
  try {
    await auth.login(nickname.value, password.value)
    router.push(localPath(route.query.redirect))
  } catch (e) {
    error.value =
      e instanceof ApiError && e.status === 401
        ? 'Sign-in failed. Check your nickname and password.'
        : errorMessage(e, 'Sign-in failed. Try again.')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthLayout :title="appName ? `Sign in to ${appName}` : 'Sign in'">
    <template #intro>One Meishi account for Card Crawl and TCG Vault.</template>
    <form novalidate @submit.prevent="submit">
      <div class="field">
        <label for="nickname">Nickname</label>
        <InputText
          id="nickname"
          v-model="nickname"
          autofocus
          autocomplete="username"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          required
          :invalid="!!nicknameError"
          :aria-invalid="!!nicknameError"
          :aria-describedby="nicknameError ? 'nickname-error' : undefined"
        />
        <Message v-if="nicknameError" id="nickname-error" severity="error" size="small" variant="simple">
          {{ nicknameError }}
        </Message>
      </div>
      <div class="field">
        <label for="password">Password</label>
        <PasswordInput
          v-model="password"
          input-id="password"
          :feedback="false"
          fluid
          :invalid="!!passwordError"
          :input-props="{
            required: true,
            autocomplete: 'current-password',
            'aria-invalid': !!passwordError,
            'aria-describedby': passwordError ? 'password-error' : undefined,
          }"
        />
        <Message v-if="passwordError" id="password-error" severity="error" size="small" variant="simple">
          {{ passwordError }}
        </Message>
      </div>
      <Message v-if="sessionExpired && !error" severity="info">Session expired. Sign in again.</Message>
      <Message v-if="error" severity="error">{{ error }}</Message>
      <Button type="submit" label="Sign in" :loading="loading" fluid />
    </form>
    <nav class="auth-links" aria-label="More">
      <RouterLink :to="{ name: 'register', query: { redirect: route.query.redirect } }">I have an activation key</RouterLink>
      <RouterLink to="/privacy">Privacy</RouterLink>
    </nav>
    <OAuthCancelLink :redirect="route.query.redirect" @confirmed="appName = $event" />
  </AuthLayout>
</template>
