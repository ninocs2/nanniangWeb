<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    class="modal"
    :class="{ 'loading-active': isLoading }"
    @click.self="handleClose"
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
          <div class="status-dot" />
        </div>
      </div>

      <button
        v-if="!isLoading"
        type="button"
        class="close-btn"
        aria-label="关闭登录弹窗"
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
          欢迎回来
        </h2>
        <p id="login-description">
          登录以继续使用男娘网
        </p>
      </header>

      <form
        class="login-form"
        novalidate
        @submit.prevent="handleLoginSubmit"
      >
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
            >账号</label>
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
            >密码</label>
            <button
              type="button"
              class="password-toggle"
              :aria-label="showPassword ? '隐藏密码' : '显示密码'"
              :title="showPassword ? '隐藏密码' : '显示密码'"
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
              我已阅读并同意
              <a
                href="/protocal/agreement.html"
                target="_blank"
                rel="noopener noreferrer"
                class="agreement-link"
              >用户协议</a>
              和
              <a
                href="/protocal/privacyPolicy.html"
                target="_blank"
                rel="noopener noreferrer"
                class="agreement-link"
              >隐私政策</a>
            </span>
          </label>
          <NuxtLink
            to="/user/ForgotPassword"
            class="forgot-password"
            :class="{ disabled: isLoading }"
            :tabindex="isLoading ? -1 : undefined"
            @click="handleClose"
          >忘记密码？</NuxtLink>
        </div>

        <button
          type="submit"
          class="submit-btn"
          :disabled="isLoading || captchaLoading || captchaVisible || isFormIncomplete"
        >
          {{ isLoading ? '登录中…' : captchaLoading ? '正在加载验证…' : '登录' }}
        </button>
      </form>

      <p
        class="bottom-options"
      >
        还没有账号？
        <button
          type="button"
          class="register-link"
          :disabled="isLoading"
          @click="handleRegister"
        >
          立即注册
        </button>
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { Check, Eye, EyeOff, LogIn, X } from 'lucide-vue-next'
import { alertService } from '@/utils/alertService'
import { isAuthSuccess, login as loginRequest, type LoginResult } from '@/api/auth'
import type { GeetestResult } from '@/utils/captcha/geetest'
import {
  destroyGeetestGlobal,
  initGeetestGlobal
} from '@/utils/captcha/geetest'

const props = withDefaults(defineProps<{
  show?: boolean
  initialAccount?: string
}>(), {
  show: false,
  initialAccount: ''
})

const emit = defineEmits<{
  'close': []
  'register': []
  'login-success': [result: LoginResult]
}>()

const form = reactive({
  IdNbr: props.initialAccount,
  password: ''
})
const isFocused = reactive({
  username: false,
  password: false
})
const usernameInput = ref<HTMLInputElement | null>(null)
const isLoading = ref(false)
const showPassword = ref(false)
const captchaLoading = ref(false)
const captchaVisible = ref(false)
const agreementChecked = ref(false)
const isFormIncomplete = computed(() => !form.IdNbr.trim() || !form.password)
const runtimeConfig = useRuntimeConfig()
const { $api } = useNuxtApp()
const { setSession } = useAuthSession()

let previousOverflow = ''
let previousPaddingRight = ''
let previouslyFocusedElement: HTMLElement | null = null
let captchaAttempt = 0
let captchaEventsBound = false

const setFocused = (field: keyof typeof isFocused, value: boolean) => {
  isFocused[field] = value
}

const handleClose = () => {
  if (!isLoading.value) emit('close')
}

const handleRegister = () => {
  if (!isLoading.value) emit('register')
}

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') handleClose()
}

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
  window.addEventListener('keydown', handleKeyDown)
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
  destroyGeetestGlobal()
  document.body.style.overflow = previousOverflow
  document.body.style.paddingRight = previousPaddingRight
  window.removeEventListener('keydown', handleKeyDown)
  previouslyFocusedElement?.focus({ preventScroll: true })
})

const handleLoginSubmit = () => {
  if (isLoading.value || captchaLoading.value || captchaVisible.value) return
  if (!form.IdNbr.trim()) {
    alertService.warning('请输入账号')
    return
  }
  if (!form.password) {
    alertService.warning('请输入密码')
    return
  }
  if (!agreementChecked.value) {
    alertService.warning('请阅读并同意用户协议和隐私政策')
    return
  }
  void openCaptcha()
}

const openCaptcha = async () => {
  const attempt = ++captchaAttempt
  captchaLoading.value = true

  const captchaId = String(runtimeConfig.public.geetestCaptchaId || '').trim()
  if (!captchaId) {
    captchaLoading.value = false
    alertService.error('人机验证尚未配置，请稍后再试')
    return
  }

  try {
    const captcha = await initGeetestGlobal(captchaId)
    if (attempt !== captchaAttempt) return

    if (!captchaEventsBound) {
      captcha.onSuccess(() => {
        if (attempt !== captchaAttempt) return
        void handleCaptchaVerify(attempt, captcha.getValidate())
      })
      captcha.onError((error) => {
        if (attempt !== captchaAttempt) return
        console.error('Geetest validation error:', error)
        captchaAttempt += 1
        captchaEventsBound = false
        captchaLoading.value = false
        captchaVisible.value = false
        destroyGeetestGlobal()
        alertService.error('人机验证加载失败，请重新点击登录')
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
    console.error('初始化 Geetest 失败:', error)
    captchaVisible.value = false
    alertService.error('人机验证加载失败，请检查网络后重试')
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
      throw new Error(response.message || response.msg || '登录失败')
    }

    // Bearer 会话写入 Cookie，后续页面刷新和认证请求都可继续使用。
    setSession(response.data)
    captchaAttempt += 1
    captchaEventsBound = false
    captchaVisible.value = false
    destroyGeetestGlobal()
    isLoading.value = false
    alertService.success('登录成功')
    emit('login-success', response.data)
  } catch {
    if (attempt !== captchaAttempt) return
    // 全局 $api 已展示服务端错误；等待用户重新点击登录后再进行人机验证。
    isLoading.value = false
    captchaAttempt += 1
    captchaEventsBound = false
    captchaVisible.value = false
    destroyGeetestGlobal()
  }
}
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
  background: rgb(2 6 23 / 68%);
}

.modal-content {
  --accent-color: var(--ui-primary, #60a5fa);
  --auth-surface: var(--ui-bg-elevated, #fff);
  --auth-input: var(--ui-bg, #fff);
  --auth-text: var(--ui-text, #0f172a);
  --auth-muted: var(--ui-text-muted, #64748b);
  --auth-border: var(--ui-border, #dbe3ec);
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
  background: var(--ui-bg-accented, #f1f5f9);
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
  background: var(--ui-bg-accented, #f8fafc);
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

.form-options {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.remember-me {
  display: flex;
  position: relative;
  flex: 1 1 240px;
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
  color: #fff;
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
  color: var(--ui-secondary, #f472b6);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.forgot-password {
  flex: 0 0 auto;
  padding-top: 1px;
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
  color: #fff;
  font: inherit;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  background: linear-gradient(135deg, var(--ui-primary, #60a5fa), var(--ui-secondary, #ec4899));
  border: 0;
  border-radius: 12px;
  box-shadow: 0 6px 18px rgb(99 102 241 / 28%);
  transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}

.submit-btn:hover:not(:disabled) {
  box-shadow: 0 9px 24px rgb(236 72 153 / 32%);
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
.submit-btn:focus-visible,
.agreement-link:focus-visible,
.forgot-password:focus-visible,
.register-link:focus-visible {
  outline: 2px solid var(--accent-color);
  outline-offset: 3px;
}

:global(.dark) .modal-content {
  --auth-surface: var(--ui-bg-elevated, #1e293b);
  --auth-input: var(--ui-bg, #0f172a);
  --auth-text: var(--ui-text, #f8fafc);
  --auth-muted: var(--ui-text-muted, #94a3b8);
  --auth-border: var(--ui-border, #334155);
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
  background: color-mix(in srgb, var(--card-bg, #fff) 88%, transparent);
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
  border-top-color: var(--accent-color, #60a5fa);
  border-radius: 50%;
  animation: auth-loading-spin 0.8s linear infinite;
}

.status-dot {
  position: absolute;
  width: 6px;
  height: 6px;
  background: var(--accent-color, #60a5fa);
  border-radius: 50%;
}

@keyframes auth-loading-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
