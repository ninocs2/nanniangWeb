import type { ApiResponse } from './types'

export interface DynamicLocation {
  latitude: number
  longitude: number
  address: string
  province: string
  city: string
  district: string
  adcode: string
}

export interface CreateDynamicRequest {
  content: string
  latitude: number | null
  longitude: number | null
  address: string | null
  province: string | null
  city: string | null
  district: string | null
  adcode: string | null
  media: DynamicMediaRequest[]
}

export interface DynamicMediaRequest {
  assetId: number
  mediaType: 'IMAGE' | 'VIDEO'
}

export interface DynamicMedia {
  id: number
  mediaType: 'IMAGE' | 'VIDEO'
  url: string
  mimeType: string | null
  sizeBytes: number
}

export interface DynamicItem {
  id: number
  userAccount: string
  userName: string
  userAvatarUrl: string | null
  content: string
  repostComment: string | null
  pinned: boolean
  latitude: number | null
  longitude: number | null
  address: string | null
  province: string | null
  city: string | null
  district: string | null
  adcode: string | null
  createdAt: string
  likeCount: number
  commentCount: number
  favoriteCount: number
  repostCount: number
  media: DynamicMedia[]
}

export interface UploadedDynamicMedia {
  assetId: number
  objectKey: string
  url: string
  mediaType: 'IMAGE' | 'VIDEO'
  mimeType: string
  sizeBytes: number
  expiresAt: string
}

interface DynamicUploadTicket {
  assetId: number
  objectKey: string
  uploadUrl: string
  headers: Record<string, string>
  expiresAt: string
}

export interface DynamicComment {
  id: number
  userAccount: string
  userName: string
  avatarUrl: string | null
  content: string
  parentId: number | null
  replyToUserId: number | null
  replyToUserName: string | null
  createdAt: string
  replies: DynamicComment[]
}

export interface DynamicCommentPreview {
  id: number
  userAccount: string
  userName: string
  userAvatarUrl: string | null
  content: string
  createdAt: string
}

export interface DynamicCommentSummary {
  dynamicId: number
  commentCount: number
  comments: DynamicCommentPreview[]
}

export interface DynamicInteractionState {
  followingAuthor: boolean
  followerCount: number
  likeCount: number
  liked: boolean
  favoriteCount: number
  favorited: boolean
  repostCount: number
  reposted: boolean
  repostComment: string | null
}

export type DynamicInteractionAction = 'follow' | 'like' | 'favorite'

export function dynamicVideoThumbnailUrl(mediaId: string | number): string {
  return `/api/dynamics/media/${encodeURIComponent(String(mediaId))}/thumbnail`
}

export function createDynamic(
  request: typeof $fetch,
  accessToken: string,
  body: CreateDynamicRequest
): Promise<ApiResponse<DynamicItem>> {
  return request<ApiResponse<DynamicItem>>('/api/dynamics', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

export function fetchPublicDynamics(
  request: typeof $fetch,
  account: string,
  limit = 50,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicItem[]>> {
  return request<ApiResponse<DynamicItem[]>>(
    `/api/dynamics/public/${encodeURIComponent(account)}`,
    {
      query: { limit },
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

export function fetchPublicUserLikes(
  request: typeof $fetch,
  account: string,
  limit = 50,
  accessToken?: string,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicItem[]>> {
  return fetchPublicInteractionDynamics(
    request, account, 'likes', limit, accessToken, signal
  )
}

export function fetchPublicUserFavorites(
  request: typeof $fetch,
  account: string,
  limit = 50,
  accessToken?: string,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicItem[]>> {
  return fetchPublicInteractionDynamics(
    request, account, 'favorites', limit, accessToken, signal
  )
}

export function fetchPublicUserReposts(
  request: typeof $fetch,
  account: string,
  limit = 50,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicItem[]>> {
  return request<ApiResponse<DynamicItem[]>>(
    `/api/dynamics/public/${encodeURIComponent(account)}/reposts`,
    {
      query: { limit },
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

function fetchPublicInteractionDynamics(
  request: typeof $fetch,
  account: string,
  type: 'likes' | 'favorites',
  limit: number,
  accessToken?: string,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicItem[]>> {
  return request<ApiResponse<DynamicItem[]>>(
    `/api/dynamics/public/${encodeURIComponent(account)}/${type}`,
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      query: { limit },
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

export function fetchPublicDynamicsFeed(
  request: typeof $fetch,
  limit = 60,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicItem[]>> {
  return request<ApiResponse<DynamicItem[]>>('/api/dynamics/public', {
    query: { limit },
    signal,
    retry: 0,
    timeout: 10000
  })
}

export function fetchDynamicCommentSummaries(
  request: typeof $fetch,
  dynamicIds: Array<string | number>,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicCommentSummary[]>> {
  return request<ApiResponse<DynamicCommentSummary[]>>('/api/dynamics/comments/summaries', {
    query: {
      ids: dynamicIds.join(',')
    },
    signal,
    retry: 0,
    timeout: 10000
  })
}

export function fetchDynamicDetail(
  request: typeof $fetch,
  id: string | number,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicItem>> {
  return request<ApiResponse<DynamicItem>>(
    `/api/dynamics/${encodeURIComponent(String(id))}`,
    {
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

export function deleteDynamic(
  request: typeof $fetch,
  accessToken: string,
  dynamicId: string | number
): Promise<ApiResponse<{ id: string }>> {
  return request<ApiResponse<{ id: string }>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      retry: 0,
      timeout: 10000
    }
  )
}

export function setDynamicPinned(
  request: typeof $fetch,
  accessToken: string,
  dynamicId: string | number,
  pinned: boolean
): Promise<ApiResponse<DynamicItem>> {
  return request<ApiResponse<DynamicItem>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/pin`,
    {
      method: pinned ? 'POST' : 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      retry: 0,
      timeout: 10000
    }
  )
}

export function fetchDynamicInteractions(
  request: typeof $fetch,
  dynamicId: string | number,
  accessToken?: string,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicInteractionState>> {
  return request<ApiResponse<DynamicInteractionState>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/interactions`,
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

export function toggleDynamicInteraction(
  request: typeof $fetch,
  accessToken: string,
  dynamicId: string | number,
  action: DynamicInteractionAction
): Promise<ApiResponse<DynamicInteractionState>> {
  return request<ApiResponse<DynamicInteractionState>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/interactions/${action}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      retry: 0,
      timeout: 10000
    }
  )
}

export function setDynamicRepost(
  request: typeof $fetch,
  accessToken: string,
  dynamicId: string | number,
  content: string
): Promise<ApiResponse<DynamicInteractionState>> {
  return request<ApiResponse<DynamicInteractionState>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/interactions/repost`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      body: { content },
      retry: 0,
      timeout: 10000
    }
  )
}

export function removeDynamicRepost(
  request: typeof $fetch,
  accessToken: string,
  dynamicId: string | number
): Promise<ApiResponse<DynamicInteractionState>> {
  return request<ApiResponse<DynamicInteractionState>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/interactions/repost`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      retry: 0,
      timeout: 10000
    }
  )
}

export function uploadDynamicImage(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  onProgress?: UploadProgressHandler
): Promise<ApiResponse<UploadedDynamicMedia>> {
  return uploadDynamicMedia(request, accessToken, file, 'image', onProgress)
}

export function uploadDynamicVideo(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  onProgress?: UploadProgressHandler
): Promise<ApiResponse<UploadedDynamicMedia>> {
  return uploadDynamicMedia(request, accessToken, file, 'video', onProgress)
}

export function discardUploadedAssets(
  request: typeof $fetch,
  accessToken: string,
  assetIds: number[]
): Promise<ApiResponse<{ deleted: number }>> {
  return request<ApiResponse<{ deleted: number }>>('/api/uploads/assets/discard', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: { assetIds },
    retry: 0,
    timeout: 10000
  })
}

export type UploadProgressHandler = (progress: number) => void

function uploadDynamicMedia(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  type: 'image' | 'video',
  onProgress?: UploadProgressHandler
): Promise<ApiResponse<UploadedDynamicMedia>> {
  if (import.meta.client) {
    return uploadDynamicMediaDirect(
      request,
      accessToken,
      file,
      type,
      onProgress
    )
  }
  const form = new FormData()
  form.append('file', file)
  return request<ApiResponse<UploadedDynamicMedia>>(`/api/uploads/dynamic/${type}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: form,
    retry: 0,
    timeout: 210000
  })
}

async function uploadDynamicMediaDirect(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  type: 'image' | 'video',
  onProgress?: UploadProgressHandler
): Promise<ApiResponse<UploadedDynamicMedia>> {
  const ticketResponse = await request<ApiResponse<DynamicUploadTicket>>(
    '/api/uploads/dynamic/presign',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      body: {
        mediaType: type === 'image' ? 'IMAGE' : 'VIDEO',
        contentType: file.type,
        sizeBytes: file.size
      },
      retry: 0,
      timeout: 15000
    }
  )
  if (!['0', '200'].includes(String(ticketResponse.code)) || !ticketResponse.data) {
    throw new Error(ticketResponse.message || ticketResponse.msg || '创建上传任务失败')
  }

  const ticket = ticketResponse.data
  try {
    await putFileToRustFs(ticket, file, onProgress)
    const completed = await request<ApiResponse<UploadedDynamicMedia>>(
      '/api/uploads/dynamic/complete',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`
        },
        body: { assetId: ticket.assetId },
        retry: 0,
        timeout: 30000
      }
    )
    if (!['0', '200'].includes(String(completed.code)) || !completed.data) {
      throw new Error(completed.message || completed.msg || '媒体校验失败')
    }
    return completed
  } catch (error) {
    void discardUploadedAssets(request, accessToken, [ticket.assetId]).catch(() => undefined)
    throw error
  }
}

function putFileToRustFs(
  ticket: DynamicUploadTicket,
  file: File,
  onProgress?: UploadProgressHandler
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', ticket.uploadUrl)
    xhr.timeout = 210000
    for (const [name, value] of Object.entries(ticket.headers)) {
      xhr.setRequestHeader(name, value)
    }
    onProgress?.(0)
    xhr.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable) return
      onProgress?.(Math.round((event.loaded / event.total) * 100))
    })
    xhr.addEventListener('load', () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`文件直传失败 (${xhr.status})`))
        return
      }
      onProgress?.(100)
      resolve()
    })
    xhr.addEventListener('error', () => reject(new Error('文件直传网络异常')))
    xhr.addEventListener('timeout', () => reject(new Error('文件直传超时')))
    xhr.send(file)
  })
}

export function fetchDynamicComments(
  request: typeof $fetch,
  dynamicId: string | number,
  signal?: AbortSignal
): Promise<ApiResponse<DynamicComment[]>> {
  return request<ApiResponse<DynamicComment[]>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/comments`,
    {
      signal,
      retry: 0,
      timeout: 10000
    }
  )
}

export function createDynamicComment(
  request: typeof $fetch,
  accessToken: string,
  dynamicId: string | number,
  content: string,
  parentId: number | null = null
): Promise<ApiResponse<{ id: string }>> {
  return request<ApiResponse<{ id: string }>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/comments`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      body: { content, parentId },
      retry: 0,
      timeout: 10000
    }
  )
}

export function deleteDynamicComment(
  request: typeof $fetch,
  accessToken: string,
  dynamicId: string | number,
  commentId: string | number
): Promise<ApiResponse<{ id: string }>> {
  return request<ApiResponse<{ id: string }>>(
    `/api/dynamics/${encodeURIComponent(String(dynamicId))}/comments/${encodeURIComponent(String(commentId))}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      retry: 0,
      timeout: 10000
    }
  )
}
