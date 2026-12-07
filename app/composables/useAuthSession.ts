/**
 * 管理用户登录会话：校验访问令牌和刷新令牌、同步 Cookie 与全局状态，
 * 并迁移或清理旧版 localStorage 中的登录数据。
 */
import type { LoginResult } from '@/api/auth'

export const AUTH_COOKIE_NAME = 'nanniang.auth'
export const LEGACY_AUTH_STORAGE_KEY = 'nanniang.auth'

const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 7

export function isAccessTokenValid(
  session: LoginResult | null | undefined,
  now = Date.now()
): session is LoginResult {
  if (!session?.accessToken || session.tokenType !== 'Bearer') {
    return false
  }

  const expiresAt = Date.parse(session.expiresAt)
  return Number.isFinite(expiresAt) && expiresAt > now
}

export function isAuthSessionValid(
  session: LoginResult | null | undefined,
  now = Date.now()
): session is LoginResult {
  if (!session?.accessToken || !session.refreshToken || !session.user) {
    return false
  }

  const refreshExpiresAt = Date.parse(session.refreshExpiresAt)
  return Number.isFinite(refreshExpiresAt) && refreshExpiresAt > now
}

const createAuthCookie = () => useCookie<LoginResult | null>(AUTH_COOKIE_NAME, {
  default: () => null,
  path: '/',
  sameSite: 'lax',
  secure: import.meta.env.PROD,
  maxAge: AUTH_COOKIE_MAX_AGE
})

export function useAuthSessionState() {
  const cookie = createAuthCookie()
  const sessionState = useState<LoginResult | null>('auth-session', () => (
    isAuthSessionValid(cookie.value) ? cookie.value : null
  ))
  return sessionState
}

export function useAuthSession() {
  const cookie = createAuthCookie()
  const sessionState = useAuthSessionState()

  const session = computed(() => (
    isAuthSessionValid(sessionState.value) ? sessionState.value : null
  ))
  const isLoggedIn = computed(() => session.value !== null)
  const accessToken = computed(() => session.value?.accessToken ?? '')

  const setSession = (value: LoginResult | null) => {
    if (!isAuthSessionValid(value)) {
      sessionState.value = null
      cookie.value = null
      return
    }

    sessionState.value = value
    cookie.value = value
    if (import.meta.client) {
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
    }
  }

  const clearSession = () => {
    sessionState.value = null
    cookie.value = null
    if (import.meta.client) {
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
    }
  }

  if (import.meta.client) {
    onMounted(() => {
      if (cookie.value && !isAuthSessionValid(cookie.value)) {
        cookie.value = null
      }

      const legacyValue = localStorage.getItem(LEGACY_AUTH_STORAGE_KEY)
      if (legacyValue && !session.value) {
        try {
          const legacySession = JSON.parse(legacyValue) as LoginResult
          if (isAuthSessionValid(legacySession)) {
            setSession(legacySession)
            return
          }
        } catch {
          // 无效的旧数据直接清理。
        }
      }

      if (legacyValue) localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
      if (sessionState.value && !session.value) clearSession()
    })
  }

  return {
    session,
    isLoggedIn,
    accessToken,
    setSession,
    clearSession
  }
}
