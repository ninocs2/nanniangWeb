import type { ApiResponse } from './types'

export interface SystemConfig {
  homeBannerUrl: string
  homeBannerUrls: string[]
  turnstileSiteKey: string
  errorImageUrl: string
  errorImages: Record<'500' | '404' | '502' | '403', string>
  amapKey: string
  amapSecurityCode: string
}

const emptyConfig = (): SystemConfig => ({
  homeBannerUrl: '',
  homeBannerUrls: [],
  turnstileSiteKey: '',
  errorImageUrl: '',
  errorImages: { 500: '', 404: '', 502: '', 403: '' },
  amapKey: '',
  amapSecurityCode: ''
})

export function useSystemConfig() {
  const { $api } = useNuxtApp()
  const pageError = useError()
  const isErrorPage = Boolean(pageError.value)
  const errorData = pageError.value?.data
  const configAlreadyFailed = typeof errorData === 'object' && errorData !== null
    && 'systemConfigFailed' in errorData && errorData.systemConfigFailed === true

  // 配置失败进入错误页后不再重试同一请求，避免重复等待或递归报错。
  const request = useAsyncData('system-config', async () => {
    const response = await $api<ApiResponse<SystemConfig>>('/api/system/config', {
      timeout: 5000,
      retry: 0
    })
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error('系统配置加载失败')
    }
    const fallback = emptyConfig()
    const bannerUrls = Array.isArray(response.data.homeBannerUrls)
      ? response.data.homeBannerUrls.filter((url): url is string => typeof url === 'string' && !!url.trim())
      : []
    return {
      ...fallback,
      ...response.data,
      homeBannerUrls: bannerUrls.length
        ? bannerUrls
        : (typeof response.data.homeBannerUrl === 'string' && response.data.homeBannerUrl.trim()
            ? [response.data.homeBannerUrl]
            : []),
      amapKey: typeof response.data.amapKey === 'string' ? response.data.amapKey.trim() : '',
      amapSecurityCode: typeof response.data.amapSecurityCode === 'string'
        ? response.data.amapSecurityCode.trim()
        : '',
      errorImages: { ...fallback.errorImages, ...response.data.errorImages }
    }
  }, {
    default: emptyConfig,
    immediate: !configAlreadyFailed
  })

  if (!isErrorPage) {
    watch(request.error, (error) => {
      if (error && !pageError.value) {
        showError({
          statusCode: 502,
          statusMessage: 'Bad Gateway',
          message: '无法获取系统配置，请稍后重试。',
          data: { systemConfigFailed: true }
        })
      }
    }, { immediate: true })
  }

  return request
}
