<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { NuxtError } from '#app'
import type { PropType } from 'vue'
import { setResponseStatus } from 'h3'
import { useSystemConfig } from '~/api/system'

const props = defineProps({
  error: {
    type: Object as PropType<NuxtError>,
    required: true
  }
})

const { data: config, error: configError } = await useSystemConfig()
const statusCode = computed(() => configError.value ? 502 : (props.error.statusCode || 500))
if (import.meta.server) {
  const event = useRequestEvent()
  if (event && configError.value) {
    setResponseStatus(event, 502, 'Bad Gateway')
  }
}
const errorPages = computed<Record<number, { title: string, reason: string, image: string }>>(() => ({
  500: {
    title: '服务器内部错误',
    reason: '服务器处理请求时发生错误，请稍后重试。',
    image: config.value.errorImages['500']
  },
  404: {
    title: '页面不存在',
    reason: '页面不存在，可能已被删除、移动，或链接地址有误。',
    image: config.value.errorImages['404']
  },
  502: {
    title: '网关错误',
    reason: '网关暂时无法从上游服务器获取有效响应，请稍后重试。',
    image: config.value.errorImages['502']
  },
  403: {
    title: '禁止访问',
    reason: '您没有权限访问此页面。',
    image: config.value.errorImages['403']
  }
}))
const errorPage = computed(() => errorPages.value[statusCode.value] ?? {
  title: '页面访问失败',
  reason: '页面暂时无法访问，请稍后重试。',
  image: ''
})
const illustration = computed(() => errorPage.value.image || config.value.errorImageUrl)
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
    parts.push(`原因：${causeMessage}`)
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
      <p class="mt-4 text-base leading-7 text-(--nn-text-soft)">
        {{ errorPage.reason }}
      </p>
      <p
        v-if="errorDetail"
        class="mt-2 max-w-md break-words text-sm leading-6 text-(--nn-text-muted)"
      >
        错误详情：{{ errorDetail }}
      </p>
      <button
        v-if="!isGatewayError && hasPreviousPage"
        type="button"
        class="mt-8 rounded-lg px-5 py-2.5 text-sm font-semibold text-(--nn-ink) transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--nn-sky)"
        style="background-image: var(--nn-brand)"
        @click="backPrevious"
      >
        返回上一页
      </button>
    </section>
  </main>
</template>
