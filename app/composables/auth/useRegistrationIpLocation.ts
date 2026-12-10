export type RegistrationIpLocationStatus = 'idle' | 'loading' | 'ready' | 'unavailable'

const IP_LOCATION_ENDPOINT = 'https://restapi.amap.com/v3/ip'
const IP_LOCATION_TIMEOUT_MS = 5000

interface AmapIpResponse {
  status?: string
  info?: string
  province?: unknown
  city?: unknown
}

const text = (value: unknown) => {
  const current = Array.isArray(value) ? value[0] : value
  return typeof current === 'string' ? current.trim() : ''
}

export function useRegistrationIpLocation() {
  const status = ref<RegistrationIpLocationStatus>('idle')
  const ipLocation = ref<string | null>(null)
  let loadedKey = ''
  let pendingRequest: Promise<string | null> | null = null

  const requestIpLocation = (rawKey: string) => {
    const key = rawKey.trim()
    if (!key || !import.meta.client) {
      status.value = 'unavailable'
      return Promise.resolve(null)
    }
    if (loadedKey === key && ipLocation.value) {
      return Promise.resolve(ipLocation.value)
    }
    if (pendingRequest) return pendingRequest

    status.value = 'loading'
    const controller = new AbortController()
    const timeout = window.setTimeout(
      () => controller.abort(),
      IP_LOCATION_TIMEOUT_MS
    )
    const url = new URL(IP_LOCATION_ENDPOINT)
    url.searchParams.set('key', key)

    pendingRequest = fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'omit',
      headers: { Accept: 'application/json' }
    }).then(async (response) => {
      if (!response.ok) throw new Error('IP location request failed')
      const payload = await response.json() as AmapIpResponse
      if (payload.status !== '1') return null
      const province = text(payload.province)
      const city = text(payload.city)
      if (!province) return null
      const location = city ? `${province}|${city}` : province
      ipLocation.value = location
      loadedKey = key
      status.value = 'ready'
      return location
    }).catch(() => {
      status.value = 'unavailable'
      return null
    }).finally(() => {
      window.clearTimeout(timeout)
      pendingRequest = null
    })

    return pendingRequest
  }

  return {
    status: readonly(status),
    ipLocation: readonly(ipLocation),
    requestIpLocation
  }
}
