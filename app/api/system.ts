import type { ApiResponse } from './types'

export interface SystemConfig {
  homeBannerUrl: string
  homeBannerUrls: string[]
  turnstileSiteKey: string
  errorImageUrl: string
  errorImages: Record<'500' | '404' | '502' | '403', string>
  amapKey: string
  amapSecurityCode: string
  defaultAvatarUrl: string
  registrationEnabled: boolean
  mediaUploadEnabled: boolean
}

const emptyConfig = (): SystemConfig => ({
  homeBannerUrl: '',
  homeBannerUrls: [],
  turnstileSiteKey: '',
  errorImageUrl: '',
  errorImages: { 500: '', 404: '', 502: '', 403: '' },
  amapKey: '',
  amapSecurityCode: '',
  defaultAvatarUrl: '',
  registrationEnabled: true,
  mediaUploadEnabled: false
})

export function useSystemConfig() {
  // 配置属于可选增强项；请求失败时使用安全默认值，避免整个页面升级为 502。
  const { $api } = useNuxtApp()
  return useAsyncData('system-config', async () => {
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
      defaultAvatarUrl: typeof response.data.defaultAvatarUrl === 'string'
        ? response.data.defaultAvatarUrl.trim()
        : '',
      registrationEnabled: response.data.registrationEnabled !== false,
      mediaUploadEnabled: response.data.mediaUploadEnabled === true,
      errorImages: { ...fallback.errorImages, ...response.data.errorImages }
    }
  }, {
    default: emptyConfig,
    immediate: true
  })
}
