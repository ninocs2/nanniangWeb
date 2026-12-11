<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next'
import {
  isAuthSuccess,
  isTotpChallenge,
  verifyTotpLogin,
  type LoginResult,
  type TotpChallenge
} from '@/api/auth'
import { alertService } from '@/utils/alertService'

const props = defineProps<{
  challenge: TotpChallenge
}>()

const emit = defineEmits<{
  success: [result: LoginResult]
  cancel: []
}>()

const { t } = useI18n()
const { $api } = useNuxtApp()
const code = ref('')
const loading = ref(false)

const submit = async () => {
  if (loading.value) return
  if (!/^\d{6}$/.test(code.value.trim())) {
    alertService.warning(t('auth.validation.totpCodeInvalid'))
    return
  }
  loading.value = true
  try {
    const response = await verifyTotpLogin(
      $api,
      props.challenge.totpChallengeToken,
      code.value.trim()
    )
    if (!isAuthSuccess(response) || !response.data || isTotpChallenge(response.data)) {
      throw new Error(response.message || response.msg || t('auth.errors.totpFailed'))
    }
    emit('success', response.data)
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    loading.value = false
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <div
      class="totp-overlay"
      @click.self="!loading && emit('cancel')"
    >
      <form
        class="totp-dialog"
        @submit.prevent="submit"
      >
        <div class="totp-dialog-icon">
          <ShieldCheck :size="28" />
        </div>
        <h2>{{ t('auth.totp.title') }}</h2>
        <p>{{ t('auth.totp.description') }}</p>
        <input
          v-model="code"
          type="text"
          inputmode="numeric"
          maxlength="6"
          autocomplete="one-time-code"
          :placeholder="t('auth.totp.placeholder')"
          :disabled="loading"
          autofocus
        >
        <button
          type="submit"
          class="totp-submit"
          :disabled="loading || !/^\d{6}$/.test(code.trim())"
        >
          {{ loading ? t('auth.totp.verifying') : t('auth.totp.submit') }}
        </button>
        <button
          type="button"
          class="totp-cancel"
          :disabled="loading"
          @click="emit('cancel')"
        >
          {{ t('auth.totp.cancel') }}
        </button>
      </form>
    </div>
  </Teleport>
</template>

<style scoped>
.totp-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2200;
  padding: 1rem;
  background: var(--nn-overlay);
  backdrop-filter: blur(7px);
  place-items: center;
}

.totp-dialog {
  display: grid;
  width: min(100%, 380px);
  justify-items: center;
  gap: 0.8rem;
  padding: 1.5rem;
  text-align: center;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.totp-dialog-icon {
  display: grid;
  width: 58px;
  height: 58px;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 24%);
  border-radius: 17px;
  place-items: center;
}

.totp-dialog h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.2rem;
}

.totp-dialog p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.6;
}

.totp-dialog input {
  width: 100%;
  height: 54px;
  color: var(--nn-text);
  font: inherit;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: 0.35em;
  text-align: center;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
  outline: none;
}

.totp-dialog input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 22%);
}

.totp-submit {
  width: 100%;
  min-height: 44px;
  color: var(--nn-ink);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.totp-submit:disabled {
  cursor: wait;
  opacity: 0.55;
}

.totp-cancel {
  padding: 0.2rem 0.5rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.totp-cancel:hover {
  color: var(--nn-text);
}
</style>
