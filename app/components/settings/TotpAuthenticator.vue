<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import QRCode from 'qrcode'
import { Check, Copy, KeyRound, ShieldCheck, ShieldOff } from 'lucide-vue-next'
import {
  beginTotpSetup,
  disableTotp,
  enableTotp,
  type TotpSetupResult
} from '@/api/users'
import { isAuthSuccess } from '@/api/auth'
import { alertService } from '@/utils/alertService'

const { t } = useI18n()
const { $api } = useNuxtApp()
const { session, accessToken, setSession } = useAuthSession()
const enabled = computed(() => session.value?.user.totpEnabled === true)
const setupOpen = ref(false)
const disabling = ref(false)
const busy = ref(false)
const currentPassword = ref('')
const setup = ref<TotpSetupResult | null>(null)
const qrCode = ref('')
const code = ref('')
const disableCode = ref('')

const resetSetup = () => {
  currentPassword.value = ''
  setup.value = null
  qrCode.value = ''
  code.value = ''
}

const beginSetup = async () => {
  if (busy.value || !accessToken.value) return
  if (!currentPassword.value) {
    alertService.warning(t('settings.totp.errors.passwordRequired'))
    return
  }
  busy.value = true
  try {
    const response = await beginTotpSetup(
      $api, accessToken.value, currentPassword.value
    )
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.totp.errors.setupFailed'))
    }
    setup.value = response.data
    qrCode.value = await QRCode.toDataURL(response.data.otpauthUri, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M'
    })
    alertService.success(t('settings.totp.toast.scanQr'))
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    busy.value = false
  }
}

const confirmEnable = async () => {
  if (busy.value || !accessToken.value || !setup.value) return
  if (!/^\d{6}$/.test(code.value.trim())) {
    alertService.warning(t('settings.totp.errors.codeRequired'))
    return
  }
  busy.value = true
  try {
    const response = await enableTotp($api, accessToken.value, code.value.trim())
    if (!isAuthSuccess(response)) {
      throw new Error(response.message || response.msg || t('settings.totp.errors.enableFailed'))
    }
    if (session.value) {
      setSession({
        ...session.value,
        user: { ...session.value.user, totpEnabled: true }
      })
    }
    setupOpen.value = false
    resetSetup()
    alertService.success(t('settings.totp.toast.enabled'))
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    busy.value = false
  }
}

const confirmDisable = async () => {
  if (busy.value || !accessToken.value) return
  if (!currentPassword.value) {
    alertService.warning(t('settings.totp.errors.passwordRequired'))
    return
  }
  if (!/^\d{6}$/.test(disableCode.value.trim())) {
    alertService.warning(t('settings.totp.errors.currentCodeRequired'))
    return
  }
  busy.value = true
  try {
    const response = await disableTotp(
      $api,
      accessToken.value,
      currentPassword.value,
      disableCode.value.trim()
    )
    if (!isAuthSuccess(response)) {
      throw new Error(response.message || response.msg || t('settings.totp.errors.disableFailed'))
    }
    if (session.value) {
      setSession({
        ...session.value,
        user: { ...session.value.user, totpEnabled: false }
      })
    }
    disabling.value = false
    currentPassword.value = ''
    disableCode.value = ''
    alertService.success(t('settings.totp.toast.disabled'))
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    busy.value = false
  }
}

const copySecret = async () => {
  if (!setup.value?.secret) return
  try {
    await navigator.clipboard.writeText(setup.value.secret)
    alertService.success(t('settings.totp.toast.secretCopied'))
  } catch {
    alertService.warning(t('settings.totp.toast.copyFailed'))
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section class="settings-section totp-section">
    <div class="section-heading action-heading">
      <div>
        <h2>{{ t('settings.totp.title') }}</h2>
        <p>{{ t('settings.totp.lead') }}</p>
      </div>
      <span
        class="totp-status"
        :class="{ active: enabled }"
      >
        <ShieldCheck :size="15" />
        {{ enabled ? t('settings.totp.enabled') : t('settings.totp.disabled') }}
      </span>
    </div>

    <div
      v-if="!setupOpen && !disabling"
      class="totp-summary"
    >
      <div class="totp-summary-icon">
        <KeyRound :size="20" />
      </div>
      <p>
        {{ enabled
          ? t('settings.totp.summaryEnabled')
          : t('settings.totp.summaryDisabled') }}
      </p>
      <button
        type="button"
        class="primary-btn"
        @click="enabled ? (disabling = true) : (setupOpen = true)"
      >
        {{ enabled ? t('settings.totp.disable') : t('settings.totp.start') }}
      </button>
    </div>

    <form
      v-else-if="setupOpen"
      class="security-form totp-form"
      @submit.prevent="setup ? confirmEnable() : beginSetup()"
    >
      <template v-if="!setup">
        <label class="form-field">
          <span>{{ t('settings.totp.currentPassword') }}</span>
          <input
            v-model="currentPassword"
            type="password"
            class="text-input"
            autocomplete="current-password"
            :disabled="busy"
          >
        </label>
        <div class="totp-form-actions">
          <button
            type="button"
            class="secondary-btn"
            :disabled="busy"
            @click="setupOpen = false; resetSetup()"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="submit"
            class="primary-btn"
            :disabled="busy"
          >
            {{ busy ? t('settings.totp.generating') : t('settings.totp.generate') }}
          </button>
        </div>
      </template>

      <template v-else>
        <div class="totp-setup">
          <img
            :src="qrCode"
            :alt="t('settings.totp.qrAlt')"
            class="totp-qr"
          >
          <div>
            <h3>{{ t('settings.totp.scanTitle') }}</h3>
            <p>{{ t('settings.totp.scanLead') }}</p>
            <div class="totp-secret">
              <code>{{ setup.secret }}</code>
              <button
                type="button"
                :aria-label="t('settings.totp.copySecretAria')"
                @click="copySecret"
              >
                <Copy :size="15" />
              </button>
            </div>
          </div>
        </div>
        <label class="form-field">
          <span>{{ t('settings.totp.code') }}</span>
          <input
            v-model="code"
            type="text"
            class="text-input"
            inputmode="numeric"
            maxlength="6"
            autocomplete="one-time-code"
            :placeholder="t('settings.totp.codePlaceholder')"
            :disabled="busy"
          >
        </label>
        <div class="totp-form-actions">
          <button
            type="button"
            class="secondary-btn"
            :disabled="busy"
            @click="setupOpen = false; resetSetup()"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="submit"
            class="primary-btn"
            :disabled="busy"
          >
            <Check :size="16" />
            {{ busy ? t('settings.totp.verifying') : t('settings.totp.verify') }}
          </button>
        </div>
      </template>
    </form>

    <form
      v-else
      class="security-form totp-form"
      @submit.prevent="confirmDisable"
    >
      <div class="totp-disable-warning">
        <ShieldOff :size="18" />
        {{ t('settings.totp.disableWarning') }}
      </div>
      <label class="form-field">
        <span>{{ t('settings.totp.currentPassword') }}</span>
        <input
          v-model="currentPassword"
          type="password"
          class="text-input"
          autocomplete="current-password"
          :disabled="busy"
        >
      </label>
      <label class="form-field">
        <span>{{ t('settings.totp.currentCode') }}</span>
        <input
          v-model="disableCode"
          type="text"
          class="text-input"
          inputmode="numeric"
          maxlength="6"
          autocomplete="one-time-code"
          :disabled="busy"
        >
      </label>
      <div class="totp-form-actions">
        <button
          type="button"
          class="secondary-btn"
          :disabled="busy"
          @click="disabling = false; currentPassword = ''; disableCode = ''"
        >
          {{ t('common.cancel') }}
        </button>
        <button
          type="submit"
          class="danger-btn"
          :disabled="busy"
        >
          {{ busy ? t('settings.totp.disabling') : t('settings.totp.confirmDisable') }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.settings-section {
  padding: 1.4rem;
  margin-top: 1.2rem;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.action-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.section-heading h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.05rem;
}

.section-heading p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.totp-section {
  border-color: rgb(91 206 250 / 24%);
}

.totp-status {
  display: inline-flex;
  min-height: 30px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.65rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  font-weight: 650;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
}

.totp-status.active {
  color: #86efac;
  background: rgb(22 101 52 / 18%);
  border-color: rgb(74 222 128 / 26%);
}

.totp-summary {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-top: 1rem;
}

.totp-summary-icon {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border-radius: 11px;
  place-items: center;
}

.totp-summary p {
  min-width: 0;
  flex: 1;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.55;
}

.totp-form {
  display: grid;
  gap: 0.8rem;
  max-width: 640px;
  margin-top: 1rem;
}

.form-field {
  display: grid;
  gap: 0.4rem;
}

.form-field > span {
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  font-weight: 600;
}

.text-input {
  width: 100%;
  height: 42px;
  padding: 0 0.8rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.88rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 9px;
  outline: none;
}

.text-input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 20%);
}

.primary-btn,
.secondary-btn,
.danger-btn {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.85rem;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  border-radius: 9px;
}

.primary-btn {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 0;
}

.secondary-btn {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 24%);
}

.danger-btn {
  color: #fff;
  background: #b91c1c;
  border: 1px solid #ef4444;
}

.primary-btn:disabled,
.secondary-btn:disabled,
.danger-btn:disabled {
  cursor: wait;
  opacity: 0.55;
}

.totp-form-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
}

.totp-setup {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 1rem;
  padding: 1rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.totp-qr {
  width: 220px;
  height: 220px;
  padding: 0.35rem;
  background: #fff;
  border-radius: 10px;
}

.totp-setup h3 {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.92rem;
}

.totp-setup p {
  margin: 0.45rem 0 0.8rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
}

.totp-secret {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 0.65rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 9px;
}

.totp-secret code {
  min-width: 0;
  flex: 1;
  overflow-wrap: anywhere;
  color: var(--nn-text);
  font-size: 0.74rem;
}

.totp-secret button {
  display: inline-flex;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  color: var(--nn-sky);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.totp-secret button:hover {
  background: rgb(91 206 250 / 14%);
}

.totp-disable-warning {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 0.75rem;
  color: #fca5a5;
  font-size: 0.77rem;
  background: rgb(127 29 29 / 18%);
  border: 1px solid rgb(248 113 113 / 20%);
  border-radius: 9px;
}

@media (max-width: 720px) {
  .totp-summary {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .totp-summary .primary-btn {
    width: 100%;
  }

  .totp-setup {
    grid-template-columns: 1fr;
  }

  .totp-qr {
    width: min(100%, 220px);
    height: auto;
    margin: 0 auto;
  }
}
</style>
