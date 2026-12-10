/**
 * 三角洲瓦片地图的视图计算：层级/缩放/世界尺寸/可见瓦片/容器变换。
 * 从 `pages/dma/df.vue` 抽出，纯计算 + 一个「交互中」的短时标记，不含 DOM 事件。
 */
import type { ComputedRef, Ref } from 'vue'
import type { MapLayer } from '@/utils/df-layers'
import { DF_TILE_ROOT } from '@/utils/df-layers'

export interface DfView {
  zoom: number
  cx: number
  cy: number
  rot: number
}

export interface DfTile {
  key: string
  src: string
  style: string
}

export interface UseDfTilesOptions {
  view: DfView
  layer: ComputedRef<MapLayer>
  viewport: { w: number, h: number }
  settings: { smooth: boolean }
  mapKey: Ref<string>
}

export function useDfTiles(options: UseDfTilesOptions) {
  const { view, layer, viewport, settings, mapKey } = options

  const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

  const level = computed(() => Math.max(
    layer.value.minLevel,
    Math.min(layer.value.maxLevel, Math.round(view.zoom))
  ))
  const scale = computed(() => Math.pow(2, view.zoom - level.value))
  const worldPx = computed(() => layer.value.tileSize * Math.pow(2, level.value))

  const tiles = computed<DfTile[]>(() => {
    const { w, h } = viewport
    if (!w || !h) return []

    const total = Math.pow(2, level.value)
    const unit = scale.value * worldPx.value
    const rad = view.rot * Math.PI / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const halfW = w / 2
    const halfH = h / 2

    const project = (px: number, py: number) => ({
      u: view.cx + (px * cos + py * sin) / unit,
      v: view.cy + (-px * sin + py * cos) / unit
    })

    const corners = [
      project(-halfW, -halfH),
      project(halfW, -halfH),
      project(-halfW, halfH),
      project(halfW, halfH)
    ]

    const minU = Math.min(...corners.map(corner => corner.u))
    const maxU = Math.max(...corners.map(corner => corner.u))
    const minV = Math.min(...corners.map(corner => corner.v))
    const maxV = Math.max(...corners.map(corner => corner.v))

    const x0 = Math.max(0, Math.floor(minU * total) - 1)
    const x1 = Math.min(total - 1, Math.floor(maxU * total) + 1)
    const y0 = Math.max(0, Math.floor(minV * total) - 1)
    const y1 = Math.min(total - 1, Math.floor(maxV * total) + 1)

    const size = layer.value.tileSize
    const list: DfTile[] = []
    const originX = view.cx * worldPx.value
    const originY = view.cy * worldPx.value

    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        list.push({
          key: `${mapKey.value}-${level.value}-${x}-${y}`,
          src: `${DF_TILE_ROOT}/${mapKey.value}/${level.value}_${x}_${y}.${layer.value.ext}`,
          style: `transform: translate3d(${x * size - originX}px, ${y * size - originY}px, 0)`
        })
      }
    }
    return list
  })

  const interacting = ref(false)
  let interactTimer: number | undefined

  const markInteracting = () => {
    interacting.value = true
    window.clearTimeout(interactTimer)
    interactTimer = window.setTimeout(() => {
      interacting.value = false
    }, 220)
  }

  const worldStyle = computed(() => ({
    'transform': `rotate(${view.rot}deg) scale(${scale.value})`,
    'transition': settings.smooth && !interacting.value
      ? 'transform 150ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'none',
    '--df-tile': `${layer.value.tileSize}px`
  }))

  onBeforeUnmount(() => {
    window.clearTimeout(interactTimer)
  })

  return {
    level,
    scale,
    worldPx,
    tiles,
    worldStyle,
    interacting,
    markInteracting,
    clamp01
  }
}
