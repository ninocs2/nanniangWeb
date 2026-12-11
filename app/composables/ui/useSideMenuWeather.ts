interface AmapIpResponse {
  code?: string | number
  data?: {
    adcode?: string
    province?: string
    city?: string
  } | null
}

interface AmapWeatherResponse {
  code?: string | number
  data?: {
    city?: string
    weather?: string
    temperature?: string
  } | null
}

interface CachedWeather {
  summary: string
  locationKey: string
  updatedAt: number
}

const WEATHER_CACHE_KEY = 'nanniang:side-menu-weather'
const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000
const WEATHER_TIMEOUT_MS = 8000
const DESKTOP_WEATHER_QUERY = '(min-width: 901px)'

interface WeatherCoordinates {
  latitude: number | null
  longitude: number | null
}

export function useSideMenuWeather(getCoordinates: () => WeatherCoordinates) {
  const status = ref<'idle' | 'loading' | 'ready' | 'unavailable'>('idle')
  const summary = ref('')
  let pending: Promise<void> | null = null

  const readCache = (locationKey: string) => {
    if (!import.meta.client) return null
    try {
      const value = JSON.parse(
        sessionStorage.getItem(WEATHER_CACHE_KEY) || 'null'
      ) as CachedWeather | null
      const expired = Date.now() - (value?.updatedAt ?? 0) > WEATHER_CACHE_TTL_MS
      if (!value || value.locationKey !== locationKey || expired) return null
      return value
    } catch {
      return null
    }
  }

  const load = (force = false) => {
    if (!import.meta.client
      || !window.matchMedia(DESKTOP_WEATHER_QUERY).matches) {
      status.value = 'unavailable'
      summary.value = ''
      return Promise.resolve()
    }
    if (pending) return pending
    const coordinates = getCoordinates()
    const hasCoordinates = typeof coordinates.latitude === 'number'
      && typeof coordinates.longitude === 'number'
      && Number.isFinite(coordinates.latitude)
      && Number.isFinite(coordinates.longitude)
    const locationKey = hasCoordinates
      ? `coordinates:${coordinates.latitude},${coordinates.longitude}`
      : 'ip'
    if (!force) {
      const cached = readCache(locationKey)
      if (cached) {
        summary.value = cached.summary
        status.value = 'ready'
        return Promise.resolve()
      }
    }

    status.value = 'loading'
    const controller = new AbortController()
    const timeout = window.setTimeout(
      () => controller.abort(),
      WEATHER_TIMEOUT_MS
    )

    pending = (async () => {
      try {
        const weatherUrl = new URL('/api/system/amap/weather', location.origin)
        let ip: AmapIpResponse | null = null
        if (hasCoordinates) {
          weatherUrl.searchParams.set('latitude', String(coordinates.latitude))
          weatherUrl.searchParams.set('longitude', String(coordinates.longitude))
        } else {
          const ipResponse = await fetch('/api/system/amap/ip-location', {
            signal: controller.signal,
            cache: 'no-store',
            credentials: 'same-origin',
            headers: { accept: 'application/json' }
          })
          if (!ipResponse.ok) throw new Error('IP location failed')
          ip = await ipResponse.json() as AmapIpResponse
          const adcode = ip.data?.adcode?.trim() || ''
          if (!['0', '200'].includes(String(ip.code)) || !adcode) {
            throw new Error('IP adcode missing')
          }
          weatherUrl.searchParams.set('city', adcode)
        }
        const weatherResponse = await fetch(weatherUrl, {
          signal: controller.signal,
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { accept: 'application/json' }
        })
        if (!weatherResponse.ok) throw new Error('Weather failed')
        const weather = await weatherResponse.json() as AmapWeatherResponse
        const live = weather.data
        const validWeather = ['0', '200'].includes(String(weather.code))
          && Boolean(live?.weather)
          && Boolean(live?.temperature)
        if (!validWeather || !live) {
          throw new Error('Weather data missing')
        }

        const city = live.city || ip?.data?.city || ip?.data?.province || ''
        const nextSummary = [
          city,
          live.weather,
          `${live.temperature}°C`
        ].filter(Boolean).join(' ')
        summary.value = nextSummary
        status.value = 'ready'
        sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({
          summary: nextSummary,
          locationKey,
          updatedAt: Date.now()
        } satisfies CachedWeather))
      } catch {
        status.value = 'unavailable'
        summary.value = ''
      } finally {
        window.clearTimeout(timeout)
        pending = null
      }
    })()

    return pending
  }

  const reset = () => {
    if (import.meta.client) sessionStorage.removeItem(WEATHER_CACHE_KEY)
    summary.value = ''
    status.value = 'idle'
  }

  return {
    status: readonly(status),
    summary: readonly(summary),
    load,
    reset
  }
}
