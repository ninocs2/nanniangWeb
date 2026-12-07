<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<!-- eslint-disable @typescript-eslint/no-explicit-any -->
<script setup lang="ts">
import { Flame, LocateFixed, RefreshCw, Users } from 'lucide-vue-next'
import {
  fetchUserMapHeatmap,
  type UserMapHeatmap
} from '@/api/users'
import { wgs84ToGcj02 } from '@/utils/geo'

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
const colorMode = useColorMode()
const container = ref<HTMLDivElement | null>(null)
const loading = ref(false)
const mapLoading = ref(false)
const error = ref('')
const result = ref<UserMapHeatmap | null>(null)
const ready = ref(false)
const cityName = ref('')
const citySource = ref('')
const cityLoading = ref(false)
const cityError = ref('')

let map: any
let heatmap: any
let amapPromise: Promise<any> | null = null
let heatController: AbortController | undefined
let mapResizeObserver: ResizeObserver | undefined
let resizeFrame = 0
let disposed = false
let cityRequestId = 0

const heatCellCount = computed(() => result.value?.points.length ?? 0)
const publicUserCount = computed(() => result.value?.totalUsers ?? 0)
const gridMeters = computed(() => (
  result.value ? Math.round(result.value.gridSizeDegrees * 111_000) : 0
))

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
      script.onload = () => {
        if (window.AMap) resolve(window.AMap)
        else reject(new Error('AMAP_MISSING'))
      }
      script.onerror = () => reject(new Error('AMAP_SCRIPT'))
      document.head.appendChild(script)
    })
  }
  return amapPromise
}

function heatPointData() {
  return (result.value?.points ?? []).map((point) => {
    const [lng, lat] = wgs84ToGcj02(point.gridLongitude, point.gridLatitude)
    return {
      lng,
      lat,
      count: point.userCount
    }
  })
}

function heatmapDataset() {
  const data = heatPointData()
  const sortedCounts = data.map(point => point.count).sort((left, right) => left - right)
  const percentile = sortedCounts[
    Math.min(sortedCounts.length - 1, Math.floor(sortedCounts.length * 0.95))
  ] ?? 1
  return { data, max: Math.max(1, percentile) }
}

function refreshMapSize() {
  if (disposed || !map) return
  map.resize()
  if (!heatmap || !result.value) return
  const dataset = heatmapDataset()
  heatmap.show?.()
  heatmap.setDataSet(dataset)
}

function scheduleMapResize() {
  if (disposed || resizeFrame) return
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0
    refreshMapSize()
  })
}

function fitHeatmap(data: Array<{ lng: number, lat: number, count: number }>) {
  if (!map || !window.AMap || !data.length) return
  if (cityName.value) return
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

async function detectViewerCity() {
  if (!map || cityLoading.value || disposed) return
  const requestId = ++cityRequestId
  cityLoading.value = true
  cityError.value = ''
  try {
    const browserPosition = await browserCoordinates()
    let focus = browserPosition
      ? await reverseGeocodeCity(browserPosition.longitude, browserPosition.latitude)
      : null
    let source = '浏览器定位'
    if (!focus) {
      focus = await ipCityLocation()
      source = 'IP 定位'
    }
    if (!focus || disposed || requestId !== cityRequestId || !map) {
      if (!disposed && requestId === cityRequestId) {
        cityError.value = '未能识别所在城市，当前显示全国热力图'
      }
      return
    }
    cityName.value = focus.name
    citySource.value = source
    map.setZoomAndCenter(10, focus.center)
  } finally {
    if (!disposed && requestId === cityRequestId) cityLoading.value = false
  }
}

function updateHeatmap() {
  if (!map || !window.AMap || !result.value) return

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
    const dataset = heatmapDataset()
    heatmap.show?.()
    heatmap.setDataSet(dataset)
    fitHeatmap(dataset.data)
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
  error.value = ''
  heatController?.abort()
  heatController = new AbortController()
  try {
    const data = await fetchUserMapHeatmap($api, heatController.signal)
    if (disposed) return
    result.value = data
    updateHeatmap()
  } catch {
    if (!disposed) error.value = '热力图人数加载失败，请稍后重试'
  } finally {
    if (!disposed) loading.value = false
  }
}

async function initialize() {
  if (!container.value || disposed || mapLoading.value) return
  if (!props.amapKey) {
    error.value = '未配置高德地图 Key，请在系统配置中设置 amap_key'
    return
  }
  mapLoading.value = true
  error.value = ''
  try {
    const AMap = await loadAMap()
    if (disposed || !container.value) return
    map = new AMap.Map(container.value, {
      zoom: 4,
      center: [104.2, 36],
      viewMode: '2D',
      mapStyle: colorMode.value === 'dark' ? 'amap://styles/dark' : 'amap://styles/normal',
      resizeEnable: true
    })
    ready.value = true
    map.on?.('complete', scheduleMapResize)
    if (window.ResizeObserver) {
      mapResizeObserver?.disconnect()
      mapResizeObserver = new ResizeObserver(scheduleMapResize)
      mapResizeObserver.observe(container.value)
    }
    await nextTick()
    scheduleMapResize()
    await loadHeatmap()
    void detectViewerCity()
  } catch {
    if (!disposed) error.value = '高德地图加载失败，请检查 Key、安全密钥和域名白名单'
  } finally {
    if (!disposed) mapLoading.value = false
  }
}

function retry() {
  if (map) {
    void loadHeatmap()
    return
  }
  void initialize()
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
  mapResizeObserver?.disconnect()
  mapResizeObserver = undefined
  if (resizeFrame) cancelAnimationFrame(resizeFrame)
  resizeFrame = 0
  try {
    heatmap?.setMap(null)
  } catch {
    // 地图销毁时高德会同时清理热力图层。
  }
  heatmap = undefined
  map?.destroy()
  map = undefined
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    aria-labelledby="user-heatmap-title"
    class="user-map"
  >
    <header class="user-map-header">
      <div>
        <p class="user-map-eyebrow">
          Gathering
        </p>
        <h2 id="user-heatmap-title">
          聚集地热力图
        </h2>
        <p class="user-map-description">
          颜色越亮表示该区域公开位置的用户越多,服务端先按约 {{ gridMeters.toLocaleString('zh-CN') }} 米网格聚合
        </p>
      </div>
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
        {{ loading ? '刷新中…' : '刷新热力图' }}
      </button>
    </header>

    <div class="user-map-stage">
      <div class="user-map-toolbar">
        <div class="user-map-summary">
          <span>
            <Users :size="15" />
            公开位置用户
            <strong>{{ publicUserCount.toLocaleString('zh-CN') }}</strong>
          </span>
          <span>
            <Flame :size="15" />
            匿名热力网格
            <strong>{{ heatCellCount.toLocaleString('zh-CN') }}</strong>
          </span>
          <span
            v-if="cityLoading"
            class="user-map-city"
          >
            <LocateFixed :size="15" />
            正在识别所在城市…
          </span>
          <span
            v-else-if="cityName"
            class="user-map-city"
          >
            <LocateFixed :size="15" />
            当前城市
            <strong>{{ cityName }}</strong>
            <small>{{ citySource }}</small>
          </span>
          <span
            v-else-if="cityError"
            class="user-map-city-muted"
          >
            {{ cityError }}
          </span>
          <span v-if="result?.truncated">
            当前显示前 2,000 个网格
          </span>
        </div>
        <div
          class="user-map-legend"
          aria-label="人数从少到多"
        >
          <span>少</span>
          <span
            class="user-map-legend-bar"
            aria-hidden="true"
          />
          <span>多</span>
        </div>
      </div>

      <div class="user-map-canvas-wrap">
        <div
          ref="container"
          class="user-map-canvas"
          role="application"
          aria-label="高德热力图，显示匿名网格内的公开位置用户密度"
        />
        <div
          v-if="mapLoading && !ready"
          class="user-map-overlay"
        >
          正在加载高德地图…
        </div>
        <div
          v-else-if="error"
          class="user-map-overlay user-map-overlay--error"
        >
          <p>{{ error }}</p>
          <button
            type="button"
            @click="retry"
          >
            重新加载
          </button>
        </div>
      </div>
    </div>

    <p class="user-map-note">
      热力图不显示单个用户点位，也不传输真实经纬度。仅统计已开启“在聚集地地图显示我的位置”的正常账户。
    </p>
  </section>
</template>

<style scoped>
.user-map {
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 0.75rem;
}

.user-map-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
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
  font-size: clamp(1.75rem, 2.6vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.user-map-description {
  max-width: 46rem;
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.94rem;
  line-height: 1.65;
}

.user-map-refresh {
  display: inline-flex;
  min-height: 40px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-line-sky);
  border-radius: 10px;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.user-map-refresh:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
}

.user-map-refresh:focus-visible,
.user-map-overlay button:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.user-map-refresh:disabled {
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
  min-height: max(420px, 60dvh);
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
  gap: 0.65rem 1rem;
  padding: 0.7rem 0.9rem;
  border-bottom: 1px solid var(--nn-line);
}

.user-map-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem 1rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.user-map-summary > span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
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

.user-map-legend {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--nn-text-muted);
  font-size: 12px;
}

.user-map-legend-bar {
  width: 9.5rem;
  height: 8px;
  background: linear-gradient(90deg, #1f8fbf, #5bcefa, #f7fbff, #f5a9b8, #c9788a);
  border-radius: 999px;
}

.user-map-canvas-wrap {
  position: relative;
  flex: 1;
  min-height: max(320px, 52dvh);
}

.user-map-canvas {
  position: absolute;
  inset: 0;
}

.user-map-overlay {
  display: grid;
  position: absolute;
  inset: 0;
  padding: 1rem;
  color: var(--nn-on-media);
  background: var(--nn-media);
  font-size: 0.86rem;
  place-items: center;
}

.user-map-overlay--error {
  align-content: center;
  justify-items: center;
  gap: 0.8rem;
  text-align: center;
}

.user-map-overlay p {
  margin: 0;
}

.user-map-overlay button {
  min-height: 36px;
  padding: 0 0.85rem;
  color: var(--nn-on-media);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 1px solid rgb(247 251 255 / 36%);
  border-radius: 10px;
}

.user-map-note {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.55;
}

@keyframes user-map-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .user-map-header {
    align-items: flex-start;
  }

  .user-map-header > div {
    flex: 1 1 12rem;
    min-width: 0;
  }

  .user-map-refresh {
    margin-left: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinning,
  .user-map-refresh {
    animation: none;
    transition: none;
  }
}
</style>
