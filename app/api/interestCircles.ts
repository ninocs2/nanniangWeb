import type { ApiResponse } from './types'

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
  /** 以下字段为后续圈内内容接口预留，当前后端未返回。 */
  title?: string | null
  contentType?: 'SHARE' | 'DISCOVERY' | 'RECOMMENDATION' | 'MEETUP' | string | null
  mediaUrls?: string[]
  meetupAt?: string | null
  location?: string | null
  participantCount?: number | null
  recruitStatus?: string | null
}

export interface InterestCircleRoom extends InterestCircle {
  talks: InterestCirclePost[]
  meetups: InterestCirclePost[]
}

export interface InterestCircleMembership {
  circleId: string
  memberCount: number
  joined: boolean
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
