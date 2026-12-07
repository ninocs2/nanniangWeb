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
}

const CONFIG_PATH = '/api/system/online-websocket'
const HEARTBEAT_INTERVAL_MS = 25_000
const STALE_CONNECTION_MS = 60_000
const MAX_RECONNECT_DELAY_MS = 30_000

export function useOnlinePresence() {
  const onlineCount = useState<number | null>('online-presence-count', () => null)
  const connected = useState<boolean>('online-presence-connected', () => false)

  if (!import.meta.client) {
    return {
      onlineCount,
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
    if (disposed || reconnectTimer) return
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
      connected.value = true
    } catch {
      // 非约定消息直接忽略，保持连接继续接收状态更新。
    }
  }

  const connect = async () => {
    if (disposed
      || socket?.readyState === WebSocket.OPEN
      || socket?.readyState === WebSocket.CONNECTING) {
      return
    }

    const currentAttempt = ++connectAttempt
    try {
      const config = await $fetch<OnlineWebSocketConfig>(CONFIG_PATH, {
        timeout: 5000,
        retry: 0
      })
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
        clearHeartbeat()
        scheduleReconnect()
      }
    } catch {
      connected.value = false
      scheduleReconnect()
    }
  }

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
    const activeSocket = socket
    socket = null
    activeSocket?.close()
  })

  return {
    onlineCount,
    connected
  }
}
