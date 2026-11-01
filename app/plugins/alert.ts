import { alertService } from '~/utils/alertService'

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

export default defineNuxtPlugin(() => {
  if (import.meta.client) {
    alertService.init()
  }

  const api = $fetch.create({
    onResponse({ response }) {
      if (!import.meta.client || !response.ok) return

      const payload = asRecord(response._data)
      if (!payload || !('code' in payload)) return
      if (['0', '200'].includes(String(payload.code))) return

      alertService.error(readMessage(payload, '请求失败，请稍后重试'))
    },
    onResponseError({ response }) {
      if (!import.meta.client) return
      alertService.error(readMessage(response._data, statusMessage(response.status)))
    }
  })

  return {
    provide: {
      alert: alertService,
      api
    }
  }
})
