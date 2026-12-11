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
      aria-labelledby="login-title"
      aria-describedby="login-description"
    >
      <div
        class="loading-gif-container"
        :aria-hidden="!isLoading"
      >
        <div class="loading-gif-wrapper">
          <div class="loading-gif" />
        </div>
      </div>

      <button
        v-if="!isLoading"
        type="button"
        class="close-btn"
        :aria-label="t('auth.login.close')"
        @click="handleClose"
      >
        <X :size="20" />
      </button>

      <header class="auth-header">
        <div
          class="auth-icon"
          aria-hidden="true"
        >
          <LogIn :size="24" />
        </div>
        <h2 id="login-title">
          {{ t('auth.login.title') }}
        </h2>
        <p id="login-description">
          {{ t('auth.login.description', { site: t('common.siteName') }) }}
        </p>
      </header>

      <form
        v-if="totpChallenge"
        class="totp-challenge"
        @submit.prevent="submitTotpCode"
      >
        <div class="totp-challenge-icon">
          <ShieldCheck :size="26" />
        </div>
        <h2>{{ t('auth.totp.challengeTitle') }}</h2>
        <p>{{ t('auth.totp.challengeDescription') }}</p>
        <input
          v-model="totpCode"
          type="text"
          inputmode="numeric"
          maxlength="6"
          autocomplete="one-time-code"
          class="styled-input totp-code-input"
          placeholder="000000"
          :disabled="totpLoading"
        >
        <button
          type="submit"
          class="submit-btn"
          :disabled="totpLoading || !/^\d{6}$/.test(totpCode.trim())"
        >
          {{ totpLoading ? t('auth.totp.verifying') : t('auth.totp.submit') }}
        </button>
        <button
          type="button"
          class="totp-back-btn"
          :disabled="totpLoading"
          @click="cancelTotpChallenge"
        >
          {{ t('auth.totp.back') }}
        </button>
      </form>

      <div
        v-if="!totpChallenge"
        class="auth-mode-tabs"
        role="tablist"
        :aria-label="t('auth.login.modes')"
      >
        <button
          type="button"
          role="tab"
          class="auth-mode-tab"
          :class="{ active: loginMode === 'password' }"
          :aria-selected="loginMode === 'password'"
          :disabled="isLoading"
          @click="switchLoginMode('password')"
        >
          {{ t('auth.login.modePassword') }}
        </button>
        <button
          type="button"
          role="tab"
          class="auth-mode-tab"
          :class="{ active: loginMode === 'code' }"
          :aria-selected="loginMode === 'code'"
          :disabled="isLoading"
          @click="switchLoginMode('code')"
        >
          {{ t('auth.login.modeCode') }}
        </button>
      </div>

      <form
        v-if="!totpChallenge"
        class="login-form"
        novalidate
        @submit.prevent="handleLoginSubmit"
      >
        <template v-if="loginMode === 'password'">
          <div class="form-group">
            <div class="input-wrapper floating-label-wrapper">
              <input
                id="login-username"
                ref="usernameInput"
                v-model="form.IdNbr"
                type="text"
                class="styled-input"
                autocomplete="username"
                :disabled="isLoading"
                @focus="setFocused('username', true)"
                @blur="setFocused('username', false)"
              >
              <label
                for="login-username"
                :class="{ float: form.IdNbr || isFocused.username }"
              >{{ t('auth.login.account') }}</label>
            </div>
          </div>

          <div class="form-group">
            <div class="input-wrapper floating-label-wrapper">
              <input
                id="login-password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                class="styled-input"
                autocomplete="current-password"
                :disabled="isLoading"
                @focus="setFocused('password', true)"
                @blur="setFocused('password', false)"
              >
              <label
                for="login-password"
                :class="{ float: form.password || isFocused.password }"
              >{{ t('auth.login.password') }}</label>
              <button
                type="button"
                class="password-toggle"
                :aria-label="showPassword ? t('auth.password.hide') : t('auth.password.show')"
                :title="showPassword ? t('auth.password.hide') : t('auth.password.show')"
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
          </div>
        </template>

        <template v-else>
          <div class="form-group">
            <div class="input-wrapper floating-label-wrapper">
              <input
                id="login-email"
                v-model="form.email"
                type="email"
                class="styled-input"
                autocomplete="email"
                inputmode="email"
                :disabled="isLoading"
                @focus="setFocused('email', true)"
                @blur="setFocused('email', false)"
              >
              <label
                for="login-email"
                :class="{ float: form.email || isFocused.email }"
              >{{ t('auth.login.email') }}</label>
            </div>
          </div>

          <div class="form-group">
            <div class="input-wrapper floating-label-wrapper code-input-wrapper">
              <input
                id="login-code"
                v-model="form.code"
                type="text"
                class="styled-input"
                autocomplete="one-time-code"
                inputmode="numeric"
                maxlength="6"
                :disabled="isLoading"
                @focus="setFocused('code', true)"
                @blur="setFocused('code', false)"
              >
              <label
                for="login-code"
                :class="{ float: form.code || isFocused.code }"
              >{{ t('auth.login.code') }}</label>
              <button
                type="button"
                class="send-code-btn"
                :disabled="sendCodeLoading || captchaLoading || captchaVisible || codeCountdown > 0 || isLoading"
                @click="handleSendLoginCode"
              >
                {{
                  sendCodeLoading
                    ? t('auth.login.sending')
                    : captchaLoading || captchaVisible
                      ? t('auth.login.verifying')
                      : codeCountdown > 0
                        ? `${codeCountdown}s`
                        : t('auth.login.sendCode')
                }}
              </button>
            </div>
          </div>
        </template>

        <div class="form-options">
          <label class="remember-me">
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
          <NuxtLink
            v-if="loginMode === 'password'"
            to="/auth/forgot-password"
            class="forgot-password"
            :class="{ disabled: isLoading }"
            :tabindex="isLoading ? -1 : undefined"
          >
            {{ t('auth.login.forgot') }}
          </NuxtLink>
        </div>

        <button
          type="submit"
          class="submit-btn"
          :disabled="submitDisabled"
        >
          {{ submitText }}
        </button>
      </form>

      <p
        v-if="registrationEnabled && !totpChallenge"
        class="bottom-options"
      >
        {{ t('auth.login.noAccount') }}
        <button
          type="button"
          class="register-link"
          :disabled="isLoading"
          @click="handleRegister"
        >
          {{ t('auth.login.registerNow') }}
        </button>
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { Check, Eye, EyeOff, LogIn, ShieldCheck, X } from 'lucide-vue-next'
import { alertService } from '@/utils/alertService'
import {
  isAuthSuccess,
  login as loginRequest,
  loginByCode as loginByCodeRequest,
  sendLoginCode as sendLoginCodeRequest,
  isTotpChallenge,
  verifyTotpLogin,
  type AuthLoginResult,
  type LoginResult,
  type TotpChallenge
} from '@/api/auth'
import type { GeetestResult } from '@/utils/captcha/geetest'
import {
  destroyGeetestGlobal,
  initGeetestGlobal
} from '@/utils/captcha/geetest'

const props = withDefaults(defineProps<{
  initialAccount?: string
  registrationEnabled?: boolean
}>(), {
  initialAccount: '',
  registrationEnabled: true
})

const emit = defineEmits<{
  'close': []
  'register': []
  'login-success': [result: LoginResult]
}>()

type LoginMode = 'password' | 'code'
type CaptchaPurpose = 'password' | 'send-code'

const { t } = useI18n()
const form = reactive({
  IdNbr: props.initialAccount,
  password: '',
  email: '',
  code: ''
})
const isFocused = reactive({
  username: false,
  password: false,
  email: false,
  code: false
})
const usernameInput = ref<HTMLInputElement | null>(null)
const loginMode = ref<LoginMode>('password')
const isLoading = ref(false)
const showPassword = ref(false)
const captchaLoading = ref(false)
const captchaVisible = ref(false)
const sendCodeLoading = ref(false)
const agreementChecked = ref(false)
const passwordCaptchaRequired = ref(false)
const totpChallenge = ref<TotpChallenge | null>(null)
const totpCode = ref('')
const totpLoading = ref(false)
const isFormIncomplete = computed(() => (
  loginMode.value === 'password'
    ? !form.IdNbr.trim() || !form.password
    : !form.email.trim() || !/^\d{6}$/.test(form.code.trim())
))
const submitDisabled = computed(() => (
  isLoading.value
  || isFormIncomplete.value
  || captchaLoading.value
  || captchaVisible.value
))
const submitText = computed(() => {
  if (isLoading.value) return t('auth.login.submitting')
  if (loginMode.value === 'password' && captchaLoading.value) return t('auth.login.loadingCaptcha')
  if (loginMode.value === 'password' && passwordCaptchaRequired.value) return t('auth.login.verifyAndLogin')
  return loginMode.value === 'code' ? t('auth.login.modeCode') : t('auth.login.submit')
})
const runtimeConfig = useRuntimeConfig()
const { $api } = useNuxtApp()
const { setSession } = useAuthSession()

let previousOverflow = ''
let previousPaddingRight = ''
let previouslyFocusedElement: HTMLElement | null = null
let captchaAttempt = 0
let captchaEventsBound = false
let captchaPurpose: CaptchaPurpose | null = null

const asRecord = (value: unknown): Record<string, unknown> | null => (
  typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : null
)

const loginErrorMessage = (error: unknown): string => {
  const record = asRecord(error)
  const response = asRecord(record?.response)
  const payload = asRecord(record?.data)
    ?? asRecord(response?._data)
    ?? asRecord(response?.data)
  const candidates = [
    payload?.message,
    payload?.msg,
    record?.message
  ]
  const message = candidates.find(value => typeof value === 'string')
  return typeof message === 'string' ? message : ''
}

const setFocused = (field: keyof typeof isFocused, value: boolean) => {
  isFocused[field] = value
}

const handleClose = () => {
  if (!isLoading.value) emit('close')
}

const handleRegister = () => {
  if (!isLoading.value) emit('register')
}

const switchLoginMode = (mode: LoginMode) => {
  if (isLoading.value || captchaLoading.value || captchaVisible.value) return
  loginMode.value = mode
}

const isValidEmail = (value: string) => (
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value)
)

const loginSuccessMessage = (result: LoginResult) => (
  result.pendingDeletionCancelled
    ? t('auth.messages.loginSuccessCancellationRevoked')
    : t('auth.messages.loginSuccess')
)

const finishLogin = (result: LoginResult) => {
  setSession(result)
  alertService.success(loginSuccessMessage(result))
  emit('login-success', result)
}

const handleFirstFactor = (result: AuthLoginResult) => {
  if (isTotpChallenge(result)) {
    totpChallenge.value = result
    totpCode.value = ''
    return false
  }
  finishLogin(result)
  return true
}

const cancelTotpChallenge = () => {
  totpChallenge.value = null
  totpCode.value = ''
  totpLoading.value = false
}

const submitTotpCode = async () => {
  if (totpLoading.value || !totpChallenge.value) return
  if (!/^\d{6}$/.test(totpCode.value.trim())) {
    alertService.warning(t('auth.validation.totpCodeInvalid'))
    return
  }
  totpLoading.value = true
  try {
    const response = await verifyTotpLogin(
      $api,
      totpChallenge.value.totpChallengeToken,
      totpCode.value.trim()
    )
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.totpFailed'))
    }
    if (!handleFirstFactor(response.data)) {
      throw new Error(t('auth.errors.loginStateAbnormal'))
    }
    cancelTotpChallenge()
  } catch {
    // 全局 $api 已展示错误。
  } finally {
    totpLoading.value = false
  }
}

const { remaining: codeCountdown, start: startCodeCountdown } = useCountdown()

onMounted(() => {
  previouslyFocusedElement = document.activeElement as HTMLElement | null
  previousOverflow = document.body.style.overflow
  previousPaddingRight = document.body.style.paddingRight

  // 锁定滚动时补回滚动条宽度，避免背景横向跳动。
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
  if (scrollbarWidth > 0) {
    const bodyPaddingRight = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0
    document.body.style.paddingRight = `${bodyPaddingRight + scrollbarWidth}px`
  }
  document.body.style.overflow = 'hidden'
  nextTick(() => usernameInput.value?.focus({ preventScroll: true }))

  // 页面加载时完成初始化，点击登录后即可直接弹出验证窗口。
  const captchaId = String(runtimeConfig.public.geetestCaptchaId || '').trim()
  if (captchaId) {
    void initGeetestGlobal(captchaId).catch((error: unknown) => {
      console.error('登录弹窗预初始化 Geetest 失败:', error)
    })
  }
})

onUnmounted(() => {
  captchaAttempt += 1
  captchaEventsBound = false
  captchaPurpose = null
  destroyGeetestGlobal()
  document.body.style.overflow = previousOverflow
  document.body.style.paddingRight = previousPaddingRight
  previouslyFocusedElement?.focus({ preventScroll: true })
})

const handleLoginSubmit = () => {
  if (isLoading.value || captchaLoading.value || captchaVisible.value) return
  if (!agreementChecked.value) {
    alertService.warning(t('auth.validation.agreementRequired'))
    return
  }
  if (loginMode.value === 'code') {
    void handleCodeLogin()
    return
  }
  if (!form.IdNbr.trim()) {
    alertService.warning(t('auth.login.accountRequired'))
    return
  }
  if (!form.password) {
    alertService.warning(t('auth.login.passwordRequired'))
    return
  }
  if (passwordCaptchaRequired.value) {
    void openCaptcha('password')
    return
  }
  void handlePasswordLoginWithoutCaptcha()
}

const handlePasswordLoginWithoutCaptcha = async () => {
  if (isLoading.value) return
  isLoading.value = true
  try {
    const response = await loginRequest($api, {
      account: form.IdNbr.trim(),
      password: form.password,
      lot_number: '',
      captcha_output: '',
      pass_token: '',
      gen_time: ''
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.loginFailed'))
    }
    passwordCaptchaRequired.value = false
    handleFirstFactor(response.data)
  } catch (error) {
    if (loginErrorMessage(error).includes('人机验证')) {
      passwordCaptchaRequired.value = true
      isLoading.value = false
      void openCaptcha('password')
    }
  } finally {
    isLoading.value = false
  }
}

const handleSendLoginCode = () => {
  const email = form.email.trim()
  if (sendCodeLoading.value || codeCountdown.value > 0 || isLoading.value) return
  if (!isValidEmail(email)) {
    alertService.warning(t('auth.validation.emailInvalid'))
    return
  }
  if (!agreementChecked.value) {
    alertService.warning(t('auth.validation.agreementRequired'))
    return
  }
  void openCaptcha('send-code')
}

const handleCodeSendVerify = async (attempt: number, validation: GeetestResult) => {
  if (attempt !== captchaAttempt) return
  sendCodeLoading.value = true
  try {
    const response = await sendLoginCodeRequest($api, form.email.trim(), validation)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.codeSendFailed'))
    }
    startCodeCountdown(Number(response.data.resendAfter) || 60)
    alertService.success(t('auth.messages.codeSent'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    sendCodeLoading.value = false
    captchaLoading.value = false
    captchaVisible.value = false
    captchaPurpose = null
    captchaEventsBound = false
    destroyGeetestGlobal()
  }
}

const handleCodeLogin = async () => {
  const email = form.email.trim()
  const code = form.code.trim()
  if (!isValidEmail(email)) {
    alertService.warning(t('auth.validation.emailInvalid'))
    return
  }
  if (!/^\d{6}$/.test(code)) {
    alertService.warning(t('auth.validation.codeInvalid'))
    return
  }
  if (!agreementChecked.value) {
    alertService.warning(t('auth.validation.agreementRequired'))
    return
  }
  if (isLoading.value) return

  isLoading.value = true
  try {
    const response = await loginByCodeRequest($api, { email, code })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.codeLoginFailed'))
    }

    isLoading.value = false
    passwordCaptchaRequired.value = false
    handleFirstFactor(response.data)
  } catch {
    isLoading.value = false
  }
}

const openCaptcha = async (purpose: CaptchaPurpose) => {
  const attempt = ++captchaAttempt
  captchaPurpose = purpose
  captchaLoading.value = true

  const captchaId = String(runtimeConfig.public.geetestCaptchaId || '').trim()
  if (!captchaId) {
    captchaLoading.value = false
    captchaPurpose = null
    alertService.error(t('auth.captcha.notConfigured'))
    return
  }

  try {
    const captcha = await initGeetestGlobal(captchaId)
    if (attempt !== captchaAttempt) return

    if (!captchaEventsBound) {
      captcha.onSuccess(() => {
        const currentAttempt = captchaAttempt
        const validation = captcha.getValidate()
        if (captchaPurpose === 'send-code') {
          void handleCodeSendVerify(currentAttempt, validation)
          return
        }
        void handleCaptchaVerify(currentAttempt, validation)
      })
      captcha.onError((error) => {
        console.error('Geetest validation error:', error)
        captchaAttempt += 1
        captchaEventsBound = false
        captchaPurpose = null
        captchaLoading.value = false
        captchaVisible.value = false
        destroyGeetestGlobal()
        alertService.error(t('auth.captcha.loadFailedLogin'))
      })
      captcha.onClose(() => {
        if (isLoading.value || sendCodeLoading.value) return
        captchaVisible.value = false
        captchaPurpose = null
      })
      captchaEventsBound = true
    }

    captchaVisible.value = true
    captcha.showCaptcha()
  } catch (error) {
    if (attempt !== captchaAttempt) return
    console.error('初始化 Geetest 失败:', error)
    captchaVisible.value = false
    captchaPurpose = null
    alertService.error(t('auth.captcha.networkError'))
  } finally {
    if (attempt === captchaAttempt) captchaLoading.value = false
  }
}

const handleCaptchaVerify = async (attempt: number, validation: GeetestResult) => {
  if (attempt !== captchaAttempt || isLoading.value) return
  isLoading.value = true

  try {
    const response = await loginRequest($api, {
      account: form.IdNbr.trim(),
      password: form.password,
      ...validation
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.loginFailed'))
    }

    captchaAttempt += 1
    captchaEventsBound = false
    captchaPurpose = null
    captchaVisible.value = false
    destroyGeetestGlobal()
    isLoading.value = false
    handleFirstFactor(response.data)
  } catch {
    if (attempt !== captchaAttempt) return
    // 全局 $api 已展示服务端错误；等待用户重新点击登录后再进行人机验证。
    isLoading.value = false
    captchaAttempt += 1
    captchaEventsBound = false
    captchaPurpose = null
    captchaVisible.value = false
    destroyGeetestGlobal()
    passwordCaptchaRequired.value = true
  }
}

watch(() => form.IdNbr, () => {
  passwordCaptchaRequired.value = false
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
}

.modal-content {
  --accent-color: var(--nn-sky);
  --auth-surface: var(--nn-surface);
  --auth-input: var(--nn-canvas);
  --auth-text: var(--nn-text);
  --auth-muted: var(--nn-text-muted);
  --auth-border: var(--nn-line);
  --card-bg: var(--auth-surface);

  position: relative;
  width: min(100%, 420px);
  max-height: calc(100dvh - 3rem);
  padding: 2rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  color: var(--auth-text);
  font-family: inherit;
  background: var(--auth-surface);
  border: 1px solid var(--auth-border);
  border-radius: 20px;
  box-shadow: 0 24px 70px rgb(2 6 23 / 28%);
}

.auth-header {
  margin-bottom: 1.75rem;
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

.auth-mode-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
  margin-bottom: 1.35rem;
  padding: 0.3rem;
  background: var(--nn-surface);
  border: 1px solid var(--auth-border);
  border-radius: 12px;
}

.auth-mode-tab {
  min-height: 38px;
  padding: 0.45rem 0.75rem;
  color: var(--auth-muted);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    box-shadow 0.18s ease;
}

.auth-mode-tab.active {
  color: var(--auth-text);
  background: var(--auth-surface);
  box-shadow: 0 2px 8px rgb(15 23 42 / 10%);
}

.auth-mode-tab:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.totp-challenge {
  display: grid;
  justify-items: center;
  gap: 0.8rem;
  text-align: center;
}

.totp-challenge-icon {
  display: grid;
  width: 58px;
  height: 58px;
  color: var(--accent-color);
  background: color-mix(in srgb, var(--accent-color) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent-color) 24%, transparent);
  border-radius: 17px;
  place-items: center;
}

.totp-challenge h2 {
  margin: 0;
  color: var(--auth-text);
  font-size: 1.2rem;
}

.totp-challenge p {
  margin: 0;
  color: var(--auth-muted);
  font-size: 0.8rem;
  line-height: 1.6;
}

.totp-code-input {
  height: 54px;
  padding-inline: 1rem;
  font-size: 1.35rem;
  font-weight: 700;
  letter-spacing: 0.35em;
  text-align: center;
}

.totp-challenge .submit-btn {
  margin-top: 0.2rem;
}

.totp-back-btn {
  padding: 0.2rem 0.5rem;
  color: var(--auth-muted);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.totp-back-btn:hover {
  color: var(--auth-text);
}

.login-form {
  display: grid;
  gap: 1.25rem;
}

.form-group,
.input-wrapper,
.floating-label-wrapper {
  position: relative;
}

.styled-input {
  width: 100%;
  height: 54px;
  padding: 0 48px 0 16px;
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

#login-username {
  padding-right: 16px;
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

.code-input-wrapper .styled-input {
  padding-right: 116px;
}

.send-code-btn {
  position: absolute;
  top: 50%;
  right: 7px;
  min-width: 94px;
  height: 38px;
  padding: 0 0.65rem;
  color: var(--accent-color);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: color-mix(in srgb, var(--accent-color) 9%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent-color) 22%, transparent);
  border-radius: 9px;
  transform: translateY(-50%);
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.send-code-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--accent-color) 16%, transparent);
  border-color: color-mix(in srgb, var(--accent-color) 35%, transparent);
}

.send-code-btn:disabled {
  color: var(--auth-muted);
  cursor: not-allowed;
  opacity: 0.55;
}

.form-options {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.75rem;
}

.remember-me {
  display: flex;
  position: relative;
  min-width: 0;
  align-items: flex-start;
  gap: 0.55rem;
  cursor: pointer;
}

.remember-me > input {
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

.remember-me > input:checked + .custom-checkbox {
  color: var(--nn-ink);
  background: var(--accent-color);
  border-color: var(--accent-color);
}

.remember-me > input:focus-visible + .custom-checkbox {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-color) 18%, transparent);
}

.remember-me > input:disabled ~ * {
  cursor: not-allowed;
  opacity: 0.6;
}

.checkbox-text,
.forgot-password {
  font-size: 0.8rem;
  line-height: 1.55;
}

.checkbox-text {
  color: var(--auth-muted);
}

.agreement-link,
.forgot-password,
.register-link {
  color: var(--accent-color);
  font-weight: 500;
  text-decoration: none;
  transition: color 0.2s ease;
}

.register-link {
  padding: 0;
  font: inherit;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.register-link:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.agreement-link:hover,
.forgot-password:hover,
.register-link:hover {
  color: var(--ui-secondary, var(--nn-pink));
  text-decoration: underline;
  text-underline-offset: 3px;
}

.forgot-password {
  align-self: center;
  justify-self: end;
  padding: 0;
  font: inherit;
  cursor: pointer;
  background: transparent;
  border: 0;
  white-space: nowrap;
}

.forgot-password.disabled {
  pointer-events: none;
  opacity: 0.5;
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

.submit-btn:active:not(:disabled) {
  transform: translateY(0);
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

.close-btn:focus-visible,
.password-toggle:focus-visible,
.auth-mode-tab:focus-visible,
.send-code-btn:focus-visible,
.submit-btn:focus-visible,
.agreement-link:focus-visible,
.forgot-password:focus-visible,
.register-link:focus-visible {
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
    margin-bottom: 1.5rem;
  }

  .auth-header h2 {
    font-size: 1.45rem;
  }

  .login-form {
    gap: 1.1rem;
  }

  .form-options {
    gap: 0.55rem;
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

.loading-gif-container {
  display: flex;
  position: absolute;
  inset: 0;
  z-index: 10;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: color-mix(in srgb, var(--card-bg, var(--nn-surface)) 88%, transparent);
  border-radius: inherit;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.loading-active .loading-gif-container {
  pointer-events: auto;
  opacity: 1;
}

.loading-gif-wrapper {
  display: grid;
  position: relative;
  width: 56px;
  height: 56px;
  place-items: center;
}

.loading-gif {
  width: 44px;
  height: 44px;
  border: 4px solid rgb(148 163 184 / 28%);
  border-top-color: var(--accent-color, var(--nn-sky));
  border-radius: 50%;
  animation: auth-loading-spin 0.8s linear infinite;
}

@keyframes auth-loading-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
