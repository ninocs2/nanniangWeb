import type { ApiResponse } from './types'

export type NotificationType = 'ANNOUNCEMENT' | 'SYSTEM' | 'PRIVATE'

export interface NotificationUnread {
  total: number
  announcement: number
  system: number
  privateMessage: number
  interactions?: Record<string, number>
}

export interface NotificationActor {
  account: string
  userName: string | null
  avatarUrl: string
}

export interface NotificationItem {
  id: string
  type: NotificationType
  title: string
  content: string
  level: string
  senderAccount: string | null
  senderName: string | null
  senderAvatarUrl: string | null
  actors?: NotificationActor[]
  occurredAt: string
  read: boolean
  eventType: 'ANNOUNCEMENT' | 'FOLLOW' | 'COMMENT' | 'LIKE' | 'REPOST' | 'FAVORITE' | 'SYSTEM' | 'PRIVATE'
  targetDynamicId: number | null
}

export interface HeaderAnnouncement {
  id: string
  title: string
  content: string
  level: string
  publishedAt: string
  expiresAt: string | null
}

export interface ConversationPeer {
  account: string
  userName: string
  avatarUrl: string
}

export interface PrivateChatMessage {
  id: string
  senderAccount: string
  senderName: string
  senderAvatarUrl: string
  content: string
  messageType: 'TEXT' | 'IMAGE' | 'VIDEO' | 'LOCATION'
  mediaUrl: string | null
  mediaMimeType: string | null
  mediaSizeBytes: number | null
  latitude: number | null
  longitude: number | null
  address: string | null
  occurredAt: string
  read: boolean
  mine: boolean
}

export interface SendPrivateMessageRequest {
  content: string
  mediaType?: 'IMAGE' | 'VIDEO'
  assetId?: number
  latitude?: number
  longitude?: number
  address?: string
}

export interface PrivateConversation {
  peer: ConversationPeer
  messages: PrivateChatMessage[]
}

export interface PrivateConversationPreview {
  account: string
  userName: string
  avatarUrl: string
  content: string
  occurredAt: string
  unreadCount: number
}

export const emptyNotificationUnread = (): NotificationUnread => ({
  total: 0,
  announcement: 0,
  system: 0,
  privateMessage: 0,
  interactions: {}
})

export function normalizeNotificationType(value: unknown): NotificationType {
  return String(value ?? '').trim().toUpperCase() as NotificationType
}

function isKnownNotificationType(value: unknown): value is NotificationType {
  return ['ANNOUNCEMENT', 'SYSTEM', 'PRIVATE'].includes(
    normalizeNotificationType(value)
  )
}

export function fetchNotificationUnread(
  request: typeof $fetch,
  accessToken: string,
  signal?: AbortSignal
): Promise<ApiResponse<NotificationUnread>> {
  return request<ApiResponse<NotificationUnread>>('/api/notifications/unread', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    signal,
    timeout: 10000,
    retry: 0
  })
}

export async function fetchNotifications(
  request: typeof $fetch,
  accessToken: string,
  limit = 50,
  offset = 0,
  type?: NotificationType,
  signal?: AbortSignal
): Promise<ApiResponse<NotificationItem[]>> {
  const response = await request<ApiResponse<NotificationItem[]>>('/api/notifications', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    query: {
      limit,
      offset,
      ...(type ? { type } : {})
    },
    signal,
    timeout: 10000,
    retry: 0
  })
  if (Array.isArray(response.data)) {
    return {
      ...response,
      data: response.data.map((item) => {
        const normalizedType = normalizeNotificationType(item.type)
        const legacySwapped = !isKnownNotificationType(normalizedType)
          && isKnownNotificationType(item.id)
          && /^\d+$/.test(String(item.type ?? ''))
        return {
          ...item,
          id: legacySwapped ? String(item.type) : item.id,
          type: legacySwapped
            ? normalizeNotificationType(item.id)
            : normalizedType
        }
      })
    }
  }
  return response
}

export function markNotificationRead(
  request: typeof $fetch,
  accessToken: string,
  type: NotificationType,
  id: string
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>(
    `/api/notifications/${encodeURIComponent(id)}/read`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      query: { type },
      retry: 0,
      timeout: 10000
    }
  )
}

export function markAllNotificationsRead(
  request: typeof $fetch,
  accessToken: string
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>('/api/notifications/read-all', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    retry: 0,
    timeout: 10000
  })
}

export function fetchHeaderAnnouncements(
  request: typeof $fetch,
  signal?: AbortSignal
): Promise<ApiResponse<HeaderAnnouncement[]>> {
  return request<ApiResponse<HeaderAnnouncement[]>>(
    '/api/notifications/header-announcements',
    {
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

export function sendPrivateMessage(
  request: typeof $fetch,
  accessToken: string,
  account: string,
  body: SendPrivateMessageRequest
): Promise<ApiResponse<{ id: string }>> {
  return request<ApiResponse<{ id: string }>>(
    `/api/notifications/private/${encodeURIComponent(account)}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      body,
      retry: 0,
      timeout: 10000
    }
  )
}

export function fetchPrivateConversation(
  request: typeof $fetch,
  accessToken: string,
  account: string,
  signal?: AbortSignal
): Promise<ApiResponse<PrivateConversation>> {
  return request<ApiResponse<PrivateConversation>>(
    `/api/notifications/private/${encodeURIComponent(account)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

export function fetchPrivateConversationList(
  request: typeof $fetch,
  accessToken: string,
  signal?: AbortSignal
): Promise<ApiResponse<PrivateConversationPreview[]>> {
  return request<ApiResponse<PrivateConversationPreview[]>>(
    '/api/notifications/private/conversation-list',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}
