/**
 * 管理全局通知未读统计，按登录状态获取公告、系统通知和私信未读数；
 * 获取失败时保留上一次的有效结果。
 */
import {
  emptyNotificationUnread,
  fetchNotificationUnread,
  type NotificationUnread
} from '@/api/notifications'

export function useNotificationUnread() {
  const state = useState<NotificationUnread>('notification-unread', emptyNotificationUnread)
  const { isLoggedIn, accessToken } = useAuthSession()
  const { $api } = useNuxtApp()
  const unread = computed(() => state.value)
  const loading = useState('notification-unread-loading', () => false)

  const setUnread = (value: NotificationUnread) => {
    state.value = {
      total: Math.max(0, value.total),
      announcement: Math.max(0, value.announcement),
      system: Math.max(0, value.system),
      privateMessage: Math.max(0, value.privateMessage),
      interactions: Object.fromEntries(
        Object.entries(value.interactions ?? {}).map(([type, count]) => [
          type,
          Math.max(0, Math.trunc(Number(count) || 0))
        ])
      )
    }
  }

  const refresh = () => {
    if (loading.value) return Promise.resolve()
    if (!isLoggedIn.value || !accessToken.value) {
      state.value = emptyNotificationUnread()
      return Promise.resolve()
    }

    loading.value = true
    return (async () => {
      try {
        const response = await fetchNotificationUnread($api, accessToken.value)
        if (['0', '200'].includes(String(response.code)) && response.data) {
          setUnread(response.data)
        }
      } catch {
        // 未读统计是增强信息，失败时保留上次结果。
      }
    })().finally(() => {
      loading.value = false
    })
  }

  return {
    unread,
    refresh,
    setUnread
  }
}
