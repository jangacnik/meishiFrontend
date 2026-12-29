<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import PasswordInput from '../components/PasswordInput.vue'
import Select from 'primevue/select'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import * as api from '../lib/api'
import type { AdminProfileUpdate, Role, UserSummary } from '../lib/api'
import { shortDate } from '../lib/dates'
import { errorMessage } from '../lib/messages'
import AppIcon from '../components/AppIcon.vue'
import UserActions from '../components/UserActions.vue'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const confirm = useConfirm()
const toast = useToast()
const users = ref<UserSummary[]>([])
const error = ref<string | null>(null)
const loading = ref(false)
const creating = ref(false)
const createError = ref<string | null>(null)
const busyUserId = ref<string | null>(null)

const roleOptions: { label: string; value: Role }[] = [
  { label: 'Member', value: 'USER' },
  { label: 'Admin', value: 'ADMIN' },
]

const search = ref('')
const openUserId = ref<string | null>(null)
const shownUsers = computed(() => {
  const wanted = search.value.trim().toLowerCase()
  return users.value.filter((user) => nameOf(user).toLowerCase().includes(wanted))
})

const createDialogOpen = ref(false)
const createRole = ref<Role>('USER')
const createdActivationKey = ref<string | null>(null)
const copied = ref(false)

const editDialogOpen = ref(false)
const editUserId = ref<string | null>(null)
const editError = ref<string | null>(null)
const editSaving = ref(false)
const editFields = ref({
  nickname: '',
  email: '',
  phone: '',
  firstName: '',
  lastName: '',
  addressLine1: '',
  addressLine2: '',
  postalCode: '',
  city: '',
  country: '',
})

const passwordDialogOpen = ref(false)
const passwordUserId = ref<string | null>(null)
const passwordError = ref<string | null>(null)
const passwordSaving = ref(false)
const newPassword = ref('')

async function refresh() {
  if (!auth.token) return
  error.value = null
  loading.value = true
  try {
    users.value = await api.listUsers(auth.token)
  } catch (e) {
    error.value = errorMessage(e, 'Could not load users.')
  } finally {
    loading.value = false
  }
}

async function submitCreate() {
  if (!auth.token || creating.value) return
  creating.value = true
  createError.value = null
  try {
    const created = await api.createUser(auth.token, createRole.value)
    createdActivationKey.value = created.activationKey
    copied.value = false
    await refresh()
  } catch (e) {
    createError.value = errorMessage(e, 'Could not create the user.')
  } finally {
    creating.value = false
  }
}

const registrationLink = computed(() => `${window.location.origin}/register?key=${encodeURIComponent(createdActivationKey.value ?? '')}`)

async function copyRegistrationLink() {
  try {
    await navigator.clipboard.writeText(registrationLink.value)
    copied.value = true
    toast.add({ severity: 'success', summary: 'Copied to clipboard', life: 2000 })
  } catch {
    toast.add({ severity: 'error', summary: 'Could not copy', detail: 'Select and copy the link manually.', life: 5000 })
  }
}

async function runRowAction(user: UserSummary, failureSummary: string, action: () => Promise<void>) {
  busyUserId.value = user.id
  try {
    await action()
    await refresh()
  } catch (e) {
    toast.add({
      severity: 'error',
      summary: failureSummary,
      detail: errorMessage(e, failureSummary),
      life: 5000,
    })
  } finally {
    busyUserId.value = null
  }
}

function nameOf(user: UserSummary) {
  return user.nickname ?? 'Not registered yet'
}

function roleName(role: Role) {
  return role === 'ADMIN' ? 'Admin' : 'Member'
}

function stateOf(user: UserSummary) {
  const frozen = user.status === 'FROZEN'
  if (user.deletionRequestedAt) return `${frozen ? 'Frozen, asked' : 'Asked'} to be deleted on ${shortDate(user.deletionRequestedAt)}`
  if (frozen) return 'Frozen, cannot sign in'
  return `${roleName(user.role)}, ${user.activated ? 'joined' : 'invited'} ${shortDate(user.createdAt)}`
}

function changeRole(user: UserSummary, role: Role) {
  return runRowAction(user, 'Failed to update role', async () => {
    if (auth.token) await api.updateUserRole(auth.token, user.id, role)
  })
}

function isSelf(user: UserSummary) {
  return user.id === auth.claims?.sub
}

function confirmRoleChange(user: UserSummary) {
  const role: Role = user.role === 'ADMIN' ? 'USER' : 'ADMIN'
  confirm.require({
    header: 'Change role',
    message: `Change ${nameOf(user)} to ${roleName(role).toLowerCase()}?`,
    acceptLabel: 'Change role',
    rejectProps: { severity: 'secondary' },
    rejectLabel: 'Cancel',
    accept: () => changeRole(user, role),
  })
}

function freeze(user: UserSummary) {
  return runRowAction(user, 'Failed to freeze account', async () => {
    if (!auth.token) return
    await api.updateUserStatus(auth.token, user.id, 'FROZEN')
    toast.add({ severity: 'success', summary: 'Account frozen', life: 2500 })
  })
}

function unfreeze(user: UserSummary) {
  return runRowAction(user, 'Failed to unfreeze account', async () => {
    if (!auth.token) return
    await api.updateUserStatus(auth.token, user.id, 'ACTIVE')
    toast.add({ severity: 'success', summary: 'Account unfrozen', life: 2500 })
  })
}

function confirmFreeze(user: UserSummary) {
  const label = nameOf(user)
  confirm.require({
    header: 'Freeze user',
    message: `Freeze ${label}? They won't be able to sign in to Meishi or any app that uses it until unfrozen.`,
    acceptLabel: 'Freeze',
    rejectProps: { severity: 'secondary' },
    rejectLabel: 'Cancel',
    accept: () => freeze(user),
  })
}

function remove(user: UserSummary) {
  return runRowAction(user, 'Failed to delete user', async () => {
    if (!auth.token) return
    await api.deleteUser(auth.token, user.id)
    toast.add({ severity: 'success', summary: 'User deleted', life: 2500 })
  })
}

function confirmRemove(user: UserSummary) {
  const label = nameOf(user)
  confirm.require({
    header: 'Delete user',
    message: `Delete ${label}? This can't be undone.`,
    acceptLabel: 'Delete',
    acceptProps: { severity: 'danger' },
    rejectProps: { severity: 'secondary' },
    rejectLabel: 'Cancel',
    accept: () => remove(user),
  })
}

function confirmRemoveRequested(user: UserSummary) {
  const label = nameOf(user)
  confirm.require({
    header: 'Delete user',
    message: `${label} requested account deletion. Delete their account now?`,
    acceptLabel: 'Delete user',
    acceptProps: { severity: 'danger' },
    rejectProps: { severity: 'secondary' },
    rejectLabel: 'Not yet',
    accept: () => remove(user),
  })
}

function requestRemove(user: UserSummary) {
  return user.deletionRequestedAt ? confirmRemoveRequested(user) : confirmRemove(user)
}

function openCreateDialog() {
  createRole.value = 'USER'
  createdActivationKey.value = null
  createError.value = null
  copied.value = false
  createDialogOpen.value = true
}

function openEditDialog(user: UserSummary) {
  editUserId.value = user.id
  editError.value = null
  editFields.value = {
    nickname: user.nickname ?? '',
    email: '',
    phone: '',
    firstName: '',
    lastName: '',
    addressLine1: '',
    addressLine2: '',
    postalCode: '',
    city: '',
    country: '',
  }
  editDialogOpen.value = true
}

async function submitEdit() {
  if (!auth.token || !editUserId.value) return
  editSaving.value = true
  editError.value = null
  try {
    const fields: AdminProfileUpdate = {}
    for (const [key, value] of Object.entries(editFields.value)) {
      if (value) fields[key as keyof AdminProfileUpdate] = value
    }
    await api.adminUpdateUser(auth.token, editUserId.value, fields)
    toast.add({ severity: 'success', summary: 'User updated', life: 2500 })
    editDialogOpen.value = false
    await refresh()
  } catch (e) {
    editError.value = errorMessage(e, 'Could not update the user.')
  } finally {
    editSaving.value = false
  }
}

function openPasswordDialog(user: UserSummary) {
  passwordUserId.value = user.id
  passwordError.value = null
  newPassword.value = ''
  passwordDialogOpen.value = true
}

async function submitPassword() {
  if (!auth.token || !passwordUserId.value) return
  passwordSaving.value = true
  passwordError.value = null
  try {
    await api.adminSetPassword(auth.token, passwordUserId.value, newPassword.value)
    toast.add({ severity: 'success', summary: 'Password set', life: 2500 })
    passwordDialogOpen.value = false
  } catch (e) {
    passwordError.value = errorMessage(e, 'Could not set the password.')
  } finally {
    passwordSaving.value = false
  }
}

onMounted(refresh)
</script>

<template>
  <div class="page">
    <header class="page-head">
      <h1>Users</h1>
      <Button label="Add" @click="openCreateDialog" />
    </header>
    <Message v-if="error" severity="error">
      {{ error }}
      <Button label="Retry" severity="secondary" :loading="loading" @click="refresh" />
    </Message>

    <InputText v-model="search" class="find" type="search" aria-label="Find a user" placeholder="Find a user" autocapitalize="off" spellcheck="false" fluid />

    <p v-if="loading && users.length === 0" class="muted" role="status">Loading users…</p>
    <p v-else-if="shownUsers.length === 0 && !error" class="muted">{{ search ? 'Nobody has that name.' : 'No users' }}</p>
    <ul v-else class="rows">
      <li v-for="user in shownUsers" :key="user.id">
        <button
          type="button"
          class="row-button"
          :aria-expanded="openUserId === user.id"
          @click="openUserId = openUserId === user.id ? null : user.id"
        >
          <strong>{{ nameOf(user) }}</strong>
          <span class="muted">{{ stateOf(user) }}</span>
          <AppIcon name="chevron-down" :size="18" />
        </button>
        <UserActions
          v-if="openUserId === user.id"
          :user="user"
          :busy="busyUserId === user.id"
          :is-self="isSelf(user)"
          @edit="openEditDialog(user)"
          @set-password="openPasswordDialog(user)"
          @change-role="confirmRoleChange(user)"
          @freeze="confirmFreeze(user)"
          @unfreeze="unfreeze(user)"
          @remove="requestRemove(user)"
        />
      </li>
    </ul>

    <Dialog v-model:visible="createDialogOpen" header="Add a user" modal :style="{ width: 'min(28rem, 92vw)' }">
      <form v-if="!createdActivationKey" class="stack" @submit.prevent="submitCreate">
        <Message v-if="createError" severity="error">{{ createError }}</Message>
        <div class="field">
          <label for="role">Role</label>
          <Select id="role" v-model="createRole" :options="roleOptions" option-label="label" option-value="value" />
        </div>
        <div class="row">
          <Button type="submit" label="Create" :loading="creating" />
          <Button type="button" severity="secondary" label="Cancel" @click="createDialogOpen = false" />
        </div>
      </form>
      <div v-else class="stack">
        <p>Send this registration link to the new user. It is shown only once.</p>
        <code>{{ registrationLink }}</code>
        <div class="row">
          <Button class="icon-btn" severity="secondary" @click="copyRegistrationLink">
            <AppIcon :name="copied ? 'check' : 'copy'" />
            {{ copied ? 'Copied' : 'Copy link' }}
          </Button>
          <Button type="button" severity="secondary" label="Close" @click="createDialogOpen = false" />
        </div>
      </div>
    </Dialog>

    <Dialog v-model:visible="editDialogOpen" header="Edit user" modal :style="{ width: 'min(28rem, 92vw)' }">
      <form class="stack" @submit.prevent="submitEdit">
        <Message v-if="editError" severity="error">{{ editError }}</Message>
        <p class="field-hint">Current values are not shown. Empty fields are left unchanged.</p>
        <div class="field">
          <label for="editNickname">Nickname</label>
          <InputText id="editNickname" v-model="editFields.nickname" autofocus autocapitalize="off" spellcheck="false" />
        </div>
        <div class="field">
          <label for="editEmail">Email</label>
          <InputText id="editEmail" v-model="editFields.email" type="email" autocapitalize="off" spellcheck="false" />
        </div>
        <div class="field">
          <label for="editPhone">Phone</label>
          <InputText id="editPhone" v-model="editFields.phone" />
        </div>
        <div class="row">
          <div class="field" style="flex: 1">
            <label for="editFirstName">First name</label>
            <InputText id="editFirstName" v-model="editFields.firstName" />
          </div>
          <div class="field" style="flex: 1">
            <label for="editLastName">Last name</label>
            <InputText id="editLastName" v-model="editFields.lastName" />
          </div>
        </div>
        <div class="field">
          <label for="editAddressLine1">Address line 1</label>
          <InputText id="editAddressLine1" v-model="editFields.addressLine1" />
        </div>
        <div class="field">
          <label for="editAddressLine2">Address line 2</label>
          <InputText id="editAddressLine2" v-model="editFields.addressLine2" />
        </div>
        <div class="row">
          <div class="field" style="flex: 1; min-width: 8rem">
            <label for="editPostalCode">Postal code</label>
            <InputText id="editPostalCode" v-model="editFields.postalCode" />
          </div>
          <div class="field" style="flex: 2; min-width: 10rem">
            <label for="editCity">City</label>
            <InputText id="editCity" v-model="editFields.city" />
          </div>
        </div>
        <div class="field">
          <label for="editCountry">Country</label>
          <InputText id="editCountry" v-model="editFields.country" />
        </div>
        <div class="row">
          <Button type="submit" label="Save" :loading="editSaving" />
          <Button type="button" severity="secondary" label="Cancel" @click="editDialogOpen = false" />
        </div>
      </form>
    </Dialog>

    <Dialog v-model:visible="passwordDialogOpen" header="Set password" modal :style="{ width: 'min(28rem, 92vw)' }">
      <form class="stack" @submit.prevent="submitPassword">
        <Message v-if="passwordError" severity="error">{{ passwordError }}</Message>
        <div class="field">
          <label for="newUserPassword">New password</label>
          <PasswordInput
            v-model="newPassword"
            input-id="newUserPassword"
            :feedback="false"
            fluid
            :input-props="{ autocomplete: 'new-password', autofocus: true }"
          />
        </div>
        <div class="row">
          <Button type="submit" label="Set password" :loading="passwordSaving" />
          <Button type="button" severity="secondary" label="Cancel" @click="passwordDialogOpen = false" />
        </div>
      </form>
    </Dialog>
  </div>
</template>

<style scoped>
.find {
  margin-bottom: 1rem;
}
.row-button {
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr) 1.25rem;
}
.row-button strong {
  font-weight: 600;
}
.row-button .muted {
  font-size: 0.9rem;
}
.row-button[aria-expanded='true'] svg {
  rotate: 180deg;
}
@media (max-width: 640px) {
  .row-button {
    grid-template-columns: minmax(0, 1fr) 1.25rem;
    row-gap: 0.25rem;
  }
  .row-button .muted {
    grid-row: 2;
  }
  .row-button svg {
    grid-row: 1 / span 2;
    grid-column: 2;
  }
}
</style>
