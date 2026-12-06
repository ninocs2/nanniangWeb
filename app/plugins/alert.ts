import type { LoginResult } from '~/api/auth'
import { alertService } from '~/utils/alertService'
import {
  AUTH_COOKIE_NAME,
  LEGACY_AUTH_STORAGE_KEY,
  isAccessTokenValid,
  useAuthSessionState
} from '~/composables/useAuthSession'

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
  setup() {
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
    const api = $fetch.create({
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
        if (response.status === 401) {
          authSession.value = null
          authCookie.value = null
          localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
        }
        alertService.error(readMessage(response._data, statusMessage(response.status)))
      }
    })

    return {
      provide: {
        alert: alertService,
        api
      }
    }
  }
})
