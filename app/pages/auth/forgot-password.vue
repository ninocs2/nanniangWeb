<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { ArrowLeft, Mail } from 'lucide-vue-next'
import { isAuthSuccess, requestPasswordReset } from '@/api/auth'
import { alertService } from '@/utils/alertService'
import type { GeetestResult } from '@/utils/captcha/geetest'
import {
  destroyGeetestGlobal,
  initGeetestGlobal
} from '@/utils/captcha/geetest'

definePageMeta({
  titleKey: 'auth.pageTitle.forgotPassword'
})

const { t } = useI18n()
const { $api } = useNuxtApp()
const runtimeConfig = useRuntimeConfig()
const email = ref('')
const loading = ref(false)
const captchaLoading = ref(false)
const captchaVisible = ref(false)
const submitted = ref(false)
let captchaAttempt = 0
let captchaEventsBound = false

const handleSubmit = () => {
  const value = email.value.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    alertService.warning(t('auth.validation.emailInvalid'))
    return
  }
  if (loading.value || captchaLoading.value || captchaVisible.value) return
  void openCaptcha()
}

const handleCaptchaVerify = async (attempt: number, validation: GeetestResult) => {
  if (attempt !== captchaAttempt || loading.value) return
  loading.value = true
  try {
    const response = await requestPasswordReset($api, email.value.trim(), validation)
    if (!isAuthSuccess(response)) {
      throw new Error(response.message || response.msg || t('auth.errors.resetRequestFailed'))
    }
    submitted.value = true
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    loading.value = false
    captchaLoading.value = false
    captchaVisible.value = false
    captchaAttempt += 1
    captchaEventsBound = false
    destroyGeetestGlobal()
  }
}

const openCaptcha = async () => {
  const captchaId = String(runtimeConfig.public.geetestCaptchaId || '').trim()
  if (!captchaId) {
    alertService.error(t('auth.captcha.notConfigured'))
    return
  }

  const attempt = ++captchaAttempt
  captchaLoading.value = true
  try {
    const captcha = await initGeetestGlobal(captchaId)
    if (attempt !== captchaAttempt) return

    if (!captchaEventsBound) {
      captcha.onSuccess(() => {
        const currentAttempt = captchaAttempt
        void handleCaptchaVerify(currentAttempt, captcha.getValidate())
      })
      captcha.onError((error) => {
        if (attempt !== captchaAttempt) return
        console.error('Geetest validation error:', error)
        captchaAttempt += 1
        captchaEventsBound = false
        captchaLoading.value = false
        captchaVisible.value = false
        destroyGeetestGlobal()
        alertService.error(t('auth.captcha.loadFailedSend'))
      })
      captcha.onClose(() => {
        if (loading.value) return
        captchaVisible.value = false
      })
      captchaEventsBound = true
    }

    captchaVisible.value = true
    captcha.showCaptcha()
  } catch (error) {
    if (attempt !== captchaAttempt) return
    console.error('初始化密码重置 Geetest 失败:', error)
    captchaVisible.value = false
    alertService.error(t('auth.captcha.networkError'))
  } finally {
    if (attempt === captchaAttempt) captchaLoading.value = false
  }
}

onMounted(() => {
  const captchaId = String(runtimeConfig.public.geetestCaptchaId || '').trim()
  if (captchaId) {
    void initGeetestGlobal(captchaId).catch((error: unknown) => {
      console.error('忘记密码页预初始化 Geetest 失败:', error)
    })
  }
})

onUnmounted(() => {
  captchaAttempt += 1
  captchaEventsBound = false
  destroyGeetestGlobal()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="password-page">
    <section class="password-card">
      <NuxtLink
        to="/taffy?login=1"
        class="back-link"
      >
        <ArrowLeft :size="16" />
        {{ t('auth.forgotPassword.backToLogin') }}
      </NuxtLink>

      <div class="mail-icon">
        <Mail :size="26" />
      </div>

      <template v-if="!submitted">
        <h1>{{ t('auth.forgotPassword.title') }}</h1>
        <p>{{ t('auth.forgotPassword.description') }}</p>

        <form
          class="password-form"
          @submit.prevent="handleSubmit"
        >
          <label for="forgot-email">{{ t('auth.forgotPassword.email') }}</label>
          <input
            id="forgot-email"
            v-model="email"
            type="email"
            class="text-input"
            autocomplete="email"
            :placeholder="t('auth.forgotPassword.emailPlaceholder')"
            :disabled="loading"
          >
          <button
            type="submit"
            :disabled="loading || captchaLoading || captchaVisible"
          >
            {{
              loading
                ? t('auth.forgotPassword.submitting')
                : captchaLoading || captchaVisible
                  ? t('auth.forgotPassword.verifying')
                  : t('auth.forgotPassword.submit')
            }}
          </button>
        </form>
      </template>

      <template v-else>
        <h1>{{ t('auth.forgotPassword.submittedTitle') }}</h1>
        <p>{{ t('auth.forgotPassword.submittedDescription') }}</p>
        <NuxtLink
          to="/taffy?login=1"
          class="primary-link"
        >
          {{ t('auth.forgotPassword.backToLogin') }}
        </NuxtLink>
      </template>
    </section>
  </main>
</template>

<style scoped>
.password-page {
  display: grid;
  min-height: 100vh;
  padding: 1.5rem;
  color: var(--nn-text-soft);
  background: var(--nn-canvas);
  place-items: center;
}

.password-card {
  width: min(100%, 430px);
  padding: 2rem;
  text-align: center;
  background: var(--nn-surface);
  border: 1px solid rgb(148 163 184 / 16%);
  border-radius: 18px;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  float: left;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  text-decoration: none;
}

.mail-icon {
  display: grid;
  width: 54px;
  height: 54px;
  margin: 1.8rem auto 1rem;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-radius: 15px;
  place-items: center;
}

h1 {
  margin: 0;
  font-size: 1.55rem;
}

.password-card > p {
  margin: 0.6rem 0 1.4rem;
  color: var(--nn-text-muted);
  font-size: 0.88rem;
  line-height: 1.65;
}

.password-form {
  display: grid;
  gap: 0.55rem;
  text-align: left;
}

.password-form label {
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  font-weight: 600;
}

.text-input {
  width: 100%;
  height: 46px;
  padding: 0 0.9rem;
  color: var(--nn-text);
  font: inherit;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  outline: none;
}

.text-input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.password-form button,
.primary-link {
  display: inline-flex;
  min-height: 46px;
  align-items: center;
  justify-content: center;
  margin-top: 0.5rem;
  color: var(--nn-ink);
  font: inherit;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.password-form button:disabled {
  cursor: wait;
  opacity: 0.6;
}

.primary-link {
  width: 100%;
}
</style>
