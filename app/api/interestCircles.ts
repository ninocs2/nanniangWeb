import type { ApiResponse } from './types'
import {
  readMediaDimensions,
  uploadFileWithPresignedFlow,
  type PresignedUploadTicket,
  type UploadProgressHandler
} from '@/utils/presigned-upload'

export interface InterestCircle {
  id: string
  name: string
  slug: string
  category: string
  description: string
  icon: string
  accentColor: string
  backgroundImages: string[]
  memberCount: number
  joined: boolean
}

export interface InterestCirclePost {
  id: number
  content: string
  userAccount: string
  userName: string
  avatarUrl: string | null
  createdAt: string
  updatedAt?: string | null
  title?: string | null
  contentType?: InterestCircleContentType | string | null
  mediaUrls?: string[]
  meetupAt?: string | null
  location?: string | null
  capacity?: number | null
  participantCount?: number | null
  recruitStatus?: string | null
  joinedByViewer?: boolean
}

export interface InterestCircleRoom extends InterestCircle {
  talks: InterestCirclePost[]
  meetups: InterestCirclePost[]
}

export type InterestCircleContentType
  = | 'TALK'
    | 'DISCOVERY'
    | 'RECOMMENDATION'
    | 'MEETUP'

export interface InterestCircleCursorPage<T> {
  items: T[]
  nextCursor: string | null
  hasMore: boolean
}

export interface InterestCircleMember {
  account: string
  userName: string
  avatarUrl: string | null
  joinedAt: string
}

export interface InterestCirclePostRequest {
  contentType: Exclude<InterestCircleContentType, 'MEETUP'>
  title?: string | null
  content: string
  mediaUrls?: string[]
  mediaAssetIds?: number[]
}

export interface InterestCircleMeetupRequest {
  title: string
  description: string
  startAt: string
  location: string
  capacity: number
  mediaUrls?: string[]
  mediaAssetIds?: number[]
}

export interface InterestCircleMeetupSignup {
  postId: number
  participantCount: number
  capacity: number
  joined: boolean
  recruitStatus: string
}

export interface UploadedInterestCircleImage {
  assetId: number
  objectKey: string
  url: string
  mediaType: 'IMAGE'
  mimeType: string
  sizeBytes: number
  width: number | null
  height: number | null
  expiresAt: string
}

interface CircleImageUploadTicket extends PresignedUploadTicket {
  objectKey: string
  expiresAt: string
}

export interface InterestCircleMembership {
  circleId: string
  memberCount: number
  joined: boolean
}

export async function uploadInterestCircleImage(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  onProgress?: UploadProgressHandler
): Promise<ApiResponse<UploadedInterestCircleImage>> {
  const dimensions = await readMediaDimensions(file, 'image').catch(() => ({
    width: null,
    height: null
  }))
  return uploadFileWithPresignedFlow<
    UploadedInterestCircleImage,
    CircleImageUploadTicket
  >({
    request,
    accessToken,
    file,
    onProgress,
    createPath: '/api/uploads/circle/presign',
    createBody: {
      contentType: file.type,
      sizeBytes: file.size
    },
    completePath: '/api/uploads/circle/complete',
    completeBody: ticket => ({
      assetId: ticket.assetId,
      width: dimensions.width,
      height: dimensions.height
    }),
    discardPath: '/api/uploads/assets/discard',
    discardBody: ticket => ({ assetIds: [ticket.assetId] })
  })
}

export function discardInterestCircleImageAssets(
  request: typeof $fetch,
  accessToken: string,
  assetIds: number[]
): Promise<ApiResponse<{ deleted: number }>> {
  return request<ApiResponse<{ deleted: number }>>('/api/uploads/assets/discard', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: { assetIds },
    retry: 0,
    timeout: 10000
  })
}

/**
 * 读取公开兴趣圈列表。数据库中的运营字段会原样传给页面。
 */
export async function fetchInterestCircles(
  request: typeof $fetch,
  signal?: AbortSignal
): Promise<InterestCircle[]> {
  const response = await request<ApiResponse<InterestCircle[]>>('/api/circles', {
    signal,
    retry: 0,
    timeout: 10000
  })
  if (!['0', '200'].includes(String(response.code)) || !Array.isArray(response.data)) {
    throw new Error(response.message || response.msg || '兴趣圈加载失败')
  }
  return response.data
}

/**
 * 读取圈子房间详情。登录用户会额外得到 joined 状态。
 */
export async function fetchInterestCircleRoom(
  request: typeof $fetch,
  slug: string,
  accessToken?: string,
  signal?: AbortSignal
): Promise<InterestCircleRoom> {
  const response = await request<ApiResponse<InterestCircleRoom>>(
    `/api/circles/${encodeURIComponent(slug)}`,
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      signal,
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '圈子加载失败')
  }
  return response.data
}

/** 在圈子详情内加入。 */
export async function joinInterestCircle(
  request: typeof $fetch,
  slug: string,
  accessToken: string
): Promise<InterestCircleMembership> {
  const response = await request<ApiResponse<InterestCircleMembership>>(
    `/api/circles/${encodeURIComponent(slug)}/join`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '加入圈子失败')
  }
  return response.data
}

/** 在圈子详情内离开。 */
export async function leaveInterestCircle(
  request: typeof $fetch,
  slug: string,
  accessToken: string
): Promise<InterestCircleMembership> {
  const response = await request<ApiResponse<InterestCircleMembership>>(
    `/api/circles/${encodeURIComponent(slug)}/join`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '离开圈子失败')
  }
  return response.data
}

/** 在“说说”里发一句话。 */
export async function createInterestCircleTalk(
  request: typeof $fetch,
  slug: string,
  accessToken: string,
  content: string
): Promise<number> {
  const response = await request<ApiResponse<number>>(
    `/api/circles/${encodeURIComponent(slug)}/talks`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: { content },
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code))
    || !Number.isSafeInteger(response.data)) {
    throw new Error(response.message || response.msg || '发送失败')
  }
  return response.data as number
}

/**
 * 读取圈子统一内容流。首次请求不传 cursor，后续原样使用 nextCursor。
 */
export async function fetchInterestCirclePosts(
  request: typeof $fetch,
  slug: string,
  options: {
    type?: InterestCircleContentType | null
    cursor?: string | null
    limit?: number
    accessToken?: string
    signal?: AbortSignal
  } = {}
): Promise<InterestCircleCursorPage<InterestCirclePost>> {
  const response = await request<ApiResponse<InterestCircleCursorPage<InterestCirclePost>>>(
    `/api/circles/${encodeURIComponent(slug)}/posts`,
    {
      headers: options.accessToken
        ? { Authorization: `Bearer ${options.accessToken}` }
        : undefined,
      query: {
        type: options.type || undefined,
        cursor: options.cursor || undefined,
        limit: options.limit ?? 20
      },
      signal: options.signal,
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code))
    || !response.data
    || !Array.isArray(response.data.items)) {
    throw new Error(response.message || response.msg || '圈子内容加载失败')
  }
  return response.data
}

export async function fetchInterestCirclePost(
  request: typeof $fetch,
  slug: string,
  postId: number,
  accessToken?: string,
  signal?: AbortSignal
): Promise<InterestCirclePost> {
  const response = await request<ApiResponse<InterestCirclePost>>(
    `/api/circles/${encodeURIComponent(slug)}/posts/${postId}`,
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      signal,
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '帖子加载失败')
  }
  return response.data
}

export async function createInterestCirclePost(
  request: typeof $fetch,
  slug: string,
  accessToken: string,
  body: InterestCirclePostRequest
): Promise<InterestCirclePost> {
  const response = await request<ApiResponse<InterestCirclePost>>(
    `/api/circles/${encodeURIComponent(slug)}/posts`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body,
      retry: 0,
      timeout: 15000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '发布失败')
  }
  return response.data
}

export async function createInterestCircleMeetup(
  request: typeof $fetch,
  slug: string,
  accessToken: string,
  body: InterestCircleMeetupRequest
): Promise<InterestCirclePost> {
  const response = await request<ApiResponse<InterestCirclePost>>(
    `/api/circles/${encodeURIComponent(slug)}/meetups`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body,
      retry: 0,
      timeout: 15000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '约玩创建失败')
  }
  return response.data
}

export async function signupInterestCircleMeetup(
  request: typeof $fetch,
  slug: string,
  postId: number,
  accessToken: string
): Promise<InterestCircleMeetupSignup> {
  const response = await request<ApiResponse<InterestCircleMeetupSignup>>(
    `/api/circles/${encodeURIComponent(slug)}/meetups/${postId}/signups`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '报名失败')
  }
  return response.data
}

export async function cancelInterestCircleMeetupSignup(
  request: typeof $fetch,
  slug: string,
  postId: number,
  accessToken: string
): Promise<InterestCircleMeetupSignup> {
  const response = await request<ApiResponse<InterestCircleMeetupSignup>>(
    `/api/circles/${encodeURIComponent(slug)}/meetups/${postId}/signups`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error(response.message || response.msg || '取消报名失败')
  }
  return response.data
}

export async function fetchInterestCircleMembers(
  request: typeof $fetch,
  slug: string,
  cursor?: string | null,
  limit = 20,
  signal?: AbortSignal
): Promise<InterestCircleCursorPage<InterestCircleMember>> {
  const response = await request<ApiResponse<InterestCircleCursorPage<InterestCircleMember>>>(
    `/api/circles/${encodeURIComponent(slug)}/members`,
    {
      query: {
        cursor: cursor || undefined,
        limit
      },
      signal,
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code))
    || !response.data
    || !Array.isArray(response.data.items)) {
    throw new Error(response.message || response.msg || '成员加载失败')
  }
  return response.data
}

export async function fetchInterestCircleMeetupParticipants(
  request: typeof $fetch,
  slug: string,
  postId: number,
  cursor?: string | null,
  limit = 20,
  signal?: AbortSignal
): Promise<InterestCircleCursorPage<InterestCircleMember>> {
  const response = await request<ApiResponse<InterestCircleCursorPage<InterestCircleMember>>>(
    `/api/circles/${encodeURIComponent(slug)}/meetups/${postId}/participants`,
    {
      query: {
        cursor: cursor || undefined,
        limit
      },
      signal,
      retry: 0,
      timeout: 10000
    }
  )
  if (!['0', '200'].includes(String(response.code))
    || !response.data
    || !Array.isArray(response.data.items)) {
    throw new Error(response.message || response.msg || '参与者加载失败')
  }
  return response.data
}
