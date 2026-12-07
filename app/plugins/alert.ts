import type { LoginResult } from '~/api/auth'
import { alertService } from '~/utils/alertService'
import {
  AUTH_COOKIE_NAME,
  LEGACY_AUTH_STORAGE_KEY,
  isAccessTokenValid,
  useAuthSessionState
} from '~/composables/auth/useAuthSession'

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

export default defineNuxtPlugin({
  name: 'alert',
  setup(nuxtApp) {
    if (import.meta.client) {
      alertService.init()
    }

    const authSession = useAuthSessionState()
    const authCookie = useCookie<LoginResult | null>(AUTH_COOKIE_NAME, {
      default: () => null,
      path: '/',
      sameSite: 'lax',
      secure: import.meta.env.PROD,
      maxAge: 60 * 60 * 24 * 7
    })
    const rawApi = $fetch.create({
      onRequest({ options }) {
        const session = authSession.value
        if (!isAccessTokenValid(session)) return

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

        alertService.error(readMessage(payload, '请求失败，请稍后重试'))
      },
      onResponseError({ response }) {
        if (!import.meta.client) return
        if (response.status === 401) return
        alertService.error(readMessage(response._data, statusMessage(response.status)))
      }
    })

    const clearAuth = () => {
      authSession.value = null
      authCookie.value = null
      if (import.meta.client) localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
    }

    const responseStatus = (error: unknown) => {
      const record = asRecord(error)
      const response = asRecord(record?.response)
      return response?.status === 401 ? 401 : 0
    }

    const requestPath = (request: Parameters<typeof $fetch>[0]) => {
      if (typeof request === 'string') return request
      if (request instanceof Request) return new URL(request.url).pathname
      return ''
    }

    const api = (async (
      request: Parameters<typeof $fetch>[0],
      options?: Parameters<typeof $fetch>[1]
    ) => {
      let retried = false
      while (true) {
        try {
          return await rawApi(request, options)
        } catch (error) {
          if (!import.meta.client || responseStatus(error) !== 401) throw error
          const record = asRecord(error)
          const response = asRecord(record?.response)
          const originalMessage = readMessage(
            record?.data ?? response?._data,
            statusMessage(401)
          )
          if (!authSession.value?.refreshToken) {
            alertService.error(originalMessage)
            throw error
          }
          if (retried || requestPath(request).includes('/api/auth/refresh')) {
            clearAuth()
            alertService.error('登录状态已失效，请重新登录')
            throw error
          }

          const refreshSession = (
            nuxtApp as unknown as {
              $refreshAuthSession?: (force?: boolean) => Promise<boolean>
            }
          ).$refreshAuthSession
          if (!refreshSession) {
            clearAuth()
            alertService.error('登录状态已失效，请重新登录')
            throw error
          }
          try {
            if (!(await refreshSession(true))) {
              clearAuth()
              alertService.error('登录状态已失效，请重新登录')
              throw error
            }
          } catch (refreshError) {
            if (responseStatus(refreshError) === 401) {
              clearAuth()
              alertService.error('登录状态已失效，请重新登录')
              throw refreshError
            }
            throw new Error('登录续期暂时失败', { cause: refreshError })
          }

          retried = true
          const retryHeaders = new Headers(options?.headers)
          retryHeaders.delete('Authorization')
          options = {
            ...options,
            headers: retryHeaders,
            retry: 0
          }
        }
      }
    }) as typeof $fetch

    return {
      provide: {
        alert: alertService,
        api
      }
    }
  }
})
