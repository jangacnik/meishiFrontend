<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import PasswordInput from '../components/PasswordInput.vue'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import * as api from '../lib/api'
import { ApiError } from '../lib/api'
import type { MeUser, ProfileUpdate } from '../lib/api'
import { errorMessage } from '../lib/messages'
import EditableRow from '../components/EditableRow.vue'
import { shortDate } from '../lib/dates'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const confirm = useConfirm()
const toast = useToast()

const me = ref<MeUser | null>(null)
const error = ref<string | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)
const deletionPending = ref(false)

type Row = 'nickname' | 'email' | 'address' | 'password'
const openRow = ref<Row | null>(null)

const email = ref('')
const addressLine1 = ref('')
const addressLine2 = ref('')
const postalCode = ref('')
const city = ref('')
const country = ref('')
const emailError = ref<string | null>(null)

const nicknameInput = ref(auth.nickname ?? '')
const nicknameError = ref<string | null>(null)
const savingNickname = ref(false)

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const passwordError = ref<string | null>(null)
const passwordSubmitted = ref(false)
const confirmPasswordError = computed(() =>
  (passwordSubmitted.value || confirmPassword.value) && newPassword.value !== confirmPassword.value
    ? 'Passwords do not match.'
    : null,
)
const currentPasswordError = ref<string | null>(null)
const newPasswordError = ref<string | null>(null)
const changingPassword = ref(false)

watch(email, () => (emailError.value = null))
watch(currentPassword, () => (currentPasswordError.value = null))
watch(newPassword, () => (newPasswordError.value = null))

const savedAddress = computed(() => {
  const user = me.value
  return [user?.addressLine1, user?.addressLine2, user?.postalCode, user?.city, user?.country].filter(Boolean).join(', ')
})

function open(row: Row) {
  if (me.value) applyToForm(me.value)
  nicknameInput.value = auth.nickname ?? ''
  clearPasswords()
  error.value = null
  emailError.value = null
  nicknameError.value = null
  passwordError.value = null
  currentPasswordError.value = null
  newPasswordError.value = null
  openRow.value = row
}

function closeRow() {
  openRow.value = null
}

function clearPasswords() {
  currentPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  passwordSubmitted.value = false
}

function applyToForm(user: MeUser) {
  email.value = user.email ?? ''
  addressLine1.value = user.addressLine1 ?? ''
  addressLine2.value = user.addressLine2 ?? ''
  postalCode.value = user.postalCode ?? ''
  city.value = user.city ?? ''
  country.value = user.country ?? ''
}

async function load() {
  if (!auth.token) return
  loading.value = true
  loadError.value = null
  try {
    me.value = await api.getMe(auth.token)
    applyToForm(me.value)
  } catch (e) {
    loadError.value = errorMessage(e, 'Could not load your profile.')
  } finally {
    loading.value = false
  }
}

async function saveProfile(fields: ProfileUpdate, summary: string) {
  if (!auth.token) return
  error.value = null
  saving.value = true
  try {
    me.value = await api.updateMe(auth.token, fields)
    toast.add({ severity: 'success', summary, life: 3000 })
    closeRow()
  } catch (e) {
    error.value = errorMessage(e, 'Could not save your changes.')
  } finally {
    saving.value = false
  }
}

async function saveEmail() {
  emailError.value = email.value && !/^\S+@\S+\.\S+$/.test(email.value) ? 'Enter a valid email address.' : null
  if (emailError.value) return
  await saveProfile({ email: email.value }, 'Email saved')
}

function saveAddress() {
  return saveProfile(
    {
      addressLine1: addressLine1.value,
      addressLine2: addressLine2.value,
      postalCode: postalCode.value,
      city: city.value,
      country: country.value,
    },
    'Address saved',
  )
}

async function saveNickname() {
  if (!auth.token) return
  nicknameError.value = null
  if (!nicknameInput.value.trim()) {
    nicknameError.value = 'Choose a nickname.'
    return
  }
  savingNickname.value = true
  try {
    await api.updateMyNickname(auth.token, nicknameInput.value)
    auth.setNickname(nicknameInput.value)
    toast.add({ severity: 'success', summary: 'Nickname saved', life: 3000 })
    closeRow()
  } catch (e) {
    nicknameError.value = errorMessage(e, 'Could not update your nickname.')
  } finally {
    savingNickname.value = false
  }
}

async function changePassword() {
  if (!auth.token) return
  passwordError.value = null
  passwordSubmitted.value = true
  currentPasswordError.value = currentPassword.value ? null : 'Enter your current password.'
  newPasswordError.value = newPassword.value ? null : 'Choose a new password.'
  if (currentPasswordError.value || newPasswordError.value || confirmPasswordError.value) return
  changingPassword.value = true
  try {
    await api.changeMyPassword(auth.token, currentPassword.value, newPassword.value)
    toast.add({ severity: 'success', summary: 'Password changed', life: 3000 })
    closeRow()
  } catch (e) {
    passwordError.value =
      e instanceof ApiError && e.status === 401
        ? 'Current password is incorrect.'
        : errorMessage(e, 'Could not change your password.')
  } finally {
    changingPassword.value = false
  }
}

async function runDeletionAction(action: (token: string) => Promise<MeUser>, successSummary: string, failureSummary: string) {
  if (!auth.token || deletionPending.value) return
  deletionPending.value = true
  try {
    me.value = await action(auth.token)
    toast.add({ severity: 'info', summary: successSummary, life: 3000 })
  } catch (e) {
    toast.add({
      severity: 'error',
      summary: failureSummary,
      detail: errorMessage(e, failureSummary),
      life: 5000,
    })
  } finally {
    deletionPending.value = false
  }
}

function confirmRequestDeletion() {
  confirm.require({
    header: 'Ask to delete my account',
    message: "This flags your account for an admin to review and delete. You can cancel the request any time before then.",
    acceptLabel: 'Ask to delete',
    acceptProps: { severity: 'danger' },
    rejectProps: { severity: 'secondary' },
    rejectLabel: 'Cancel',
    accept: () => runDeletionAction(api.requestDeletion, 'Deletion requested', 'Could not request deletion'),
  })
}

function cancelRequest() {
  return runDeletionAction(api.cancelDeletionRequest, 'Deletion request cancelled', 'Could not cancel request')
}

onMounted(load)

const APPS = [
  { name: 'Card Crawl', about: 'Find card shops near you', url: 'https://card-crawl.gacnik.dev' },
  { name: 'TCG Vault', about: 'Your cards and decks', url: 'https://vault.gacnik.dev' },
]
</script>

<template>
  <div class="page">
    <header class="page-head">
      <h1>{{ auth.nickname }}</h1>
      <p v-if="me" class="muted joined">{{ auth.isAdmin ? 'Admin' : 'Member' }}, joined {{ shortDate(me.createdAt) }}</p>
    </header>

    <p v-if="loading" class="muted" role="status">Loading your account…</p>
    <Message v-else-if="loadError" severity="error">
      {{ loadError }}
      <Button label="Retry" severity="secondary" @click="load" />
    </Message>
    <ul v-else class="rows">
      <EditableRow
        label="Nickname"
        :value="auth.nickname ?? ''"
        :open="openRow === 'nickname'"
        :saving="savingNickname"
        @open="open('nickname')"
        @cancel="closeRow"
        @save="saveNickname"
      >
        <div class="field">
          <label for="nickname">Nickname</label>
          <InputText
            id="nickname"
            v-model="nicknameInput"
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            :invalid="!!nicknameError"
            :aria-invalid="!!nicknameError"
            :aria-describedby="nicknameError ? 'nickname-error' : undefined"
          />
          <Message v-if="nicknameError" id="nickname-error" severity="error" size="small" variant="simple">
            {{ nicknameError }}
          </Message>
        </div>
      </EditableRow>
      <EditableRow
        label="Email"
        :value="me?.email || 'Not added'"
        :open="openRow === 'email'"
        :saving="saving"
        @open="open('email')"
        @cancel="closeRow"
        @save="saveEmail"
      >
        <Message v-if="error" severity="error">{{ error }}</Message>
        <div class="field">
          <label for="email">Email address</label>
          <InputText
            id="email"
            v-model="email"
            type="email"
            placeholder="you@example.com"
            autocomplete="email"
            autocapitalize="off"
            spellcheck="false"
            :invalid="!!emailError"
            :aria-invalid="!!emailError"
            :aria-describedby="emailError ? 'email-error' : undefined"
          />
          <Message v-if="emailError" id="email-error" severity="error" size="small" variant="simple">
            {{ emailError }}
          </Message>
        </div>
      </EditableRow>
      <EditableRow
        label="Address"
        :value="savedAddress || 'Not added'"
        :open="openRow === 'address'"
        :saving="saving"
        @open="open('address')"
        @cancel="closeRow"
        @save="saveAddress"
      >
        <Message v-if="error" severity="error">{{ error }}</Message>
        <div class="field">
          <label for="addressLine1">Address line 1</label>
          <InputText id="addressLine1" v-model="addressLine1" autocomplete="address-line1" />
        </div>
        <div class="field">
          <label for="addressLine2">Address line 2</label>
          <InputText id="addressLine2" v-model="addressLine2" autocomplete="address-line2" />
        </div>
        <div class="row">
          <div class="field" style="flex: 1; min-width: 8rem">
            <label for="postalCode">Postal code</label>
            <InputText id="postalCode" v-model="postalCode" autocomplete="postal-code" />
          </div>
          <div class="field" style="flex: 2; min-width: 10rem">
            <label for="city">City</label>
            <InputText id="city" v-model="city" autocomplete="address-level2" />
          </div>
        </div>
        <div class="field">
          <label for="country">Country</label>
          <InputText id="country" v-model="country" autocomplete="country-name" />
        </div>
      </EditableRow>
      <EditableRow
        label="Password"
        value="Change password"
        :open="openRow === 'password'"
        :saving="changingPassword"
        @open="open('password')"
        @cancel="closeRow"
        @save="changePassword"
      >
        <Message v-if="passwordError" severity="error">{{ passwordError }}</Message>
        <div class="field">
          <label for="currentPassword">Current password</label>
          <PasswordInput
            v-model="currentPassword"
            input-id="currentPassword"
            :feedback="false"
            fluid
            :invalid="!!currentPasswordError"
            :input-props="{
              required: true,
              autocomplete: 'current-password',
              'aria-invalid': !!currentPasswordError,
              'aria-describedby': currentPasswordError ? 'currentPassword-error' : undefined,
            }"
          />
          <Message v-if="currentPasswordError" id="currentPassword-error" severity="error" size="small" variant="simple">
            {{ currentPasswordError }}
          </Message>
        </div>
        <div class="field">
          <label for="newPassword">New password</label>
          <PasswordInput
            v-model="newPassword"
            input-id="newPassword"
            :feedback="false"
            fluid
            :invalid="!!newPasswordError"
            :input-props="{
              required: true,
              autocomplete: 'new-password',
              'aria-invalid': !!newPasswordError,
              'aria-describedby': newPasswordError ? 'newPassword-error' : undefined,
            }"
          />
          <Message v-if="newPasswordError" id="newPassword-error" severity="error" size="small" variant="simple">
            {{ newPasswordError }}
          </Message>
        </div>
        <div class="field">
          <label for="confirmPassword">Confirm new password</label>
          <PasswordInput
            v-model="confirmPassword"
            input-id="confirmPassword"
            :feedback="false"
            fluid
            :invalid="!!confirmPasswordError"
            :input-props="{
              required: true,
              autocomplete: 'new-password',
              'aria-invalid': !!confirmPasswordError,
              'aria-describedby': confirmPasswordError ? 'confirmPassword-error' : undefined,
            }"
          />
          <Message v-if="confirmPasswordError" id="confirmPassword-error" severity="error" size="small" variant="simple">
            {{ confirmPasswordError }}
          </Message>
        </div>
      </EditableRow>
    </ul>

    <h2 class="apps-title">Your apps</h2>
    <div class="apps">
      <a v-for="app in APPS" :key="app.url" :href="app.url" target="_blank" rel="noopener">
        <strong>{{ app.name }}</strong>
        <span class="muted">{{ app.about }}</span>
        <span class="sr-only">(opens in new tab)</span>
      </a>
    </div>

    <template v-if="me">
      <div v-if="me.deletionRequestedAt" class="stack">
        <p class="leaving">You asked to delete your account on {{ shortDate(me.deletionRequestedAt) }}. An admin will review it.</p>
        <Button class="keep" severity="secondary" label="Keep my account" :loading="deletionPending" @click="cancelRequest" />
      </div>
      <button v-else type="button" class="danger-link" :disabled="deletionPending" @click="confirmRequestDeletion">
        Ask to delete my account
      </button>
    </template>
  </div>
</template>

<style scoped>
.joined {
  margin: 0;
  font-size: 0.9rem;
  text-align: right;
}
.apps-title {
  margin-top: 2rem;
}
.apps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: 0.5rem;
  margin-bottom: 1.25rem;
}
.apps a {
  display: grid;
  padding: 0.75rem 1rem;
  border-radius: 0.9rem;
  background: var(--quiet);
  color: var(--ink);
  text-decoration: none;
}
.apps a:hover {
  background: var(--line);
}
.apps strong {
  font-weight: 600;
}
.apps .muted {
  font-size: 0.9rem;
}
.leaving {
  margin: 0;
}
.keep {
  align-self: flex-start;
}
</style>
