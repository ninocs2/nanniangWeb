import { alertService } from '~/utils/alertService'
import {
  LEGACY_AUTH_STORAGE_KEY,
  useAuthSessionCookie,
  useAuthSessionState
} from '~/composables/auth/useAuthSession'
import {
  isAuthExpiredError,
  isAuthExpiredPayload
} from '~/utils/authError'
import { useGeetestPassCookie } from '~/utils/captcha/geetestPass'

type ApiRecord = Record<string, unknown>

function asRecord(value: unknown): ApiRecord | null {
  return typeof value === 'object' && value !== null ? value as ApiRecord : null
}

/**
 * 兜底提示是否走 i18n 的决定权在调用方：后端下发的 message 原样展示（业务数据），
 * 只有后端没有给文案时才用这里的 i18n 兜底。
 */
type Translate = (key: string, named?: Record<string, unknown>) => string

function readMessage(value: unknown, fallback: string): string {
  const payload = asRecord(value)
  const data = asRecord(payload?.data)
  const error = asRecord(payload?.error)
  const candidates = [
    payload?.message,
    payload?.msg,
    payload?.statusMessage,
    data?.message,
    data?.msg,
    error?.message,
    error?.msg
  ]
  const message = candidates.find(item => typeof item === 'string' && item.trim())
  return typeof message === 'string' ? message : fallback
}

function statusMessage(status: number, t: Translate): string {
  if (status === 401 || status === 403) return t('message.http.unauthorized')
  if (status === 404) return t('message.http.notFound')
  if (status === 429) return t('message.http.tooManyRequests')
  if (status >= 500) return t('message.http.serverError')
  return t('message.http.requestFailed')
}

function isCaptchaChallenge(value: unknown): boolean {
  const payload = asRecord(value)
  const data = asRecord(payload?.data)
  return data?.captchaRequired === true && data?.provider === 'geetest'
}

export default defineNuxtPlugin({
  name: 'alert',
  setup(nuxtApp) {
    const router = useRouter()
    const captchaPassCookie = useGeetestPassCookie()

    /**
     * 插件 setup 阶段 i18n 可能还没注入，这里延迟到真正报错时取值，
     * 因此语言切换后新出现的提示一定是当前语言。
     */
    const translate = ((key: string, named?: Record<string, unknown>) => {
      const composer = nuxtApp.$i18n
      return composer ? composer.t(key, named ?? {}) : key
    }) as Translate
    const t: Translate = (key, named) => String(translate(key, named))

    if (import.meta.client) {
      alertService.init()
    }

    const authSession = useAuthSessionState()
    const authCookie = useAuthSessionCookie()

    const rawApi = $fetch.create({
      onRequest({ options }) {
        if (captchaPassCookie.value) {
          const headers = new Headers(options.headers)
          if (!headers.has('X-Captcha-Pass')) {
            headers.set('X-Captcha-Pass', captchaPassCookie.value)
          }
          options.headers = headers
        }
        const session = authSession.value
        if (!session?.accessToken) return

        const headers = new Headers(options.headers)
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${session.accessToken}`)
        }
        options.headers = headers
      },
      onResponse({ response }) {
        if (!import.meta.client || !response.ok) return

        const payload = asRecord(response._data)
        if (!payload || !('code' in payload)) return
        if (['0', '200'].includes(String(payload.code))) return
        if (isAuthExpiredPayload(payload)) return

        alertService.error(readMessage(payload, t('message.http.requestFailed')))
      },
      onResponseError({ response }) {
        if (!import.meta.client) return
        if (response.status === 401) return
        if (isCaptchaChallenge(response._data)) return
        alertService.error(readMessage(response._data, statusMessage(response.status, t)))
      }
    })

    const clearAuth = () => {
      authSession.value = null
      authCookie.value = null
      if (import.meta.client) localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
    }

    const requestPath = (request: Parameters<typeof $fetch>[0]) => {
      if (typeof request === 'string') return request
      if (request instanceof Request) return new URL(request.url).pathname
      return ''
    }

    const expireSession = (message: string) => {
      clearAuth()
      alertService.error(message)
      return new Error(message)
    }

    const renewSession = async (): Promise<boolean> => {
      const refreshSession = (
        nuxtApp as unknown as {
          $refreshAuthSession?: (force?: boolean) => Promise<boolean>
        }
      ).$refreshAuthSession
      if (!refreshSession) return false
      try {
        return await refreshSession(true)
      } catch (error) {
        if (isAuthExpiredError(error)) return false
        throw new Error(t('message.auth.refreshFailed'), { cause: error })
      }
    }

    const withoutStaleAuthorization = (
      options?: Parameters<typeof $fetch>[1]
    ): Parameters<typeof $fetch>[1] => {
      const headers = new Headers(options?.headers)
      headers.delete('Authorization')
      return { ...options, headers, retry: 0 }
    }

    const api = (async (
      request: Parameters<typeof $fetch>[0],
      options?: Parameters<typeof $fetch>[1]
    ) => {
      let retried = false
      while (true) {
        let failure: unknown
        let message = t('message.auth.sessionExpired')

        try {
          const result = await rawApi(request, options)
          if (!isAuthExpiredPayload(result)) return result
          message = readMessage(result, message)
          failure = new Error(message)
        } catch (error) {
          const record = asRecord(error)
          const response = asRecord(record?.response)
          const responsePayload = record?.data ?? response?._data
          if (isCaptchaChallenge(responsePayload)) {
            if (!import.meta.client
              || router.currentRoute.value.path === '/challenge') {
              throw error
            }
            const returnTo = router.currentRoute.value.fullPath
            await navigateTo({
              path: '/challenge',
              query: { return_to: returnTo }
            })
            throw new Error(t('message.auth.captchaRequired'), { cause: error })
          }
          if (!isAuthExpiredError(error)) throw error
          message = readMessage(
            responsePayload,
            statusMessage(401, t)
          )
          failure = error
        }

        if (!import.meta.client) throw failure
        if (!authSession.value?.refreshToken
          || retried
          || requestPath(request).includes('/api/auth/refresh')) {
          throw expireSession(message)
        }
        if (!(await renewSession())) {
          throw expireSession(message)
        }

        retried = true
        options = withoutStaleAuthorization(options)
      }
    }) as typeof $fetch

    /* 不做 401 自动续期的客户端：续期/同步自己处理 401，
       否则会形成「同步等刷新、刷新等同步」的自等待。 */
    const apiRaw = (async (
      request: Parameters<typeof $fetch>[0],
      options?: Parameters<typeof $fetch>[1]
    ) => rawApi(request, options)) as typeof $fetch

    return {
      provide: {
        alert: alertService,
        api,
        apiRaw
      }
    }
  }
})
