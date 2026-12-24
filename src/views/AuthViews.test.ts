import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PrimeVue from 'primevue/config'
import { createMemoryHistory, createRouter } from 'vue-router'
import LoginView from './LoginView.vue'
import RegisterView from './RegisterView.vue'
import NotFoundView from './NotFoundView.vue'
import { ApiError } from '../lib/api'
import { useAuthStore } from '../stores/auth'

vi.mock('../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api')>()),
  login: vi.fn(),
  register: vi.fn(),
  getOAuthClient: vi.fn(),
}))

import * as api from '../lib/api'

function makeToken(): string {
  const claims = { sub: '1', nickname: 'sushi', role: 'USER', exp: Math.floor(Date.now() / 1000) + 3600 }
  return `h.${btoa(JSON.stringify(claims))}.s`
}

async function mountAt(component: object, path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/login', name: 'login', component: LoginView },
      { path: '/register', name: 'register', component: RegisterView },
      { path: '/privacy', component: { template: '<div />' } },
      { path: '/elsewhere', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, { global: { plugins: [PrimeVue, router] } })
  return { wrapper, router }
}

async function fill(wrapper: ReturnType<typeof mount>, selector: string, value: string) {
  await wrapper.get(selector).setValue(value)
}

enableAutoUnmount(afterEach)

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(api.login).mockReset()
  vi.mocked(api.register).mockReset()
})

describe('LoginView', () => {
  it('asks for both fields when submitted empty and does not call the API', async () => {
    const { wrapper } = await mountAt(LoginView, '/login')

    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).toContain('Enter your nickname.')
    expect(wrapper.text()).toContain('Enter your password.')
    expect(api.login).not.toHaveBeenCalled()
  })

  it('clears a field error once the user types', async () => {
    const { wrapper } = await mountAt(LoginView, '/login')
    await wrapper.get('form').trigger('submit')

    await fill(wrapper, '#nickname', 'sushi')

    expect(wrapper.text()).not.toContain('Enter your nickname.')
  })

  it('logs in and navigates home', async () => {
    vi.mocked(api.login).mockResolvedValue({ token: makeToken() })
    const { wrapper, router } = await mountAt(LoginView, '/login')

    await fill(wrapper, '#nickname', 'sushi')
    await fill(wrapper, '#password', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(api.login).toHaveBeenCalledWith('sushi', 'pw')
    expect(useAuthStore().isAuthenticated).toBe(true)
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('returns to the redirect target after login', async () => {
    vi.mocked(api.login).mockResolvedValue({ token: makeToken() })
    const { wrapper, router } = await mountAt(LoginView, '/login?redirect=/elsewhere')

    await fill(wrapper, '#nickname', 'sushi')
    await fill(wrapper, '#password', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/elsewhere')
  })

  it.each(['//evil.example', 'https://evil.example', 'relative'])(
    'ignores the unsafe redirect %s',
    async (redirect) => {
      vi.mocked(api.login).mockResolvedValue({ token: makeToken() })
      const { wrapper, router } = await mountAt(LoginView, `/login?redirect=${encodeURIComponent(redirect)}`)

      await fill(wrapper, '#nickname', 'sushi')
      await fill(wrapper, '#password', 'pw')
      await wrapper.get('form').trigger('submit')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/')
    },
  )

  it('links to register with the same redirect target', async () => {
    const { wrapper } = await mountAt(LoginView, '/login?redirect=/elsewhere')

    expect(wrapper.get('a[href^="/register"]').attributes('href')).toBe('/register?redirect=/elsewhere')
  })

  it('marks the register link for the large tap target', async () => {
    const { wrapper } = await mountAt(LoginView, '/login')

    expect(wrapper.get('a[href^="/register"]').element.parentElement?.classList.contains('auth-links')).toBe(true)
  })

  it('shows a credentials message on 401', async () => {
    vi.mocked(api.login).mockRejectedValue(new ApiError('bad', 401))
    const { wrapper } = await mountAt(LoginView, '/login')

    await fill(wrapper, '#nickname', 'sushi')
    await fill(wrapper, '#password', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Sign-in failed. Check your nickname and password.')
    expect(useAuthStore().isAuthenticated).toBe(false)
  })

  it('shows the generic message for other failures', async () => {
    vi.mocked(api.login).mockRejectedValue(new ApiError('boom', 500))
    const { wrapper } = await mountAt(LoginView, '/login')

    await fill(wrapper, '#nickname', 'sushi')
    await fill(wrapper, '#password', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Something went wrong on our side.')
  })

  it('tells the user when their session expired', async () => {
    const { wrapper } = await mountAt(LoginView, '/login?expired=1')

    expect(wrapper.text()).toContain('Session expired. Sign in again.')
  })
})

const authorizePath =
  '/oauth/authorize?response_type=code&client_id=omiyage&redirect_uri=https%3A%2F%2Fomiyage.example%2Fauth%2Fcallback&state=s1&code_challenge=c&code_challenge_method=S256'

describe('cancel link to the app that asked for the login', () => {
  it.each([
    ['login', LoginView, '/login'],
    ['register', RegisterView, '/register'],
  ])('shows on the %s page once Meishi has validated the client and redirect uri', async (_name, view, path) => {
    vi.mocked(api.getOAuthClient).mockResolvedValue({ clientId: 'omiyage', name: 'Omiyage' })
    const { wrapper } = await mountAt(view, `${path}?redirect=${encodeURIComponent(authorizePath)}`)
    await flushPromises()

    const link = wrapper.get('.oauth-cancel a')
    expect(link.text()).toBe('Cancel and go back to Omiyage')
    expect(link.attributes('href')).toBe('https://omiyage.example/auth/callback?error=access_denied&state=s1')
    expect(api.getOAuthClient).toHaveBeenCalledWith({
      client_id: 'omiyage',
      redirect_uri: 'https://omiyage.example/auth/callback',
    })
  })

  it('names the app in the login title once Meishi has validated it', async () => {
    vi.mocked(api.getOAuthClient).mockResolvedValue({ clientId: 'omiyage', name: 'Omiyage' })
    const { wrapper } = await mountAt(LoginView, `/login?redirect=${encodeURIComponent(authorizePath)}`)
    expect(wrapper.get('h1').text()).toBe('Sign in')
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Sign in to Omiyage')
  })

  it('does not show when Meishi rejects the client or redirect uri', async () => {
    vi.mocked(api.getOAuthClient).mockRejectedValue(new ApiError('invalid_redirect_uri', 400))
    const { wrapper } = await mountAt(LoginView, `/login?redirect=${encodeURIComponent(authorizePath)}`)
    await flushPromises()

    expect(wrapper.find('.oauth-cancel').exists()).toBe(false)
  })

  it('does not show, and asks nothing, for an ordinary redirect', async () => {
    vi.mocked(api.getOAuthClient).mockReset()
    const { wrapper } = await mountAt(LoginView, '/login?redirect=/elsewhere')
    await flushPromises()

    expect(wrapper.find('.oauth-cancel').exists()).toBe(false)
    expect(api.getOAuthClient).not.toHaveBeenCalled()
  })

  it('does not show a link that would leave through a non-http scheme', async () => {
    vi.mocked(api.getOAuthClient).mockResolvedValue({ clientId: 'omiyage', name: 'Omiyage' })
    const bad = '/oauth/authorize?client_id=omiyage&redirect_uri=javascript%3Aalert(1)&state=s'
    const { wrapper } = await mountAt(LoginView, `/login?redirect=${encodeURIComponent(bad)}`)
    await flushPromises()

    expect(wrapper.find('.oauth-cancel').exists()).toBe(false)
  })
})

describe('RegisterView', () => {
  it('keeps the redirect target when it removes the activation key from the URL', async () => {
    const { router } = await mountAt(RegisterView, '/register?key=abc123&redirect=/elsewhere')
    await flushPromises()

    expect(router.currentRoute.value.query).toEqual({ redirect: '/elsewhere' })
  })

  it('returns to the redirect target after registering', async () => {
    vi.mocked(api.register).mockResolvedValue({ token: makeToken() })
    const { wrapper, router } = await mountAt(RegisterView, '/register?redirect=/elsewhere')

    await fill(wrapper, '#activationKey', 'k')
    await fill(wrapper, '#nickname', 'n')
    await fill(wrapper, '#password', 'pw')
    await fill(wrapper, '#confirmPassword', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/elsewhere')
  })

  it('marks the login link for the large tap target', async () => {
    const { wrapper } = await mountAt(RegisterView, '/register')

    expect(wrapper.get('a[href^="/login"]').element.parentElement?.classList.contains('auth-links')).toBe(true)
  })

  it('links to login with the same redirect target', async () => {
    const { wrapper } = await mountAt(RegisterView, '/register?redirect=/elsewhere')

    expect(wrapper.get('a[href^="/login"]').attributes('href')).toBe('/login?redirect=/elsewhere')
  })

  it('prefills the activation key from the link and removes it from the URL', async () => {
    const { wrapper, router } = await mountAt(RegisterView, '/register?key=abc123')
    await flushPromises()

    expect((wrapper.get('#activationKey').element as HTMLInputElement).value).toBe('abc123')
    expect(router.currentRoute.value.query.key).toBeUndefined()
  })

  it('requires key, nickname and password', async () => {
    const { wrapper } = await mountAt(RegisterView, '/register')

    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).toContain('Enter your activation key.')
    expect(wrapper.text()).toContain('Choose a nickname.')
    expect(wrapper.text()).toContain('Choose a password.')
    expect(api.register).not.toHaveBeenCalled()
  })

  it('rejects mismatching passwords', async () => {
    const { wrapper } = await mountAt(RegisterView, '/register')

    await fill(wrapper, '#activationKey', 'k')
    await fill(wrapper, '#nickname', 'n')
    await fill(wrapper, '#password', 'one')
    await fill(wrapper, '#confirmPassword', 'two')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).toContain('Passwords do not match.')
    expect(api.register).not.toHaveBeenCalled()
  })

  it('registers, stores the session and navigates home', async () => {
    vi.mocked(api.register).mockResolvedValue({ token: makeToken() })
    const { wrapper, router } = await mountAt(RegisterView, '/register')

    await fill(wrapper, '#activationKey', 'k')
    await fill(wrapper, '#nickname', 'n')
    await fill(wrapper, '#password', 'pw')
    await fill(wrapper, '#confirmPassword', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(api.register).toHaveBeenCalledWith('k', 'n', 'pw')
    expect(useAuthStore().isAuthenticated).toBe(true)
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('shows the server message when registration is rejected', async () => {
    vi.mocked(api.register).mockRejectedValue(new ApiError('activation key invalid', 400))
    const { wrapper } = await mountAt(RegisterView, '/register')

    await fill(wrapper, '#activationKey', 'k')
    await fill(wrapper, '#nickname', 'n')
    await fill(wrapper, '#password', 'pw')
    await fill(wrapper, '#confirmPassword', 'pw')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('Activation key invalid.')
    expect(useAuthStore().isAuthenticated).toBe(false)
  })
})

describe('NotFoundView', () => {
  it('explains the page is missing and links home', async () => {
    const { wrapper } = await mountAt(NotFoundView, '/')

    expect(wrapper.get('h1').text()).toBe('Page not found')
    expect(wrapper.get('a').attributes('href')).toBe('/')
  })
})
