/**
 * 三角洲瓦片地图的 HUD 数据：延迟、下载速率、连接状态与访问令牌。
 * 从 `pages/dma/df.vue` 抽出；探测方式、阈值与提示文案保持原样。
 */
import { DF_TILE_ROOT } from '@/utils/df-layers'

const PING_INTERVAL = 4000
const SPEED_INTERVAL = 12_000
const CONNECT_ENDPOINT = '' // 例：wss://api.example.com/dma 或 https://api.example.com/dma/connect
const TOKEN_STORAGE_KEY = 'nn-dma-token'

const SPEED_PROBES = ['5_10_10', '5_11_10', '5_10_11', '5_11_11', '5_12_10', '5_12_11']
const SPEED_TILE_BYTES = 22000

export function useDfHud() {
  const ping = ref<number | null>(null)
  const pingStale = ref(false)
  const speed = ref<number | null>(null)
  const token = ref('')
  const connState = ref<'idle' | 'connecting' | 'ready' | 'error'>('idle')

  const pingText = computed(() => (ping.value === null ? '--' : String(ping.value)))
  const pingTone = computed(() => {
    if (pingStale.value) return 'bad'
    if (ping.value === null) return 'idle'
    if (ping.value < 40) return 'good'
    if (ping.value < 90) return 'warn'
    return 'bad'
  })
  const speedText = computed(() => (speed.value === null ? '--' : speed.value.toFixed(1)))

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

  const measureSpeedByFetch = async (): Promise<number | null> => {
    const started = performance.now()
    const stamp = Date.now()
    const results = await Promise.all(SPEED_PROBES.map(async (name) => {
      try {
        const res = await fetch(`${DF_TILE_ROOT}/map_htjd/${name}.jpg?nn=${stamp}`, { cache: 'no-store' })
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
      img.src = `${DF_TILE_ROOT}/map_htjd/${name}.jpg?nn=${Date.now()}`
    }
  })

  const measureSpeed = async () => {
    if (typeof window === 'undefined') return
    let mbps: number | null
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
    window.localStorage.setItem(TOKEN_STORAGE_KEY, value)
    connState.value = 'connecting'
    measurePing()
    void measureSpeed()
    // CONNECT_ENDPOINT 还没接后端：先停在“待连接”，接好后在这里发起握手
    window.setTimeout(() => {
      if (connState.value === 'connecting') connState.value = CONNECT_ENDPOINT ? 'error' : 'idle'
    }, 1200)
  }

  let pingTimer: number | undefined
  let speedTimer: number | undefined

  onMounted(() => {
    const saved = window.localStorage.getItem(TOKEN_STORAGE_KEY)
    if (saved) token.value = saved
    measurePing()
    void measureSpeed()
    pingTimer = window.setInterval(measurePing, PING_INTERVAL)
    speedTimer = window.setInterval(() => void measureSpeed(), SPEED_INTERVAL)
  })

  onBeforeUnmount(() => {
    window.clearInterval(pingTimer)
    window.clearInterval(speedTimer)
  })

  return {
    ping,
    pingStale,
    speed,
    token,
    connState,
    pingText,
    pingTone,
    speedText,
    connLabel,
    connTone,
    measurePing,
    measureSpeed,
    submitToken
  }
}
