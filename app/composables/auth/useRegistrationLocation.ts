export interface RegistrationCoordinates {
  latitude: number
  longitude: number
}

export type RegistrationLocationStatus = 'idle' | 'locating' | 'granted' | 'unavailable'

const LOCATION_TIMEOUT_MS = 12000
const LOCATION_MAX_AGE_MS = 5 * 60 * 1000

const isValidCoordinates = (latitude: number, longitude: number) => (
  Number.isFinite(latitude)
  && Number.isFinite(longitude)
  && latitude >= -90
  && latitude <= 90
  && longitude >= -180
  && longitude <= 180
)

export function useRegistrationLocation() {
  const status = ref<RegistrationLocationStatus>('idle')
  const coordinates = ref<RegistrationCoordinates | null>(null)
  let pendingRequest: Promise<RegistrationCoordinates | null> | null = null

  const requestLocation = () => {
    if (coordinates.value) return Promise.resolve(coordinates.value)
    if (pendingRequest) return pendingRequest
    if (!import.meta.client
      || !navigator.geolocation
      || !window.isSecureContext) {
      status.value = 'unavailable'
      return Promise.resolve(null)
    }

    status.value = 'locating'
    pendingRequest = new Promise<RegistrationCoordinates | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const latitude = Number(position.coords.latitude)
          const longitude = Number(position.coords.longitude)
          if (!isValidCoordinates(latitude, longitude)) {
            status.value = 'unavailable'
            resolve(null)
            return
          }
          coordinates.value = { latitude, longitude }
          status.value = 'granted'
          resolve(coordinates.value)
        },
        () => {
          status.value = 'unavailable'
          resolve(null)
        },
        {
          enableHighAccuracy: false,
          timeout: LOCATION_TIMEOUT_MS,
          maximumAge: LOCATION_MAX_AGE_MS
        }
      )
    }).finally(() => {
      pendingRequest = null
    })
    return pendingRequest
  }

  return {
    status: readonly(status),
    coordinates: readonly(coordinates),
    requestLocation
  }
}
