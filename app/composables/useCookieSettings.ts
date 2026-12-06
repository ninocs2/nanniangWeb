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
