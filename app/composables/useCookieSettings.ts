/**
 * 管理 Cookie 授权偏好：判断是否需要征得用户同意，
 * 并在用户关闭偏好 Cookie 时清理动态视图和颜色模式等非必要设置。
 */
export interface CookieSettings {
  preferences: boolean
}

export const COOKIE_SETTINGS_NAME = 'nanniang.cookie-settings'
export const COOKIE_SETTINGS_MAX_AGE = 60 * 60 * 24 * 400

export function useCookieSettings() {
  const settings = useCookie<CookieSettings | null>(COOKIE_SETTINGS_NAME, {
    default: () => null,
    path: '/',
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    maxAge: COOKIE_SETTINGS_MAX_AGE
  })
  const dynamicsView = useCookie<string | null>('dynamics-view', {
    path: '/',
    sameSite: 'lax'
  })
  const colorModeCookie = useCookie<string | null>('nuxt-color-mode', {
    path: '/'
  })

  const needsConsent = computed(() => settings.value == null)
  const allowPreferences = computed(() => settings.value?.preferences === true)

  const save = (preferences: boolean) => {
    settings.value = { preferences }
    if (preferences) return
    dynamicsView.value = null
    colorModeCookie.value = null
  }

  return {
    settings,
    needsConsent,
    allowPreferences,
    save
  }
}
