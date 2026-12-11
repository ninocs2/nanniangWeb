export type RegistrationIpLocationStatus = 'idle' | 'loading' | 'ready' | 'unavailable'

const IP_LOCATION_TIMEOUT_MS = 5000

interface AmapIpResponse {
  code?: string | number
  data?: {
    province?: string
    city?: string
    adcode?: string
  } | null
}

export function useRegistrationIpLocation() {
  const status = ref<RegistrationIpLocationStatus>('idle')
  const ipLocation = ref<string | null>(null)
  let loaded = false
  let pendingRequest: Promise<string | null> | null = null

  const requestIpLocation = () => {
    if (!import.meta.client) {
      status.value = 'unavailable'
      return Promise.resolve(null)
    }
    if (loaded && ipLocation.value) {
      return Promise.resolve(ipLocation.value)
    }
    if (pendingRequest) return pendingRequest

    status.value = 'loading'
    const controller = new AbortController()
    const timeout = window.setTimeout(
      () => controller.abort(),
      IP_LOCATION_TIMEOUT_MS
    )
    pendingRequest = fetch('/api/system/amap/ip-location', {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    }).then(async (response) => {
      if (!response.ok) throw new Error('IP location request failed')
      const payload = await response.json() as AmapIpResponse
      if (!['0', '200'].includes(String(payload.code))) return null
      const province = payload.data?.province?.trim() || ''
      const city = payload.data?.city?.trim() || ''
      if (!province) return null
      const location = city ? `${province}|${city}` : province
      ipLocation.value = location
      loaded = true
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
