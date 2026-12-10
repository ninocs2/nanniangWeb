<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

definePageMeta({
  title: '航天基地'
})

interface MapLayer {
  key: string
  name: string
  tag: string
  group: 'firestorm' | 'war'
  ext: 'jpg' | 'png'
  parent?: string
  minLevel: number
  maxLevel: number
  tileSize: number
  zoom: number
  cx: number
  cy: number
}

const LAYERS: MapLayer[] = [
  { key: 'map_db', name: '零号大坝', tag: '常规 / 机密 / 绝密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'daba_0f', name: '零号大坝·行政辖区', tag: '行政 B1', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.85, cx: 0.266, cy: 0.156, parent: 'map_db', ext: 'jpg' },
  { key: 'daba_1f', name: '零号大坝·行政辖区', tag: '行政 1F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 5.45, cx: 0.281, cy: 0.125, parent: 'map_db', ext: 'jpg' },
  { key: 'daba_2f', name: '零号大坝·行政辖区', tag: '行政 2F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 5.45, cx: 0.281, cy: 0.125, parent: 'map_db', ext: 'jpg' },
  { key: 'map_yc', name: '长弓溪谷', tag: '常规 / 机密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'map_yc2', name: '长弓溪谷', tag: '随机事件', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_1f', name: '长弓溪谷', tag: '1F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 6.45, cx: 0.234, cy: 0.297, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_2f', name: '长弓溪谷', tag: '2F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 6.45, cx: 0.234, cy: 0.297, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_b1', name: '钻石皇后酒店', tag: '钻石 B1', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_1f', name: '钻石皇后酒店', tag: '钻石 1F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_2f', name: '钻石皇后酒店', tag: '钻石 2F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_3f', name: '钻石皇后酒店', tag: '钻石 3F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'cgxg_ldz_4f', name: '钻石皇后酒店', tag: '钻石 4F', group: 'firestorm', minLevel: 5, maxLevel: 5, tileSize: 512, zoom: 2.98, cx: 0.203, cy: 0.234, parent: 'map_yc', ext: 'jpg' },
  { key: 'map_htjd', name: '航天基地', tag: '常规 / 绝密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'map_htjd2', name: '航天基地', tag: '断桥事件', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, parent: 'map_htjd', ext: 'jpg' },
  { key: 'map_bks2', name: '巴克什', tag: '常规 / 机密 / 绝密', group: 'firestorm', minLevel: 2, maxLevel: 5, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'bks_1f', name: '皇家博物馆', tag: '博物馆 B1', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.25, parent: 'map_bks2', ext: 'jpg' },
  { key: 'bks_2f', name: '皇家博物馆', tag: '博物馆 1F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.25, parent: 'map_bks2', ext: 'jpg' },
  { key: 'bks_3f', name: '皇家博物馆', tag: '博物馆 2F', group: 'firestorm', minLevel: 4, maxLevel: 5, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.25, parent: 'map_bks2', ext: 'jpg' },
  { key: 'map_cxjy', name: '潮汐监狱', tag: '常规 / 机密', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 256, zoom: 3.09, cx: 0.5, cy: 0.5, ext: 'jpg' },
  { key: 'cxjy_1f', name: '潮汐监狱', tag: '1F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 3.44, cx: 0.25, cy: 0.219, parent: 'map_cxjy', ext: 'jpg' },
  { key: 'cxjy_2f', name: '潮汐监狱', tag: '2F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 3.44, cx: 0.25, cy: 0.219, parent: 'map_cxjy', ext: 'jpg' },
  { key: 'cxjy_3f', name: '潮汐监狱', tag: '3F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 3.85, cx: 0.281, cy: 0.188, parent: 'map_cxjy', ext: 'jpg' },
  { key: 'cxjy_4f', name: '潮汐监狱', tag: '4F', group: 'firestorm', minLevel: 2, maxLevel: 4, tileSize: 512, zoom: 4.44, cx: 0.25, cy: 0.219, parent: 'map_cxjy', ext: 'jpg' }
]

// 瓦片源：三角洲行动地图瓦片，统一走 S3（nanniang-prod 桶）
const TILE_ROOT = 'https://s3.api.ernai.net/nanniang-prod/map/df'
const sourceLabel = TILE_ROOT.replace('https://', '')
const ZOOM_MIN = 1
const ZOOM_MAX_OFFSET = 1.1

const stage = ref<HTMLElement | null>(null)
const viewport = reactive({ w: 0, h: 0 })

const view = reactive({ zoom: 3.15, cx: 0.5, cy: 0.5, rot: 0 })
const activeMapKey = ref(LAYERS[0]!.key)
const layer = computed(() => LAYERS.find(item => item.key === activeMapKey.value) ?? LAYERS[0]!)

const settings = reactive({
  free: true,
  grid: true,
  readout: true,
  smooth: true
})

const panel = ref(false)
const mapMenu = ref(false)

interface MapRow {
  head: MapLayer
  subs: MapLayer[]
}

const MAP_GROUPS = computed(() => {
  const groups: { key: string, title: string, rows: MapRow[] }[] = [
    { key: 'firestorm', title: '烽火地带', rows: [] },
    { key: 'war', title: '全面战场', rows: [] }
  ]
  const heads = new Map<string, MapRow>()

  for (const item of LAYERS) {
    const target = groups.find(group => group.key === item.group) ?? groups[0]!
    if (item.parent) continue
    const row: MapRow = { head: item, subs: [] }
    heads.set(item.key, row)
    target.rows.push(row)
  }

  for (const item of LAYERS) {
    if (!item.parent) continue
    const parentRow = heads.get(item.parent)
    if (parentRow) parentRow.subs.push(item)
  }

  return groups.filter(group => group.rows.length > 0)
})

/* ---------------- 瓦片视图 ---------------- */

const level = computed(() => Math.max(layer.value.minLevel, Math.min(layer.value.maxLevel, Math.round(view.zoom))))
const scale = computed(() => Math.pow(2, view.zoom - level.value))
const worldPx = computed(() => layer.value.tileSize * Math.pow(2, level.value))

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

const tiles = computed(() => {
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
  const list: { key: string, src: string, style: string }[] = []
  const originX = view.cx * worldPx.value
  const originY = view.cy * worldPx.value

  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      list.push({
        key: `${activeMapKey.value}-${level.value}-${x}-${y}`,
        src: `${TILE_ROOT}/${activeMapKey.value}/${level.value}_${x}_${y}.${layer.value.ext}`,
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

/* ---------------- 自由视角交互 ---------------- */

let drag: { id: number, x: number, y: number, mode: 'pan' | 'rotate' } | null = null

const zoomAt = (px: number, py: number, delta: number) => {
  const next = Math.min(layer.value.maxLevel + ZOOM_MAX_OFFSET, Math.max(ZOOM_MIN, view.zoom + delta))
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

const onTileError = (event: Event) => {
  const el = event.target as HTMLImageElement | null
  if (el) el.style.visibility = 'hidden'
}

const onTileLoad = (event: Event) => {
  const el = event.target as HTMLImageElement | null
  if (el && el.style.visibility === 'hidden') el.style.visibility = ''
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

let wheelPending: WheelEvent | null = null
let wheelFrame = 0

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

const nudge = (dx: number, dy: number) => {
  const rad = view.rot * Math.PI / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const unit = scale.value * worldPx.value
  view.cx = clamp01(view.cx - (dx * cos + dy * sin) / unit)
  view.cy = clamp01(view.cy - (-dx * sin + dy * cos) / unit)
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

const resetView = () => {
  view.zoom = layer.value.zoom
  view.cx = layer.value.cx
  view.cy = layer.value.cy
  view.rot = 0
}

const switchMap = (key: string) => {
  if (activeMapKey.value === key) return
  activeMapKey.value = key
  view.cx = layer.value.cx
  view.cy = layer.value.cy
  view.rot = 0
  view.zoom = layer.value.zoom
}

const pickMap = (key: string) => {
  switchMap(key)
  mapMenu.value = false
}

const closeMapMenu = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null
  if (!target?.closest('.df-maps')) mapMenu.value = false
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

/* ---------------- HUD 数据 ---------------- */

const ping = ref<number | null>(null)
const pingStale = ref(false)
const speed = ref<number | null>(null)

const pingText = computed(() => (ping.value === null ? '--' : String(ping.value)))
const pingTone = computed(() => {
  if (pingStale.value) return 'bad'
  if (ping.value === null) return 'idle'
  if (ping.value < 40) return 'good'
  if (ping.value < 90) return 'warn'
  return 'bad'
})
const speedText = computed(() => (speed.value === null ? '--' : speed.value.toFixed(1)))

const CONNECT_ENDPOINT = '' // 例：wss://api.example.com/dma 或 https://api.example.com/dma/connect

const token = ref('')
const connState = ref<'idle' | 'connecting' | 'ready' | 'error'>('idle')
const connLabel = computed(() => {
  switch (connState.value) {
    case 'connecting': return '连接中'
    case 'ready': return '已连接'
    case 'error': return '连接失败'
    default: return '待连接'
  }
})
const connTone = computed(() => {
  if (connState.value === 'ready') return 'good'
  if (connState.value === 'connecting') return 'warn'
  if (connState.value === 'error') return 'bad'
  return 'idle'
})

const pingBase = () => (typeof window === 'undefined' ? '' : window.location.origin)

const measurePing = () => {
  if (typeof window === 'undefined') return
  const started = performance.now()
  const probe = new Image()
  let settled = false
  const finish = (value: number | null) => {
    if (settled) return
    settled = true
    window.clearTimeout(timeout)
    probe.onload = null
    probe.onerror = null
    if (value === null) {
      pingStale.value = true
      ping.value = null
      return
    }
    pingStale.value = false
    ping.value = Math.max(1, Math.round(value))
  }
  const timeout = window.setTimeout(() => finish(null), 3000)
  probe.onload = () => finish(performance.now() - started)
  probe.onerror = () => finish(performance.now() - started)
  probe.src = `${pingBase()}/favicon.ico?nn=${Date.now()}`
}

const SPEED_PROBES = ['5_10_10', '5_11_10', '5_10_11', '5_11_11', '5_12_10', '5_12_11']
const SPEED_TILE_BYTES = 22000

const measureSpeedByFetch = async (): Promise<number | null> => {
  const started = performance.now()
  const stamp = Date.now()
  const results = await Promise.all(SPEED_PROBES.map(async (name) => {
    try {
      const res = await fetch(`${TILE_ROOT}/map_htjd/${name}.jpg?nn=${stamp}`, { cache: 'no-store' })
      if (!res.ok) return 0
      return (await res.arrayBuffer()).byteLength
    } catch {
      return 0
    }
  }))
  const bytes = results.reduce((sum, size) => sum + size, 0)
  const seconds = (performance.now() - started) / 1000
  if (!bytes || seconds <= 0) return null
  return (bytes * 8) / seconds / 1_000_000
}

// 跨域瓦片没有 CORS 头时 fetch 读不到字节，用 <img> 计时 + 平均瓦片体积估算
const measureSpeedByImage = () => new Promise<number | null>((resolve) => {
  const started = performance.now()
  let done = 0
  let bytes = 0
  let settled = false
  const finish = () => {
    if (settled) return
    settled = true
    window.clearTimeout(timer)
    const seconds = (performance.now() - started) / 1000
    resolve(bytes > 0 && seconds > 0 ? (bytes * 8) / seconds / 1_000_000 : null)
  }
  const timer = window.setTimeout(finish, 10000)
  for (const name of SPEED_PROBES) {
    const img = new Image()
    img.onload = () => {
      done++
      bytes += SPEED_TILE_BYTES
      if (done === SPEED_PROBES.length) finish()
    }
    img.onerror = () => {
      done++
      if (done === SPEED_PROBES.length) finish()
    }
    img.src = `${TILE_ROOT}/map_htjd/${name}.jpg?nn=${Date.now()}`
  }
})

const measureSpeed = async () => {
  if (typeof window === 'undefined') return
  let mbps: number | null = null
  try {
    mbps = await measureSpeedByFetch()
  } catch {
    mbps = null
  }
  if (mbps === null) mbps = await measureSpeedByImage()
  speed.value = mbps === null ? null : Math.min(999, Math.max(0.1, mbps))
}

const submitToken = () => {
  if (typeof window === 'undefined') return
  const value = token.value.trim()
  if (!value) {
    document.querySelector<HTMLInputElement>('.room-composer input')?.focus()
    return
  }
  window.localStorage.setItem('nn-dma-token', value)
  connState.value = 'connecting'
  measurePing()
  void measureSpeed()
  // CONNECT_ENDPOINT 还没接后端：先停在“待连接”，接好后在这里发起握手
  window.setTimeout(() => {
    if (connState.value === 'connecting') connState.value = CONNECT_ENDPOINT ? 'error' : 'idle'
  }, 1200)
}

/* ---------------- 生命周期 ---------------- */

let pingTimer: number | undefined
let speedTimer: number | undefined
let observer: ResizeObserver | undefined

const onResize = () => {
  const el = stage.value
  if (!el) return
  viewport.w = el.clientWidth
  viewport.h = el.clientHeight
}

// ClientOnly 的默认插槽在父组件 onMounted 之后才挂载，必须等 ref 落位再测量尺寸。

watch(stage, (el) => {
  observer?.disconnect()
  observer = undefined
  if (!el) return
  onResize()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(onResize)
    observer.observe(el)
  }
}, { flush: 'post' })

onMounted(() => {
  onResize()
  const saved = window.localStorage.getItem('nn-dma-token')
  if (saved) token.value = saved
  measurePing()
  void measureSpeed()
  pingTimer = window.setInterval(measurePing, 4000)
  speedTimer = window.setInterval(() => void measureSpeed(), 12_000)
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('click', closeMapMenu)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (wheelFrame) cancelAnimationFrame(wheelFrame)
  window.clearTimeout(interactTimer)
  window.clearInterval(pingTimer)
  window.clearInterval(speedTimer)
  window.removeEventListener('keydown', onKeyDown)
  document.removeEventListener('click', closeMapMenu)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="df-page">
    <header class="df-hud">
      <div class="df-brand">
        <span class="df-brand-mark">DF</span>
        <span class="df-brand-copy">
          <strong>{{ layer.name }}</strong>
          <small>{{ layer.tag }}</small>
        </span>
      </div>

      <div class="df-maps">
        <button
          type="button"
          class="df-map-trigger"
          :class="{ 'is-open': mapMenu }"
          @click.stop="mapMenu = !mapMenu"
        >
          <UIcon
            name="i-lucide-map"
            class="df-map-icon"
          />
          <span class="df-map-current">{{ layer.name }}</span>
          <small>{{ layer.tag }}</small>
          <UIcon
            name="i-lucide-chevron-down"
            class="df-map-caret"
          />
        </button>

        <div
          v-if="mapMenu"
          class="df-map-menu"
          @click.stop
        >
          <div
            v-for="group in MAP_GROUPS"
            :key="group.key"
            class="df-map-group"
          >
            <h4>{{ group.title }}</h4>
            <div
              v-for="row in group.rows"
              :key="row.head.key"
              class="df-map-row"
            >
              <button
                type="button"
                class="df-map-item"
                :class="{ 'is-active': row.head.key === activeMapKey }"
                @click="pickMap(row.head.key)"
              >
                <span>{{ row.head.name }}</span>
                <small>{{ row.head.tag }}</small>
              </button>
              <div
                v-if="row.subs.length"
                class="df-map-subs"
              >
                <button
                  v-for="sub in row.subs"
                  :key="sub.key"
                  type="button"
                  class="df-map-sub"
                  :class="{ 'is-active': sub.key === activeMapKey }"
                  @click="pickMap(sub.key)"
                >
                  {{ sub.tag }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="df-stats">
        <div
          class="df-stat"
          :data-tone="pingTone"
        >
          <UIcon
            name="i-lucide-wifi"
            class="df-stat-icon"
          />
          <span class="df-stat-text">
            <small>PING</small>
            <b>{{ pingText }}<i> ms</i></b>
          </span>
        </div>

        <div
          class="df-stat"
          :data-tone="connTone"
        >
          <UIcon
            name="i-lucide-plug"
            class="df-stat-icon"
          />
          <span class="df-stat-text">
            <small>连接</small>
            <b>{{ connLabel }}</b>
          </span>
        </div>

        <div
          class="df-stat"
          data-tone="mint"
        >
          <UIcon
            name="i-lucide-gauge"
            class="df-stat-icon"
          />
          <span class="df-stat-text">
            <small>测速</small>
            <b>{{ speedText }}<i> Mbps</i></b>
          </span>
        </div>
      </div>
    </header>

    <ClientOnly>
      <section
        ref="stage"
        class="df-stage"
        :class="{ 'is-locked': !settings.free }"
        :data-kind="layer.tileSize === 512 ? 'floor' : 'map'"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @pointerleave="endDrag"
        @wheel="onWheel"
        @contextmenu.prevent
      >
        <div
          class="df-world"
          :style="worldStyle"
        >
          <img
            v-for="tile in tiles"
            :key="tile.key"
            class="df-tile"
            :src="tile.src"
            :style="tile.style"
            alt=""
            draggable="false"
            decoding="async"
            @load="onTileLoad"
            @error="onTileError"
          >
        </div>

        <div
          v-if="settings.grid"
          class="df-grid"
          aria-hidden="true"
        />
        <div
          class="df-vignette"
          aria-hidden="true"
        />

        <button
          class="df-icon-btn df-icon-btn--stage"
          type="button"
          aria-label="全屏"
          @pointerdown.stop
          @click.stop="toggleFullscreen"
        >
          <UIcon name="i-lucide-maximize" />
        </button>

        <div
          class="df-compass"
          aria-hidden="true"
        >
          <span
            class="df-compass-needle"
            :style="{ transform: `rotate(${-view.rot}deg)` }"
          >
            <i>N</i>
          </span>
          <small>{{ Math.round(view.rot) }}°</small>
        </div>

        <div
          v-if="settings.readout"
          class="df-readout"
        >
          <span>X {{ (view.cx * 100).toFixed(2) }}%</span>
          <span>Y {{ (view.cy * 100).toFixed(2) }}%</span>
          <span>Z {{ (Math.pow(2, view.zoom - layer.minLevel)).toFixed(2) }}×</span>
          <span>L{{ level }}</span>
        </div>

        <div
          class="df-crosshair"
          :class="{ 'is-off': !settings.free }"
          aria-hidden="true"
        >
          <span /><span /><span /><span />
        </div>

        <p
          v-if="!settings.free"
          class="df-lock-hint"
        >
          视角已锁定 · 点击下方「自由视角」恢复拖拽
        </p>

        <div
          class="df-zoom"
          aria-hidden="true"
        >
          <button
            type="button"
            :disabled="!settings.free"
            @pointerdown.stop
            @click="zoomAt(0, 0, 0.4)"
          >
            +
          </button>
          <button
            type="button"
            :disabled="!settings.free"
            @pointerdown.stop
            @click="zoomAt(0, 0, -0.4)"
          >
            −
          </button>
        </div>
      </section>

      <template #fallback>
        <div class="df-stage df-stage--fallback">
          <span class="df-spinner" />
          <p>正在装载航天基地瓦片…</p>
        </div>
      </template>
    </ClientOnly>

    <footer class="df-dock">
      <form
        class="room-composer"
        @submit.prevent="submitToken"
      >
        <UIcon
          name="i-lucide-key"
          class="df-dock-icon"
        />
        <input
          v-model="token"
          type="text"
          autocomplete="off"
          spellcheck="false"
          placeholder="输入 Token"
        >
        <button
          type="submit"
          aria-label="使用 Token 连接"
        >
          <UIcon name="i-lucide-arrow-right" />
        </button>
      </form>

      <div class="df-dock-actions">
        <button
          class="df-action"
          :class="{ 'is-active': settings.free }"
          type="button"
          @click="settings.free = !settings.free"
        >
          <UIcon name="i-lucide-eye" />
          <span>自由视角</span>
        </button>

        <button
          class="df-action"
          type="button"
          @click="resetView"
        >
          <UIcon name="i-lucide-rotate-ccw" />
          <span>重置视角</span>
        </button>

        <button
          class="df-action"
          :class="{ 'is-active': panel }"
          type="button"
          @click="panel = !panel"
        >
          <UIcon name="i-lucide-settings" />
          <span>设置</span>
        </button>
      </div>
    </footer>

    <aside
      v-if="panel"
      class="df-panel"
    >
      <header class="df-panel-head">
        <h2>设置</h2>
        <button
          type="button"
          aria-label="关闭设置"
          @click="panel = false"
        >
          <UIcon name="i-lucide-x" />
        </button>
      </header>

      <div class="df-panel-body">
        <section class="df-field">
          <h3>地图切换</h3>
          <div class="df-map-list">
            <template
              v-for="group in MAP_GROUPS"
              :key="group.key"
            >
              <p class="df-map-list-title">
                {{ group.title }}
              </p>
              <div
                v-for="row in group.rows"
                :key="row.head.key"
                class="df-map-row"
              >
                <button
                  type="button"
                  class="df-map-item"
                  :class="{ 'is-active': row.head.key === activeMapKey }"
                  @click="switchMap(row.head.key)"
                >
                  <span>{{ row.head.name }}</span>
                  <small>{{ row.head.tag }}</small>
                </button>
                <div
                  v-if="row.subs.length"
                  class="df-map-subs"
                >
                  <button
                    v-for="sub in row.subs"
                    :key="sub.key"
                    type="button"
                    class="df-map-sub"
                    :class="{ 'is-active': sub.key === activeMapKey }"
                    @click="switchMap(sub.key)"
                  >
                    {{ sub.tag }}
                  </button>
                </div>
              </div>
            </template>
          </div>
        </section>

        <section class="df-field">
          <h3>瓦片源</h3>
          <p class="df-source-text">
            {{ sourceLabel }}
          </p>
        </section>

        <section class="df-field">
          <h3>画面</h3>
          <label class="df-switch">
            <input
              v-model="settings.grid"
              type="checkbox"
            >
            <span>战术网格</span>
          </label>
          <label class="df-switch">
            <input
              v-model="settings.readout"
              type="checkbox"
            >
            <span>坐标读数</span>
          </label>
          <label class="df-switch">
            <input
              v-model="settings.smooth"
              type="checkbox"
            >
            <span>平滑缩放</span>
          </label>
        </section>

        <section class="df-field">
          <h3>操作</h3>
          <ul class="df-keys">
            <li><kbd>拖拽</kbd> 平移</li>
            <li><kbd>滚轮</kbd> 缩放</li>
            <li><kbd>Shift</kbd> + 拖拽旋转</li>
            <li><kbd>W A S D</kbd> / 方向键 移动</li>
            <li><kbd>Q E</kbd> 旋转 · <kbd>R</kbd> 重置 · <kbd>F</kbd> 自由视角</li>
          </ul>
        </section>
      </div>
    </aside>
  </main>
</template>

<style scoped>
.df-page {
  position: relative;
  display: flex;
  box-sizing: border-box;
  height: calc(100vh - var(--nn-announcement-height, 0px));
  height: calc(100dvh - var(--nn-announcement-height, 0px));
  flex-direction: column;
  gap: 0.6rem;
  padding: clamp(0.6rem, 1.4vw, 0.95rem);
  overflow: hidden;
  color: var(--nn-room-text);
  background:
    radial-gradient(circle at 14% -10%, rgb(233 221 210 / 8%), transparent 34rem),
    radial-gradient(circle at 88% 108%, rgb(233 221 210 / 6%), transparent 30rem),
    var(--nn-room-canvas);
}

/* ---------- 顶部 HUD ---------- */
.df-hud {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  flex-wrap: wrap;
}

.df-brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.42rem 0.85rem 0.42rem 0.5rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow);
  backdrop-filter: blur(14px);
}

.df-brand-mark {
  display: grid;
  width: 34px;
  height: 34px;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-radius: 10px;
  place-items: center;
}

.df-brand-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.df-brand-copy strong {
  font-size: 0.95rem;
  font-weight: 650;
  letter-spacing: 0.02em;
}

.df-brand-copy small {
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
}

/* 顶栏地图切换（下拉） */
.df-maps {
  position: relative;
  min-width: 0;
}

.df-map-trigger {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.8rem;
  color: var(--nn-room-text);
  font-size: 0.8rem;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
  box-shadow: var(--nn-room-shadow);
  backdrop-filter: blur(14px);
  transition: border-color 0.2s ease, background 0.2s ease;
}

.df-map-trigger:hover,
.df-map-trigger.is-open {
  border-color: var(--nn-room-line-strong);
  background: var(--nn-room-card-hover);
}

.df-map-trigger small {
  color: var(--nn-room-text-dim);
  font-size: 0.64rem;
}

.df-map-icon {
  width: 0.95rem;
  height: 0.95rem;
  color: var(--nn-room-text-dim);
}

.df-map-current {
  white-space: nowrap;
}

.df-map-caret {
  width: 0.85rem;
  height: 0.85rem;
  color: var(--nn-room-text-dim);
  transition: transform 0.2s var(--nn-room-ease);
}

.df-map-trigger.is-open .df-map-caret {
  transform: rotate(180deg);
}

.df-map-menu {
  position: absolute;
  top: calc(100% + 0.45rem);
  left: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(2, minmax(9.5rem, 1fr));
  gap: 0.5rem 0.9rem;
  width: min(760px, calc(100vw - 3rem));
  max-height: 62vh;
  padding: 0.8rem;
  overflow: auto;
  background: var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow-hover);
  animation: df-panel-in 0.18s var(--nn-room-ease);
}

.df-map-group {
  display: grid;
  align-content: start;
  gap: 0.15rem;
}

.df-map-group h4 {
  margin: 0.1rem 0 0.3rem;
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.df-map-row {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.1rem 0;
  flex-wrap: wrap;
}

.df-map-subs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}

.df-map-sub {
  padding: 0.2rem 0.45rem;
  color: var(--nn-room-text-dim);
  font-size: 0.64rem;
  white-space: nowrap;
  cursor: pointer;
  background: rgb(240 222 207 / 6%);
  border: 1px solid var(--nn-room-line);
  border-radius: 6px;
  transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

.df-map-sub:hover {
  color: var(--nn-room-text);
  background: var(--nn-room-card-hover);
}

.df-map-sub.is-active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

.df-source-text {
  margin: 0;
  color: var(--nn-room-text-soft);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.7rem;
  word-break: break-all;
}
.df-map-list-title {
  margin: 0.5rem 0 0.15rem;
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.df-map-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.45rem;
  padding: 0.33rem 0.55rem;
  color: var(--nn-room-text-soft);
  font-size: 0.76rem;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
  transition: color 0.18s ease, background 0.18s ease;
}

.df-map-item small {
  color: var(--nn-room-text-dim);
  font-size: 0.6rem;
}

.df-map-item:hover {
  color: var(--nn-room-text);
  background: var(--nn-room-card-hover);
}

.df-map-item.is-active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
}

.df-map-item.is-active small {
  color: rgb(23 17 14 / 58%);
}

.df-map-list {
  display: grid;
  gap: 0.1rem;
  max-height: 42vh;
  padding-right: 0.15rem;
  overflow: auto;
}
.df-stats {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
  flex-wrap: wrap;
}

.df-stat {
  display: flex;
  min-width: 7.4rem;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.7rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: var(--nn-radius-sm);
  box-shadow: var(--nn-room-shadow);
  backdrop-filter: blur(14px);
  transition: border-color 0.2s ease, transform 0.2s var(--nn-room-ease);
}

.df-stat:hover {
  border-color: var(--nn-room-line-strong);
  transform: translateY(-1px);
}

.df-stat-icon {
  width: 1.05rem;
  height: 1.05rem;
  flex: 0 0 auto;
  color: var(--nn-room-text-soft);
}

.df-stat-text {
  display: flex;
  min-width: 0;
  flex-direction: column;
  line-height: 1.16;
}

.df-stat-text small {
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.df-stat-text b {
  font-family: ui-monospace, "SFMono-Regular", "Cascadia Mono", Consolas, monospace;
  font-size: 0.98rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.df-stat-text b i {
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
  font-style: normal;
}

.df-stat[data-tone="idle"] .df-stat-icon { color: var(--nn-room-text-dim); }
.df-stat[data-tone="good"] .df-stat-icon { color: var(--nn-ok); }
.df-stat[data-tone="warn"] .df-stat-icon { color: #f5c86b; }
.df-stat[data-tone="bad"] .df-stat-icon { color: var(--nn-danger); }
.df-stat[data-tone="sky"] .df-stat-icon { color: var(--nn-sky); }
.df-stat[data-tone="mint"] .df-stat-icon { color: #9ee6c3; }
.df-stat[data-tone="rose"] .df-stat-icon { color: var(--nn-pink); }

.df-icon-btn {
  display: grid;
  width: 38px;
  height: 38px;
  color: var(--nn-room-text-soft);
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: var(--nn-radius-sm);
  place-items: center;
  transition: color 0.2s ease, border-color 0.2s ease;
}

.df-icon-btn:hover {
  color: var(--nn-room-text);
  border-color: var(--nn-room-line-strong);
}

.df-icon-btn--stage {
  position: absolute;
  top: 0.75rem;
  left: 0.85rem;
  z-index: 2;
}

/* ---------- 地图舞台 ---------- */
.df-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  cursor: grab;
  touch-action: none;
  background: #0a0807;
  border: 1px solid var(--nn-room-line-strong);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow);
}

.df-stage::before {
  position: absolute;
  z-index: 1;
  background: rgb(255 248 240 / 4%);
  content: "";
  inset: 0;
  pointer-events: none;
}

.df-stage[data-kind="floor"]::before {
  background: rgb(255 248 240 / 11%);
}

.df-stage.is-locked {
  cursor: default;
}

.df-stage:active {
  cursor: grabbing;
}

.df-stage--fallback {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.7rem;
  color: var(--nn-room-text-dim);
  font-size: 0.82rem;
}

.df-world {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  transform-origin: 0 0;
  will-change: transform;
  backface-visibility: hidden;
}

.df-tile {
  position: absolute;
  top: 0;
  left: 0;
  width: var(--df-tile, 256px);
  max-width: none; /* Tailwind preflight 的 img{max-width:100%} 会把 0 宽容器里的瓦片压成 0 */
  height: var(--df-tile, 256px);
  background: #0d0a09;
  user-select: none;
  pointer-events: none;
}

.df-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    repeating-linear-gradient(0deg, rgb(240 222 207 / 9%) 0 1px, transparent 1px 64px),
    repeating-linear-gradient(90deg, rgb(240 222 207 / 9%) 0 1px, transparent 1px 64px),
    repeating-linear-gradient(0deg, rgb(240 222 207 / 16%) 0 1px, transparent 1px 256px),
    repeating-linear-gradient(90deg, rgb(240 222 207 / 16%) 0 1px, transparent 1px 256px);
  mask-image: radial-gradient(circle at 50% 50%, #000 30%, rgb(0 0 0 / 35%) 78%);
}

.df-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 50% 50%, transparent 42%, rgb(6 4 3 / 62%) 100%),
    repeating-linear-gradient(0deg, rgb(0 0 0 / 16%) 0 1px, transparent 1px 3px);
}

.df-compass {
  position: absolute;
  top: 0.75rem;
  right: 0.85rem;
  display: grid;
  width: 58px;
  height: 58px;
  color: var(--nn-room-text-soft);
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 50%;
  place-items: center;
}

.df-compass-needle {
  display: grid;
  color: var(--nn-pink);
  font-size: 0.66rem;
  font-weight: 700;
  place-items: center;
  transition: transform 0.16s linear;
}

.df-compass small {
  color: var(--nn-room-text-dim);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.58rem;
}

.df-readout {
  position: absolute;
  bottom: 0.75rem;
  left: 0.85rem;
  display: flex;
  gap: 0.55rem;
  padding: 0.34rem 0.7rem;
  color: var(--nn-room-text-soft);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.68rem;
  font-variant-numeric: tabular-nums;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.df-crosshair {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 46px;
  height: 46px;
  pointer-events: none;
  transform: translate(-50%, -50%);
  transition: opacity 0.2s ease;
}

.df-crosshair span {
  position: absolute;
  background: rgb(233 221 210 / 62%);
}

.df-crosshair span:nth-child(1),
.df-crosshair span:nth-child(2) {
  top: 50%;
  width: 12px;
  height: 1px;
}

.df-crosshair span:nth-child(1) { left: 0; }
.df-crosshair span:nth-child(2) { right: 0; }

.df-crosshair span:nth-child(3),
.df-crosshair span:nth-child(4) {
  left: 50%;
  width: 1px;
  height: 12px;
}

.df-crosshair span:nth-child(3) { top: 0; }
.df-crosshair span:nth-child(4) { bottom: 0; }

.df-crosshair.is-off {
  opacity: 0.2;
}

.df-lock-hint {
  position: absolute;
  top: 0.85rem;
  left: 50%;
  margin: 0;
  padding: 0.3rem 0.8rem;
  color: var(--nn-room-text-soft);
  font-size: 0.7rem;
  white-space: nowrap;
  background: var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 999px;
  transform: translateX(-50%);
}

.df-zoom {
  position: absolute;
  right: 0.85rem;
  bottom: 0.85rem;
  display: grid;
  gap: 0.35rem;
}

.df-zoom button {
  display: grid;
  width: 30px;
  height: 30px;
  color: var(--nn-room-text-soft);
  font-size: 0.95rem;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 9px;
  place-items: center;
  transition: color 0.2s ease, opacity 0.2s ease;
}

.df-zoom button:hover:not(:disabled) {
  color: var(--nn-room-text);
}

.df-zoom button:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

/* ---------- 底部坞栏 ---------- */
.df-dock {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.room-composer {
  display: flex;
  min-width: 0;
  flex: 1 1 16rem;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.25rem 0.25rem 0.8rem;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 999px;
  box-shadow: var(--nn-room-shadow);
  transition: border-color 0.2s ease;
}

.room-composer:focus-within {
  border-color: var(--nn-room-active);
}

.df-dock-icon {
  width: 0.95rem;
  height: 0.95rem;
  flex: 0 0 auto;
  color: var(--nn-room-text-dim);
}

.room-composer input {
  min-width: 0;
  flex: 1;
  color: var(--nn-room-text);
  font: inherit;
  font-size: 0.84rem;
  background: transparent;
  border: 0;
  outline: 0;
}

.room-composer input::placeholder {
  color: var(--nn-room-text-dim);
}

.room-composer button {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  color: var(--nn-room-active-text);
  cursor: pointer;
  background: var(--nn-room-active);
  border: 0;
  border-radius: 50%;
  place-items: center;
  transition:
    filter 0.2s ease,
    transform 0.2s var(--nn-room-ease),
    opacity 0.2s ease;
}

.room-composer button:hover {
  filter: brightness(1.04);
  transform: translateY(-1px);
}

.room-composer button:active {
  transform: scale(0.96);
}

.df-dock-actions {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.df-action {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.55rem 0.95rem;
  color: var(--nn-room-text-soft);
  font-size: 0.82rem;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
  transition:
    color 0.2s ease,
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s var(--nn-room-ease);
}

.df-action:hover {
  color: var(--nn-room-text);
  border-color: var(--nn-room-line-strong);
  transform: translateY(-1px);
}

.df-action.is-active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

/* ---------- 设置面板 ---------- */
.df-panel {
  position: absolute;
  top: 4.4rem;
  right: clamp(0.6rem, 1.4vw, 0.95rem);
  width: min(320px, calc(100% - 1.6rem));
  color: var(--nn-room-text);
  background: var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: var(--nn-radius-md);
  box-shadow: var(--nn-room-shadow-hover);
  animation: df-panel-in 0.22s var(--nn-room-ease);
}

@keyframes df-panel-in {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.df-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.7rem 0.5rem 0.7rem 1rem;
  border-bottom: 1px solid var(--nn-room-line);
}

.df-panel-head h2 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.df-panel-head button {
  display: grid;
  width: 30px;
  height: 30px;
  color: var(--nn-room-text-dim);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
  place-items: center;
}

.df-panel-head button:hover {
  color: var(--nn-room-text);
  background: var(--nn-room-card-hover);
}

.df-panel-body {
  display: grid;
  gap: 0.9rem;
  padding: 0.85rem 1rem 1rem;
}

.df-field h3 {
  margin: 0 0 0.45rem;
  color: var(--nn-room-text-dim);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.df-chips {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.df-chip {
  padding: 0.4rem 0.75rem;
  color: var(--nn-room-text-soft);
  font-size: 0.76rem;
  cursor: pointer;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
  transition: color 0.2s ease, background 0.2s ease;
}

.df-chip.is-active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

.df-switch {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.28rem 0;
  color: var(--nn-room-text-soft);
  font-size: 0.8rem;
  cursor: pointer;
}

.df-switch input {
  width: 15px;
  height: 15px;
  accent-color: var(--nn-room-active);
}

.df-keys {
  display: grid;
  gap: 0.34rem;
  margin: 0;
  padding: 0;
  color: var(--nn-room-text-dim);
  font-size: 0.74rem;
  list-style: none;
}

.df-keys kbd {
  padding: 0.06rem 0.34rem;
  color: var(--nn-room-text-soft);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 0.68rem;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 5px;
}

.df-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid var(--nn-room-line-strong);
  border-top-color: var(--nn-room-active);
  border-radius: 50%;
  animation: df-spin 0.9s linear infinite;
}

@keyframes df-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 900px) {
  .df-page {
    height: calc(100dvh - var(--nn-chrome-top) - 56px - env(safe-area-inset-bottom) - var(--nn-announcement-height, 0px));
  }

  .df-maps {
    width: 100%;
    order: 2;
  }

  .df-stats {
    width: 100%;
    order: 3;
    margin-left: 0;
  }

  .df-stat {
    min-width: 0;
    flex: 1 1 calc(50% - 0.25rem);
  }

  .df-dock {
    gap: 0.45rem;
  }

  .df-dock-actions {
    width: 100%;
    /* 让开右下角浮动的「发动态」按钮 */
    padding-right: 3.4rem;
  }

  .df-action {
    flex: 1 1 auto;
    justify-content: center;
    padding: 0.5rem 0.6rem;
    font-size: 0.78rem;
  }

  .df-panel {
    top: auto;
    bottom: 4.6rem;
    right: 0.6rem;
    left: 0.6rem;
    width: auto;
  }
}
</style>
