/**
 * 通过 WebSocket 维护站点在线人数，包含心跳检测、断线重连、
 * 过期连接识别，以及组件卸载后的连接清理。
 */
interface OnlineWebSocketConfig {
  url: string
}

interface OnlinePresencePayload {
  event?: string
  onlineCount?: unknown
  onlineUserCount?: unknown
  onlineUsers?: unknown
}

export interface OnlinePresenceUser {
  account: string
  userName: string
  avatarUrl: string | null
  bannerUrl: string | null
  bio: string | null
}

const CONFIG_PATH = '/api/system/online-websocket'
const HEARTBEAT_INTERVAL_MS = 25_000
const STALE_CONNECTION_MS = 60_000
const MAX_RECONNECT_DELAY_MS = 30_000

async function fetchOnlineWebSocketConfig(
  request: typeof $fetch,
  accessToken: string
): Promise<OnlineWebSocketConfig> {
  const runtimeConfig = useRuntimeConfig()
  if (runtimeConfig.public.capacitor !== true) {
    return request<OnlineWebSocketConfig>(CONFIG_PATH, {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 5000,
      retry: 0
    })
  }

  const response = await request<{
    data?: { ticket?: unknown }
  }>('/api/system/online-websocket/ticket', {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 5000,
    retry: 0
  })
  const ticket = typeof response.data?.ticket === 'string' ? response.data.ticket : ''
  if (!ticket) throw new Error('在线连接票据签发失败')

  const base = String(runtimeConfig.public.apiBase || '').trim().replace(/\/+$/, '')
  const backend = new URL(base)
  backend.protocol = backend.protocol === 'https:' ? 'wss:' : 'ws:'
  backend.pathname = `${backend.pathname.replace(/\/+$/, '')}/ws/online`
  backend.searchParams.set('ticket', ticket)
  return { url: backend.toString() }
}

export function useOnlinePresenceState() {
  const onlineCount = useState<number | null>('online-presence-count', () => null)
  const onlineUserCount = useState<number>('online-presence-user-count', () => 0)
  const onlineUsers = useState<OnlinePresenceUser[]>('online-presence-users', () => [])
  const connected = useState<boolean>('online-presence-connected', () => false)
  return {
    onlineCount,
    onlineUserCount,
    onlineUsers,
    connected
  }
}

export function useOnlinePresence() {
  const { $api } = useNuxtApp()
  const {
    onlineCount,
    onlineUserCount,
    onlineUsers,
    connected
  } = useOnlinePresenceState()
  const { isLoggedIn, accessToken } = useAuthSession()

  if (!import.meta.client) {
    return {
      onlineCount,
      onlineUserCount,
      onlineUsers,
      connected
    }
  }

  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined
  let reconnectAttempt = 0
  let connectAttempt = 0
  let lastMessageAt = 0
  let disposed = false

  const clearHeartbeat = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = undefined
    }
  }

  const scheduleReconnect = () => {
    if (disposed || !accessToken.value || reconnectTimer) return
    const delay = Math.min(
      1000 * (2 ** Math.min(reconnectAttempt, 5)),
      MAX_RECONNECT_DELAY_MS
    )
    const jitter = Math.floor(Math.random() * 400)
    reconnectAttempt += 1
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined
      void connect()
    }, delay + jitter)
  }

  const startHeartbeat = (activeSocket: WebSocket) => {
    clearHeartbeat()
    heartbeatTimer = setInterval(() => {
      if (socket !== activeSocket || activeSocket.readyState !== WebSocket.OPEN) return
      if (Date.now() - lastMessageAt > STALE_CONNECTION_MS) {
        activeSocket.close()
        return
      }
      activeSocket.send('ping')
    }, HEARTBEAT_INTERVAL_MS)
  }

  const handleMessage = (activeSocket: WebSocket, event: MessageEvent) => {
    if (socket !== activeSocket || typeof event.data !== 'string') return
    try {
      const payload = JSON.parse(event.data) as OnlinePresencePayload
      if (typeof payload.onlineCount !== 'number'
        || !Number.isSafeInteger(payload.onlineCount)
        || payload.onlineCount < 0) {
        return
      }
      lastMessageAt = Date.now()
      onlineCount.value = payload.onlineCount
      onlineUserCount.value = typeof payload.onlineUserCount === 'number'
        && Number.isSafeInteger(payload.onlineUserCount)
        && payload.onlineUserCount >= 0
        ? payload.onlineUserCount
        : 0
      onlineUsers.value = Array.isArray(payload.onlineUsers)
        ? payload.onlineUsers.filter((value): value is OnlinePresenceUser => {
            if (typeof value !== 'object' || value === null) return false
            const user = value as Record<string, unknown>
            return typeof user.account === 'string'
              && typeof user.userName === 'string'
              && (user.avatarUrl === undefined || typeof user.avatarUrl === 'string' || user.avatarUrl === null)
              && (user.bannerUrl === undefined || typeof user.bannerUrl === 'string' || user.bannerUrl === null)
              && (user.bio === undefined || typeof user.bio === 'string' || user.bio === null)
          })
        : []
      connected.value = true
    } catch {
      // 非约定消息直接忽略，保持连接继续接收状态更新。
    }
  }

  const connect = async () => {
    if (disposed
      || !isLoggedIn.value
      || !accessToken.value
      || socket?.readyState === WebSocket.OPEN
      || socket?.readyState === WebSocket.CONNECTING) {
      return
    }

    const currentAttempt = ++connectAttempt
    try {
      const config = await fetchOnlineWebSocketConfig($api, accessToken.value)
      if (disposed || currentAttempt !== connectAttempt || !config.url) return

      const activeSocket = new WebSocket(config.url)
      socket = activeSocket
      activeSocket.onopen = () => {
        if (socket !== activeSocket) return
        connected.value = true
        reconnectAttempt = 0
        lastMessageAt = Date.now()
        startHeartbeat(activeSocket)
      }
      activeSocket.onmessage = event => handleMessage(activeSocket, event)
      activeSocket.onerror = () => {
        if (socket === activeSocket) activeSocket.close()
      }
      activeSocket.onclose = () => {
        if (socket !== activeSocket) return
        socket = null
        connected.value = false
        onlineUserCount.value = 0
        onlineUsers.value = []
        clearHeartbeat()
        scheduleReconnect()
      }
    } catch {
      connected.value = false
      scheduleReconnect()
    }
  }

  watch(accessToken, () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = undefined
    }
    connectAttempt += 1
    const activeSocket = socket
    socket = null
    activeSocket?.close()
    clearHeartbeat()
    connected.value = false
    onlineCount.value = null
    onlineUserCount.value = 0
    onlineUsers.value = []
    reconnectAttempt = 0
    if (!disposed && accessToken.value) void connect()
  })

  onMounted(() => {
    void connect()
  })

  onBeforeUnmount(() => {
    disposed = true
    connectAttempt += 1
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = undefined
    }
    clearHeartbeat()
    connected.value = false
    onlineCount.value = null
    onlineUserCount.value = 0
    onlineUsers.value = []
    const activeSocket = socket
    socket = null
    activeSocket?.close()
  })

  return {
    onlineCount,
    onlineUserCount,
    onlineUsers,
    connected
  }
}
