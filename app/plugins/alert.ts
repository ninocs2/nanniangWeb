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

function statusMessage(status: number): string {
  if (status === 401 || status === 403) return '登录状态已失效或没有访问权限'
  if (status === 404) return '请求的资源不存在'
  if (status === 429) return '请求过于频繁，请稍后重试'
  if (status >= 500) return '服务暂时不可用，请稍后重试'
  return '请求失败，请稍后重试'
}

function isCaptchaChallenge(value: unknown): boolean {
  const payload = asRecord(value)
  const data = asRecord(payload?.data)
  return data?.captchaRequired === true && data.provider === 'geetest'
}

export default defineNuxtPlugin({
  name: 'alert',
  setup(nuxtApp) {
    const runtimeConfig = useRuntimeConfig()
    const isCapacitorBuild = runtimeConfig.public.capacitor === true
    const apiBase = String(runtimeConfig.public.apiBase || '').trim().replace(/\/+$/, '')
    const trustedApiOrigin = apiBase ? new URL(apiBase).origin : ''
    const router = useRouter()
    const captchaPassCookie = useGeetestPassCookie()

    if (import.meta.client) {
      alertService.init()
    }

    const authSession = useAuthSessionState()
    const authCookie = useAuthSessionCookie()
    const resolveRequest = (request: Parameters<typeof $fetch>[0]) => {
      if (!isCapacitorBuild) return request
      if (!apiBase) throw new Error('CAPACITOR 构建缺少线上 API 地址')

      if (typeof request === 'string') {
        if (/^https?:\/\//i.test(request)) {
          if (new URL(request).origin !== trustedApiOrigin) {
            throw new Error('拒绝向非线上 API 域名发送认证请求')
          }
          return request
        }
        return `${apiBase}${request.replace(/^\/api(?=\/|$)/, '') || '/'}`
      }

      if (request instanceof Request) {
        const url = new URL(request.url)
        if (!['http:', 'https:'].includes(url.protocol)) return request
        if (url.origin !== trustedApiOrigin) {
          throw new Error('拒绝向非线上 API 域名发送认证请求')
        }
        url.pathname = url.pathname.replace(/^\/api(?=\/|$)/, '') || '/'
        return new Request(url, request)
      }

      return request
    }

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

        alertService.error(readMessage(payload, '请求失败，请稍后重试'))
      },
      onResponseError({ response }) {
        if (!import.meta.client) return
        if (response.status === 401) return
        if (isCaptchaChallenge(response._data)) return
        alertService.error(readMessage(response._data, statusMessage(response.status)))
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
        throw new Error('登录续期暂时失败', { cause: error })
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
        let message = '登录已失效，请重新登录'

        try {
          const result = await rawApi(resolveRequest(request), options)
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
            throw new Error('需要完成极验验证')
          }
          if (!isAuthExpiredError(error)) throw error
          message = readMessage(
            responsePayload,
            statusMessage(401)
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
    ) => rawApi(resolveRequest(request), options)) as typeof $fetch

    return {
      provide: {
        alert: alertService,
        api,
        apiRaw
      }
    }
  }
})
