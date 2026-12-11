<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { RefreshCw, ShieldCheck } from 'lucide-vue-next'
import { sanitizeReturnTo } from '#shared/utils/safeRedirect'
import {
  setGeetestPass,
  useGeetestPassCookie
} from '@/utils/captcha/geetestPass'
import {
  destroyGeetestGlobal,
  initGeetestGlobal,
  type GeetestResult
} from '@/utils/captcha/geetest'

definePageMeta({
  layout: false,
  titleKey: 'seo.pages.challenge'
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const runtimeConfig = useRuntimeConfig()
const captchaPassCookie = useGeetestPassCookie()
const containerId = 'nn-geetest-challenge'
const returnTo = sanitizeReturnTo(route.query.return_to) || '/'
const status = ref<'loading' | 'ready' | 'verifying' | 'error'>('loading')
const errorMessage = ref('')
let captcha: Awaited<ReturnType<typeof initGeetestGlobal>> | null = null

const goBack = () => {
  destroyGeetestGlobal()
  void router.replace(returnTo)
}

const completeChallenge = async (validation: GeetestResult) => {
  status.value = 'verifying'
  errorMessage.value = ''
  try {
    const response = await $api<{
      code: string | number
      message?: string
      data: { passToken: string, expiresIn: number } | null
    }>('/api/captcha/geetest/verify', {
      method: 'POST',
      body: {
        lotNumber: validation.lot_number,
        captchaOutput: validation.captcha_output,
        passToken: validation.pass_token,
        genTime: validation.gen_time
      },
      retry: 0,
      timeout: 15000
    })
    if (!['0', '200'].includes(String(response.code)) || !response.data?.passToken) {
      throw new Error(response.message || t('pages.challenge.errorVerifyRejected'))
    }
    setGeetestPass(captchaPassCookie, response.data.passToken)
    destroyGeetestGlobal()
    await navigateTo(returnTo, { replace: true })
  } catch (error) {
    status.value = 'error'
    errorMessage.value = error instanceof Error ? error.message : t('pages.challenge.errorVerifyFailed')
  }
}

const startChallenge = async () => {
  status.value = 'loading'
  errorMessage.value = ''
  destroyGeetestGlobal()
  try {
    captcha = await initGeetestGlobal(
      String(runtimeConfig.public.geetestCaptchaId || ''),
      {
        product: 'float'
      }
    )
    captcha.appendTo(`#${containerId}`)
    captcha.onSuccess(() => {
      const validation = captcha?.getValidate()
      if (validation) void completeChallenge(validation)
    })
    captcha.onError(() => {
      status.value = 'error'
      errorMessage.value = t('pages.challenge.errorLoadFailed')
    })
    captcha.onClose(() => {
      if (status.value !== 'verifying') goBack()
    })
    status.value = 'ready'
  } catch {
    status.value = 'error'
    errorMessage.value = t('pages.challenge.errorNotReady')
  }
}

onMounted(startChallenge)
onBeforeUnmount(destroyGeetestGlobal)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <main class="challenge-screen">
      <section class="challenge-panel">
        <span
          class="challenge-mark"
          aria-hidden="true"
        >
          <ShieldCheck :size="25" />
        </span>
        <p class="challenge-kicker">
          {{ t('pages.challenge.kicker') }}
        </p>
        <h1>{{ t('pages.challenge.title') }}</h1>
        <div
          :id="containerId"
          class="challenge-widget"
          :aria-busy="status === 'loading' || status === 'verifying'"
        />

        <p
          v-if="status === 'loading'"
          class="challenge-status"
        >
          {{ t('pages.challenge.loading') }}
        </p>
        <p
          v-else-if="status === 'verifying'"
          class="challenge-status"
        >
          {{ t('pages.challenge.verifying') }}
        </p>
        <div
          v-else-if="status === 'error'"
          class="challenge-error"
          role="alert"
        >
          <RefreshCw :size="18" />
          <span>{{ errorMessage }}</span>
          <button
            type="button"
            @click="startChallenge"
          >
            {{ t('pages.challenge.retry') }}
          </button>
        </div>
      </section>
    </main>
  </Teleport>
</template>

<style scoped>
.challenge-screen {
  display: grid;
  position: fixed;
  z-index: 2147483000;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 1.25rem;
  color: var(--nn-room-text);
  background:
    radial-gradient(circle at 74% 8%, rgb(60 111 132 / 24%), transparent 30rem),
    var(--nn-room-canvas);
  inset: 0;
  place-items: center;
}

:global(html.light) .challenge-screen {
  background:
    radial-gradient(circle at 74% 8%, rgb(91 206 250 / 10%), transparent 28rem),
    var(--nn-room-canvas);
}

.challenge-panel {
  display: grid;
  width: min(100%, 430px);
  justify-items: center;
  gap: 0.7rem;
  padding: 2rem 1.3rem 1.4rem;
  text-align: center;
  background: var(--nn-room-card);
  border: 1px solid var(--nn-room-line);
  border-radius: 18px;
  box-shadow: var(--nn-room-shadow-hover);
}

.challenge-mark {
  display: grid;
  width: 48px;
  height: 48px;
  color: #6fd7ef;
  background: rgb(91 206 250 / 10%);
  border: 1px solid rgb(91 206 250 / 22%);
  border-radius: 14px;
  place-items: center;
}

.challenge-kicker {
  margin: 0.35rem 0 0;
  color: var(--nn-room-text-dim);
  font-size: 0.7rem;
  letter-spacing: 0.12em;
}

.challenge-panel h1 {
  margin: 0;
  color: var(--nn-room-text);
  font-size: 1.55rem;
  font-weight: 650;
}

.challenge-widget {
  display: flex;
  min-height: 50px;
  width: 100%;
  align-items: center;
  justify-content: center;
}

.challenge-widget :deep(.geetest_holder) {
  margin-right: auto;
  margin-left: auto;
}

.challenge-status {
  margin: 0;
  color: var(--nn-room-text-dim);
  font-size: 0.76rem;
}

.challenge-error {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.45rem;
  padding: 0.7rem;
  color: #fecaca;
  font-size: 0.75rem;
  text-align: left;
  background: rgb(239 68 68 / 9%);
  border: 1px solid rgb(239 68 68 / 18%);
  border-radius: 10px;
}

.challenge-error span {
  min-width: 0;
  flex: 1;
}
</style>
