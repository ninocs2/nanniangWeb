<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<!-- eslint-disable @typescript-eslint/no-explicit-any -->
<script setup lang="ts">
import {
  Flame,
  Footprints,
  Globe,
  Layers3,
  LocateFixed,
  MapPin,
  RefreshCw,
  Users
} from 'lucide-vue-next'
import {
  fetchUserMapHeatmap,
  type UserMapHeatmap
} from '@/api/users'
import {
  fetchMapSpots,
  type CheckinPhoto,
  type GatheringSpot
} from '@/api/mapCheckins'
import { gcj02ToWgs84, wgs84ToGcj02 } from '@/utils/geo'
import { useAuthSession } from '@/composables/auth/useAuthSession'
import { alertService } from '@/utils/alertService'

declare global {
  interface Window {
    AMap?: any
    _AMapSecurityConfig?: { securityJsCode?: string }
  }
}

const props = defineProps({
  amapKey: { type: String, default: '' },
  amapSecurityCode: { type: String, default: '' }
})

const { $api } = useNuxtApp()
const { t } = useI18n()
const { formatNumber } = useLocaleIntl()
const colorMode = useColorMode()
const localePath = useLocalePath()
const route = useRoute()
const { accessToken, isLoggedIn } = useAuthSession()
const container = ref<HTMLDivElement | null>(null)
const loading = ref(false)
const mapLoading = ref(false)
/** 提示文案只存 i18n 键，切换语言时错误信息跟着变。 */
const errorKey = ref('')
const error = computed(() => (errorKey.value ? t(errorKey.value) : ''))
const result = ref<UserMapHeatmap | null>(null)
const ready = ref(false)
const cityName = ref('')
/** 城市来源存来源标识（browser / ip），展示文案交给 i18n。 */
const citySourceKey = ref('')
const cityLoading = ref(false)
const cityErrorKey = ref('')
const cityError = computed(() => (cityErrorKey.value ? t(cityErrorKey.value) : ''))
const cityFocused = ref(false)
const spots = ref<GatheringSpot[]>([])
const photoSpots = ref<GatheringSpot[]>([])
const spotsLoading = ref(false)
const spotsErrorKey = ref('')
const spotsError = computed(() => (
  spotsErrorKey.value ? t(spotsErrorKey.value) : ''
))
const layerMode = ref<'all' | 'heatmap'>('all')
const selectedSpot = ref<GatheringSpot | null>(null)
const spotDrawerOpen = ref(false)
const checkinModalOpen = ref(false)
const checkinPresetSpot = ref<GatheringSpot | null>(null)
const checkinCoordinates = ref<{ latitude: number, longitude: number } | null>(null)
const lightboxOpen = ref(false)
const lightboxPhoto = ref<CheckinPhoto | null>(null)
const lightboxSpotName = ref('')

const citySourceLabel = computed(() => {
  if (citySourceKey.value === 'browser') return t('map.heatmap.locate.sourceBrowser')
  if (citySourceKey.value === 'ip') return t('map.heatmap.locate.sourceIp')
  return ''
})

let map: any
let heatmap: any
let amapPromise: Promise<any> | null = null
let heatController: AbortController | undefined
let spotsController: AbortController | undefined
let photoController: AbortController | undefined
let mapResizeObserver: ResizeObserver | undefined
let resizeFrame = 0
let spotFetchTimer = 0
let markerCluster: any
let spotMarkers: any[] = []
let photoMarkers: any[] = []
let disposed = false
let cityRequestId = 0
let stageWidth = 0
let stageHeight = 0

const heatCellCount = computed(() => result.value?.points.length ?? 0)
const publicUserCount = computed(() => result.value?.totalUsers ?? 0)
const spotCount = computed(() => spots.value.length)
const gridMeters = computed(() => (
  result.value ? Math.round(result.value.gridSizeDegrees * 111_000) : 0
))
const hasData = computed(() => heatCellCount.value > 0)
const showEmpty = computed(() => (
  ready.value && !error.value && result.value !== null && !hasData.value
))
const showHeatLoading = computed(() => (
  !result.value && loading.value && !mapLoading.value
))
const descriptionText = computed(() => (
  gridMeters.value > 0
    ? t('map.heatmap.descriptionWithGrid', { meters: formatNumber(gridMeters.value) })
    : t('map.heatmap.description')
))

/**
 * 热力数据只在接口返回后换算一次：WGS-84 转 GCJ-02，
 * 并用 95 分位当上限，避免单个热点把整张图压暗。
 * resize 时直接复用这份结果，不再重新投影两千个网格点。
 */
const heatDataset = computed(() => {
  const data = (result.value?.points ?? []).map((point) => {
    const [lng, lat] = wgs84ToGcj02(point.gridLongitude, point.gridLatitude)
    return { lng, lat, count: point.userCount }
  })
  const counts = data.map(point => point.count).sort((left, right) => left - right)
  const percentile = counts[
    Math.min(counts.length - 1, Math.floor(counts.length * 0.95))
  ] ?? 1
  return { data, max: Math.max(1, percentile) }
})

function loadAMap(): Promise<any> {
  if (window.AMap) return Promise.resolve(window.AMap)
  if (!props.amapKey) return Promise.reject(new Error('NO_KEY'))
  if (!amapPromise) {
    amapPromise = new Promise((resolve, reject) => {
      if (props.amapSecurityCode) {
        window._AMapSecurityConfig = { securityJsCode: props.amapSecurityCode }
      }
      const script = document.createElement('script')
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(props.amapKey)}`
      script.async = true
      const fail = (reason: string) => {
        script.remove()
        amapPromise = null
        reject(new Error(reason))
      }
      script.onload = () => {
        if (window.AMap) resolve(window.AMap)
        else fail('AMAP_MISSING')
      }
      script.onerror = () => fail('AMAP_SCRIPT')
      document.head.appendChild(script)
    })
  }
  return amapPromise
}

function loadMapPlugins(
  AMap: any,
  plugins: string[]
): Promise<void> {
  const missing = plugins.filter((plugin) => {
    const name = plugin.replace(/^AMap\./, '')
    return !AMap[name]
  })
  if (!missing.length) return Promise.resolve()
  return new Promise((resolve, reject) => {
    try {
      AMap.plugin(plugins, () => {
        const stillMissing = plugins.some((plugin) => {
          const name = plugin.replace(/^AMap\./, '')
          return !AMap[name]
        })
        if (stillMissing) reject(new Error('AMAP_PLUGIN_MISSING'))
        else resolve()
      })
    } catch (error) {
      reject(error)
    }
  })
}

function stageSize() {
  const element = container.value
  if (!element) return null
  return { width: element.clientWidth, height: element.clientHeight }
}

function applyHeatDataset() {
  if (disposed || !heatmap) return
  heatmap.setDataSet(heatDataset.value)
  heatmap.show?.()
  applyLayerVisibility()
}

function fitHeatmap(data: Array<{ lng: number, lat: number, count: number }>) {
  if (!map || !window.AMap || !data.length) return
  if (data.length === 1) {
    const point = data[0]
    if (point) map.setZoomAndCenter(10, [point.lng, point.lat])
    return
  }
  const longitudes = data.map(point => point.lng)
  const latitudes = data.map(point => point.lat)
  map.setBounds(new window.AMap.Bounds(
    [Math.min(...longitudes), Math.min(...latitudes)],
    [Math.max(...longitudes), Math.max(...latitudes)]
  ))
}

function fitToData() {
  if (!map) return
  const data = heatDataset.value.data
  if (!data.length) return
  cityFocused.value = false
  fitHeatmap(data)
}

function refreshMapSize() {
  const size = stageSize()
  if (disposed || !map || !size) return
  if (size.width === stageWidth && size.height === stageHeight) return
  stageWidth = size.width
  stageHeight = size.height
  map.resize()
  /* 高德热力图层不会跟着 map.resize() 重绘，用缓存好的数据重设一次。 */
  if (result.value) applyHeatDataset()
}

function scheduleMapResize() {
  if (disposed || resizeFrame) return
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0
    refreshMapSize()
  })
}

function browserCoordinates(): Promise<{ longitude: number, latitude: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null)
      return
    }
    navigator.geolocation.getCurrentPosition(
      position => resolve({
        longitude: position.coords.longitude,
        latitude: position.coords.latitude
      }),
      () => resolve(null),
      {
        enableHighAccuracy: false,
        timeout: 7000,
        maximumAge: 300000
      }
    )
  })
}

function routeFocusCoordinates(): [number, number] | null {
  const read = (value: unknown) => {
    const current = Array.isArray(value) ? value[0] : value
    return typeof current === 'string' ? Number(current) : Number.NaN
  }
  const latitude = read(route.query.latitude)
  const longitude = read(route.query.longitude)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return null
  }
  return wgs84ToGcj02(longitude, latitude)
}

function cityText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function reverseGeocodeCity(
  longitude: number,
  latitude: number
): Promise<{ name: string, center: [number, number] } | null> {
  return new Promise((resolve) => {
    window.AMap.plugin(['AMap.Geocoder'], () => {
      try {
        const geocoder = new window.AMap.Geocoder({
          radius: 1000,
          extensions: 'base'
        })
        const [gcjLongitude, gcjLatitude] = wgs84ToGcj02(longitude, latitude)
        geocoder.getAddress(
          [gcjLongitude, gcjLatitude],
          (status: string, result: any) => {
            if (status !== 'complete') {
              resolve(null)
              return
            }
            const component = result?.regeocode?.addressComponent ?? {}
            const name = cityText(component.city) || cityText(component.province)
            resolve(name
              ? { name, center: [gcjLongitude, gcjLatitude] }
              : null)
          }
        )
      } catch {
        resolve(null)
      }
    })
  })
}

function ipCityLocation(): Promise<{ name: string, center: [number, number] } | null> {
  return new Promise((resolve) => {
    window.AMap.plugin(['AMap.CitySearch'], () => {
      try {
        const search = new window.AMap.CitySearch()
        search.getLocalCity((status: string, result: any) => {
          if (status !== 'complete') {
            resolve(null)
            return
          }
          const name = cityText(result?.city) || cityText(result?.province)
          if (!name) {
            resolve(null)
            return
          }
          window.AMap.plugin(['AMap.Geocoder'], () => {
            try {
              const geocoder = new window.AMap.Geocoder({ extensions: 'base' })
              geocoder.getLocation(name, (locationStatus: string, locationResult: any) => {
                if (locationStatus !== 'complete') {
                  resolve(null)
                  return
                }
                const position = locationResult?.geocodes?.[0]?.location
                const longitude = Number(position?.getLng?.() ?? position?.lng)
                const latitude = Number(position?.getLat?.() ?? position?.lat)
                if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
                  resolve(null)
                  return
                }
                resolve({ name, center: [longitude, latitude] })
              })
            } catch {
              resolve(null)
            }
          })
        })
      } catch {
        resolve(null)
      }
    })
  })
}

/**
 * 优先浏览器定位，失败再退回 IP，然后飞到城市级别。
 * 首次访问会自动调用一次；用户点「定位到我的城市」时再调用。
 */
async function locateCity() {
  if (!map || disposed || cityLoading.value) return
  const requestId = ++cityRequestId
  cityLoading.value = true
  cityErrorKey.value = ''
  try {
    const browserPosition = await browserCoordinates()
    let focus = browserPosition
      ? await reverseGeocodeCity(browserPosition.longitude, browserPosition.latitude)
      : null
    let source = 'browser'
    if (!focus) {
      focus = await ipCityLocation()
      source = 'ip'
    }
    if (!focus || disposed || requestId !== cityRequestId || !map) {
      if (!disposed && requestId === cityRequestId) {
        cityErrorKey.value = 'map.heatmap.locate.failed'
      }
      return
    }
    cityName.value = focus.name
    citySourceKey.value = source
    cityErrorKey.value = ''
    cityFocused.value = true
    map.setZoomAndCenter(10, focus.center)
  } finally {
    if (!disposed && requestId === cityRequestId) cityLoading.value = false
  }
}

/** 已在城市视角时切回全国视图，否则重新定位。 */
function toggleCityFocus() {
  if (cityFocused.value) {
    fitToData()
    return
  }
  void locateCity()
}

function updateHeatmap() {
  if (!map || !window.AMap) return

  const applyData = () => {
    if (disposed || !map) return
    map.resize()
    if (!heatmap) {
      heatmap = new window.AMap.HeatMap(map, {
        radius: 30,
        opacity: [0, 0.86],
        gradient: {
          0.25: '#1f8fbf',
          0.5: '#5bcefa',
          0.7: '#f7fbff',
          0.85: '#f5a9b8',
          1: '#c9788a'
        }
      })
    }
    applyHeatDataset()
  }

  if (window.AMap.HeatMap) {
    applyData()
    return
  }
  window.AMap.plugin(['AMap.HeatMap'], applyData)
}

async function loadHeatmap() {
  if (loading.value || disposed) return
  loading.value = true
  errorKey.value = ''
  heatController?.abort()
  heatController = new AbortController()
  try {
    const data = await fetchUserMapHeatmap($api, heatController.signal)
    if (disposed) return
    result.value = data
    updateHeatmap()
  } catch {
    if (!disposed) errorKey.value = 'map.heatmap.loadFailed'
  } finally {
    if (!disposed) loading.value = false
  }
}

function applyLayerVisibility() {
  if (disposed) return
  const showMarkers = layerMode.value === 'all'
  try {
    markerCluster?.setMap?.(showMarkers ? map : null)
  } catch {
    // 地图尚未初始化或聚合层已销毁。
  }
  for (const marker of photoMarkers) {
    try {
      marker.setMap?.(showMarkers ? map : null)
    } catch {
      // 地图销毁期间高德会继续回收照片标记。
    }
  }
}

function setLayerMode(mode: 'all' | 'heatmap') {
  layerMode.value = mode
  applyLayerVisibility()
}

function toggleLayerMode() {
  setLayerMode(layerMode.value === 'all' ? 'heatmap' : 'all')
}

function scheduleSpotFetch() {
  if (disposed || !map) return
  if (spotFetchTimer) window.clearTimeout(spotFetchTimer)
  spotFetchTimer = window.setTimeout(() => {
    spotFetchTimer = 0
    void loadSpotsForViewport()
  }, 400)
}

async function loadSpotsForViewport() {
  if (!map || disposed) return
  const bounds = map.getBounds?.()
  if (!bounds) return
  const southWest = bounds.getSouthWest?.()
  const northEast = bounds.getNorthEast?.()
  if (!southWest || !northEast) return

  const gcjMinLng = Number(southWest.getLng?.() ?? southWest.lng)
  const gcjMinLat = Number(southWest.getLat?.() ?? southWest.lat)
  const gcjMaxLng = Number(northEast.getLng?.() ?? northEast.lng)
  const gcjMaxLat = Number(northEast.getLat?.() ?? northEast.lat)
  const [minLng, minLat] = gcj02ToWgs84(gcjMinLng, gcjMinLat)
  const [maxLng, maxLat] = gcj02ToWgs84(gcjMaxLng, gcjMaxLat)
  if ([minLng, minLat, maxLng, maxLat].some(value => !Number.isFinite(value))) {
    return
  }
  const safeMinLat = clampLatitude(Math.min(minLat, maxLat))
  const safeMaxLat = clampLatitude(Math.max(minLat, maxLat))
  const safeMinLng = clampLongitude(Math.min(minLng, maxLng))
  const safeMaxLng = clampLongitude(Math.max(minLng, maxLng))

  spotsController?.abort()
  spotsController = new AbortController()
  spotsLoading.value = true
  spotsErrorKey.value = ''
  try {
    const data = await fetchMapSpots($api, {
      minLat: safeMinLat,
      maxLat: safeMaxLat,
      minLng: safeMinLng,
      maxLng: safeMaxLng
    }, spotsController.signal)
    if (disposed || spotsController.signal.aborted) return
    spots.value = data
    const selectedId = selectedSpot.value?.id
    if (selectedId) {
      selectedSpot.value = data.find(spot => spot.id === selectedId)
        ?? selectedSpot.value
    }
    renderSpotMarkers()
  } catch {
    if (!disposed && !spotsController.signal.aborted) {
      spotsErrorKey.value = 'map.spots.loadFailed'
    }
  } finally {
    if (!disposed && !spotsController.signal.aborted) spotsLoading.value = false
  }
}

function clampLatitude(value: number): number {
  return Math.max(-85, Math.min(85, value))
}

function clampLongitude(value: number): number {
  return Math.max(-180, Math.min(180, value))
}

async function loadGlobalPhotoSpots(focus = true) {
  if (!map || disposed) return
  photoController?.abort()
  photoController = new AbortController()
  spotsErrorKey.value = ''
  try {
    const data = await fetchMapSpots($api, {
      minLat: -85,
      maxLat: 85,
      minLng: -180,
      maxLng: 180
    }, photoController.signal)
    if (disposed || photoController.signal.aborted) return
    photoSpots.value = data.filter(
      spot => Boolean(spot.latestCheckin?.photos.length)
    )
    renderSpotMarkers()
    if (focus) fitPhotoLayer()
  } catch {
    if (!disposed && !photoController.signal.aborted) {
      spotsErrorKey.value = 'map.spots.loadFailed'
    }
  }
}

function fitPhotoLayer() {
  if (!map || layerMode.value !== 'all') return
  const coordinates = photoSpots.value.map((spot) => {
    const [longitude, latitude] = wgs84ToGcj02(
      spot.longitude,
      spot.latitude
    )
    return [longitude, latitude] as [number, number]
  })
  if (!coordinates.length) return
  if (coordinates.length === 1) {
    map.setZoomAndCenter(13, coordinates[0])
    return
  }
  const longitudes = coordinates.map(point => point[0])
  const latitudes = coordinates.map(point => point[1])
  map.setBounds(new window.AMap.Bounds(
    [Math.min(...longitudes), Math.min(...latitudes)],
    [Math.max(...longitudes), Math.max(...latitudes)]
  ))
}

function safeImageSource(value: string | null): string | null {
  if (!value) return null
  const normalized = value.trim()
  if (normalized.startsWith('/')) return normalized
  try {
    const url = new URL(normalized)
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? normalized
      : null
  } catch {
    return null
  }
}

function createSpotMarkerElement(spot: GatheringSpot): HTMLElement {
  const shell = document.createElement('div')
  shell.className = 'user-map-spot-marker'

  const pin = document.createElement('span')
  pin.className = 'user-map-spot-pin'
  pin.setAttribute('aria-hidden', 'true')
  const pinCore = document.createElement('span')
  pin.appendChild(pinCore)
  shell.appendChild(pin)

  const label = document.createElement('span')
  label.className = 'user-map-spot-label'
  const name = document.createElement('strong')
  name.textContent = spot.name
  label.appendChild(name)
  if (spot.city) {
    const city = document.createElement('small')
    city.textContent = spot.city
    label.appendChild(city)
  }
  shell.appendChild(label)

  const count = document.createElement('span')
  count.className = 'user-map-spot-count'
  count.textContent = String(spot.checkinCount)
  count.setAttribute(
    'aria-label',
    t('map.spots.countAria', { count: spot.checkinCount })
  )
  shell.appendChild(count)

  if (spot.recentUsers.length) {
    const avatars = document.createElement('span')
    avatars.className = 'user-map-spot-avatars'
    for (const user of spot.recentUsers.slice(0, 5)) {
      const avatar = document.createElement('span')
      avatar.className = 'user-map-spot-avatar'
      avatar.title = user.userName
      const imageSource = safeImageSource(user.avatarUrl)
      if (imageSource) {
        const image = document.createElement('img')
        image.src = imageSource
        image.alt = ''
        image.loading = 'lazy'
        avatar.appendChild(image)
      } else {
        avatar.textContent = Array.from(user.userName.trim())[0]?.toUpperCase() || '•'
      }
      avatars.appendChild(avatar)
    }
    shell.appendChild(avatars)
  }
  return shell
}

function createSpotPhotoMarkerElement(
  spot: GatheringSpot,
  photos: CheckinPhoto[]
): HTMLElement | null {
  const stack = photos.slice(0, 3).flatMap((photo) => {
    const source = safeImageSource(photo.url)
    return source ? [{ photo, source }] : []
  })
  const first = stack[0]
  if (!first) return null
  const shell = document.createElement('div')
  shell.className = 'user-map-photo-marker'
  shell.title = t('map.spots.photoAria', { name: spot.name })
  const skeleton = document.createElement('span')
  skeleton.className = 'nn-skeleton media-skeleton-overlay user-map-photo-skeleton'
  skeleton.setAttribute('aria-hidden', 'true')
  let pendingImages = stack.length
  const settleImage = () => {
    pendingImages -= 1
    if (pendingImages <= 0) skeleton.remove()
  }
  for (let index = stack.length - 1; index >= 1; index--) {
    const back = document.createElement('img')
    back.alt = ''
    back.loading = 'lazy'
    back.decoding = 'async'
    back.className = `user-map-photo-back is-back-${index}`
    back.addEventListener('load', settleImage, { once: true })
    back.addEventListener('error', settleImage, { once: true })
    back.src = stack[index]?.source ?? ''
    shell.appendChild(back)
  }
  const image = document.createElement('img')
  image.alt = t('map.spots.photoAria', { name: spot.name })
  image.loading = 'lazy'
  image.decoding = 'async'
  image.className = 'user-map-photo-main'
  image.addEventListener('load', settleImage, { once: true })
  image.addEventListener('error', () => {
    shell.classList.add('is-failed')
    settleImage()
  }, { once: true })
  image.src = first.source
  shell.appendChild(image)
  shell.appendChild(skeleton)
  if (photos.length > 1) {
    const count = document.createElement('span')
    count.className = 'user-map-photo-count'
    count.textContent = photos.length > 99 ? '99+' : String(photos.length)
    shell.appendChild(count)
  }
  return shell
}

function renderClusterMarker(context: any) {
  const count = Number(context?.count ?? 0)
  const element = document.createElement('div')
  element.className = 'user-map-cluster-marker'
  const glow = document.createElement('span')
  glow.className = 'user-map-cluster-glow'
  const value = document.createElement('strong')
  value.textContent = String(count)
  element.append(glow, value)
  return element
}

function clearSpotMarkers() {
  for (const marker of spotMarkers) {
    try {
      if (marker.__mapSpotClick) marker.off?.('click', marker.__mapSpotClick)
      marker.setMap?.(null)
    } catch {
      // 地图销毁期间高德会继续回收标记。
    }
  }
  spotMarkers = []
  try {
    markerCluster?.clearMarkers?.()
    markerCluster?.setMap?.(null)
  } catch {
    // 聚合层可能尚未创建。
  }
  markerCluster = undefined
  for (const marker of photoMarkers) {
    try {
      if (marker.__mapPhotoClick) {
        marker.off?.('click', marker.__mapPhotoClick)
      }
      marker.setMap?.(null)
    } catch {
      // 地图销毁期间高德会继续回收照片标记。
    }
  }
  photoMarkers = []
}

function renderSpotMarkers() {
  if (!map || !window.AMap || disposed) return
  clearSpotMarkers()
  if (!spots.value.length && !photoSpots.value.length) return
  if (!window.AMap.Marker || !window.AMap.MarkerCluster) {
    spotsErrorKey.value = 'map.spots.pluginFailed'
    return
  }

  spotMarkers = spots.value.map((spot) => {
    const [longitude, latitude] = wgs84ToGcj02(
      spot.longitude,
      spot.latitude
    )
    const marker = new window.AMap.Marker({
      position: [longitude, latitude],
      content: createSpotMarkerElement(spot),
      anchor: 'bottom-center',
      zIndex: 80,
      extData: { spotId: spot.id }
    })
    const open = () => openSpotDrawer(spot)
    marker.__mapSpotClick = open
    marker.on('click', open)
    return marker
  })

  if (spotMarkers.length) {
    markerCluster = new window.AMap.MarkerCluster(map, spotMarkers, {
      gridSize: 64,
      maxZoom: 17,
      renderClusterMarker
    })
  }

  photoMarkers = photoSpots.value.flatMap((spot) => {
    const [longitude, latitude] = wgs84ToGcj02(
      spot.longitude,
      spot.latitude
    )
    const photos = spot.recentPhotos?.length
      ? spot.recentPhotos
      : (spot.latestCheckin?.photos ?? [])
    const first = photos[0]
    if (!first) return []
    const content = createSpotPhotoMarkerElement(spot, photos)
    if (!content) return []
    const marker = new window.AMap.Marker({
      position: [longitude, latitude],
      content,
      anchor: 'bottom-center',
      zIndex: 90,
      extData: { spotId: spot.id, photoId: first.id }
    })
    const open = () => openPhotoLightbox(spot, first)
    marker.__mapPhotoClick = open
    marker.on('click', open)
    return [marker]
  })
  applyLayerVisibility()
}

function openPhotoLightbox(spot: GatheringSpot, photo: CheckinPhoto) {
  lightboxSpotName.value = spot.name
  lightboxPhoto.value = photo
  lightboxOpen.value = true
}

function openSpotDrawer(spot: GatheringSpot) {
  selectedSpot.value = spot
  spotDrawerOpen.value = true
}

function requireLogin() {
  alertService.warning(t('map.auth.required'))
  const loginPath = localePath('/taffy').replace(/\/taffy$/i, '/taffy')
  void navigateTo({
    path: loginPath,
    query: {
      login: '1',
      return_to: route.fullPath
    }
  })
}

function openCheckin() {
  if (!isLoggedIn.value || !accessToken.value) {
    requireLogin()
    return
  }
  if (!map) return
  const center = map.getCenter?.()
  const gcjLongitude = Number(center?.getLng?.() ?? center?.lng)
  const gcjLatitude = Number(center?.getLat?.() ?? center?.lat)
  const [longitude, latitude] = gcj02ToWgs84(gcjLongitude, gcjLatitude)
  checkinCoordinates.value = Number.isFinite(longitude) && Number.isFinite(latitude)
    ? { latitude, longitude }
    : null
  checkinPresetSpot.value = null
  checkinModalOpen.value = true
}

function openCheckinForSpot(spot: GatheringSpot) {
  if (!isLoggedIn.value || !accessToken.value) {
    requireLogin()
    return
  }
  spotDrawerOpen.value = false
  checkinPresetSpot.value = spot
  checkinCoordinates.value = {
    latitude: spot.latitude,
    longitude: spot.longitude
  }
  checkinModalOpen.value = true
}

function openFootprints() {
  void navigateTo(localePath('/map/footprints'))
}

function handleCheckinSubmitted() {
  checkinModalOpen.value = false
  alertService.success(t('map.checkin.success'))
  void loadSpotsForViewport()
  void loadGlobalPhotoSpots(false)
}

function handleCheckinAuthRequired() {
  checkinModalOpen.value = false
  requireLogin()
}

function destroyMap() {
  if (spotFetchTimer) window.clearTimeout(spotFetchTimer)
  spotFetchTimer = 0
  spotsController?.abort()
  photoController?.abort()
  clearSpotMarkers()
  try {
    map?.off?.('moveend', scheduleSpotFetch)
    map?.off?.('zoomend', scheduleSpotFetch)
  } catch {
    // 地图已部分销毁时事件总线可能已经失效。
  }
  try {
    heatmap?.setMap(null)
  } catch {
    // 地图销毁时高德会同时清理热力图层。
  }
  heatmap = undefined
  try {
    map?.destroy()
  } catch {
    // 初始化失败时可能没有完整的 map 实例。
  }
  map = undefined
  ready.value = false
  stageWidth = 0
  stageHeight = 0
}

async function initialize() {
  if (!container.value || disposed || mapLoading.value) return
  if (!props.amapKey) {
    errorKey.value = 'map.heatmap.missingKey'
    return
  }
  mapLoading.value = true
  errorKey.value = ''
  try {
    const AMap = await loadAMap()
    if (disposed || !container.value) return
    await loadMapPlugins(AMap, [
      'AMap.PlaceSearch',
      'AMap.MarkerCluster'
    ])
    if (disposed || !container.value) return
    map = new AMap.Map(container.value, {
      zoom: 4,
      center: [104.2, 36],
      viewMode: '2D',
      zoomEnable: true,
      mapStyle: colorMode.value === 'dark' ? 'amap://styles/dark' : 'amap://styles/normal',
      resizeEnable: true
    })
    ready.value = true
    map.on?.('complete', scheduleMapResize)
    map.on?.('moveend', scheduleSpotFetch)
    map.on?.('zoomend', scheduleSpotFetch)
    if (window.ResizeObserver) {
      mapResizeObserver?.disconnect()
      mapResizeObserver = new ResizeObserver(scheduleMapResize)
      mapResizeObserver.observe(container.value)
    }
    await nextTick()
    scheduleMapResize()
    await loadHeatmap()
    void loadSpotsForViewport()
    const routeFocus = routeFocusCoordinates()
    void loadGlobalPhotoSpots(!routeFocus)
    if (routeFocus) {
      cityFocused.value = true
      map.setZoomAndCenter(15, routeFocus)
    }
    /* 访问页面时自动请求一次定位，把地图移到用户所在城市；
       拒绝、超时或识别失败时再退回按数据取景。 */
    if (!routeFocus) {
      void locateCity().finally(() => {
        if (!disposed && !cityFocused.value) fitToData()
      })
    }
  } catch {
    destroyMap()
    if (!disposed) errorKey.value = 'map.heatmap.mapLoadFailed'
  } finally {
    if (!disposed) mapLoading.value = false
  }
}

function retry() {
  if (!map) {
    void initialize()
    return
  }
  void loadHeatmap()
  void loadSpotsForViewport()
  void loadGlobalPhotoSpots(false)
}

watch(() => colorMode.value, (value) => {
  map?.setMapStyle(value === 'dark' ? 'amap://styles/dark' : 'amap://styles/normal')
})

watch(container, (element) => {
  if (element && !map) void initialize()
}, { flush: 'post' })

onBeforeUnmount(() => {
  disposed = true
  heatController?.abort()
  spotsController?.abort()
  photoController?.abort()
  mapResizeObserver?.disconnect()
  mapResizeObserver = undefined
  if (resizeFrame) cancelAnimationFrame(resizeFrame)
  resizeFrame = 0
  if (spotFetchTimer) window.clearTimeout(spotFetchTimer)
  spotFetchTimer = 0
  destroyMap()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    aria-labelledby="user-heatmap-title"
    class="user-map"
  >
    <header class="user-map-header">
      <div class="user-map-heading">
        <p class="user-map-eyebrow">
          Gathering
        </p>
        <h2 id="user-heatmap-title">
          {{ t('map.heatmap.title') }}
        </h2>
        <p class="user-map-description">
          {{ descriptionText }}
        </p>
      </div>
      <div class="user-map-actions">
        <button
          type="button"
          class="user-map-action user-map-action--primary"
          :disabled="mapLoading || !ready"
          @click="openCheckin"
        >
          <MapPin :size="16" />
          {{ t('map.checkin.action') }}
        </button>
        <button
          type="button"
          class="user-map-action user-map-layer-toggle"
          :aria-label="t('map.layers.label')"
          :aria-pressed="layerMode === 'heatmap'"
          @click="toggleLayerMode"
        >
          <Layers3 :size="14" />
          {{ layerMode === 'all' ? t('map.layers.all') : t('map.layers.heatmap') }}
        </button>
        <button
          type="button"
          class="user-map-action"
          :disabled="cityLoading || mapLoading || !ready"
          :aria-pressed="cityFocused"
          @click="toggleCityFocus"
        >
          <Globe
            v-if="cityFocused"
            :size="16"
          />
          <LocateFixed
            v-else
            :size="16"
          />
          {{ cityLoading ? t('map.heatmap.locate.locating') : (cityFocused ? t('map.heatmap.locate.showCountry') : t('map.heatmap.locate.action')) }}
        </button>
        <button
          type="button"
          class="user-map-refresh"
          :disabled="loading || mapLoading"
          @click="retry"
        >
          <RefreshCw
            :size="16"
            :class="{ spinning: loading }"
          />
          <span class="user-map-refresh-label">{{ loading ? t('map.heatmap.refreshing') : t('map.heatmap.refresh') }}</span>
        </button>
      </div>
    </header>

    <div class="user-map-stage">
      <div class="user-map-toolbar">
        <div
          class="user-map-summary"
          aria-live="polite"
        >
          <span>
            <Users :size="15" />
            <span class="user-map-label-long">{{ t('map.heatmap.stats.users') }}</span>
            <span class="user-map-label-short">{{ t('map.heatmap.stats.usersShort') }}</span>
            <strong>{{ formatNumber(publicUserCount) }}</strong>
          </span>
          <span>
            <Flame :size="15" />
            <span class="user-map-label-long">{{ t('map.heatmap.stats.grids') }}</span>
            <span class="user-map-label-short">{{ t('map.heatmap.stats.gridsShort') }}</span>
            <strong>{{ formatNumber(heatCellCount) }}</strong>
          </span>
          <span>
            <MapPin :size="15" />
            <span class="user-map-label-long">{{ t('map.spots.stats') }}</span>
            <span class="user-map-label-short">{{ t('map.spots.statsShort') }}</span>
            <strong>{{ formatNumber(spotCount) }}</strong>
          </span>
          <button
            type="button"
            class="user-map-footprints"
            @click="openFootprints"
          >
            <Footprints :size="15" />
            {{ t('map.footprints.action') }}
          </button>
          <span
            v-if="cityName"
            class="user-map-city"
          >
            <LocateFixed :size="15" />
            <span class="user-map-label-long">{{ cityFocused ? t('map.heatmap.locate.located') : t('map.heatmap.locate.currentCity') }}</span>
            <strong>{{ cityName }}</strong>
            <small>{{ citySourceLabel }}</small>
          </span>
          <span
            v-else-if="cityError"
            class="user-map-city-muted"
          >
            {{ cityError }}
          </span>
          <span
            v-if="result?.truncated"
            class="user-map-truncated"
          >
            {{ t('map.heatmap.stats.truncated', { count: formatNumber(heatCellCount) }) }}
          </span>
          <span
            v-if="spotsLoading"
            class="user-map-spots-loading"
          >
            {{ t('map.spots.loading') }}
          </span>
          <span
            v-else-if="spotsError"
            class="user-map-spots-error"
          >
            {{ spotsError }}
          </span>
        </div>
        <div
          class="user-map-legend"
          :aria-label="t('map.heatmap.legend.label')"
        >
          <span>{{ t('map.heatmap.legend.low') }}</span>
          <span
            class="user-map-legend-bar"
            aria-hidden="true"
          />
          <span>{{ t('map.heatmap.legend.high') }}</span>
        </div>
      </div>

      <div class="user-map-canvas-wrap">
        <div
          ref="container"
          class="user-map-canvas"
          role="application"
          :aria-label="t('map.heatmap.canvasLabel')"
        />
        <div
          v-if="mapLoading && !ready"
          class="user-map-overlay user-map-overlay--loading"
          role="status"
          aria-live="polite"
        >
          <span
            class="nn-skeleton user-map-skeleton"
            aria-hidden="true"
          />
          <p>{{ t('map.mapLoading') }}</p>
        </div>
        <div
          v-else-if="error"
          class="user-map-overlay user-map-overlay--error"
          role="alert"
        >
          <p>{{ error }}</p>
          <button
            type="button"
            @click="retry"
          >
            {{ t('map.heatmap.reload') }}
          </button>
        </div>
        <div
          v-else-if="showHeatLoading"
          class="user-map-overlay"
          role="status"
          aria-live="polite"
        >
          {{ t('map.heatmap.loading') }}
        </div>
        <div
          v-else-if="showEmpty"
          class="user-map-overlay user-map-overlay--empty"
          role="status"
        >
          <Flame :size="26" />
          <p>{{ t('map.heatmap.empty.title') }}</p>
          <small>{{ t('map.heatmap.empty.hint') }}</small>
        </div>
      </div>
    </div>

    <MapSpotDrawer
      :open="spotDrawerOpen"
      :spot="selectedSpot"
      @close="spotDrawerOpen = false"
      @checkin="openCheckinForSpot"
    />
    <MapCheckinModal
      :open="checkinModalOpen"
      :access-token="accessToken"
      :initial-coordinates="checkinCoordinates"
      :preset-spot="checkinPresetSpot"
      :city-name="cityName"
      @close="checkinModalOpen = false"
      @submitted="handleCheckinSubmitted"
      @auth-required="handleCheckinAuthRequired"
    />
    <MediaLightbox
      v-model:show="lightboxOpen"
      :src="lightboxPhoto?.url ?? null"
      media-type="IMAGE"
      :alt="t('map.spots.photoAria', { name: lightboxSpotName })"
    />
  </section>
</template>

<style scoped>
.user-map {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 0.75rem;
}

.user-map-header {
  display: flex;
  flex-wrap: nowrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.user-map-heading {
  min-width: 0;
  flex: 1 1 auto;
}

.user-map-eyebrow {
  margin: 0 0 0.3rem;
  color: var(--nn-sky);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.user-map-header h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.6rem, 2.4vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.user-map-description {
  max-width: 46rem;
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.9rem;
  line-height: 1.6;
}

.user-map-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: nowrap;
  align-items: stretch;
  gap: 0.5rem;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}

.user-map-actions::-webkit-scrollbar {
  display: none;
}

.user-map-action,
.user-map-refresh,
.user-map-footprints {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease;
}

.user-map-action {
  color: var(--nn-sky);
  border-color: var(--nn-line-sky);
}

.user-map-refresh {
  color: var(--nn-sky);
  border-color: var(--nn-line-sky);
}

.user-map-action--primary {
  color: var(--nn-ink);
  background: linear-gradient(110deg, var(--nn-sky), var(--nn-pink));
  border-color: transparent;
  box-shadow: 0 8px 24px rgb(91 206 250 / 18%);
}

.user-map-action:hover:not(:disabled),
.user-map-refresh:hover:not(:disabled),
.user-map-footprints:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
}

.user-map-action--primary:hover:not(:disabled) {
  background: linear-gradient(
    110deg,
    color-mix(in srgb, var(--nn-sky) 88%, white),
    color-mix(in srgb, var(--nn-pink) 88%, white)
  );
}

.user-map-action[aria-pressed='true'] {
  color: var(--nn-ink);
  background: var(--nn-sky);
  border-color: transparent;
}

.user-map-action[aria-pressed='true']:hover:not(:disabled) {
  background: color-mix(in srgb, var(--nn-sky) 88%, white);
}

.user-map-action:focus-visible,
.user-map-refresh:focus-visible,
.user-map-footprints:focus-visible,
.user-map-overlay button:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.user-map-action:disabled,
.user-map-refresh:disabled,
.user-map-footprints:disabled {
  cursor: wait;
  opacity: 0.6;
}

.spinning {
  animation: user-map-spin 0.8s linear infinite;
}

.user-map-stage {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 320px;
  overflow: hidden;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.user-map-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.55rem 1rem;
  padding: 0.6rem 0.85rem;
  border-bottom: 1px solid var(--nn-line);
}

.user-map-summary {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  gap: 0.45rem 0.9rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.user-map-summary > span {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.32rem;
}

.user-map-footprints {
  min-height: 26px;
  padding: 0 0.55rem;
  color: var(--nn-pink);
  border-color: var(--nn-line-pink);
  border-radius: 999px;
}

.user-map-label-short {
  display: none;
}

.user-map-summary strong {
  color: var(--nn-text);
  font-weight: 650;
}

.user-map-city {
  color: var(--nn-sky);
}

.user-map-city small,
.user-map-city-muted {
  color: var(--nn-text-muted);
}

.user-map-truncated {
  color: var(--nn-pink);
}

.user-map-spots-loading,
.user-map-spots-error {
  color: var(--nn-text-muted);
}

.user-map-spots-error {
  color: var(--nn-pink);
}

.user-map-legend {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.45rem;
  color: var(--nn-text-muted);
  font-size: 12px;
}

.user-map-legend-bar {
  width: 8.5rem;
  height: 8px;
  background: linear-gradient(90deg, #1f8fbf, #5bcefa, #f7fbff, #f5a9b8, #c9788a);
  border-radius: 999px;
}

.user-map-canvas-wrap {
  position: relative;
  flex: 1;
  min-height: 240px;
}

.user-map-canvas {
  position: absolute;
  inset: 0;
}

.user-map-overlay {
  display: grid;
  position: absolute;
  z-index: 2;
  inset: 0;
  align-content: center;
  justify-items: center;
  gap: 0.6rem;
  padding: 1.2rem;
  color: var(--nn-on-media);
  font-size: 0.86rem;
  text-align: center;
  background: var(--nn-media);
  backdrop-filter: blur(2px);
}

.user-map-overlay--loading {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 0.9rem;
}

.user-map-skeleton {
  flex: 1;
  border-radius: 12px;
  opacity: 0.55;
}

.user-map-overlay--loading p {
  margin: 0;
  color: var(--nn-text-soft);
  text-align: center;
}

.user-map-overlay--error {
  gap: 0.8rem;
}

.user-map-overlay--empty {
  color: var(--nn-text-soft);
  background: color-mix(in srgb, var(--nn-surface) 92%, transparent);
}

.user-map-overlay--empty > svg {
  color: var(--nn-sky);
}

.user-map-overlay p {
  margin: 0;
}

.user-map-overlay small {
  max-width: 26rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.55;
}

.user-map-overlay button {
  min-height: 38px;
  padding: 0 0.9rem;
  color: var(--nn-on-media);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 1px solid rgb(247 251 255 / 36%);
  border-radius: 10px;
}

:global(.user-map-spot-marker) {
  display: flex;
  position: relative;
  min-width: 151px;
  align-items: center;
  gap: 0.42rem;
  padding: 0.42rem 0.55rem 0.42rem 0.44rem;
  color: var(--nn-text);
  background:
    linear-gradient(140deg, rgb(17 27 48 / 94%), rgb(8 14 29 / 90%));
  border: 1px solid rgb(91 206 250 / 52%);
  border-radius: 999px;
  box-shadow:
    0 0 0 3px rgb(91 206 250 / 10%),
    0 10px 30px rgb(2 6 18 / 42%);
  white-space: nowrap;
  cursor: pointer;
  transform: translateY(-3px);
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;
  backdrop-filter: blur(12px);
}

:global(html.light .user-map-spot-marker) {
  color: #141824;
  background: rgb(255 255 255 / 94%);
  box-shadow:
    0 0 0 3px rgb(31 143 191 / 9%),
    0 10px 30px rgb(42 61 76 / 18%);
}

:global(.user-map-spot-marker:hover) {
  border-color: var(--nn-pink);
  box-shadow:
    0 0 0 4px rgb(245 169 184 / 13%),
    0 12px 34px rgb(2 6 18 / 50%);
  transform: translateY(-5px);
}

:global(.user-map-spot-pin) {
  display: grid;
  width: 25px;
  height: 25px;
  flex: 0 0 auto;
  place-items: center;
  background: linear-gradient(135deg, var(--nn-sky), var(--nn-pink));
  border-radius: 50% 50% 50% 9px;
  box-shadow: 0 0 16px rgb(91 206 250 / 54%);
  transform: rotate(-45deg);
}

:global(.user-map-spot-pin > span) {
  width: 7px;
  height: 7px;
  background: var(--nn-ink);
  border-radius: 50%;
}

:global(.user-map-spot-label) {
  display: grid;
  min-width: 0;
  gap: 0.03rem;
  text-align: left;
}

:global(.user-map-spot-label strong) {
  max-width: 94px;
  overflow: hidden;
  font-size: 10px;
  font-weight: 720;
  text-overflow: ellipsis;
}

:global(.user-map-spot-label small) {
  max-width: 94px;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 8px;
  text-overflow: ellipsis;
}

:global(.user-map-spot-count) {
  display: grid;
  min-width: 22px;
  height: 22px;
  place-items: center;
  padding: 0 0.22rem;
  color: var(--nn-ink);
  font-size: 9px;
  font-weight: 800;
  background: var(--nn-pink);
  border-radius: 999px;
}

:global(.user-map-spot-avatars) {
  display: flex;
  padding-left: 0.15rem;
}

:global(.user-map-spot-avatar) {
  display: grid;
  width: 19px;
  height: 19px;
  place-items: center;
  overflow: hidden;
  color: var(--nn-ink);
  font-size: 7px;
  font-weight: 800;
  background: linear-gradient(135deg, var(--nn-sky), var(--nn-pink));
  border: 1.5px solid rgb(17 27 48);
  border-radius: 50%;
}

:global(.user-map-spot-avatar + .user-map-spot-avatar) {
  margin-left: -6px;
}

:global(.user-map-spot-avatar img) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

:global(.user-map-photo-marker) {
  position: relative;
  width: 76px;
  height: 76px;
  padding: 0;
  overflow: visible;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 12px;
  box-shadow: none;
  transform: translateY(-2px);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

:global(.user-map-photo-marker:hover) {
  transform: translateY(-4px) scale(1.04);
}

:global(.user-map-photo-marker img) {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 12px;
}

:global(.user-map-photo-back) {
  position: absolute;
  z-index: 0;
  inset: 0;
  box-shadow: 0 4px 12px rgb(2 6 18 / 32%);
}

:global(.user-map-photo-back.is-back-1) {
  transform: translate(8px, -7px) rotate(5deg);
}

:global(.user-map-photo-back.is-back-2) {
  transform: translate(16px, -14px) rotate(10deg);
}

:global(.user-map-photo-main) {
  position: relative;
  z-index: 2;
  box-shadow: 0 5px 14px rgb(2 6 18 / 38%);
}

:global(.user-map-photo-count) {
  display: grid;
  position: absolute;
  z-index: 3;
  right: -8px;
  bottom: -7px;
  min-width: 24px;
  height: 24px;
  place-items: center;
  padding: 0 5px;
  color: var(--nn-ink);
  font-size: 9px;
  font-weight: 800;
  background: var(--nn-pink);
  border: 2px solid var(--nn-surface);
  border-radius: 999px;
}

:global(.user-map-photo-skeleton) {
  z-index: 4;
  border-radius: 12px;
}

:global(.user-map-photo-marker.is-failed) {
  background: var(--nn-well);
}

:global(.user-map-cluster-marker) {
  display: grid;
  position: relative;
  width: 42px;
  height: 42px;
  place-items: center;
  color: var(--nn-ink);
  font-size: 11px;
  background: linear-gradient(135deg, var(--nn-sky), var(--nn-pink));
  border: 2px solid rgb(247 251 255 / 74%);
  border-radius: 50%;
  box-shadow: 0 8px 28px rgb(91 206 250 / 46%);
}

:global(.user-map-cluster-glow) {
  position: absolute;
  inset: -7px;
  border: 1px solid rgb(91 206 250 / 38%);
  border-radius: 50%;
  animation: user-map-cluster-pulse 2.2s ease-out infinite;
}

@keyframes user-map-cluster-pulse {
  from {
    opacity: 0.7;
    transform: scale(0.8);
  }

  to {
    opacity: 0;
    transform: scale(1.3);
  }
}

@keyframes user-map-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .user-map {
    gap: 0.55rem;
  }

  .user-map-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.6rem;
  }

  .user-map-header h2 {
    font-size: 1.4rem;
  }

  .user-map-eyebrow {
    margin-bottom: 0.2rem;
    font-size: 10px;
  }

  .user-map-description {
    display: -webkit-box;
    margin-top: 0.25rem;
    overflow: hidden;
    font-size: 0.8rem;
    line-height: 1.5;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .user-map-actions {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    width: 100%;
  }

  /* 主打卡按钮独占一行，定位与刷新并排，避免窄屏三列挤掉按钮文字。 */
  .user-map-action,
  .user-map-refresh {
    min-height: 42px;
    padding: 0 0.6rem;
    font-size: 0.76rem;
  }

  .user-map-action--primary {
    grid-column: 1 / -1;
  }

  .user-map-layer-toggle {
    min-width: 0;
    padding: 0 0.3rem;
    font-size: 0.7rem;
  }

  .user-map-layer-toggle svg {
    display: none;
  }

  .user-map-stage {
    min-height: 240px;
  }

  /* 工具栏固定一行：摘要可横向滚动，图例始终留在右侧，省下一行高度。 */
  .user-map-toolbar {
    flex-wrap: wrap;
    gap: 0.4rem 0.6rem;
    padding: 0.45rem 0.7rem;
  }

  .user-map-summary {
    order: 2;
    width: 100%;
    flex-wrap: nowrap;
    gap: 0.35rem 0.7rem;
    overflow-x: auto;
    font-size: 0.72rem;
    scrollbar-width: none;
    -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent);
    mask-image: linear-gradient(90deg, #000 88%, transparent);
  }

  .user-map-footprints {
    min-height: 24px;
  }

  /* 窄屏换短标签，避免摘要在图例前被截断成一截。 */
  .user-map-label-long {
    display: none;
  }

  .user-map-label-short {
    display: inline;
  }

  /* 城市来源在窄屏属于次要信息，先让位给城市名。 */
  .user-map-city small {
    display: none;
  }

  .user-map-summary::-webkit-scrollbar {
    display: none;
  }

  .user-map-summary > span {
    flex: 0 0 auto;
  }

  .user-map-legend {
    display: none;
  }

  .user-map-legend-bar {
    width: 5.5rem;
    height: 7px;
  }

  .user-map-canvas-wrap {
    min-height: 200px;
  }

  .user-map-overlay small {
    font-size: 0.74rem;
  }
}

/* 中等窄屏（360~480）：图例收窄，给统计和城市名让出位置，避免摘要被截断。 */
@media (max-width: 480px) {
  .user-map-legend {
    gap: 0.3rem;
    font-size: 10px;
  }

  .user-map-legend-bar {
    width: 3.5rem;
  }
}

/* 小屏手机：描述和说明会挤占地图高度，直接收起；图例让位给统计信息。 */
@media (max-width: 340px) {
  .user-map-description,
  .user-map-legend {
    display: none;
  }
}

/* 横屏和矮窗口：地图优先，标题和按钮并成一行并隐藏说明文字。 */
@media (max-width: 900px) and (max-height: 560px) {
  .user-map {
    gap: 0.4rem;
  }

  .user-map-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .user-map-heading {
    flex: 0 1 auto;
  }

  .user-map-eyebrow,
  .user-map-description {
    display: none;
  }

  .user-map-header h2 {
    font-size: 1.05rem;
  }

  .user-map-actions {
    display: flex;
    flex-wrap: nowrap;
    width: auto;
    max-width: min(72vw, 620px);
  }

  .user-map-action,
  .user-map-refresh {
    min-height: 36px;
    flex: 0 0 auto;
    padding: 0 0.6rem;
  }

  .user-map-action--primary {
    grid-column: auto;
  }

  .user-map-stage {
    min-height: 150px;
  }

  .user-map-canvas-wrap {
    min-height: 110px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinning,
  .user-map-action,
  .user-map-refresh,
  .user-map-footprints {
    animation: none;
    transition: none;
  }

  :global(.user-map-cluster-glow) {
    animation: none;
  }

  :global(.user-map-spot-marker) {
    transition: none;
  }

  :global(.user-map-photo-marker) {
    transition: none;
  }
}
</style>
