import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from './App.vue'

function signIn(role: 'USER' | 'ADMIN') {
  const claims = { sub: '1', nickname: 'sushi', role, exp: Math.floor(Date.now() / 1000) + 3600 }
  localStorage.setItem('meishi.token', `h.${btoa(JSON.stringify(claims))}.s`)
}

async function mountApp(role?: 'USER' | 'ADMIN', startAt = '/') {
  localStorage.clear()
  if (role) signIn(role)
  setActivePinia(createPinia())
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<p>home page</p>' } },
      { path: '/login', component: { template: '<p>login page</p>' }, meta: { guestOnly: true } },
      { path: '/register', component: { template: '<p>register page</p>' } },
      { path: '/privacy', component: { template: '<p>privacy page</p>' } },
      { path: '/admin', component: { template: '<p>admin page</p>' } },
    ],
  })
  await router.push(startAt)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [PrimeVue, ConfirmationService, ToastService, router] } })
  return { wrapper, router }
}

const linkTexts = (wrapper: Awaited<ReturnType<typeof mountApp>>['wrapper']) =>
  wrapper.findAll('nav.dock a').map((a) => a.text())

beforeEach(() => localStorage.clear())

describe('App shell', () => {
  it('shows no menu to anonymous visitors, only a way to sign in', async () => {
    const { wrapper } = await mountApp()

    expect(wrapper.find('nav.dock').exists()).toBe(false)
    expect(wrapper.get('footer a[href="/login"]').text()).toBe('Sign in')
    expect(wrapper.text()).toContain('home page')
  })

  it('links to the privacy page from every page', async () => {
    const { wrapper } = await mountApp()

    expect(wrapper.find('footer a[href="/privacy"]').exists()).toBe(true)
  })

  it('leaves the footer out on the sign-in screens, which have their own links', async () => {
    const { wrapper } = await mountApp(undefined, '/login')

    expect(wrapper.find('footer').exists()).toBe(false)
  })

  it('shows the account link and sign out to members, without the admin link', async () => {
    const { wrapper } = await mountApp('USER')

    expect(linkTexts(wrapper)).toEqual(['Account'])
    expect(wrapper.find('nav.dock button').text()).toBe('Sign out')
  })

  it('shows the Users link to admins', async () => {
    const { wrapper } = await mountApp('ADMIN')

    expect(linkTexts(wrapper)).toEqual(['Account', 'Users'])
  })

  it('signs out, clears the session and goes to the login page', async () => {
    const { wrapper, router } = await mountApp('USER')

    await wrapper.get('nav.dock button').trigger('click')
    await flushPromises()

    expect(localStorage.getItem('meishi.token')).toBeNull()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(wrapper.find('nav.dock').exists()).toBe(false)
  })

  it('moves focus to the main region from the skip link', async () => {
    const { wrapper } = await mountApp()
    const holder = document.createElement('div')
    document.body.appendChild(holder)
    wrapper.unmount()
    const attached = mount(App, {
      attachTo: holder,
      global: {
        plugins: [PrimeVue, ConfirmationService, ToastService, createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<p />' } }] })],
      },
    })

    await attached.get('a.skip-link').trigger('click')

    expect(document.activeElement).toBe(attached.get('main').element)
    attached.unmount()
    holder.remove()
  })
})
