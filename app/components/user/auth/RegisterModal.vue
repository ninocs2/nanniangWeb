<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    class="modal"
    :class="{ 'loading-active': isLoading }"
  >
    <section
      class="modal-content"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-title"
      aria-describedby="register-description"
    >
      <div
        class="loading-container"
        :aria-hidden="!isLoading"
      >
        <div class="loading-spinner" />
      </div>

      <button
        v-if="!isLoading"
        type="button"
        class="close-btn"
        :aria-label="t('auth.register.close')"
        @click="handleClose"
      >
        <X :size="20" />
      </button>

      <header class="auth-header">
        <div
          class="auth-icon"
          aria-hidden="true"
        >
          <UserPlus :size="24" />
        </div>
        <h2 id="register-title">
          {{ t('auth.register.title') }}
        </h2>
        <p id="register-description">
          {{ t('auth.register.description') }}
        </p>
      </header>

      <p
        class="registration-location-hint"
        :class="{
          'is-locating': locationStatus === 'locating',
          'is-granted': locationStatus === 'granted',
          'is-unavailable': locationStatus === 'unavailable'
        }"
        aria-live="polite"
      >
        <MapPin :size="15" />
        <span>{{ locationHint }}</span>
      </p>

      <form
        class="register-form"
        novalidate
        @submit.prevent="handleRegisterSubmit"
      >
        <div class="form-group">
          <div class="input-wrapper floating-label-wrapper">
            <input
              id="register-account"
              ref="accountInput"
              v-model="form.account"
              type="text"
              class="styled-input"
              autocomplete="username"
              maxlength="32"
              :disabled="isLoading"
              @focus="setFocused('account', true)"
              @input="resetAccountStatus"
              @blur="handleAccountBlur"
            >
            <label
              for="register-account"
              :class="{ float: form.account || isFocused.account }"
            >{{ t('auth.register.account') }}</label>
          </div>
          <p
            class="field-hint"
            :class="{
              'is-account-checking': accountStatus === 'checking',
              'is-account-available': accountStatus === 'available',
              'is-account-taken': accountStatus === 'taken',
              'is-account-error': accountStatus === 'error'
            }"
            aria-live="polite"
          >
            {{ accountStatusMessage || t('auth.register.accountHint') }}
          </p>
        </div>

        <div class="form-group">
          <div class="input-wrapper floating-label-wrapper">
            <input
              id="register-email"
              v-model="form.email"
              type="email"
              class="styled-input"
              autocomplete="email"
              maxlength="254"
              :disabled="isLoading"
              @focus="setFocused('email', true)"
              @blur="setFocused('email', false)"
            >
            <label
              for="register-email"
              :class="{ float: form.email || isFocused.email }"
            >{{ t('auth.register.email') }}</label>
          </div>
          <p class="field-hint">
            {{ t(registrationEmailHintKey) }}
          </p>
        </div>

        <div class="form-group">
          <div class="input-wrapper floating-label-wrapper">
            <input
              id="register-password"
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              class="styled-input password-input"
              autocomplete="new-password"
              :disabled="isLoading"
              @focus="setFocused('password', true)"
              @blur="setFocused('password', false)"
            >
            <label
              for="register-password"
              :class="{ float: form.password || isFocused.password }"
            >{{ t('auth.register.password') }}</label>
            <button
              type="button"
              class="password-toggle"
              :aria-label="showPassword ? t('auth.password.hide') : t('auth.password.show')"
              :disabled="isLoading"
              @click="showPassword = !showPassword"
            >
              <EyeOff
                v-if="showPassword"
                :size="19"
              />
              <Eye
                v-else
                :size="19"
              />
            </button>
          </div>
          <p class="field-hint">
            {{ t('auth.register.passwordHint') }}
          </p>
        </div>

        <div class="form-group">
          <div class="input-wrapper floating-label-wrapper">
            <input
              id="register-confirm-password"
              v-model="form.confirmPassword"
              :type="showConfirmPassword ? 'text' : 'password'"
              class="styled-input password-input"
              autocomplete="new-password"
              :disabled="isLoading"
              @focus="setFocused('confirmPassword', true)"
              @blur="setFocused('confirmPassword', false)"
            >
            <label
              for="register-confirm-password"
              :class="{ float: form.confirmPassword || isFocused.confirmPassword }"
            >{{ t('auth.register.confirmPassword') }}</label>
            <button
              type="button"
              class="password-toggle"
              :aria-label="showConfirmPassword ? t('auth.password.hideConfirm') : t('auth.password.showConfirm')"
              :disabled="isLoading"
              @click="showConfirmPassword = !showConfirmPassword"
            >
              <EyeOff
                v-if="showConfirmPassword"
                :size="19"
              />
              <Eye
                v-else
                :size="19"
              />
            </button>
          </div>
        </div>

        <label class="agreement-row">
          <input
            v-model="agreementChecked"
            type="checkbox"
            :disabled="isLoading"
          >
          <span
            class="custom-checkbox"
            aria-hidden="true"
          >
            <Check
              :size="13"
              :stroke-width="3"
            />
          </span>
          <span class="checkbox-text">
            {{ t('auth.agreement.prefix') }}
            <a
              href="/protocal/agreement.html"
              target="_blank"
              rel="noopener noreferrer"
              class="agreement-link"
            >{{ t('auth.agreement.terms') }}</a>
            {{ t('auth.agreement.and') }}
            <a
              href="/protocal/privacyPolicy.html"
              target="_blank"
              rel="noopener noreferrer"
              class="agreement-link"
            >{{ t('auth.agreement.privacy') }}</a>
            {{ t('auth.agreement.suffix') }}
          </span>
        </label>

        <button
          type="submit"
          class="submit-btn"
          :disabled="isLoading
            || captchaLoading
            || captchaVisible
            || accountStatus === 'taken'
            || isFormIncomplete"
        >
          {{ isLoading
            ? t('auth.register.submitting')
            : captchaLoading
              ? t('auth.register.loadingCaptcha')
              : t('auth.register.submit') }}
        </button>
      </form>

      <p class="bottom-options">
        {{ t('auth.register.hasAccount') }}
        <button
          type="button"
          class="login-link"
          :disabled="isLoading"
          @click="handleLogin"
        >
          {{ t('auth.register.backToLogin') }}
        </button>
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { Check, Eye, EyeOff, MapPin, UserPlus, X } from 'lucide-vue-next'
import {
  isAuthSuccess,
  register as registerRequest,
  type RegistrationResult
} from '@/api/auth'
import type { GeetestResult } from '@/utils/captcha/geetest'
import {
  destroyGeetestGlobal,
  initGeetestGlobal
} from '@/utils/captcha/geetest'
import { alertService } from '@/utils/alertService'
import {
  isAllowedRegistrationEmail,
  registrationEmailHintKey
} from '@/utils/emailDomains'
import {
  useRegistrationLocation,
  type RegistrationCoordinates
} from '@/composables/auth/useRegistrationLocation'
import { useRegistrationIpLocation } from '@/composables/auth/useRegistrationIpLocation'
import { useRegistrationAccountAvailability } from '@/composables/auth/useRegistrationAccountAvailability'

const emit = defineEmits<{
  close: []
  login: []
  registered: [result: RegistrationResult]
}>()

const { t } = useI18n()
const form = reactive({
  account: '',
  email: '',
  password: '',
  confirmPassword: ''
})
const isFocused = reactive({
  account: false,
  email: false,
  password: false,
  confirmPassword: false
})
const accountInput = ref<HTMLInputElement | null>(null)
const isLoading = ref(false)
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const agreementChecked = ref(false)
const captchaLoading = ref(false)
const captchaVisible = ref(false)
const runtimeConfig = useRuntimeConfig()
const { $api } = useNuxtApp()
const {
  status: locationStatus,
  requestLocation
} = useRegistrationLocation()
const { requestIpLocation } = useRegistrationIpLocation()
const {
  status: accountStatus,
  statusMessage: accountStatusMessage,
  check: checkAccount,
  reset: resetAccountStatus
} = useRegistrationAccountAvailability()

const locationHint = computed(() => {
  if (locationStatus.value === 'locating') return t('auth.location.locating')
  if (locationStatus.value === 'granted') {
    return t('auth.location.granted')
  }
  if (locationStatus.value === 'unavailable') {
    return t('auth.location.unavailable')
  }
  return t('auth.location.idle')
})

const isFormIncomplete = computed(() => (
  !form.account.trim()
  || !form.email.trim()
  || !form.password
  || !form.confirmPassword
  || !agreementChecked.value
))

let previousOverflow = ''
let previousPaddingRight = ''
let previouslyFocusedElement: HTMLElement | null = null
let captchaAttempt = 0
let captchaEventsBound = false
let registrationLocationRequest: Promise<RegistrationCoordinates | null> | null = null
let registrationIpLocationRequest: Promise<string | null> | null = null

const setFocused = (field: keyof typeof isFocused, value: boolean) => {
  isFocused[field] = value
}

const handleAccountBlur = () => {
  setFocused('account', false)
  void checkAccount(form.account)
}

const validateForm = () => {
  const account = form.account.trim().toLowerCase()
  if (!/^[a-z0-9_-]{4,32}$/.test(account)) {
    alertService.warning(t('auth.validation.accountFormat'))
    return null
  }

  const email = form.email.trim().toLowerCase()
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) {
    alertService.warning(t('auth.validation.emailInvalid'))
    return null
  }
  if (!isAllowedRegistrationEmail(email)) {
    alertService.warning(t(registrationEmailHintKey))
    return null
  }

  if (form.password.length < 8) {
    alertService.warning(t('auth.validation.passwordMin', { min: 8 }))
    return null
  }
  if (new TextEncoder().encode(form.password).byteLength > 72) {
    alertService.warning(t('auth.validation.passwordMaxBytes', { max: 72 }))
    return null
  }
  if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]+$/.test(form.password)) {
    alertService.warning(t('auth.validation.passwordCharset'))
    return null
  }
  if (form.password !== form.confirmPassword) {
    alertService.warning(t('auth.validation.passwordMismatch'))
    return null
  }
  if (!agreementChecked.value) {
    alertService.warning(t('auth.validation.agreementRequired'))
    return null
  }

  return { account, email }
}

const handleRegisterSubmit = async () => {
  if (isLoading.value
    || captchaLoading.value
    || captchaVisible.value) return
  const normalized = validateForm()
  if (!normalized) return
  const accountAvailable = await checkAccount(normalized.account)
  if (normalized.account !== form.account.trim().toLowerCase()) return
  if (accountAvailable === false) {
    alertService.warning(t('auth.validation.accountTaken'))
    return
  }
  registrationLocationRequest = requestLocation()
  registrationIpLocationRequest = requestIpLocation()
  void openCaptcha(normalized)
}

const openCaptcha = async (values: { account: string, email: string }) => {
  const attempt = ++captchaAttempt
  captchaLoading.value = true

  const captchaId = String(runtimeConfig.public.geetestCaptchaId || '').trim()
  if (!captchaId) {
    captchaLoading.value = false
    alertService.error(t('auth.captcha.notConfigured'))
    return
  }

  try {
    const captcha = await initGeetestGlobal(captchaId)
    if (attempt !== captchaAttempt) return

    if (!captchaEventsBound) {
      captcha.onSuccess(() => {
        if (attempt !== captchaAttempt) return
        void handleCaptchaVerify(attempt, values, captcha.getValidate())
      })
      captcha.onError((error) => {
        if (attempt !== captchaAttempt) return
        console.error('Geetest validation error:', error)
        captchaAttempt += 1
        captchaEventsBound = false
        captchaLoading.value = false
        captchaVisible.value = false
        destroyGeetestGlobal()
        alertService.error(t('auth.captcha.loadFailedRegister'))
      })
      captcha.onClose(() => {
        if (attempt !== captchaAttempt || isLoading.value) return
        captchaVisible.value = false
      })
      captchaEventsBound = true
    }

    captchaVisible.value = true
    captcha.showCaptcha()
  } catch (error) {
    if (attempt !== captchaAttempt) return
    console.error('初始化注册 Geetest 失败:', error)
    captchaVisible.value = false
    alertService.error(t('auth.captcha.networkError'))
  } finally {
    if (attempt === captchaAttempt) captchaLoading.value = false
  }
}

const handleCaptchaVerify = async (
  attempt: number,
  values: { account: string, email: string },
  validation: GeetestResult
) => {
  if (attempt !== captchaAttempt || isLoading.value) return
  isLoading.value = true

  try {
    const [coordinates, ipLocation] = await Promise.all([
      registrationLocationRequest ?? requestLocation(),
      registrationIpLocationRequest ?? requestIpLocation()
    ])
    registrationLocationRequest = null
    registrationIpLocationRequest = null
    const response = await registerRequest($api, {
      account: values.account,
      password: form.password,
      email: values.email,
      ...(coordinates
        ? {
            latitude: coordinates.latitude,
            longitude: coordinates.longitude
          }
        : {}),
      ...(ipLocation ? { ipLocation } : {}),
      ...validation
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.registerFailed'))
    }

    captchaAttempt += 1
    captchaEventsBound = false
    captchaVisible.value = false
    destroyGeetestGlobal()
    isLoading.value = false
    alertService.success(t('auth.messages.registered', { email: form.email.trim() }))
    emit('registered', response.data)
  } catch {
    if (attempt !== captchaAttempt) return
    // 全局 $api 已展示服务端错误；等待用户重新点击注册后再进行人机验证。
    isLoading.value = false
    captchaAttempt += 1
    captchaEventsBound = false
    captchaVisible.value = false
    destroyGeetestGlobal()
  }
}

const handleClose = () => {
  if (!isLoading.value) emit('close')
}

const handleLogin = () => {
  if (!isLoading.value) emit('login')
}

onMounted(() => {
  previouslyFocusedElement = document.activeElement as HTMLElement | null
  previousOverflow = document.body.style.overflow
  previousPaddingRight = document.body.style.paddingRight

  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
  if (scrollbarWidth > 0) {
    const bodyPaddingRight = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0
    document.body.style.paddingRight = `${bodyPaddingRight + scrollbarWidth}px`
  }
  document.body.style.overflow = 'hidden'
  nextTick(() => accountInput.value?.focus({ preventScroll: true }))

  const captchaId = String(runtimeConfig.public.geetestCaptchaId || '').trim()
  if (captchaId) {
    void initGeetestGlobal(captchaId).catch((error: unknown) => {
      console.error('注册弹窗预初始化 Geetest 失败:', error)
    })
  }
})

onUnmounted(() => {
  captchaAttempt += 1
  captchaEventsBound = false
  destroyGeetestGlobal()
  document.body.style.overflow = previousOverflow
  document.body.style.paddingRight = previousPaddingRight
  previouslyFocusedElement?.focus({ preventScroll: true })
})
</script>

<style scoped>
.modal {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  overflow-y: auto;
  background: var(--nn-overlay);
  backdrop-filter: blur(6px);
  filter: none;
}

.modal-content {
  --accent-color: var(--nn-sky);
  --auth-surface: var(--nn-surface);
  --auth-input: var(--nn-canvas);
  --auth-text: var(--nn-text);
  --auth-muted: var(--nn-text-muted);
  --auth-border: var(--nn-line);

  position: relative;
  width: min(100%, 440px);
  max-height: calc(100dvh - 3rem);
  padding: 2rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  color: var(--auth-text);
  background: var(--auth-surface);
  border: 1px solid var(--auth-border);
  border-radius: 20px;
  box-shadow: 0 24px 70px rgb(2 6 23 / 28%);
}

.auth-header {
  margin-bottom: 1.5rem;
  text-align: center;
}

.auth-icon {
  display: grid;
  width: 48px;
  height: 48px;
  margin: 0 auto 1rem;
  place-items: center;
  color: var(--accent-color);
  background: color-mix(in srgb, var(--accent-color) 11%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent-color) 18%, transparent);
  border-radius: 14px;
}

.auth-header h2 {
  margin: 0;
  color: var(--auth-text);
  font-size: 1.65rem;
  font-weight: 700;
  line-height: 1.3;
}

.auth-header p {
  margin: 0.5rem 0 0;
  color: var(--auth-muted);
  font-size: 0.9rem;
  line-height: 1.5;
}

.registration-location-hint {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  padding: 0.6rem 0.7rem;
  margin: 0 0 1rem;
  color: var(--auth-muted);
  font-size: 0.74rem;
  line-height: 1.5;
  background: var(--auth-input);
  border: 1px solid var(--auth-border);
  border-radius: 10px;
}

.registration-location-hint svg {
  flex: 0 0 auto;
  margin-top: 0.08rem;
  color: var(--accent-color);
}

.registration-location-hint.is-granted {
  color: var(--auth-text);
  border-color: color-mix(in srgb, var(--accent-color) 35%, var(--auth-border));
}

.registration-location-hint.is-unavailable {
  color: var(--auth-muted);
}

.close-btn,
.password-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--auth-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
  transition: color 0.2s ease, background-color 0.2s ease;
}

.close-btn {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 36px;
  height: 36px;
}

.close-btn:hover,
.password-toggle:hover:not(:disabled) {
  color: var(--auth-text);
  background: var(--nn-surface);
}

.register-form {
  display: grid;
  gap: 1rem;
}

.form-group,
.input-wrapper,
.floating-label-wrapper {
  position: relative;
}

.styled-input {
  width: 100%;
  height: 54px;
  padding: 0 16px;
  color: var(--auth-text);
  font: inherit;
  font-size: 0.95rem;
  line-height: 52px;
  background: var(--auth-input);
  border: 1px solid var(--auth-border);
  border-radius: 12px;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
}

.password-input {
  padding-right: 48px;
}

.styled-input:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--accent-color) 48%, var(--auth-border));
}

.styled-input:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-color) 15%, transparent);
}

.styled-input:disabled {
  color: var(--auth-muted);
  cursor: not-allowed;
  background: var(--nn-surface);
  opacity: 0.7;
}

.styled-input:-webkit-autofill,
.styled-input:-webkit-autofill:hover,
.styled-input:-webkit-autofill:focus {
  -webkit-text-fill-color: var(--auth-text);
  box-shadow: 0 0 0 1000px var(--auth-input) inset;
}

.floating-label-wrapper label {
  position: absolute;
  top: 50%;
  left: 12px;
  z-index: 1;
  padding: 0 4px;
  color: var(--auth-muted);
  font-size: 0.95rem;
  line-height: 1;
  pointer-events: none;
  background: transparent;
  border-radius: 4px;
  transform: translateY(-50%);
  transform-origin: left center;
  transition: top 0.18s ease, color 0.18s ease, font-size 0.18s ease, background-color 0.18s ease;
}

.floating-label-wrapper label.float {
  top: 0;
  color: var(--accent-color);
  font-size: 0.72rem;
  background: var(--auth-surface);
}

.password-toggle {
  position: absolute;
  top: 50%;
  right: 9px;
  width: 36px;
  height: 36px;
  transform: translateY(-50%);
}

.password-toggle:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.field-hint {
  margin: 0.35rem 0 0 4px;
  color: var(--auth-muted);
  font-size: 0.74rem;
  line-height: 1.35;
}

.field-hint.is-account-available {
  color: #86efac;
}

.field-hint.is-account-taken {
  color: #fca5a5;
}

.field-hint.is-account-checking,
.field-hint.is-account-error {
  color: var(--auth-muted);
}

.agreement-row {
  display: flex;
  position: relative;
  align-items: flex-start;
  gap: 0.55rem;
  cursor: pointer;
}

.agreement-row > input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.custom-checkbox {
  display: grid;
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  margin-top: 1px;
  place-items: center;
  color: transparent;
  background: var(--auth-input);
  border: 1px solid var(--auth-border);
  border-radius: 5px;
  transition: color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.agreement-row > input:checked + .custom-checkbox {
  color: var(--nn-ink);
  background: var(--accent-color);
  border-color: var(--accent-color);
}

.agreement-row > input:focus-visible + .custom-checkbox {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-color) 18%, transparent);
}

.checkbox-text {
  color: var(--auth-muted);
  font-size: 0.8rem;
  line-height: 1.55;
}

.agreement-link,
.login-link {
  color: var(--accent-color);
  font-weight: 500;
  text-decoration: none;
  transition: color 0.2s ease;
}

.agreement-link:hover,
.login-link:hover:not(:disabled) {
  color: var(--ui-secondary, var(--nn-pink));
  text-decoration: underline;
  text-underline-offset: 3px;
}

.submit-btn {
  width: 100%;
  min-height: 48px;
  padding: 0.75rem 1.25rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 12px;
  box-shadow: 0 6px 18px rgb(91 206 250 / 28%);
  transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}

.submit-btn:hover:not(:disabled) {
  box-shadow: 0 9px 24px rgb(245 169 184 / 32%);
  transform: translateY(-1px);
}

.submit-btn:disabled {
  cursor: not-allowed;
  box-shadow: none;
  opacity: 0.45;
}

.bottom-options {
  margin: 1.25rem 0 0;
  color: var(--auth-muted);
  font-size: 0.875rem;
  text-align: center;
}

.login-link {
  padding: 0;
  font: inherit;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.login-link:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.close-btn:focus-visible,
.password-toggle:focus-visible,
.submit-btn:focus-visible,
.agreement-link:focus-visible,
.login-link:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 3px;
}

:global(.dark) .modal-content {
  --auth-surface: var(--ui-bg-elevated, #1e293b);
  --auth-input: var(--ui-bg, var(--nn-ink));
  --auth-text: var(--ui-text, var(--nn-text));
  --auth-muted: var(--ui-text-muted, var(--nn-text-muted));
  --auth-border: var(--ui-border, var(--nn-text-muted));
}

.loading-container {
  display: flex;
  position: absolute;
  inset: 0;
  z-index: 10;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: color-mix(in srgb, var(--auth-surface) 88%, transparent);
  border-radius: inherit;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.loading-active .loading-container {
  pointer-events: auto;
  opacity: 1;
}

.loading-spinner {
  width: 44px;
  height: 44px;
  border: 4px solid rgb(148 163 184 / 28%);
  border-top-color: var(--accent-color, var(--nn-sky));
  border-radius: 50%;
  animation: register-loading-spin 0.8s linear infinite;
}

@keyframes register-loading-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 480px) {
  .modal {
    padding: 1rem;
  }

  .modal-content {
    max-height: calc(100dvh - 2rem);
    padding: 1.75rem 1.25rem;
    border-radius: 16px;
  }

  .auth-header {
    margin-bottom: 1.25rem;
  }

  .auth-header h2 {
    font-size: 1.45rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .modal-content *,
  .modal-content *::before,
  .modal-content *::after {
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
