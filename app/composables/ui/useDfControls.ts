/**
 * 三角洲瓦片地图的自由视角交互：拖拽平移/旋转、滚轮缩放、键盘操作、全屏切换。
 * 从 `pages/dma/df.vue` 抽出，事件与快捷键语义保持不变。
 */
import type { ComputedRef, Ref } from 'vue'
import type { MapLayer } from '@/utils/df-layers'
import { DF_ZOOM_MAX_OFFSET, DF_ZOOM_MIN } from '@/utils/df-layers'
import type { DfView } from '@/composables/ui/useDfTiles'

export interface UseDfControlsOptions {
  view: DfView
  layer: ComputedRef<MapLayer>
  settings: { free: boolean, smooth: boolean }
  stage: Ref<HTMLElement | null>
  scale: ComputedRef<number>
  worldPx: ComputedRef<number>
  mapKey: Ref<string>
  clamp01: (value: number) => number
  markInteracting: () => void
}

export function useDfControls(options: UseDfControlsOptions) {
  const { view, layer, settings, stage, scale, worldPx, mapKey, clamp01, markInteracting } = options

  let drag: { id: number, x: number, y: number, mode: 'pan' | 'rotate' } | null = null
  let wheelPending: WheelEvent | null = null
  let wheelFrame = 0

  const zoomAt = (px: number, py: number, delta: number) => {
    const next = Math.min(
      layer.value.maxLevel + DF_ZOOM_MAX_OFFSET,
      Math.max(DF_ZOOM_MIN, view.zoom + delta)
    )
    if (Math.abs(next - view.zoom) < 0.001) return

    const rad = view.rot * Math.PI / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const offsetX = px * cos + py * sin
    const offsetY = -px * sin + py * cos
    const unit = scale.value * worldPx.value
    const anchorU = view.cx + offsetX / unit
    const anchorV = view.cy + offsetY / unit

    view.zoom = next

    const unitNext = scale.value * worldPx.value
    view.cx = clamp01(anchorU - offsetX / unitNext)
    view.cy = clamp01(anchorV - offsetY / unitNext)
  }

  const nudge = (dx: number, dy: number) => {
    const rad = view.rot * Math.PI / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const unit = scale.value * worldPx.value
    view.cx = clamp01(view.cx - (dx * cos + dy * sin) / unit)
    view.cy = clamp01(view.cy - (-dx * sin + dy * cos) / unit)
  }

  const onPointerDown = (event: PointerEvent) => {
    if (!settings.free) return
    markInteracting()
    const target = event.currentTarget as HTMLElement | null
    target?.setPointerCapture?.(event.pointerId)
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      mode: event.button === 2 || event.shiftKey ? 'rotate' : 'pan'
    }
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return
    markInteracting()
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    drag.x = event.clientX
    drag.y = event.clientY

    if (drag.mode === 'rotate') {
      view.rot = ((view.rot + dx * 0.24) % 360 + 360) % 360
      return
    }

    const rad = view.rot * Math.PI / 180
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const unit = scale.value * worldPx.value
    view.cx = clamp01(view.cx - (dx * cos + dy * sin) / unit)
    view.cy = clamp01(view.cy - (-dx * sin + dy * cos) / unit)
  }

  const endDrag = () => {
    drag = null
  }

  const applyWheel = () => {
    wheelFrame = 0
    const event = wheelPending
    wheelPending = null
    if (!event) return
    const rect = stage.value?.getBoundingClientRect()
    if (!rect) return
    const px = event.clientX - rect.left - rect.width / 2
    const py = event.clientY - rect.top - rect.height / 2
    zoomAt(px, py, -event.deltaY * 0.0016)
  }

  const onWheel = (event: WheelEvent) => {
    if (!settings.free) return
    event.preventDefault()
    markInteracting()
    wheelPending = event
    if (!wheelFrame) wheelFrame = requestAnimationFrame(applyWheel)
  }

  const resetView = () => {
    view.zoom = layer.value.zoom
    view.cx = layer.value.cx
    view.cy = layer.value.cy
    view.rot = 0
  }

  const switchMap = (key: string) => {
    if (mapKey.value === key) return
    mapKey.value = key
    view.cx = layer.value.cx
    view.cy = layer.value.cy
    view.rot = 0
    view.zoom = layer.value.zoom
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const tag = (event.target as HTMLElement | null)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA') return
    if (event.key === 'r' || event.key === 'R') {
      resetView()
      return
    }
    if (event.key === 'f' || event.key === 'F') {
      settings.free = !settings.free
      return
    }
    if (!settings.free) return

    const step = event.shiftKey ? 240 : 90
    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        event.preventDefault()
        nudge(step, 0)
        break
      case 'ArrowRight':
      case 'd':
      case 'D':
        event.preventDefault()
        nudge(-step, 0)
        break
      case 'ArrowUp':
      case 'w':
      case 'W':
        event.preventDefault()
        nudge(0, step)
        break
      case 'ArrowDown':
      case 's':
      case 'S':
        event.preventDefault()
        nudge(0, -step)
        break
      case 'q':
      case 'Q':
        view.rot = (view.rot - 6 + 360) % 360
        break
      case 'e':
      case 'E':
        view.rot = (view.rot + 6) % 360
        break
      case '+':
      case '=':
        zoomAt(0, 0, 0.16)
        break
      case '-':
      case '_':
        zoomAt(0, 0, -0.16)
        break
      default:
        break
    }
  }

  const toggleFullscreen = async () => {
    const el = stage.value
    if (!el) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await el.requestFullscreen()
    } catch {
      // 全屏被浏览器策略拒绝时保持当前视图。
    }
  }

  onBeforeUnmount(() => {
    if (wheelFrame) cancelAnimationFrame(wheelFrame)
  })

  return {
    zoomAt,
    nudge,
    onPointerDown,
    onPointerMove,
    endDrag,
    onWheel,
    onKeyDown,
    resetView,
    switchMap,
    toggleFullscreen
  }
}
