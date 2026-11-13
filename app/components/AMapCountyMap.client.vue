<script setup lang="ts">
import { fetchRegionStatistics, type RegionCount } from '~/api/users'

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

type GeoLevel = 'province' | 'city' | 'county'
type Ring = number[][]
type MapFeature = {
  properties: { name?: string, gb?: string }
  geometry:
    | { type: 'MultiPolygon', coordinates: number[][][][] }
    | { type: 'MultiLineString', coordinates: number[][][] }
}
type Scope = { name: string, adcode: string, level: 'province' | 'city' }

const GEO_URLS: Record<GeoLevel, string> = {
  province: '/map/中国_省_gcj.json',
  city: '/map/中国_市_gcj.json',
  county: '/map/County_gcj.json'
}

const { $api } = useNuxtApp()
const colorMode = useColorMode()

const container = ref<HTMLDivElement>()
const loading = ref(false)
const ready = ref(false)
const fatalError = ref('')
const selected = ref('')
const statsLoading = ref(false)
const statsError = ref('')
const counts = shallowRef(new Map<string, RegionCount>())
const crumbs = ref<Scope[]>([])
const currentLabel = ref('全国')
const currentLevel = ref<GeoLevel>('province')
const userRegion = ref<{ province: string, city: string, adcode: string } | null>(null)
const locating = ref(false)
const locateFailed = ref(false)
const viewMode = ref<'heatmap' | 'region'>('heatmap')
const heatLoading = ref(false)

const legend = [
  { text: '暂无数据', color: '#e2e8f0' },
  { text: '<10人', color: '#dbeafe' },
  { text: '10–99人', color: '#93c5fd' },
  { text: '100–999人', color: '#60a5fa' },
  { text: '1,000–9,999人', color: '#3b82f6' },
  { text: '≥10,000人', color: '#1d4ed8' }
]

let map: any
let amapPromise: Promise<any> | null = null
let statsController: AbortController | undefined
let disposed = false
let requestId = 0
let started = false
let overlays: any[] = []
let regionPolygons = new Map<string, any[]>()
let geoCache = new Map<GeoLevel, MapFeature[]>()
let currentFeatures: MapFeature[] = []
let heatmap: any
let heatFeatures: MapFeature[] | null = null

function isDark() {
  return colorMode.value === 'dark'
}

function adcodeOf(feature: MapFeature) {
  return (feature.properties?.gb ?? '').replace(/^156/, '')
}

function countText(adcode: string) {
  if (statsLoading.value) return '人数加载中'
  if (statsError.value) return '人数暂不可用'
  const count = counts.value.get(adcode)
  if (!count) return '暂无数据'
  if (count.belowThreshold) return '<10人'
  return count.amount === null ? '暂无数据' : `${count.amount.toLocaleString('zh-CN')}人`
}

function colorFor(adcode: string) {
  const count = counts.value.get(adcode)
  if (!count) return '#e2e8f0'
  if (count.belowThreshold) return '#dbeafe'
  const amount = count.amount
  if (amount == null) return '#e2e8f0'
  if (amount < 100) return '#93c5fd'
  if (amount < 1000) return '#60a5fa'
  if (amount < 10000) return '#3b82f6'
  return '#1d4ed8'
}

const HEAT_GRADIENT = {
  0.3: 'rgba(96, 165, 250, 0.35)',
  0.5: 'rgb(59, 130, 246)',
  0.7: 'rgb(124, 58, 237)',
  0.9: 'rgb(249, 115, 22)',
  1: 'rgb(239, 68, 68)'
}

function fillOpacity() {
  return viewMode.value === 'heatmap' ? 0.06 : 0.5
}

function hoverOpacity() {
  return viewMode.value === 'heatmap' ? 0.3 : 0.8
}

function ringArea(ring: number[][]) {
  let area = 0
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const a = ring[previous]
    const b = ring[index]
    if (!a || !b) continue
    area += a[0]! * b[1]! - b[0]! * a[1]!
  }
  return area / 2
}

function featureCenter(feature: MapFeature): [number, number] | null {
  if (feature.geometry.type !== 'MultiPolygon') return null
  let bestRing: number[][] | null = null
  let bestArea = 0
  for (const polygon of feature.geometry.coordinates) {
    const ring = polygon[0]
    if (!ring || ring.length < 3) continue
    const area = Math.abs(ringArea(ring))
    if (area > bestArea) {
      bestArea = area
      bestRing = ring
    }
  }
  if (!bestRing) return null
  let twiceArea = 0
  let centerX = 0
  let centerY = 0
  for (let index = 0, previous = bestRing.length - 1; index < bestRing.length; previous = index++) {
    const a = bestRing[previous]
    const b = bestRing[index]
    if (!a || !b) continue
    const factor = a[0]! * b[1]! - b[0]! * a[1]!
    twiceArea += factor
    centerX += (a[0]! + b[0]!) * factor
    centerY += (a[1]! + b[1]!) * factor
  }
  if (Math.abs(twiceArea) > 1e-12) {
    return [centerX / (3 * twiceArea), centerY / (3 * twiceArea)]
  }
  let west = Infinity
  let east = -Infinity
  let south = Infinity
  let north = -Infinity
  for (const [lng, lat] of bestRing) {
    if (lng === undefined || lat === undefined) continue
    west = Math.min(west, lng)
    east = Math.max(east, lng)
    south = Math.min(south, lat)
    north = Math.max(north, lat)
  }
  return Number.isFinite(west) ? [(west + east) / 2, (south + north) / 2] : null
}

function heatPoints() {
  const points: Array<{ lng: number, lat: number, count: number }> = []
  for (const feature of heatFeatures ?? []) {
    const count = counts.value.get(adcodeOf(feature))
    if (!count) continue
    const value = count.amount ?? (count.belowThreshold ? 5 : 0)
    if (!value || value <= 0) continue
    const center = featureCenter(feature)
    if (!center) continue
    points.push({ lng: center[0], lat: center[1], count: value })
  }
  return points
}

function heatRadius() {
  return 12
}

async function loadHeatFeatures() {
  if (heatFeatures) return heatFeatures
  const features = await loadGeo('county')
  heatFeatures = features
  return features
}

async function prepareHeatData() {
  if (viewMode.value !== 'heatmap') return
  if (heatFeatures) {
    updateHeatmap()
    return
  }
  heatLoading.value = true
  try {
    await loadHeatFeatures()
    if (!disposed) updateHeatmap()
  } catch {
    // 热力数据加载失败时保留行政区底图，页面统计区域会给出错误提示。
  } finally {
    if (!disposed) heatLoading.value = false
  }
}

function updateHeatmap() {
  if (!heatmap) return
  try {
    if (viewMode.value !== 'heatmap') {
      heatmap.setDataSet({ data: [], max: 10 })
      return
    }
    const data = heatPoints()
    const counts = data.map(point => point.count).sort((a, b) => a - b)
    const percentile = counts[Math.min(counts.length - 1, Math.floor(counts.length * 0.95))] ?? 10
    const max = Math.max(10, percentile)
    heatmap.setDataSet({ data, max })
  } catch {
    // 热力图异常不能影响行政区图层渲染。
  }
}

function createHeatmap() {
  if (heatmap || !map) return
  window.AMap.plugin(['AMap.HeatMap'], () => {
    if (disposed || !map) return
    heatmap = new window.AMap.HeatMap(map, {
      radius: heatRadius(),
      opacity: [0, 0.85],
      gradient: HEAT_GRADIENT
    })
    updateHeatmap()
    void prepareHeatData()
  })
}

function ensureHeatmap() {
  if (heatmap || !map) return
  let created = false
  const create = () => {
    if (created) return
    created = true
    createHeatmap()
  }
  map.on('complete', create)
  setTimeout(create, 1000)
}

function setMode(mode: 'heatmap' | 'region') {
  if (viewMode.value === mode) return
  viewMode.value = mode
  if (mode === 'heatmap') {
    ensureHeatmap()
    updateHeatmap()
    void prepareHeatData()
  }
  for (const [adcode, polygons] of regionPolygons) {
    for (const polygon of polygons) polygon.setOptions({ fillColor: colorFor(adcode), fillOpacity: fillOpacity() })
  }
  if (mode === 'region') {
    updateHeatmap()
    highlightUserRegion()
  }
}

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

async function loadGeo(level: GeoLevel): Promise<MapFeature[]> {
  const cached = geoCache.get(level)
  if (cached) return cached
  const data = await $fetch<{ type: string, features: MapFeature[] }>(GEO_URLS[level], {
    timeout: 30000,
    retry: 0
  })
  if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new Error('INVALID_GEOJSON')
  }
  geoCache.set(level, data.features)
  return data.features
}

function applyRegion(province: unknown, city: unknown, adcode: unknown) {
  const code = String(adcode ?? '').replace(/^156/, '')
  if (!/^\d{6}$/.test(code)) return false
  userRegion.value = {
    province: typeof province === 'string' ? province : '',
    city: typeof city === 'string' ? city : '',
    adcode: code
  }
  return true
}

function locateByGeolocation(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!window.AMap?.Geolocation) {
      window.AMap?.plugin?.(['AMap.Geolocation'], () => resolve(geolocate()))
      return
    }
    resolve(geolocate())
  })

  function geolocate(): Promise<boolean> {
    return new Promise((done) => {
      try {
        const geolocation = new window.AMap.Geolocation({
          enableHighAccuracy: false,
          timeout: 6000,
          needAddress: true,
          extensions: 'base',
          GeoLocationFirst: false,
          showButton: false,
          showMarker: false,
          showCircle: false,
          panToLocation: false,
          zoomToAccuracy: false
        })
        geolocation.getCurrentPosition((status: string, result: any) => {
          if (status !== 'complete') {
            done(false)
            return
          }
          const component = result?.addressComponent ?? {}
          done(applyRegion(component.province, component.city, component.adcode))
        })
      } catch {
        done(false)
      }
    })
  }
}

function locateByCitySearch(): Promise<boolean> {
  return new Promise((resolve) => {
    window.AMap.plugin(['AMap.CitySearch'], () => {
      try {
        const search = new window.AMap.CitySearch()
        search.getLocalCity((status: string, result: any) => {
          if (status !== 'complete') {
            resolve(false)
            return
          }
          resolve(applyRegion(result?.province, result?.city, result?.adcode))
        })
      } catch {
        resolve(false)
      }
    })
  })
}

function locateByBrowser(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(false)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        window.AMap.plugin(['AMap.Geocoder'], () => {
          try {
            const geocoder = new window.AMap.Geocoder({ radius: 1000, extensions: 'base' })
            geocoder.getAddress(
              [position.coords.longitude, position.coords.latitude],
              (status: string, result: any) => {
                if (status !== 'complete') {
                  resolve(false)
                  return
                }
                const component = result?.regeocode?.addressComponent ?? {}
                resolve(applyRegion(component.province, component.city, component.adcode))
              }
            )
          } catch {
            resolve(false)
          }
        })
      },
      () => resolve(false),
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 600000 }
    )
  })
}

async function locateUser() {
  if (await locateByGeolocation()) return true
  if (await locateByCitySearch()) return true
  return locateByBrowser()
}

function highlightUserRegion() {
  const region = userRegion.value
  if (!region || !map) return
  let polygons = regionPolygons.get(region.adcode)
  if (!polygons) {
    for (const [adcode, list] of regionPolygons) {
      if (adcode.slice(0, 4) === region.adcode.slice(0, 4)) {
        polygons = list
        break
      }
    }
  }
  if (!polygons?.length) return
  for (const polygon of polygons) {
    polygon.setOptions({
      strokeColor: '#f97316',
      strokeWeight: 3,
      fillOpacity: viewMode.value === 'heatmap' ? 0.18 : 0.72
    })
  }
  map.setFitView(polygons, false, [60, 60, 60, 60], 8)
  selected.value = `你的地区：${[region.province, region.city].filter(Boolean).join(' ')} · ${region.adcode}`
}

async function focusUserRegion() {
  const region = userRegion.value
  if (!region || disposed) return
  const provinces = await loadGeo('province').catch(() => [])
  const prefix = region.adcode.slice(0, 2)
  const provinceFeature = provinces.find(feature =>
    feature.geometry.type === 'MultiPolygon' && adcodeOf(feature).slice(0, 2) === prefix
  )
  if (!provinceFeature) return
  const scope: Scope = {
    name: provinceFeature.properties?.name ?? region.province,
    adcode: adcodeOf(provinceFeature),
    level: 'province'
  }
  crumbs.value = [scope]
  await loadScope(scope)
  highlightUserRegion()
}

async function detectUserRegion() {
  if (locating.value || disposed || !props.amapKey) return
  locating.value = true
  locateFailed.value = false
  try {
    const found = await Promise.race([
      locateUser(),
      new Promise<boolean>(resolve => setTimeout(() => resolve(false), 15000))
    ])
    if (!found || disposed) {
      if (!disposed) locateFailed.value = true
      return
    }
    await focusUserRegion()
  } finally {
    if (!disposed) locating.value = false
  }
}

function filterFeatures(features: MapFeature[], scope: Scope | null) {
  if (!scope) return features
  const prefix = scope.level === 'province'
    ? scope.adcode.slice(0, 2)
    : scope.adcode.slice(0, 4)
  return features.filter(feature => {
    if (feature.geometry.type !== 'MultiPolygon') return false
    return adcodeOf(feature).startsWith(prefix)
  })
}

function clearOverlays() {
  if (map && overlays.length) map.remove(overlays)
  overlays = []
  regionPolygons = new Map()
}

function updatePolygonColors() {
  for (const [adcode, polygons] of regionPolygons) {
    const fillColor = colorFor(adcode)
    for (const polygon of polygons) polygon.setOptions({ fillColor, fillOpacity: fillOpacity() })
  }
}

function renderFeatures(features: MapFeature[]) {
  clearOverlays()
  currentFeatures = features
  const AMap = window.AMap
  const added: any[] = []
  for (const feature of features) {
    if (feature.geometry.type === 'MultiLineString') {
      for (const line of feature.geometry.coordinates) {
        if (!line?.length) continue
        added.push(new AMap.Polyline({
          path: line.map(([lng, lat]) => [lng, lat]),
          strokeColor: '#64748b',
          strokeWeight: 1,
          strokeOpacity: 0.7,
          zIndex: 2
        }))
      }
      continue
    }
    const adcode = adcodeOf(feature)
    const name = feature.properties?.name ?? adcode
    const polygons: any[] = []
    for (const polygon of feature.geometry.coordinates) {
      const ring: Ring | undefined = polygon[0]
      if (!ring || ring.length < 3) continue
      const shape = new AMap.Polygon({
        path: ring.map(([lng, lat]) => [lng, lat]),
        strokeColor: '#475569',
        strokeWeight: 1,
        strokeOpacity: 0.9,
        fillColor: colorFor(adcode),
          fillOpacity: fillOpacity(),
        cursor: 'pointer'
      })
      shape.on('mouseover', () => {
          for (const item of polygons) item.setOptions({ fillOpacity: hoverOpacity(), strokeWeight: 2 })
        selected.value = `${name} · ${countText(adcode)} · ${adcode}`
      })
      shape.on('mouseout', () => {
          for (const item of polygons) item.setOptions({ fillOpacity: fillOpacity(), strokeWeight: 1 })
      })
      shape.on('click', () => { void drillDown(adcode, name) })
      polygons.push(shape)
      added.push(shape)
    }
    if (polygons.length) regionPolygons.set(adcode, polygons)
  }
  if (added.length) map.add(added)
  overlays = added
  updateHeatmap()
}

function fitOverlays() {
  if (!map || !overlays.length) return
  map.setFitView(overlays, false, [40, 40, 40, 40], 10)
}

async function loadScope(scope: Scope | null) {
  if (disposed) return
  const id = ++requestId
  loading.value = true
  fatalError.value = ''
  selected.value = ''
  try {
    const level: GeoLevel = !scope ? 'province' : scope.level === 'province' ? 'city' : 'county'
    const all = await loadGeo(level)
    if (disposed || id !== requestId) return
    const features = filterFeatures(all, scope)
    if (!features.length) throw new Error('EMPTY_REGION')
    currentLevel.value = level
    renderFeatures(features)
    currentLabel.value = scope?.name ?? '全国'
    ready.value = true
    fitOverlays()
  } catch {
    if (!disposed && id === requestId) fatalError.value = '行政区数据加载失败，请重试'
  } finally {
    if (id === requestId) loading.value = false
  }
}

async function drillDown(adcode: string, name: string) {
  selected.value = `${name} · ${countText(adcode)} · ${adcode}`
  if (!adcode) return
  if (viewMode.value === 'heatmap') setMode('region')
  if (currentLevel.value === 'province') {
    const scope: Scope = { name, adcode, level: 'province' }
    crumbs.value = [...crumbs.value, scope]
    await loadScope(scope)
  } else if (currentLevel.value === 'city') {
    const scope: Scope = { name, adcode, level: 'city' }
    crumbs.value = [...crumbs.value, scope]
    await loadScope(scope)
  }
}

async function goTo(index: number) {
  if (index < 0) {
    crumbs.value = []
    await loadScope(null)
    return
  }
  const target = crumbs.value[index]
  if (!target) return
  crumbs.value = crumbs.value.slice(0, index + 1)
  await loadScope(target)
}

async function loadStatistics() {
  if (statsLoading.value || disposed) return
  statsLoading.value = true
  statsError.value = ''
  statsController?.abort()
  statsController = new AbortController()
  updatePolygonColors()
  try {
    const rows = await fetchRegionStatistics($api, statsController.signal)
    if (disposed) return
    counts.value = new Map(rows.map(row => [row.adcode, row]))
  } catch {
    if (!disposed) statsError.value = '地区人数加载失败，请重试'
  } finally {
    if (!disposed) {
      statsLoading.value = false
      updatePolygonColors()
      updateHeatmap()
    }
  }
}

async function initialize() {
  if (!container.value) return
  if (!props.amapKey) {
    fatalError.value = '未配置高德地图 Key，请在系统配置中设置 amap_key'
    return
  }
  fatalError.value = ''
  try {
    loading.value = true
    const AMap = await loadAMap()
    if (disposed || !container.value) return
    map = new AMap.Map(container.value, {
      zoom: 4,
      center: [104.2, 36],
      viewMode: '2D',
      mapStyle: isDark() ? 'amap://styles/dark' : 'amap://styles/normal',
      resizeEnable: true
    })
    ensureHeatmap()
    void loadStatistics()
    await loadScope(null)
    void detectUserRegion()
  } catch (error) {
    if (disposed) return
    fatalError.value = (error as Error)?.message === 'NO_KEY'
      ? '未配置高德地图 Key，请在系统配置中设置 amap_key'
      : '高德地图加载失败，请检查 Key、安全密钥和域名白名单'
  } finally {
    loading.value = false
  }
}

function resetView() {
  crumbs.value = []
  void loadScope(null)
}

function retry() {
  if (map) {
    resetView()
    return
  }
  void initialize()
}

async function start() {
  if (started || disposed) return
  if (!container.value) {
    await nextTick()
    if (!container.value) return
  }
  started = true
  await initialize()
}

watch(() => colorMode.value, (value) => {
  map?.setMapStyle(value === 'dark' ? 'amap://styles/dark' : 'amap://styles/normal')
})

watch(container, (element) => { if (element) void start() }, { flush: 'post' })

onMounted(() => { void start() })

onBeforeUnmount(() => {
  disposed = true
  requestId++
  statsController?.abort()
  clearOverlays()
  map?.destroy()
  map = undefined
})
</script>

<template>
  <section
    aria-labelledby="amap-title"
    class="px-4 py-12 sm:px-6"
  >
    <div class="mx-auto max-w-[1600px] overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <div class="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2
            id="amap-title"
            class="text-xl font-semibold"
          >
            用户人数分布 · {{ currentLabel }}
          </h2>
          <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
            点击省份或城市逐级查看，悬停可查看名称、人数与行政区编码；不足 10 人隐藏具体数值。
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="inline-flex rounded-lg border border-gray-200 bg-gray-100 p-0.5 dark:border-gray-700 dark:bg-gray-800">
            <UButton
              label="热力图"
              size="sm"
              :variant="viewMode === 'heatmap' ? 'solid' : 'ghost'"
              :color="viewMode === 'heatmap' ? 'primary' : 'neutral'"
              @click="setMode('heatmap')"
            />
            <UButton
              label="行政区"
              size="sm"
              :variant="viewMode === 'region' ? 'solid' : 'ghost'"
              :color="viewMode === 'region' ? 'primary' : 'neutral'"
              @click="setMode('region')"
            />
          </div>
          <UButton
            label="返回全国"
            icon="i-lucide-maximize"
            variant="soft"
            :disabled="!ready"
            @click="resetView"
          />
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 px-5 pb-3 text-sm text-gray-600 dark:text-gray-300">
        <button
          type="button"
          class="rounded px-1.5 py-0.5 hover:bg-gray-100 hover:text-primary dark:hover:bg-gray-800"
          @click="goTo(-1)"
        >
          全国
        </button>
        <template
          v-for="(crumb, index) in crumbs"
          :key="crumb.adcode"
        >
          <span class="text-gray-400">/</span>
          <button
            type="button"
            class="rounded px-1.5 py-0.5 hover:bg-gray-100 hover:text-primary dark:hover:bg-gray-800"
            @click="goTo(index)"
          >
            {{ crumb.name }}
          </button>
        </template>
      </div>
      <div
        v-if="userRegion"
        class="flex flex-wrap items-center gap-2 px-5 pb-3 text-sm text-gray-600 dark:text-gray-300"
      >
        <span class="font-medium text-primary">你的地区：</span>
        <span>{{ userRegion.province }} {{ userRegion.city }}</span>
        <span class="text-xs text-gray-400">（自动识别）</span>
      </div>
      <div
        v-else-if="locating"
        class="px-5 pb-3 text-sm text-gray-400 dark:text-gray-500"
      >
        正在识别当前地区…
      </div>
      <div
        v-else-if="locateFailed"
        class="px-5 pb-3 text-sm text-gray-400 dark:text-gray-500"
      >
        未能自动识别当前地区，可点击省份手动查看
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-2 px-5 pb-3 text-xs text-gray-600 dark:text-gray-300">
        <template v-if="viewMode === 'heatmap'">
          <span class="inline-flex items-center gap-2">
            低
            <span
              class="h-2 w-44 rounded-full"
              style="background: linear-gradient(90deg, rgba(96,165,250,0.25), #3b82f6, #7c3aed, #f97316, #ef4444)"
              aria-hidden="true"
            />
            高
          </span>
          <span class="text-gray-400">按全国区县人数质心加权，颜色越亮人数越多</span>
          <span v-if="heatLoading" class="text-gray-400">正在加载全国区县热力数据…</span>
        </template>
        <template v-else>
          <span
            v-for="item in legend"
            :key="item.text"
            class="inline-flex items-center gap-1.5"
          >
            <span
              class="size-3 rounded-sm"
              :style="{ backgroundColor: item.color }"
              aria-hidden="true"
            />
            {{ item.text }}
          </span>
        </template>
      </div>
      <div
        v-if="statsLoading || statsError"
        class="flex items-center gap-3 px-5 pb-3"
      >
        <p
          role="status"
          class="text-sm text-gray-500 dark:text-gray-400"
        >
          {{ statsError || '正在加载地区人数…' }}
        </p>
        <UButton
          v-if="statsError"
          label="重试人数"
          variant="soft"
          @click="loadStatistics"
        />
      </div>
      <div class="relative">
        <div
          ref="container"
          role="application"
          aria-label="高德地图，可点击省份和城市查看人数分布"
          class="h-[clamp(420px,70dvh,820px)] w-full"
        />
        <div
          v-if="(!ready || loading) && !fatalError"
          class="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-gray-500 dark:bg-gray-900/70 dark:text-gray-400"
        >
          正在加载高德地图…
        </div>
        <div
          v-if="fatalError && !loading"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/80 px-6 text-center text-sm text-gray-500 dark:bg-gray-900/80 dark:text-gray-400"
        >
          <p role="alert">
            {{ fatalError }}
          </p>
          <UButton
            label="重新加载"
            variant="soft"
            @click="retry"
          />
        </div>
      </div>
      <p class="min-h-12 px-5 py-3 text-sm text-gray-600 dark:text-gray-300">
        {{ selected || '点击省份或城市可逐级查看，悬停查看详细信息' }}
      </p>
    </div>
  </section>
</template>
