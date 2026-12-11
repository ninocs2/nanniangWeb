<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { CheckCircle2, LoaderCircle, XCircle } from 'lucide-vue-next'
import { activateAccount, isAuthSuccess } from '@/api/auth'

definePageMeta({
  titleKey: 'auth.pageTitle.activate'
})

type ActivationState = 'loading' | 'success' | 'error'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const state = ref<ActivationState>('loading')
const message = ref(t('auth.activate.loadingMessage'))
const activatedAccount = ref('')
const stateClass = computed(() => ({
  'activation-icon--loading': state.value === 'loading',
  'activation-icon--success': state.value === 'success',
  'activation-icon--error': state.value === 'error'
}))

const token = computed(() => {
  const value = route.query.token
  return (Array.isArray(value) ? value[0] : value)?.trim() || ''
})

const errorMessage = (error: unknown) => {
  if (typeof error !== 'object' || error === null) return t('auth.errors.activateFailedRetry')
  const response = 'response' in error
    ? (error as { response?: { _data?: Record<string, unknown> } }).response
    : undefined
  const payload = response?._data
  const value = payload?.message || payload?.msg || payload?.statusMessage
  return typeof value === 'string' && value.trim() ? value : t('auth.errors.activateFailedLinkExpired')
}

const activate = async () => {
  if (!token.value) {
    state.value = 'error'
    message.value = t('auth.errors.activateMissingToken')
    return
  }

  state.value = 'loading'
  message.value = t('auth.activate.loadingMessage')
  try {
    const response = await activateAccount($api, token.value)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.activateFailed'))
    }
    activatedAccount.value = response.data.account
    state.value = 'success'
    message.value = t('auth.activate.successMessage')
    void router.replace({ path: route.path })
  } catch (error) {
    state.value = 'error'
    message.value = errorMessage(error)
  }
}

useSeoMeta({
  description: () => t('auth.activate.seoDescription', { site: t('common.siteName') })
})

onMounted(() => {
  void activate()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="activation-page">
    <section
      class="activation-card"
      role="status"
      aria-live="polite"
    >
      <div
        class="activation-icon"
        :class="stateClass"
      >
        <LoaderCircle
          v-if="state === 'loading'"
          class="activation-spinner"
          :size="30"
        />
        <CheckCircle2
          v-else-if="state === 'success'"
          :size="30"
        />
        <XCircle
          v-else
          :size="30"
        />
      </div>

      <h1>
        {{ state === 'loading'
          ? t('auth.activate.loadingTitle')
          : state === 'success'
            ? t('auth.activate.successTitle')
            : t('auth.activate.errorTitle') }}
      </h1>
      <p class="activation-message">
        {{ message }}
      </p>
      <p
        v-if="activatedAccount"
        class="activation-account"
      >
        {{ t('auth.activate.accountLabel', { account: activatedAccount }) }}
      </p>

      <div class="activation-actions">
        <NuxtLink
          v-if="state === 'success'"
          to="/Taffy?login=1"
          class="activation-button"
        >
          {{ t('auth.activate.goLogin') }}
        </NuxtLink>
        <NuxtLink
          v-else-if="state === 'error'"
          to="/"
          class="activation-button activation-button--secondary"
        >
          {{ t('auth.activate.backHome') }}
        </NuxtLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.activation-page {
  display: grid;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 2rem;
  color: var(--nn-text);
  background:
    radial-gradient(circle at 50% 20%, rgb(91 206 250 / 16%), transparent 32rem),
    var(--nn-canvas);
  place-items: center;
}

.activation-card {
  width: min(100%, 460px);
  padding: 2.5rem;
  text-align: center;
  background: var(--nn-surface);
  border: 1px solid rgb(148 163 184 / 20%);
  border-radius: 20px;
  box-shadow: 0 24px 70px rgb(0 0 0 / 38%);
}

.activation-icon {
  display: grid;
  width: 58px;
  height: 58px;
  margin: 0 auto 1rem;
  border: 1px solid;
  border-radius: 17px;
  place-items: center;
}

.activation-icon--loading {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-color: rgb(91 206 250 / 24%);
}

.activation-icon--success {
  color: #4ade80;
  background: rgb(34 197 94 / 12%);
  border-color: rgb(74 222 128 / 24%);
}

.activation-icon--error {
  color: #fb7185;
  background: rgb(244 63 94 / 12%);
  border-color: rgb(251 113 133 / 24%);
}

.activation-spinner {
  animation: activation-spin 0.9s linear infinite;
}

.activation-card h1 {
  margin: 0;
  font-size: 1.65rem;
}

.activation-message {
  margin: 0.75rem 0 0;
  color: var(--nn-text-muted);
  line-height: 1.7;
}

.activation-account {
  margin: 0.8rem 0 0;
  color: var(--nn-sky);
  font-weight: 600;
}

.activation-actions {
  margin-top: 1.5rem;
}

.activation-button {
  display: inline-flex;
  min-width: 150px;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  color: var(--nn-ink);
  font-weight: 600;
  text-decoration: none;
  background: var(--nn-brand);
  border-radius: 10px;
  transition: background-color 0.2s ease, transform 0.2s ease;
}

.activation-button:hover {
  background: var(--nn-brand);
  transform: translateY(-1px);
}

.activation-button--secondary {
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
}

.activation-button--secondary:hover {
  background: var(--nn-fill-hover);
}

@keyframes activation-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 480px) {
  .activation-page {
    padding: 1rem;
  }

  .activation-card {
    padding: 2rem 1.25rem;
    border-radius: 16px;
  }
}
</style>
