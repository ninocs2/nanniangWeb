<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<!-- eslint-disable @typescript-eslint/no-explicit-any -->
<script setup lang="ts">
import { Flame, Globe, LocateFixed, RefreshCw, Users } from 'lucide-vue-next'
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
const cityFocused = ref(false)

let map: any
let heatmap: any
let amapPromise: Promise<any> | null = null
let heatController: AbortController | undefined
let mapResizeObserver: ResizeObserver | undefined
let resizeFrame = 0
let disposed = false
let cityRequestId = 0
let stageWidth = 0
let stageHeight = 0

const heatCellCount = computed(() => result.value?.points.length ?? 0)
const publicUserCount = computed(() => result.value?.totalUsers ?? 0)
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
const descriptionText = computed(() => {
  const base = '颜色越亮表示该区域公开位置的用户越多'
  return gridMeters.value > 0
    ? `${base}，服务端先按约 ${gridMeters.value.toLocaleString('zh-CN')} 米网格聚合`
    : base
})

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

function stageSize() {
  const element = container.value
  if (!element) return null
  return { width: element.clientWidth, height: element.clientHeight }
}

function applyHeatDataset() {
  if (disposed || !heatmap) return
  heatmap.show?.()
  heatmap.setDataSet(heatDataset.value)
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
        cityError.value = '没能识别所在城市，先看全国热力图'
      }
      return
    }
    cityName.value = focus.name
    citySource.value = source
    cityError.value = ''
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

function destroyMap() {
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
      zoomEnable: true,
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
    /* 访问页面时自动请求一次定位，把地图移到用户所在城市；
       拒绝、超时或识别失败时再退回按数据取景。 */
    void locateCity().finally(() => {
      if (!disposed && !cityFocused.value) fitToData()
    })
  } catch {
    destroyMap()
    if (!disposed) error.value = '高德地图加载失败，请检查 Key、安全密钥和域名白名单'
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
          聚集地热力图
        </h2>
        <p class="user-map-description">
          {{ descriptionText }}
        </p>
      </div>
      <div class="user-map-actions">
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
          {{ cityLoading ? '定位中…' : (cityFocused ? '显示全国' : '定位到我的城市') }}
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
          <span class="user-map-refresh-label">{{ loading ? '刷新中…' : '刷新热力图' }}</span>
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
            <span class="user-map-label-long">公开位置用户</span>
            <span class="user-map-label-short">用户</span>
            <strong>{{ publicUserCount.toLocaleString('zh-CN') }}</strong>
          </span>
          <span>
            <Flame :size="15" />
            <span class="user-map-label-long">匿名热力网格</span>
            <span class="user-map-label-short">网格</span>
            <strong>{{ heatCellCount.toLocaleString('zh-CN') }}</strong>
          </span>
          <span
            v-if="cityName"
            class="user-map-city"
          >
            <LocateFixed :size="15" />
            <span class="user-map-label-long">{{ cityFocused ? '已定位' : '当前城市' }}</span>
            <strong>{{ cityName }}</strong>
            <small>{{ citySource }}</small>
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
            网格较多，仅显示前 {{ heatCellCount.toLocaleString('zh-CN') }} 个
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
          class="user-map-overlay user-map-overlay--loading"
          role="status"
          aria-live="polite"
        >
          <span
            class="nn-skeleton user-map-skeleton"
            aria-hidden="true"
          />
          <p>正在加载高德地图…</p>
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
            重新加载
          </button>
        </div>
        <div
          v-else-if="showHeatLoading"
          class="user-map-overlay"
          role="status"
          aria-live="polite"
        >
          正在加载热力图…
        </div>
        <div
          v-else-if="showEmpty"
          class="user-map-overlay user-map-overlay--empty"
          role="status"
        >
          <Flame :size="26" />
          <p>还没有人公开位置</p>
          <small>在设置里打开「在聚集地地图显示我的位置」，你的位置会以匿名网格计入热力图。</small>
        </div>
      </div>
    </div>

    <p class="user-map-note">
      进入页面时会请求一次定位，只用于把地图移到你所在的城市；热力图不显示单个用户点位，也不传输真实经纬度。仅统计已开启“在聚集地地图显示我的位置”的正常账户。
    </p>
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
  flex-wrap: wrap;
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
  flex-wrap: wrap;
  gap: 0.5rem;
}

.user-map-action,
.user-map-refresh {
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

.user-map-action:hover:not(:disabled),
.user-map-refresh:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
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
.user-map-overlay button:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.user-map-action:disabled,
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

.user-map-note {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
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
    width: 100%;
  }

  /* 两个按钮等分一行，点击区放大到 42px；窄屏也保留文字，不缩成图标。 */
  .user-map-action,
  .user-map-refresh {
    min-height: 42px;
    flex: 1 1 0;
    padding: 0 0.6rem;
    font-size: 0.76rem;
  }

  .user-map-stage {
    min-height: 240px;
  }

  /* 工具栏固定一行：摘要可横向滚动，图例始终留在右侧，省下一行高度。 */
  .user-map-toolbar {
    flex-wrap: nowrap;
    gap: 0.4rem 0.6rem;
    padding: 0.45rem 0.7rem;
  }

  .user-map-summary {
    flex-wrap: nowrap;
    gap: 0.35rem 0.7rem;
    overflow-x: auto;
    font-size: 0.72rem;
    scrollbar-width: none;
    -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent);
    mask-image: linear-gradient(90deg, #000 88%, transparent);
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
    font-size: 11px;
  }

  .user-map-legend-bar {
    width: 5.5rem;
    height: 7px;
  }

  .user-map-canvas-wrap {
    min-height: 200px;
  }

  .user-map-note {
    font-size: 0.7rem;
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
  .user-map-note,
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
  .user-map-description,
  .user-map-note {
    display: none;
  }

  .user-map-header h2 {
    font-size: 1.05rem;
  }

  .user-map-actions {
    width: auto;
  }

  .user-map-action,
  .user-map-refresh {
    min-height: 36px;
    flex: 0 0 auto;
    padding: 0 0.6rem;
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
  .user-map-refresh {
    animation: none;
    transition: none;
  }
}
</style>
