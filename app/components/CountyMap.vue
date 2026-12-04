<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { EChartsType } from 'echarts/core'
import { fetchRegionStatistics, type RegionCount } from '~/api/users'

const { $api } = useNuxtApp()

type MapFeature = {
  type: 'Feature'
  properties: { name: string, gb: string }
  geometry:
    | { type: 'MultiPolygon', coordinates: number[][][][] }
    | { type: 'MultiLineString', coordinates: number[][][] }
}

type Level = 'province' | 'city' | 'county'
const MAX_ZOOM = 80
const levels = {
  province: { label: '省级', url: '/map/中国_省.geojson' },
  city: { label: '市级', url: '/map/中国_市.geojson' },
  county: { label: '县级', url: '/map/County.geojson' }
}
const container = ref<HTMLDivElement>()
const loading = ref(false)
const ready = ref(false)
const error = ref('')
const selected = ref('')
const counts = shallowRef(new Map<string, RegionCount>())
const statsLoading = ref(false)
const statsReady = ref(false)
const statsError = ref('')
const legend = [
  { text: '暂无数据', color: '#17243d' },
  { text: '<10人', color: '#1f8fbf' },
  { text: '10–99人', color: '#5bcefa' },
  { text: '100–999人', color: '#f7fbff' },
  { text: '1,000–9,999人', color: '#f5a9b8' },
  { text: '≥10,000人', color: '#c9788a' }
]
const currentLevel = ref<Level>('province')
const targetLevel = ref<Level>('province')
const cache = new Map<Level, {
  names: Map<string, string>
  lines: { coords: number[][] }[]
}>()
let chart: EChartsType | undefined
let observer: IntersectionObserver | undefined
let resizeObserver: ResizeObserver | undefined
let controller: AbortController | undefined
let statsController: AbortController | undefined
let disposed = false
let requestId = 0
let roamTimer: ReturnType<typeof setTimeout> | undefined
let bounds: number[][] | undefined

function countText(code: string) {
  if (statsLoading.value) return '人数加载中'
  if (statsError.value) return '人数暂不可用'
  const count = counts.value.get(code.replace(/^156/, ''))
  if (!count) return '暂无数据'
  if (count.belowThreshold) return '<10人'
  return count.amount === null ? '暂无数据' : `${count.amount.toLocaleString('zh-CN')}人`
}

function regionOptions(level: Level) {
  return [...(cache.get(level)?.names ?? [])].map(([code, name]) => {
    const count = counts.value.get(code.replace(/^156/, ''))
    const amount = count?.amount
    const color = count?.belowThreshold
      ? '#1f8fbf'
      : amount == null
        ? '#17243d'
        : amount < 100
          ? '#5bcefa'
          : amount < 1000
            ? '#f7fbff'
            : amount < 10000 ? '#f5a9b8' : '#c9788a'
    const text = `${name}\n${countText(code)}`
    return {
      name: code,
      itemStyle: { areaColor: color },
      label: { formatter: text },
      emphasis: { label: { formatter: text } }
    }
  })
}

function refreshCountLabels() {
  if (!chart || !ready.value) return
  chart.setOption({ geo: { regions: regionOptions(currentLevel.value) } })
  selected.value = ''
}

async function loadStatistics() {
  if (statsLoading.value || disposed) return
  statsLoading.value = true
  statsError.value = ''
  statsController = new AbortController()
  refreshCountLabels()
  try {
    const rows = await fetchRegionStatistics($api, statsController.signal)
    if (disposed) return
    counts.value = new Map(rows.map(row => [row.adcode, row]))
    statsReady.value = true
  } catch {
    if (!disposed) statsError.value = '地区人数加载失败，请重试'
  } finally {
    if (!disposed) {
      statsLoading.value = false
      refreshCountLabels()
    }
  }
}

function viewState() {
  const geo = (chart?.getOption()?.geo as { zoom?: number, center?: number[] }[] | undefined)?.[0]
  return { zoom: geo?.zoom ?? 1, center: geo?.center ?? null }
}

function levelForZoom(zoom: number): Level {
  return zoom >= 10 ? 'county' : zoom >= 4 ? 'city' : 'province'
}

function onRoam() {
  clearTimeout(roamTimer)
  roamTimer = setTimeout(() => {
    const level = levelForZoom(viewState().zoom)
    if (level !== targetLevel.value || (!loading.value && level !== currentLevel.value && !error.value)) {
      void loadMap(level)
    }
  }, 180)
}

function resetView() {
  clearTimeout(roamTimer)
  chart?.setOption({ geo: { center: null, zoom: 1 } })
  selected.value = ''
  void loadMap('province')
}

async function loadMap(level: Level = targetLevel.value) {
  if (disposed || (loading.value && targetLevel.value === level)) return
  const id = ++requestId
  controller?.abort()
  controller = new AbortController()
  targetLevel.value = level
  loading.value = true
  error.value = ''
  try {
    const [echarts, { GeoComponent }, { LinesChart }, { CanvasRenderer }] = await Promise.all([
      import('echarts/core'),
      import('echarts/components'),
      import('echarts/charts'),
      import('echarts/renderers')
    ])
    if (disposed || id !== requestId || !container.value) return
    echarts.use([GeoComponent, LinesChart, CanvasRenderer])
    if (!cache.has(level)) {
      const data = await $fetch<{ type: string, features: MapFeature[] }>(levels[level].url, {
        signal: controller.signal,
        timeout: 30000,
        retry: 0
      })
      if (disposed || id !== requestId) return
      if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
        throw new Error('Invalid GeoJSON')
      }
      const regions = data.features.filter(feature => feature.geometry.type === 'MultiPolygon')
      if (!regions.length) throw new Error('No region boundaries')
      // 三级地图统一使用省级范围，避免数据边界差异导致切换时位置跳动。
      if (!bounds) {
        const points = regions.flatMap(feature => feature.geometry.type === 'MultiPolygon'
          ? feature.geometry.coordinates.flat(2)
          : [])
        let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity
        for (const point of points) {
          const [x, y] = point
          if (x === undefined || y === undefined) continue
          west = Math.min(west, x)
          east = Math.max(east, x)
          south = Math.min(south, y)
          north = Math.max(north, y)
        }
        bounds = [[west, north], [east, south]]
      }
      // 使用编码标识区域，避免同名市县合并。
      echarts.registerMap(`china-${level}`, {
        type: 'FeatureCollection',
        features: regions.map(feature => ({
          ...feature,
          properties: { ...feature.properties, name: feature.properties.gb }
        }))
      })
      cache.set(level, {
        names: new Map(regions.map(feature => [feature.properties.gb, feature.properties.name])),
        lines: data.features.flatMap(feature => feature.geometry.type === 'MultiLineString'
          ? feature.geometry.coordinates.map(coords => ({ coords }))
          : [])
      })
    }
    if (disposed || id !== requestId) return
    if (!chart) {
      chart = echarts.init(container.value, undefined, { renderer: 'canvas' })
      chart.on('georoam', onRoam)
      const selectRegion = (params: { name?: string }) => {
        const code = params.name || ''
        const name = cache.get(currentLevel.value)?.names.get(code)
        if (name) selected.value = `${name} · ${countText(code)} · ${code.replace(/^156/, '')}`
      }
      chart.on('mouseover', selectRegion)
      chart.on('click', selectRegion)
      resizeObserver = new ResizeObserver(() => chart?.resize())
      resizeObserver.observe(container.value)
    }
    const view = viewState()
    const regionName = (params: { name?: string }) => cache.get(level)?.names.get(params.name || '') || ''
    chart.setOption({
      animation: false,
      geo: {
        map: `china-${level}`,
        regions: regionOptions(level),
        boundingCoords: bounds,
        ...view,
        roam: true,
        scaleLimit: { min: 1, max: MAX_ZOOM },
        layoutCenter: ['50%', '50%'],
        layoutSize: '95%',
        label: {
          // 县级区域数量多，全部标签会显著拖慢缩放；悬停时仍会显示标签。
          show: level !== 'county',
          formatter: regionName,
          fontSize: level === 'province' ? 12 : 10,
          color: '#f7fbff',
          textBorderColor: '#070b18',
          textBorderWidth: 2
        },
        itemStyle: { areaColor: '#17243d', borderColor: '#8ea0b8', borderWidth: 0.4 },
        emphasis: {
          label: {
            show: true,
            formatter: regionName,
            fontSize: 14,
            fontWeight: 'bold',
            color: '#062033',
            textBorderColor: '#f7fbff',
            textBorderWidth: 3
          },
          itemStyle: { areaColor: '#f5a9b8' }
        }
      },
      series: [{
        type: 'lines',
        coordinateSystem: 'geo',
        polyline: true,
        silent: true,
        data: cache.get(level)?.lines ?? [],
        lineStyle: { color: '#8ea0b8', width: 1, opacity: 1 }
      }]
    }, { lazyUpdate: true })
    currentLevel.value = level
    selected.value = ''
    ready.value = true
  } catch {
    if (!disposed && id === requestId) error.value = `${levels[level].label}地图加载失败，请重试`
  } finally {
    if (id === requestId) loading.value = false
  }
}

onMounted(() => {
  if (!container.value) return
  observer = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) {
      observer?.disconnect()
      void loadStatistics()
      void loadMap()
    }
  }, { rootMargin: '200px' })
  observer.observe(container.value)
})

onBeforeUnmount(() => {
  disposed = true
  requestId++
  clearTimeout(roamTimer)
  controller?.abort()
  statsController?.abort()
  observer?.disconnect()
  resizeObserver?.disconnect()
  chart?.dispose()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    aria-labelledby="county-map-title"
    class="px-4 py-12 sm:px-6"
  >
    <div class="mx-auto max-w-[1600px] overflow-hidden rounded-2xl border border-(--nn-line) bg-(--nn-surface)">
      <div class="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2
            id="county-map-title"
            class="text-xl font-semibold"
          >
            用户人数分布 · {{ levels[currentLevel].label }}
          </h2>
          <p class="mt-1 text-sm text-(--nn-text-muted)">
            放大依次显示省、市、县；各级人数直接读取地区统计，不重复累加，不足 10 人隐藏具体数值。
          </p>
        </div>
        <UButton
          label="重置视图"
          icon="i-lucide-maximize"
          variant="soft"
          :disabled="!ready"
          @click="resetView"
        />
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-2 px-5 pb-3 text-xs text-(--nn-text-soft)">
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
      </div>
      <div
        v-if="statsLoading || statsError || (statsReady && !counts.size)"
        class="flex items-center gap-3 px-5 pb-3"
      >
        <p
          role="status"
          class="text-sm text-(--nn-text-muted)"
        >
          {{ statsError || (statsLoading ? '正在加载地区人数…' : '暂未提供地区人数数据') }}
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
          role="img"
          aria-label="可缩放切换省市县的全国行政区地图"
          class="h-[clamp(360px,65dvh,760px)] w-full"
        />
        <div
          v-if="!ready"
          class="absolute inset-0 flex flex-col items-center justify-center gap-3"
        >
          <p
            role="status"
            class="text-sm text-(--nn-text-muted)"
          >
            {{ error || (loading ? `正在加载${levels[targetLevel].label}地图…` : '地图即将加载') }}
          </p>
          <UButton
            v-if="error"
            label="重新加载地图"
            variant="soft"
            @click="loadMap()"
          />
        </div>
      </div>
      <div
        v-if="ready && (loading || error)"
        class="flex items-center gap-3 px-5 py-2"
      >
        <p
          role="status"
          class="text-sm text-(--nn-text-muted)"
        >
          {{ error || `正在加载${levels[targetLevel].label}地图，暂时保留当前地图…` }}
        </p>
        <UButton
          v-if="error"
          label="重试"
          variant="soft"
          @click="loadMap()"
        />
      </div>
      <p class="min-h-12 px-5 py-3 text-sm text-(--nn-text-soft)">
        {{ selected || '悬停或点击地区可查看名称、人数与行政区编码' }}
      </p>
    </div>
  </section>
</template>
