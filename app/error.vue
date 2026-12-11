<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { NuxtError } from '#app'
import type { PropType } from 'vue'
import { setResponseStatus } from 'h3'
import { useSystemConfig } from '~/api/system'
import { CONTENT_LOCALES } from '@/composables/i18n/useContentLocale'

const props = defineProps({
  error: {
    type: Object as PropType<NuxtError>,
    required: true
  }
})

const { t } = useI18n()
const { data: config, error: configError } = await useSystemConfig()
const statusCode = computed(() => configError.value ? 502 : (props.error.statusCode || 500))
if (import.meta.server) {
  const event = useRequestEvent()
  if (event && configError.value) {
    setResponseStatus(event, 502, 'service unavailable')
  }
}

/** 错误页同样需要正确的 html lang，否则多语言用户看到的语言标注是错的。 */
const localeHead = useLocaleHead({ seo: false })
useHead(() => ({ htmlAttrs: localeHead.value.htmlAttrs }))

/** 各状态码的标题与说明全部来自 i18n，找不到时回退到 fallback 键。 */
const errorPage = computed(() => {
  const code = String(statusCode.value)
  const known = ['400', '403', '404', '500', '502']
  const prefix = known.includes(code)
    ? `error.status.${code}`
    : 'error.status.fallback'
  const images = (config.value?.errorImages ?? {}) as Record<string, string>
  return {
    title: t(`${prefix}.title`),
    reason: t(`${prefix}.reason`),
    image: images[code] ?? images['500'] ?? ''
  }
})
const illustration = computed(() => errorPage.value.image || config.value?.errorImageUrl || '')
// 具体错误原因：优先展示错误消息，其次状态描述，最后附带底层 cause 信息。
const errorDetail = computed(() => {
  const message = typeof props.error.message === 'string' ? props.error.message.trim() : ''
  const statusMessage = typeof props.error.statusMessage === 'string' ? props.error.statusMessage.trim() : ''
  const cause = props.error.cause
  const causeMessage = cause instanceof Error && cause.message ? cause.message.trim() : ''
  const parts: string[] = []
  if (message) {
    parts.push(message)
  } else if (statusMessage) {
    parts.push(statusMessage)
  }
  if (causeMessage && causeMessage !== message) {
    parts.push(t('error.cause', { cause: causeMessage }))
  }
  return parts.join('；')
})

useHead({
  title: () => `${statusCode.value} - ${errorPage.value.title}`,
  meta: [{ name: 'robots', content: 'noindex, nofollow' }]
})

const router = useRouter()
const hasPreviousPage = ref(false)
const isGatewayError = computed(() => Boolean(configError.value)
  || [502, 503, 504].includes(statusCode.value))

onMounted(() => {
  hasPreviousPage.value = window.history.length > 1
})

let removeNavigationHook: (() => void) | undefined
const backPrevious = () => {
  if (!hasPreviousPage.value || isGatewayError.value) return
  removeNavigationHook?.()
  // 等返回导航成功后再清除错误，避免重新渲染当前出错页面。
  removeNavigationHook = router.afterEach((_to, _from, failure) => {
    removeNavigationHook?.()
    if (!failure) void clearError()
  })
  router.back()
}

onUnmounted(() => removeNavigationHook?.())

/** 出错时也允许切换语言，链接由 i18n 计算，保持当前路径不变。 */
const switchLocalePath = useSwitchLocalePath()
const localePath = useLocalePath()
const { locale } = useI18n()
const availableLocales = CONTENT_LOCALES
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="flex min-h-dvh items-center justify-center bg-(--nn-canvas) px-6 py-12 text-center">
    <section
      aria-labelledby="error-title"
      class="flex w-full max-w-lg flex-col items-center"
    >
      <img
        v-if="illustration"
        :src="illustration"
        :alt="`${statusCode} ${errorPage.title}`"
        width="480"
        height="360"
        class="mb-8 aspect-4/3 w-full max-w-sm rounded-3xl object-cover"
      >
      <h1
        id="error-title"
        class="text-6xl font-bold tracking-tight text-(--nn-text) sm:text-7xl"
      >
        {{ statusCode }}
      </h1>
      <p class="mt-4 text-base font-semibold leading-7 text-(--nn-text)">
        {{ errorPage.title }}
      </p>
      <p class="mt-2 text-base leading-7 text-(--nn-text-soft)">
        {{ errorPage.reason }}
      </p>
      <p
        v-if="errorDetail"
        class="mt-2 max-w-md break-words text-sm leading-6 text-(--nn-text-muted)"
      >
        {{ t('error.detail', { detail: errorDetail }) }}
      </p>
      <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          v-if="!isGatewayError && hasPreviousPage"
          type="button"
          class="rounded-lg px-5 py-2.5 text-sm font-semibold text-(--nn-ink) transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--nn-sky)"
          style="background-image: var(--nn-brand)"
          @click="backPrevious"
        >
          {{ t('error.back') }}
        </button>
        <NuxtLink
          :to="localePath('/')"
          class="rounded-lg border border-(--nn-line) px-5 py-2.5 text-sm font-semibold text-(--nn-text) transition-colors hover:border-(--nn-line-sky)"
        >
          {{ t('error.backHome') }}
        </NuxtLink>
      </div>

      <!-- 错误页也提供语言切换：用户可能走错了语言版本。 -->
      <nav
        class="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm"
        :aria-label="t('locale.switch')"
      >
        <NuxtLink
          v-for="code in availableLocales"
          :key="code"
          :to="switchLocalePath(code)"
          class="rounded-md px-3 py-1.5 transition-colors"
          :class="code === locale ? 'text-(--nn-text) font-semibold' : 'text-(--nn-text-muted) hover:text-(--nn-text)'"
          :hreflang="code"
          :lang="code"
        >
          {{ t(`locale.names.${code}`) }}
        </NuxtLink>
      </nav>
    </section>
  </main>
</template>
