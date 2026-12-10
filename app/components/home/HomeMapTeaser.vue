<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ChevronRight, MapPin } from 'lucide-vue-next'
import type { UserMapHeatmap } from '@/api/users'
import type { HomeHeatmapStatus } from '@/types/home'

const props = defineProps<{
  heatmap: UserMapHeatmap | null
  status: HomeHeatmapStatus
}>()

interface HeatDot {
  key: string
  x: number
  y: number
  size: number
}

const MAX_DOTS = 42
const countFormatter = new Intl.NumberFormat('zh-CN')

const totalUsers = computed(() => {
  const value = props.heatmap?.totalUsers
  return Number.isSafeInteger(value) && Number(value) > 0 ? Number(value) : 0
})

/**
 * 只消费后端聚合后的网格点位，把它们缩放到预览画布里。
 * 不读取任何单个用户的坐标，也不伪造点数。
 */
const dots = computed<HeatDot[]>(() => {
  const points = props.heatmap?.points ?? []
  if (!points.length) return []

  const step = Math.max(1, Math.ceil(points.length / MAX_DOTS))
  const sample = points
    .filter((_, index) => index % step === 0)
    .slice(0, MAX_DOTS)
  if (!sample.length) return []

  const latitudes = sample.map(point => point.gridLatitude)
  const longitudes = sample.map(point => point.gridLongitude)
  const minLat = Math.min(...latitudes)
  const maxLat = Math.max(...latitudes)
  const minLng = Math.min(...longitudes)
  const maxLng = Math.max(...longitudes)
  const latSpan = Math.max(maxLat - minLat, 0.4)
  const lngSpan = Math.max(maxLng - minLng, 0.4)

  return sample.map(point => ({
    key: `${point.gridLatitude.toFixed(2)}-${point.gridLongitude.toFixed(2)}-${point.userCount}`,
    x: ((point.gridLongitude - minLng) / lngSpan) * 80 + 10,
    y: ((maxLat - point.gridLatitude) / latSpan) * 74 + 13,
    size: Math.min(14, 5 + Math.log2(point.userCount + 1) * 2.6)
  }))
})

const ariaLabel = computed(() => {
  if (props.status === 'loading') return '聚集地正在加载，打开地图'
  if (props.status === 'error') return '聚集地暂时不可用，打开地图'
  return totalUsers.value > 0
    ? `聚集地：${totalUsers.value} 人公开了位置，打开地图`
    : '还没有人公开位置，打开地图'
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <NuxtLink
    to="/map"
    class="rail-section rail-map"
    :aria-label="ariaLabel"
  >
    <span class="rail-title-row">
      <span class="rail-title">
        <MapPin
          :size="15"
          aria-hidden="true"
        />
        聚集地
      </span>
      <span class="rail-hint">
        看地图
        <ChevronRight
          :size="13"
          aria-hidden="true"
        />
      </span>
    </span>

    <span
      v-if="status === 'loading'"
      class="map-canvas map-canvas--loading"
      aria-hidden="true"
    >
      <span class="nn-skeleton map-skeleton" />
    </span>
    <span
      v-else-if="status === 'error'"
      class="map-empty"
    >
      聚集地暂时读不到，点这里打开地图。
    </span>
    <template v-else>
      <span
        class="map-canvas"
        aria-hidden="true"
      >
        <span
          v-for="dot in dots"
          :key="dot.key"
          class="map-dot"
          :style="{
            left: `${dot.x}%`,
            top: `${dot.y}%`,
            width: `${dot.size}px`,
            height: `${dot.size}px`
          }"
        />
      </span>
      <span class="map-caption">
        {{ totalUsers > 0 ? `${countFormatter.format(totalUsers)} 人公开了位置` : '还没有人公开位置' }}
      </span>
    </template>

    <span class="map-note">
      只展示公开的聚合位置，不显示具体坐标。
    </span>
  </NuxtLink>
</template>

<style scoped>
.rail-map {
  display: grid;
  gap: 0.55rem;
  padding: 1rem 1.05rem;
  color: inherit;
  text-decoration: none;
}

.rail-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.rail-title {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--nn-text);
  font-size: 0.86rem;
  font-weight: 680;
}

.rail-title :deep(svg) {
  color: var(--nn-sky);
}

.rail-hint {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.rail-map:hover .rail-hint {
  color: var(--nn-sky);
}

.map-canvas {
  display: block;
  position: relative;
  height: 108px;
  overflow: hidden;
  background:
    radial-gradient(circle at 52% 55%, rgb(91 206 250 / 15%), transparent 62%),
    radial-gradient(circle at 22% 82%, rgb(245 169 184 / 10%), transparent 56%),
    var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.map-canvas--loading {
  display: grid;
  place-items: center;
}

.map-skeleton {
  position: absolute;
  inset: 0.6rem;
  border-radius: 8px;
}

.map-dot {
  position: absolute;
  background: linear-gradient(135deg, var(--nn-sky), var(--nn-pink));
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgb(91 206 250 / 12%);
  transform: translate(-50%, -50%);
}

.map-empty {
  display: flex;
  min-height: 82px;
  align-items: center;
  padding: 0 0.75rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.55;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.map-caption {
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  font-weight: 600;
}

.map-note {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  line-height: 1.5;
}

@media (prefers-reduced-motion: reduce) {
  .map-canvas,
  .map-dot {
    transition: none;
  }
}
</style>
