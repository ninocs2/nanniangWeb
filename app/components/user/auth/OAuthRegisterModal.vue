<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Check, Eye, EyeOff, MapPin, UserPlus, X } from 'lucide-vue-next'
import {
  completeOAuthRegistration,
  isAuthSuccess,
  sendOAuthRegistrationEmailCode,
  type LoginResult,
  type OAuthRegistrationChallenge
} from '@/api/auth'
import { alertService } from '@/utils/alertService'
import { useRegistrationLocation } from '@/composables/auth/useRegistrationLocation'
import { useRegistrationIpLocation } from '@/composables/auth/useRegistrationIpLocation'
import { useRegistrationAccountAvailability } from '@/composables/auth/useRegistrationAccountAvailability'

const props = defineProps<{
  challenge: OAuthRegistrationChallenge
}>()

const emit = defineEmits<{
  success: [result: LoginResult]
  cancel: []
}>()

const { t } = useI18n()
const { $api } = useNuxtApp()
const form = reactive({
  account: '',
  email: '',
  emailCode: '',
  userName: props.challenge.suggestedUserName || '',
  password: '',
  confirmPassword: ''
})
const showPassword = ref(false)
const showConfirmPassword = ref(false)
const agreementChecked = ref(false)
const loading = ref(false)
const emailCodeLoading = ref(false)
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

const requiresEmail = computed(() => (
  props.challenge.provider === 'telegram' && !props.challenge.email
))

const normalizedEmail = () => form.email.trim().toLowerCase()

const validEmail = computed(() => (
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail())
))

const isFormComplete = computed(() => (
  Boolean(form.account.trim())
  && (!requiresEmail.value || Boolean(form.email.trim()))
  && (!requiresEmail.value || form.emailCode.trim().length === 6)
  && Boolean(form.userName.trim())
  && Boolean(form.password)
  && Boolean(form.confirmPassword)
  && agreementChecked.value
))

const handleAccountBlur = () => {
  void checkAccount(form.account)
}

const { remaining: emailCodeCountdown, start: startEmailCodeCountdown, stop: stopEmailCodeTimer } = useCountdown()

const stopEmailCodeCountdown = () => {
  emailCodeCountdown.value = 0
  stopEmailCodeTimer()
}

watch(() => form.email, () => {
  form.emailCode = ''
  emailCodeCountdown.value = 0
  stopEmailCodeCountdown()
})

const sendEmailCode = async () => {
  if (emailCodeLoading.value || emailCodeCountdown.value > 0) return
  if (!validEmail.value) {
    alertService.warning(t('auth.validation.emailInvalid'))
    return
  }
  emailCodeLoading.value = true
  try {
    const response = await sendOAuthRegistrationEmailCode(
      $api,
      props.challenge.provider,
      {
        registrationToken: props.challenge.registrationToken,
        email: normalizedEmail()
      }
    )
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.codeSendFailed'))
    }
    alertService.success(t('auth.messages.oauthCodeSent'))
    startEmailCodeCountdown(response.data.resendAfter)
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    emailCodeLoading.value = false
  }
}

const submit = async () => {
  if (loading.value) return
  const account = form.account.trim().toLowerCase()
  const userName = form.userName.trim()
  if (!/^[a-z0-9_-]{4,32}$/.test(account)) {
    alertService.warning(t('auth.validation.accountFormat'))
    return
  }
  const email = form.email.trim().toLowerCase()
  if (requiresEmail.value && !validEmail.value) {
    alertService.warning(t('auth.validation.emailInvalid'))
    return
  }
  if (requiresEmail.value && !/^\d{6}$/.test(form.emailCode.trim())) {
    alertService.warning(t('auth.validation.emailCodeInvalid'))
    return
  }
  if (!userName || userName.length > 64) {
    alertService.warning(t('auth.validation.displayNameInvalid'))
    return
  }
  if (form.password.length < 8) {
    alertService.warning(t('auth.validation.passwordMin', { min: 8 }))
    return
  }
  if (new TextEncoder().encode(form.password).byteLength > 72) {
    alertService.warning(t('auth.validation.passwordMaxBytes', { max: 72 }))
    return
  }
  if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]+$/.test(form.password)) {
    alertService.warning(t('auth.validation.passwordCharset'))
    return
  }
  if (form.password !== form.confirmPassword) {
    alertService.warning(t('auth.validation.passwordMismatch'))
    return
  }

  loading.value = true
  try {
    const accountAvailable = await checkAccount(account)
    if (accountAvailable === false) {
      alertService.warning(t('auth.validation.accountTaken'))
      return
    }
    const [coordinates, ipLocation] = await Promise.all([
      requestLocation(),
      requestIpLocation()
    ])
    const response = await completeOAuthRegistration(
      $api,
      props.challenge.provider,
      {
        registrationToken: props.challenge.registrationToken,
        account,
        userName,
        password: form.password,
        ...(requiresEmail.value
          ? { email, emailCode: form.emailCode.trim() }
          : {}),
        ...(coordinates
          ? {
              latitude: coordinates.latitude,
              longitude: coordinates.longitude
            }
          : {}),
        ...(ipLocation ? { ipLocation } : {})
      }
    )
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('auth.errors.oauthRegisterFailed'))
    }
    emit('success', response.data)
  } catch {
    // 全局 $api 已显示服务端错误。
  } finally {
    loading.value = false
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <div
      class="oauth-register-overlay"
      @click.self="!loading && emit('cancel')"
    >
      <form
        class="oauth-register-dialog"
        @submit.prevent="submit"
      >
        <button
          type="button"
          class="oauth-register-close"
          :aria-label="t('auth.oauthRegister.close')"
          :disabled="loading"
          @click="emit('cancel')"
        >
          <X :size="18" />
        </button>

        <header>
          <span class="oauth-register-icon">
            <UserPlus :size="24" />
          </span>
          <div>
            <p>{{ challenge.providerLabel }} OAUTH</p>
            <h2>{{ t('auth.oauthRegister.title') }}</h2>
            <span>{{ t('auth.oauthRegister.description') }}</span>
          </div>
        </header>

        <p
          class="oauth-register-location"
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

        <div
          v-if="!requiresEmail"
          class="oauth-register-email"
        >
          <span>{{ t('auth.oauthRegister.verifiedEmail') }}</span>
          <strong>{{ challenge.email }}</strong>
        </div>

        <template v-else>
          <label>
            <span>{{ t('auth.oauthRegister.email') }}</span>
            <input
              v-model="form.email"
              type="email"
              autocomplete="email"
              maxlength="254"
              required
              :placeholder="t('auth.oauthRegister.emailPlaceholder')"
              :disabled="loading || emailCodeLoading"
            >
            <small>{{ t('auth.oauthRegister.emailHint') }}</small>
          </label>

          <label>
            <span>{{ t('auth.oauthRegister.emailCode') }}</span>
            <span class="oauth-register-email-code">
              <input
                v-model="form.emailCode"
                type="text"
                inputmode="numeric"
                pattern="[0-9]{6}"
                maxlength="6"
                autocomplete="one-time-code"
                :placeholder="t('auth.oauthRegister.emailCodePlaceholder')"
                :disabled="loading"
              >
              <button
                type="button"
                :disabled="loading || emailCodeLoading || emailCodeCountdown > 0 || !validEmail"
                @click="sendEmailCode"
              >
                {{ emailCodeLoading
                  ? t('auth.oauthRegister.sending')
                  : emailCodeCountdown > 0
                    ? `${emailCodeCountdown}s`
                    : t('auth.oauthRegister.sendCode') }}
              </button>
            </span>
          </label>
        </template>

        <label>
          <span>{{ t('auth.oauthRegister.account') }}</span>
          <input
            v-model="form.account"
            type="text"
            autocomplete="username"
            maxlength="32"
            :placeholder="t('auth.oauthRegister.accountPlaceholder')"
            :disabled="loading"
            @input="resetAccountStatus"
            @blur="handleAccountBlur"
          >
          <small
            :class="{
              'is-account-checking': accountStatus === 'checking',
              'is-account-available': accountStatus === 'available',
              'is-account-taken': accountStatus === 'taken',
              'is-account-error': accountStatus === 'error'
            }"
            aria-live="polite"
          >
            {{ accountStatusMessage || t('auth.oauthRegister.accountHint') }}
          </small>
        </label>

        <label>
          <span>{{ t('auth.oauthRegister.displayName') }}</span>
          <input
            v-model="form.userName"
            type="text"
            autocomplete="nickname"
            maxlength="64"
            :disabled="loading"
          >
        </label>

        <label>
          <span>{{ t('auth.oauthRegister.password') }}</span>
          <span class="oauth-register-password">
            <input
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="new-password"
              :disabled="loading"
            >
            <button
              type="button"
              :aria-label="showPassword ? t('auth.password.hide') : t('auth.password.show')"
              :disabled="loading"
              @click="showPassword = !showPassword"
            >
              <EyeOff
                v-if="showPassword"
                :size="18"
              />
              <Eye
                v-else
                :size="18"
              />
            </button>
          </span>
          <small>{{ t('auth.oauthRegister.passwordHint') }}</small>
        </label>

        <label>
          <span>{{ t('auth.oauthRegister.confirmPassword') }}</span>
          <span class="oauth-register-password">
            <input
              v-model="form.confirmPassword"
              :type="showConfirmPassword ? 'text' : 'password'"
              autocomplete="new-password"
              :disabled="loading"
            >
            <button
              type="button"
              :aria-label="showConfirmPassword ? t('auth.password.hideConfirm') : t('auth.password.showConfirm')"
              :disabled="loading"
              @click="showConfirmPassword = !showConfirmPassword"
            >
              <EyeOff
                v-if="showConfirmPassword"
                :size="18"
              />
              <Eye
                v-else
                :size="18"
              />
            </button>
          </span>
        </label>

        <label class="oauth-register-agreement">
          <input
            v-model="agreementChecked"
            type="checkbox"
            :disabled="loading"
          >
          <span class="oauth-register-checkbox">
            <Check
              :size="13"
              :stroke-width="3"
            />
          </span>
          <span>
            {{ t('auth.agreement.prefix') }}
            <a
              href="/protocal/agreement.html"
              target="_blank"
              rel="noopener noreferrer"
            >{{ t('auth.agreement.terms') }}</a>
            {{ t('auth.agreement.and') }}
            <a
              href="/protocal/privacyPolicy.html"
              target="_blank"
              rel="noopener noreferrer"
            >{{ t('auth.agreement.privacy') }}</a>
            {{ t('auth.agreement.suffix') }}
          </span>
        </label>

        <button
          type="submit"
          class="oauth-register-submit"
          :disabled="loading
            || accountStatus === 'taken'
            || !isFormComplete"
        >
          {{ loading
            ? t('auth.oauthRegister.submitting')
            : t('auth.oauthRegister.submit', { provider: challenge.providerLabel }) }}
        </button>
      </form>
    </div>
  </Teleport>
</template>

<style scoped>
.oauth-register-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2300;
  padding: 1rem;
  overflow-y: auto;
  background: var(--nn-overlay);
  backdrop-filter: blur(8px);
  place-items: center;
}

.oauth-register-dialog {
  display: grid;
  position: relative;
  width: min(100%, 500px);
  gap: 0.85rem;
  padding: 1.4rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line-sky);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.oauth-register-close {
  display: grid;
  position: absolute;
  top: 0.8rem;
  right: 0.8rem;
  width: 34px;
  height: 34px;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
  place-items: center;
}

.oauth-register-close:hover {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
}

.oauth-register-dialog > header {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding-right: 2rem;
}

.oauth-register-icon {
  display: grid;
  width: 48px;
  height: 48px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 14px;
  place-items: center;
}

.oauth-register-dialog header p {
  margin: 0;
  color: var(--nn-sky);
  font-size: 0.64rem;
  font-weight: 750;
  letter-spacing: 0.1em;
}

.oauth-register-dialog header h2 {
  margin: 0.15rem 0 0;
  color: var(--nn-text);
  font-size: 1.2rem;
}

.oauth-register-dialog header div > span {
  display: block;
  margin-top: 0.2rem;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
}

.oauth-register-location {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  padding: 0.55rem 0.7rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  line-height: 1.5;
  background: var(--nn-fill);
  border: 1px solid var(--nn-line);
  border-radius: 9px;
}

.oauth-register-location svg {
  flex: 0 0 auto;
  margin-top: 0.08rem;
  color: var(--nn-sky);
}

.oauth-register-location.is-granted {
  color: var(--nn-text-soft);
  border-color: var(--nn-line-sky);
}

.oauth-register-location.is-unavailable {
  color: var(--nn-text-muted);
}

.oauth-register-email {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.65rem 0.75rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
}

.oauth-register-email span {
  color: var(--nn-text-muted);
  font-size: 0.75rem;
}

.oauth-register-email strong {
  min-width: 0;
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.oauth-register-dialog > label {
  display: grid;
  gap: 0.35rem;
}

.oauth-register-dialog > label > span:first-child {
  color: var(--nn-text-soft);
  font-size: 0.78rem;
  font-weight: 650;
}

.oauth-register-dialog input:not([type="checkbox"]) {
  width: 100%;
  height: 42px;
  padding: 0 0.75rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.86rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  outline: none;
}

.oauth-register-dialog input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 18%);
}

.oauth-register-dialog small {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
  line-height: 1.45;
}

.oauth-register-dialog small.is-account-available {
  color: #86efac;
}

.oauth-register-dialog small.is-account-taken {
  color: #fca5a5;
}

.oauth-register-dialog small.is-account-checking,
.oauth-register-dialog small.is-account-error {
  color: var(--nn-text-muted);
}

.oauth-register-password {
  display: block;
  position: relative;
}

.oauth-register-password input {
  padding-right: 2.7rem !important;
}

.oauth-register-password button {
  display: grid;
  position: absolute;
  top: 50%;
  right: 0.35rem;
  width: 34px;
  height: 34px;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
  transform: translateY(-50%);
  place-items: center;
}

.oauth-register-password button:hover {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
}

.oauth-register-email-code {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.55rem;
}

.oauth-register-email-code button {
  min-width: 112px;
  padding: 0 0.9rem;
  color: var(--nn-text);
  white-space: nowrap;
  cursor: pointer;
  background: var(--nn-fill-hover);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
}

.oauth-register-email-code button:hover:not(:disabled) {
  border-color: var(--nn-line-sky);
}

.oauth-register-email-code button:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.oauth-register-agreement {
  display: flex !important;
  align-items: flex-start;
  gap: 0.55rem !important;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  line-height: 1.55;
  cursor: pointer;
}

.oauth-register-agreement > input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.oauth-register-checkbox {
  display: grid;
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  margin-top: 0.05rem;
  color: transparent;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 5px;
  place-items: center;
}

.oauth-register-agreement > input:checked + .oauth-register-checkbox {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border-color: transparent;
}

.oauth-register-agreement a {
  color: var(--nn-sky);
}

.oauth-register-submit {
  min-height: 44px;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 750;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.oauth-register-submit:disabled,
.oauth-register-close:disabled {
  cursor: wait;
  opacity: 0.55;
}

@media (max-width: 560px) {
  .oauth-register-overlay {
    align-items: start;
    padding: 0.75rem;
  }

  .oauth-register-dialog {
    margin: 0.75rem 0;
    padding: 1.1rem;
  }

  .oauth-register-email {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.2rem;
  }
}
</style>
