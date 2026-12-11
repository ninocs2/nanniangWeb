<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    v-if="!isLoggedIn"
    class="login-container"
  >
    <!-- 左侧图片区域 -->
    <div
      class="left-section"
      aria-hidden="true"
    >
      <div
        class="image-placeholder"
        :class="{ visible: !imageLoaded && !imageFailed }"
        aria-hidden="true"
      >
        <span class="placeholder-glow" />
      </div>
      <transition name="fade">
        <img
          v-if="currentImage"
          :key="currentImage"
          :src="currentImage"
          :alt="t('pages.taffy.backgroundAlt')"
          class="login-bg"
          loading="eager"
          decoding="async"
          fetchpriority="high"
          @load="handleImageLoad"
        >
      </transition>
      <div
        class="overlay"
        :class="{ show: imageLoaded || imageFailed }"
      >
        <div class="typewriter-container">
          <div
            class="typewriter"
            aria-hidden="true"
          >
            <span class="typewriter-sizer">{{ currentFullText }}</span>
            <span class="typewriter-live">
              <span v-if="reducedMotion">{{ texts[0] }}</span>
              <span
                v-else
                ref="typedTextEl"
              />
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 右侧按钮区域 -->
    <div class="right-section">
      <div class="welcome-section">
        <h2 class="welcome-title">
          {{ t('pages.taffy.welcomeTitle') }}
        </h2>
        <p class="welcome-subtitle">
          {{ t('pages.taffy.welcomeSubtitle') }}
        </p>
      </div>
      <div class="buttons-container">
        <button
          class="action-btn login-btn"
          @click="handleLoginClick"
        >
          <img
            src="/svg/login.svg"
            class="btn-icon"
            :alt="t('auth.login.submit')"
          >
          <span>{{ t('auth.login.submit') }}</span>
        </button>

        <div class="divider">
          <span class="divider-text">{{ t('pages.taffy.divider') }}</span>
        </div>

        <!-- 第三方应用授权登录按钮 -->
        <div class="social-login">
          <button
            type="button"
            class="social-btn github-btn"
            :disabled="githubLoading"
            @click="handleGithubLogin"
          >
            <svg
              class="social-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.6-4-1.6-.5-1.4-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0C17.3 4.8 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z"
              />
            </svg>
            <span>{{ githubLoading ? t('pages.taffy.oauth.redirecting', { provider: 'GitHub' }) : t('pages.taffy.oauth.continue', { provider: 'GitHub' }) }}</span>
          </button>

          <button
            type="button"
            class="social-btn google-btn"
            :disabled="googleLoading"
            @click="handleGoogleLogin"
          >
            <svg
              class="social-icon"
              viewBox="0 0 48 48"
              aria-hidden="true"
            >
              <path
                fill="#FFC107"
                d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.5-.4-3.5Z"
              />
              <path
                fill="#FF3D00"
                d="m6.3 14.7 6.6 4.8C14.7 15 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z"
              />
              <path
                fill="#4CAF50"
                d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.4-11.3-8.1l-6.5 5C9.5 39.6 16.2 44 24 44Z"
              />
              <path
                fill="#1976D2"
                d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.5-.4-3.5Z"
              />
            </svg>
            <span>{{ googleLoading ? t('pages.taffy.oauth.redirecting', { provider: 'Google' }) : t('pages.taffy.oauth.continue', { provider: 'Google' }) }}</span>
          </button>

          <button
            type="button"
            class="social-btn telegram-btn"
            :disabled="telegramLoading"
            @click="handleTelegramLogin"
          >
            <svg
              class="social-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M21.8 3.1 2.9 10.4c-1.3.5-1.3 1.3-.2 1.6l4.8 1.5 1.9 5.8c.2.7.1 1 .9 1 .6 0 .9-.3 1.3-.7l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.2-15.2c.3-1.2-.5-1.8-1.8-1.8Zm-13.7 10 10.8-6.8c.5-.3 1-.1.6.2L10 15l-.4 3.5-1.5-5.4Z"
              />
            </svg>
            <span>{{ telegramLoading ? t('pages.taffy.oauth.redirecting', { provider: 'Telegram' }) : t('pages.taffy.oauth.continue', { provider: 'Telegram' }) }}</span>
          </button>

          <button
            type="button"
            class="social-btn x-btn"
            :disabled="xLoading"
            @click="handleXLogin"
          >
            <svg
              class="social-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644Z"
              />
            </svg>
            <span>{{ xLoading ? t('pages.taffy.oauth.redirecting', { provider: 'X' }) : t('pages.taffy.oauth.continue', { provider: 'X' }) }}</span>
          </button>
        </div>
        <p class="social-login-note">
          {{ t('pages.taffy.socialNote') }}
        </p>
        <template v-if="registrationEnabled">
          <h2 class="section-title">
            {{ t('auth.login.noAccount') }}
          </h2>
          <button
            class="action-btn register-btn"
            @click="handleRegisterClick"
          >
            <img
              src="/svg/profile_fill.svg"
              class="btn-icon"
              :alt="t('auth.register.submit')"
            >
            <span>{{ t('auth.login.registerNow') }}</span>
          </button>
        </template>
      </div>
      <div class="footer-text">
        <p>
          {{ t('pages.taffy.agreementPrefix') }}
          <a
            href="/protocal/agreement.html"
            target="_blank"
            class="link"
          >{{ t('auth.agreement.terms') }}</a>
          {{ t('auth.agreement.and') }}
          <a
            href="/protocal/privacyPolicy.html"
            target="_blank"
            class="link"
          >{{ t('auth.agreement.privacy') }}</a>
        </p>
      </div>
    </div>

    <Transition
      name="auth-blur"
      appear
    >
      <div
        v-if="showLoginModal"
        class="auth-modal-layer"
      >
        <LoginModal
          :initial-account="loginInitialAccount"
          :registration-enabled="registrationEnabled"
          @close="handleCloseAuth"
          @register="handleOpenRegister"
          @login-success="handleLoginSuccess"
        />
      </div>
    </Transition>

    <Transition
      name="auth-blur"
      appear
    >
      <div
        v-if="showRegisterModal && registrationEnabled"
        class="auth-modal-layer"
      >
        <RegisterModal
          @close="handleCloseAuth"
          @login="handleOpenLogin"
          @registered="handleRegisterSuccess"
        />
      </div>
    </Transition>
    <TotpChallengeDialog
      v-if="oauthTotpChallenge"
      :challenge="oauthTotpChallenge"
      @success="handleOAuthTotpSuccess"
      @cancel="cancelOAuthTotp"
    />
    <OAuthRegisterModal
      v-if="oauthRegistrationChallenge"
      :challenge="oauthRegistrationChallenge"
      @success="handleOAuthRegistrationSuccess"
      @cancel="cancelOAuthRegistration"
    />
  </div>

  <div
    v-else
    class="access-denied-screen"
    role="status"
    aria-live="polite"
  >
    <p class="denied-title">
      {{ t('pages.taffy.alreadySignedIn') }}
    </p>
    <p class="denied-description">
      {{ t('pages.taffy.alreadySignedInHint') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { safeReturnTo } from '#shared/utils/safeRedirect'
import {
  exchangeGithubCode,
  exchangeGoogleCode,
  exchangeTelegramCode,
  exchangeXCode,
  isAuthSuccess,
  isOAuthRegistrationChallenge,
  isTotpChallenge,
  type AuthLoginResult,
  type LoginResult,
  type OAuthExchangeResult,
  type OAuthRegistrationChallenge,
  type TotpChallenge
} from '@/api/auth'
import LoginModal from '@/components/user/auth/LoginModal.vue'
import OAuthRegisterModal from '@/components/user/auth/OAuthRegisterModal.vue'
import RegisterModal from '@/components/user/auth/RegisterModal.vue'
import TotpChallengeDialog from '@/components/user/auth/TotpChallengeDialog.vue'
import { alertService } from '@/utils/alertService'
import { useSystemConfig } from '@/api/system'
import {
  consumeOAuthNonce,
  startOAuthFlow
} from '@/utils/oauth'

definePageMeta({
  titleKey: 'seo.pages.taffy',
  middleware: 'already-authenticated'
})

useHead({
  link: [
    {
      rel: 'preconnect',
      href: 'https://s3.api.ernai.net',
      crossorigin: 'anonymous'
    },
    {
      rel: 'dns-prefetch',
      href: 'https://s3.api.ernai.net'
    }
  ]
})

type AuthModalMode = 'login' | 'register' | null

const { locale, t } = useI18n()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { isLoggedIn, setSession } = useAuthSession()
const { data: systemConfig } = useSystemConfig()
const registrationEnabled = computed(() => systemConfig.value?.registrationEnabled !== false)
const authReturnTo = () => safeReturnTo(route.query.return_to)

const isQueryFlagEnabled = (value: unknown) => {
  if (value === undefined) return false
  if (value === null) return true
  const current = Array.isArray(value) ? value[0] : value
  return !['0', 'false', 'off'].includes(String(current).toLowerCase())
}

const getAuthModeFromQuery = (): AuthModalMode => {
  if (isLoggedIn.value) return null
  if (registrationEnabled.value && isQueryFlagEnabled(route.query.register)) return 'register'
  if (isQueryFlagEnabled(route.query.login)) return 'login'
  return null
}

const initialAuthMode = getAuthModeFromQuery()

// 控制弹窗显示
const showLoginModal = ref(initialAuthMode === 'login')
const showRegisterModal = ref(initialAuthMode === 'register')
const loginInitialAccount = ref('')
const githubLoading = ref(false)
const googleLoading = ref(false)
const telegramLoading = ref(false)
const xLoading = ref(false)
const oauthTotpChallenge = ref<TotpChallenge | null>(null)
const oauthTotpProvider = ref<'GitHub' | 'Google' | 'Telegram' | 'X'>('GitHub')
const oauthRegistrationChallenge = ref<OAuthRegistrationChallenge | null>(null)
let accessDenied = false

const resetOAuthLoading = () => {
  githubLoading.value = false
  googleLoading.value = false
  telegramLoading.value = false
  xLoading.value = false
}

const syncAuthQuery = (mode: AuthModalMode) => {
  const hasLoginQuery = isQueryFlagEnabled(route.query.login)
  const hasRegisterQuery = isQueryFlagEnabled(route.query.register)
  if (mode === 'login' && hasLoginQuery && !hasRegisterQuery) return
  if (mode === 'register' && hasRegisterQuery && !hasLoginQuery) return
  if (mode === null && !hasLoginQuery && !hasRegisterQuery) return

  const query = { ...route.query }
  delete query.login
  delete query.register
  if (mode) query[mode] = '1'

  void router.replace({ query }).catch((error: unknown) => {
    console.error('同步登录注册参数失败:', error)
  })
}

const switchAuthModal = async (mode: AuthModalMode, updateQuery = true) => {
  if (mode === 'login' && showLoginModal.value) {
    if (updateQuery) syncAuthQuery(mode)
    return
  }
  if (mode === 'register' && showRegisterModal.value) {
    if (updateQuery) syncAuthQuery(mode)
    return
  }

  showLoginModal.value = false
  showRegisterModal.value = false
  if (!mode) {
    if (updateQuery) syncAuthQuery(mode)
    return
  }

  await nextTick()
  if (mode === 'login') {
    loginInitialAccount.value = ''
    showLoginModal.value = true
  } else {
    showRegisterModal.value = true
  }
  if (updateQuery) syncAuthQuery(mode)
}

const handleLoginClick = () => {
  void switchAuthModal('login')
}

const handleRegisterClick = () => {
  if (!registrationEnabled.value) {
    alertService.info(t('pages.taffy.registerClosed'))
    return
  }
  void switchAuthModal('register')
}

const handleOpenRegister = () => {
  if (!registrationEnabled.value) {
    alertService.info(t('pages.taffy.registerClosed'))
    return
  }
  void switchAuthModal('register')
}

const handleOpenLogin = () => {
  void switchAuthModal('login')
}

const handleRegisterSuccess = () => {
  showLoginModal.value = false
  showRegisterModal.value = false
  void router.replace(authReturnTo())
}

// 处理登录成功事件
const handleLoginSuccess = () => {
  accessDenied = true
  showLoginModal.value = false
  showRegisterModal.value = false
  void router.replace(authReturnTo())
}

const handleCloseAuth = () => {
  void switchAuthModal(null)
}

const queryText = (value: unknown) => {
  const current = Array.isArray(value) ? value[0] : value
  return typeof current === 'string' ? current : ''
}

const oauthSuccessMessage = (
  provider: 'GitHub' | 'Google' | 'Telegram' | 'X',
  result: LoginResult
) => (
  result.pendingDeletionCancelled
    ? t('pages.taffy.oauth.loginSuccessRevoked', { provider })
    : t('pages.taffy.oauth.loginSuccess', { provider })
)

const finishOAuthLogin = (
  provider: 'GitHub' | 'Google' | 'Telegram' | 'X',
  result: AuthLoginResult
) => {
  if (isTotpChallenge(result)) {
    oauthTotpChallenge.value = result
    oauthTotpProvider.value = provider
    return false
  }
  accessDenied = true
  setSession(result)
  alertService.success(oauthSuccessMessage(provider, result))
  return true
}

const finishOAuthExchange = (
  provider: 'GitHub' | 'Google' | 'Telegram' | 'X',
  result: OAuthExchangeResult
) => {
  if (isOAuthRegistrationChallenge(result)) {
    oauthRegistrationChallenge.value = result.registration
    return false
  }
  if (!result.login) {
    throw new Error(t('pages.taffy.oauth.responseInvalid'))
  }
  return finishOAuthLogin(provider, result.login)
}

const handleOAuthRegistrationSuccess = (result: LoginResult) => {
  const provider = oauthRegistrationChallenge.value?.provider
  accessDenied = true
  setSession(result)
  alertService.success(t('pages.taffy.oauth.accountCreated', {
    provider: oauthRegistrationChallenge.value?.providerLabel || t('pages.taffy.oauth.thirdParty')
  }))
  oauthRegistrationChallenge.value = null
  clearOAuthProviderQuery(provider)
  void router.replace(authReturnTo())
}

const handleOAuthTotpSuccess = (result: LoginResult) => {
  accessDenied = true
  setSession(result)
  alertService.success(oauthSuccessMessage(oauthTotpProvider.value, result))
  oauthTotpChallenge.value = null
  clearOAuthProviderQuery(oauthTotpProvider.value.toLowerCase())
  void router.replace(authReturnTo())
}

const cancelOAuthRegistration = () => {
  const provider = oauthRegistrationChallenge.value?.provider
  oauthRegistrationChallenge.value = null
  clearOAuthProviderQuery(provider)
}

const cancelOAuthTotp = () => {
  const provider = oauthTotpProvider.value.toLowerCase()
  oauthTotpChallenge.value = null
  clearOAuthProviderQuery(provider)
}

const clearGithubQuery = () => {
  if (route.query.github_code === undefined
    && route.query.github_error === undefined
    && route.query.app_nonce === undefined) return
  const query = { ...route.query }
  delete query.github_code
  delete query.github_error
  delete query.app_nonce
  delete query.oauth_checked
  void router.replace({ query }).catch((error: unknown) => {
    console.error('清理 GitHub 登录参数失败:', error)
  })
}

const handleGithubCallback = async () => {
  const callbackError = queryText(route.query.github_error)
  const code = queryText(route.query.github_code)
  if (!callbackError && !code) return
  if (!consumeOAuthNonce(queryText(route.query.app_nonce), 'github')) {
    alertService.error(t('pages.taffy.oauth.nonceExpired', { provider: 'GitHub' }))
    clearGithubQuery()
    return
  }
  if (callbackError) {
    alertService.error(callbackError)
    clearGithubQuery()
    return
  }

  githubLoading.value = true
  let keepCallbackQuery = false
  try {
    const response = await exchangeGithubCode($api, code)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('pages.taffy.oauth.loginFailed', { provider: 'GitHub' }))
    }

    const loginFinished = finishOAuthExchange('GitHub', response.data)
    keepCallbackQuery = !loginFinished
    if (loginFinished) {
      await router.replace(authReturnTo())
    }
  } catch (error) {
    console.error('GitHub 登录失败:', error)
    if (typeof error === 'object' && error !== null && 'response' in error) return
    alertService.error(error instanceof Error ? error.message : t('pages.taffy.oauth.loginFailedRetry', { provider: 'GitHub' }))
  } finally {
    githubLoading.value = false
    if (!keepCallbackQuery) clearGithubQuery()
  }
}

const clearGoogleQuery = () => {
  if (route.query.google_code === undefined
    && route.query.google_error === undefined
    && route.query.app_nonce === undefined) return
  const query = { ...route.query }
  delete query.google_code
  delete query.google_error
  delete query.app_nonce
  delete query.oauth_checked
  void router.replace({ query }).catch((error: unknown) => {
    console.error('清理 Google 登录参数失败:', error)
  })
}

const handleGoogleCallback = async () => {
  const callbackError = queryText(route.query.google_error)
  const code = queryText(route.query.google_code)
  if (!callbackError && !code) return
  if (!consumeOAuthNonce(queryText(route.query.app_nonce), 'google')) {
    alertService.error(t('pages.taffy.oauth.nonceExpired', { provider: 'Google' }))
    clearGoogleQuery()
    return
  }
  if (callbackError) {
    alertService.error(callbackError)
    clearGoogleQuery()
    return
  }

  googleLoading.value = true
  let keepCallbackQuery = false
  try {
    const response = await exchangeGoogleCode($api, code)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('pages.taffy.oauth.loginFailed', { provider: 'Google' }))
    }

    const loginFinished = finishOAuthExchange('Google', response.data)
    keepCallbackQuery = !loginFinished
    if (loginFinished) {
      await router.replace(authReturnTo())
    }
  } catch (error) {
    console.error('Google 登录失败:', error)
    if (typeof error === 'object' && error !== null && 'response' in error) return
    alertService.error(error instanceof Error ? error.message : t('pages.taffy.oauth.loginFailedRetry', { provider: 'Google' }))
  } finally {
    googleLoading.value = false
    if (!keepCallbackQuery) clearGoogleQuery()
  }
}

const clearTelegramQuery = () => {
  if (route.query.telegram_code === undefined
    && route.query.telegram_error === undefined
    && route.query.app_nonce === undefined) return
  const query = { ...route.query }
  delete query.telegram_code
  delete query.telegram_error
  delete query.app_nonce
  delete query.oauth_checked
  void router.replace({ query }).catch((error: unknown) => {
    console.error('清理 Telegram 登录参数失败:', error)
  })
}

const handleTelegramCallback = async () => {
  const callbackError = queryText(route.query.telegram_error)
  const code = queryText(route.query.telegram_code)
  if (!callbackError && !code) return
  if (!consumeOAuthNonce(queryText(route.query.app_nonce), 'telegram')) {
    alertService.error(t('pages.taffy.oauth.nonceExpired', { provider: 'Telegram' }))
    clearTelegramQuery()
    return
  }
  if (callbackError) {
    alertService.error(callbackError)
    clearTelegramQuery()
    return
  }

  telegramLoading.value = true
  let keepCallbackQuery = false
  try {
    const response = await exchangeTelegramCode($api, code)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('pages.taffy.oauth.loginFailed', { provider: 'Telegram' }))
    }

    const loginFinished = finishOAuthExchange('Telegram', response.data)
    keepCallbackQuery = !loginFinished
    if (loginFinished) {
      await router.replace(authReturnTo())
    }
  } catch (error) {
    console.error('Telegram 登录失败:', error)
    if (typeof error === 'object' && error !== null && 'response' in error) return
    alertService.error(error instanceof Error ? error.message : t('pages.taffy.oauth.loginFailedRetry', { provider: 'Telegram' }))
  } finally {
    telegramLoading.value = false
    if (!keepCallbackQuery) clearTelegramQuery()
  }
}

const clearXQuery = () => {
  if (route.query.x_code === undefined
    && route.query.x_error === undefined
    && route.query.app_nonce === undefined) return
  const query = { ...route.query }
  delete query.x_code
  delete query.x_error
  delete query.app_nonce
  delete query.oauth_checked
  void router.replace({ query }).catch((error: unknown) => {
    console.error('清理 X 登录参数失败:', error)
  })
}

const clearOAuthProviderQuery = (provider?: string) => {
  if (provider === 'github') clearGithubQuery()
  else if (provider === 'google') clearGoogleQuery()
  else if (provider === 'telegram') clearTelegramQuery()
  else if (provider === 'x') clearXQuery()
}

const handleXCallback = async () => {
  const callbackError = queryText(route.query.x_error)
  const code = queryText(route.query.x_code)
  if (!callbackError && !code) return
  if (!consumeOAuthNonce(queryText(route.query.app_nonce), 'x')) {
    alertService.error(t('pages.taffy.oauth.nonceExpired', { provider: 'X' }))
    clearXQuery()
    return
  }
  if (callbackError) {
    alertService.error(callbackError)
    clearXQuery()
    return
  }

  xLoading.value = true
  let keepCallbackQuery = false
  try {
    const response = await exchangeXCode($api, code)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('pages.taffy.oauth.loginFailed', { provider: 'X' }))
    }

    const loginFinished = finishOAuthExchange('X', response.data)
    keepCallbackQuery = !loginFinished
    if (loginFinished) {
      await router.replace(authReturnTo())
    }
  } catch (error) {
    console.error('X 登录失败:', error)
    if (typeof error === 'object' && error !== null && 'response' in error) return
    alertService.error(error instanceof Error ? error.message : t('pages.taffy.oauth.loginFailedRetry', { provider: 'X' }))
  } finally {
    xLoading.value = false
    if (!keepCallbackQuery) clearXQuery()
  }
}

const denyAuthenticatedAccess = () => {
  if (!import.meta.client || !isLoggedIn.value || accessDenied) return
  accessDenied = true
  showLoginModal.value = false
  showRegisterModal.value = false
  alertService.info(t('pages.taffy.alreadySignedInToast'))
  void router.replace(authReturnTo())
}

const oauthCallbackQueryKey = () => [
  route.query.github_code,
  route.query.github_error,
  route.query.google_code,
  route.query.google_error,
  route.query.telegram_code,
  route.query.telegram_error,
  route.query.x_code,
  route.query.x_error
].map(queryText).join('|')

const handleOAuthCallbackQueries = () => {
  if (!import.meta.client) return
  void handleGithubCallback()
  void handleGoogleCallback()
  void handleTelegramCallback()
  void handleXCallback()
}

watch(
  () => [route.query.login, route.query.register, isLoggedIn.value],
  () => {
    if (isLoggedIn.value) {
      denyAuthenticatedAccess()
      return
    }

    const mode = getAuthModeFromQuery()
    if (mode === 'login' && showLoginModal.value) return
    if (mode === 'register' && showRegisterModal.value) return
    void switchAuthModal(mode, false)
  },
  { immediate: true }
)

watch(oauthCallbackQueryKey, handleOAuthCallbackQueries)

watch(registrationEnabled, (enabled) => {
  if (enabled) return
  showRegisterModal.value = false
  if (route.query.register !== undefined) syncAuthQuery(null)
})

// 打字机效果相关：文案由 i18n 提供，切换语言后重启打字机避免残留上一语言
const texts = computed(() => [
  t('pages.taffy.typewriter.line1'),
  t('pages.taffy.typewriter.line2'),
  t('pages.taffy.typewriter.line3'),
  t('pages.taffy.typewriter.line4')
])
const typedTextEl = ref<HTMLElement | null>(null)
const currentFullText = ref(texts.value[0] ?? '')
const reducedMotion = ref(false)
let typed: { destroy: () => void } | null = null

// 背景图片数组
const backgroundImages = Array.from({ length: 6 }, (_, i) =>
  `https://s3.api.ernai.net/nanniang-prod/pictures/background/login/start_${i}.jpg`
)

// 当前显示的图片
const currentImage = ref('')
const imageLoaded = ref(false)
const imageFailed = ref(false)
let disposed = false

const preloadImage = (url: string) => {
  return new Promise<boolean>((resolve) => {
    const image = new Image()
    image.decoding = 'async'
    image.setAttribute('fetchpriority', 'high')
    const timeout = window.setTimeout(() => resolve(false), 5000)
    image.onload = () => {
      window.clearTimeout(timeout)
      void image.decode().catch(() => undefined).finally(() => resolve(true))
    }
    image.onerror = () => {
      window.clearTimeout(timeout)
      resolve(false)
    }
    image.src = url
  })
}

const loadRandomImage = async () => {
  imageLoaded.value = false
  imageFailed.value = false
  const candidates = [...backgroundImages]
  for (let index = candidates.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    const current = candidates[index]
    candidates[index] = candidates[randomIndex] as string
    candidates[randomIndex] = current as string
  }

  for (const url of candidates) {
    if (disposed) return
    if (await preloadImage(url)) {
      currentImage.value = url
      imageLoaded.value = true
      return
    }
  }
  if (!disposed) imageFailed.value = true
}

// 图片加载完成的处理函数
const handleImageLoad = () => {
  imageLoaded.value = true
}

const startTypewriter = async () => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reducedMotion.value || !typedTextEl.value) return

  const { default: Typed } = await import('typed.js')
  if (disposed || !typedTextEl.value) return
  typed = new Typed(typedTextEl.value, {
    strings: [...texts.value],
    typeSpeed: 72,
    backSpeed: 38,
    backDelay: 1800,
    startDelay: 420,
    loop: true,
    smartBackspace: true,
    cursorChar: '|',
    autoInsertCss: false,
    onStringTyped: (index) => {
      currentFullText.value = texts.value[index] ?? currentFullText.value
    }
  })
}

// 语言切换后重建打字机实例，让屏幕上的文案立刻换成当前语言
watch(locale, () => {
  currentFullText.value = texts.value[0] ?? ''
  typed?.destroy()
  typed = null
  void startTypewriter()
})

// 组件挂载时选择随机图片并启动打字机效果
onMounted(() => {
  if (isLoggedIn.value) {
    denyAuthenticatedAccess()
    return
  }
  void loadRandomImage()
  void startTypewriter()
  handleOAuthCallbackQueries()
  /* 从第三方登录页返回（含 bfcache 恢复）时清除按钮 loading。 */
  window.addEventListener('pageshow', resetOAuthLoading)
})

onUnmounted(() => {
  disposed = true
  window.removeEventListener('pageshow', resetOAuthLoading)
  typed?.destroy()
  typed = null
})

const handleGithubLogin = async () => {
  if (githubLoading.value) return
  githubLoading.value = true
  try {
    await startOAuthFlow('github', route.query.return_to)
  } catch {
    githubLoading.value = false
    alertService.error(t('pages.taffy.oauth.openFailed', { provider: 'GitHub' }))
  }
}

const handleGoogleLogin = async () => {
  if (googleLoading.value) return
  googleLoading.value = true
  try {
    await startOAuthFlow('google', route.query.return_to)
  } catch {
    googleLoading.value = false
    alertService.error(t('pages.taffy.oauth.openFailed', { provider: 'Google' }))
  }
}

const handleTelegramLogin = async () => {
  if (telegramLoading.value) return
  telegramLoading.value = true
  try {
    await startOAuthFlow('telegram', route.query.return_to)
  } catch {
    telegramLoading.value = false
    alertService.error(t('pages.taffy.oauth.openFailed', { provider: 'Telegram' }))
  }
}

const handleXLogin = async () => {
  if (xLoading.value) return
  xLoading.value = true
  try {
    await startOAuthFlow('x', route.query.return_to)
  } catch {
    xLoading.value = false
    alertService.error(t('pages.taffy.oauth.openFailed', { provider: 'X' }))
  }
}
</script>

<style scoped>
.login-container {
  display: flex;
  position: relative;
  height: calc(100vh - var(--nn-announcement-height, 0px));
  height: calc(100dvh - var(--nn-announcement-height, 0px));
  width: 100%;
  overflow: hidden;
  color: var(--nn-text);
  background: var(--nn-canvas);
}

/* 左侧区域样式 */
.left-section {
  flex: 1;
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 20% 20%, rgba(91, 206, 250, 0.18), transparent 36%),
    linear-gradient(145deg, var(--nn-canvas), var(--nn-raised) 60%, var(--nn-surface));
}

.login-bg {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 10s ease;
}

.login-bg:hover {
  transform: scale(1.1);
}

.image-placeholder {
  display: grid;
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  place-items: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.4s ease;
}

.image-placeholder.visible {
  opacity: 1;
}

.placeholder-glow {
  width: 44%;
  aspect-ratio: 1;
  background: radial-gradient(circle, rgba(245, 169, 184, 0.22), transparent 68%);
  filter: blur(18px);
  animation: placeholder-pulse 1.8s ease-in-out infinite;
}

.overlay {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, rgba(2, 6, 23, 0.42), rgba(2, 6, 23, 0.18));
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  color: var(--nn-text);
  opacity: 0;
  transition: opacity 0.5s ease;
}

.overlay.show {
  opacity: 1;
}

.typewriter-container {
  width: 100%;
  text-align: center;
}

.typewriter {
  display: inline-grid;
  max-width: min(92%, 960px);
  align-items: center;
  justify-items: center;
  font-size: clamp(1.75rem, 2.4vw, 2.2rem);
}

.typewriter-sizer,
.typewriter-live {
  grid-area: 1 / 1;
  white-space: nowrap;
}

.typewriter-sizer {
  visibility: hidden;
  pointer-events: none;
}

.typewriter-live {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: inherit;
  color: var(--nn-text);
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.5);
  white-space: nowrap;
}

.typewriter-live :deep(.typed-cursor) {
  margin-left: 3px;
  color: var(--nn-text);
  animation: blink 1s infinite;
}

@keyframes blink {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0;
  }
}

@keyframes placeholder-pulse {
  0%, 100% {
    opacity: 0.55;
    transform: scale(0.92);
  }
  50% {
    opacity: 1;
    transform: scale(1.08);
  }
}

/* 右侧按钮区域样式 */
.right-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background:
    radial-gradient(circle at 82% 12%, rgba(245, 169, 184, 0.14), transparent 34%),
    radial-gradient(circle at 12% 88%, rgba(91, 206, 250, 0.1), transparent 32%),
    linear-gradient(145deg, var(--nn-canvas) 0%, var(--nn-raised) 58%, var(--nn-surface) 100%);
  padding: 2rem;
  position: relative;
  overflow: hidden;
}

.auth-modal-layer {
  position: fixed;
  inset: 0;
  z-index: 999;
  pointer-events: none;
  background: rgb(2 6 23 / 12%);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.auth-modal-layer :deep(.modal) {
  pointer-events: auto;
}

.auth-blur-enter-active,
.auth-blur-leave-active {
  transition:
    opacity 0.28s ease,
    background-color 0.28s ease,
    backdrop-filter 0.28s ease,
    -webkit-backdrop-filter 0.28s ease;
}

.auth-blur-enter-from,
.auth-blur-leave-to {
  opacity: 0;
  background-color: transparent;
  backdrop-filter: blur(0);
  -webkit-backdrop-filter: blur(0);
}

.auth-blur-enter-to,
.auth-blur-leave-from {
  opacity: 1;
  background-color: rgb(2 6 23 / 12%);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

/* 欢迎区域样式 */
.welcome-section {
  text-align: center;
  margin-bottom: 3rem;
}

.welcome-title {
  font-size: 3rem;
  color: var(--nn-text);
  margin-bottom: 0.5rem;
  font-weight: 600;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.35);
}

.welcome-subtitle {
  font-size: 1.2rem;
  color: rgba(226, 232, 240, 0.68);
  margin: 0;
}

/* 按钮容器样式 */
.buttons-container {
  width: 100%;
  max-width: 320px;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.access-denied-screen {
  display: grid;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 2rem;
  color: var(--nn-text);
  text-align: center;
  background:
    radial-gradient(circle at 50% 35%, rgb(91 206 250 / 16%), transparent 32rem),
    var(--nn-canvas);
  place-content: center;
}

.denied-title {
  margin: 0;
  font-size: 1.8rem;
  font-weight: 700;
}

.denied-description {
  margin: 0.75rem 0 0;
  color: rgb(226 232 240 / 66%);
}

/* 按钮基础样式 */
.action-btn {
  width: 100%;
  padding: 14px 24px;
  border: none;
  border-radius: 12px;
  font-size: 1.1rem;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 500;
  position: relative;
  overflow: hidden;
}

/* 登录按钮样式 */
.login-btn {
  background: var(--nn-brand);
  color: var(--nn-ink);
  box-shadow: 0 4px 18px rgba(91, 206, 250, 0.28);
}

.login-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(91, 206, 250, 0.38);
}

.login-btn:active {
  transform: translateY(0);
}

/* 注册按钮样式 */
.register-btn {
  background: rgba(255, 255, 255, 0.04);
  color: var(--nn-text);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.18);
}

.register-btn:hover {
  background: rgba(245, 169, 184, 0.12);
  border-color: var(--nn-pink);
  transform: translateY(-2px);
}

.register-btn:active:not(.disabled-btn) {
  transform: translateY(0);
}

/* 按钮图标样式 */
.btn-icon {
  width: 20px;
  height: 20px;
  display: inline-block;
  vertical-align: middle;
  filter: brightness(0) invert(1);
}

/* 注册按钮图标颜色 */
.register-btn .btn-icon {
  filter: brightness(0) invert(1);
  opacity: 0.88;
}

/* 按钮悬浮时图标效果 */
.login-btn:hover .btn-icon {
  transform: scale(1.1);
  transition: transform 0.3s ease;
}

.register-btn:hover .btn-icon {
  transform: scale(1.1);
  transition: transform 0.3s ease;
}

/* 分隔线样式 */
.divider {
  display: flex;
  align-items: center;
  text-align: center;
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.divider-text {
  padding: 0 1rem;
  color: rgba(226, 232, 240, 0.5);
  font-size: 0.9rem;
}

/* 页脚文本样式 */
.footer-text {
  margin-top: 3rem;
  text-align: center;
  color: rgba(226, 232, 240, 0.58);
  font-size: 0.9rem;
}

.link {
  color: var(--nn-pink);
  text-decoration: none;
  transition: color 0.3s;
}

.link:hover {
  color: var(--nn-sky);
  text-decoration: underline;
}

/* 响应式调整 */
@media (max-width: 768px) {
  /* 移动端将桌面左右区域合并到同一背景层。 */
  .login-container {
    min-height: 100dvh;
  }

  .left-section {
    display: block;
    position: absolute;
    inset: 0;
    z-index: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .left-section .overlay {
    background:
      linear-gradient(180deg, rgb(2 6 23 / 38%), rgb(2 6 23 / 76%)),
      linear-gradient(90deg, rgb(2 6 23 / 18%), rgb(2 6 23 / 35%));
  }

  .typewriter-container {
    display: none;
  }

  .login-bg {
    object-position: center;
    transform: none;
  }

  .login-bg:hover {
    transform: none;
  }

  /* 右侧区域占满宽度 */
  .right-section {
    position: relative;
    z-index: 2;
    flex: 1;
    width: 100%;
    min-height: 0;
    justify-content: flex-start;
    padding:
      max(1.5rem, env(safe-area-inset-top))
      1.5rem
      max(1.5rem, env(safe-area-inset-bottom));
    overflow-y: auto;
    background: linear-gradient(
      180deg,
      rgb(7 11 24 / 28%) 0%,
      rgb(7 11 24 / 68%) 42%,
      rgb(7 11 24 / 88%) 100%
    );
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
  }

  /* 调整欢迎区域样式 */
  .welcome-section {
    margin-bottom: 2rem;
  }

  .welcome-title {
    font-size: 1.8rem;
  }

  .welcome-subtitle {
    font-size: 1rem;
  }

  /* 调整按钮容器样式 */
  .buttons-container {
    max-width: 280px;
    gap: 0.8rem;
  }

  .action-btn {
    padding: 12px 20px;
    font-size: 1rem;
  }

  /* 调整社交按钮样式 */
  .social-btn {
    padding: 10px;
    font-size: 0.95rem;
  }

  /* 调整页脚样式 */
  .footer-text {
    margin-top: 2rem;
    font-size: 0.8rem;
  }

  .divider {
    margin: 0.6rem 0;
  }
}

/* 添加动画效果 */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.welcome-section,
.buttons-container,
.footer-text {
  animation: fadeIn 0.6s ease-out forwards;
}

.buttons-container {
  animation-delay: 0.2s;
}

.footer-text {
  animation-delay: 0.4s;
}

/* 修改社交账号登录样式为竖向排列 */
.social-login {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.social-btn {
  width: 100%;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.3s ease;
  font-size: 1rem;
  color: var(--nn-text-soft);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
}

.social-icon {
  width: 18px;
  height: 18px;
  object-fit: contain;
}

.github-btn {
  color: var(--nn-text);
  background: rgb(36 41 47 / 72%);
  border-color: rgb(255 255 255 / 28%);
}

.github-btn:hover {
  background: #24292f;
  border-color: var(--nn-text);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgb(0 0 0 / 28%);
}

.github-btn:disabled {
  cursor: wait;
  opacity: 0.65;
  transform: none;
}

/* Google 登录按钮样式 */
.google-btn {
  color: #1f2937;
  background: #fff;
  border-color: rgb(255 255 255 / 78%);
}

.google-btn:hover {
  color: #111827;
  background: var(--nn-text);
  border-color: var(--nn-text);
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgb(255 255 255 / 16%);
}

.google-btn:disabled {
  cursor: wait;
  opacity: 0.68;
  transform: none;
}

.telegram-btn {
  color: #fff;
  background: #229ed9;
  border-color: rgb(255 255 255 / 38%);
}

.telegram-btn:hover {
  background: #168ac0;
  border-color: #fff;
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgb(34 158 217 / 32%);
}

.telegram-btn:disabled {
  cursor: wait;
  opacity: 0.68;
  transform: none;
}

.x-btn {
  color: #fff;
  background: #0f1419;
  border-color: rgb(255 255 255 / 28%);
}

.x-btn:hover {
  background: #000;
  border-color: #fff;
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgb(0 0 0 / 35%);
}

.x-btn:disabled {
  cursor: wait;
  opacity: 0.65;
  transform: none;
}

.social-login-note {
  margin: -0.2rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  line-height: 1.55;
  text-align: center;
}

/* 添加新的标题样式 */
.section-title {
  font-size: 1.4rem;
  color: var(--nn-text);
  margin: 3rem 0 -0.5rem;
  padding-left: 4px;
}

/* 图片过渡效果 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 1s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
