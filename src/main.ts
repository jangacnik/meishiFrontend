import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import Aura from '@primeuix/themes/aura'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import '@fontsource-variable/schibsted-grotesk'
import './style.css'
import App from './App.vue'
import router from './router'
import { setUnauthorizedHandler } from './lib/api'
import { useAuthStore } from './stores/auth'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(PrimeVue, { theme: { preset: Aura, options: { darkModeSelector: 'system' } } })
app.use(ConfirmationService)
app.use(ToastService)

const auth = useAuthStore()
setUnauthorizedHandler(() => {
  auth.logout()
  router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath, expired: '1' } })
})

app.mount('#app')
