import type { ApiResponse } from './types'
import type { AuthUser } from './auth'

export interface RegionCount {
  adcode: string
  amount: number | null
  belowThreshold: boolean
}

export type UserSpaceResponse = ApiResponse<AuthUser>

export function fetchCurrentUserSpace(
  request: typeof $fetch,
  accessToken: string,
  signal?: AbortSignal
): Promise<UserSpaceResponse> {
  return request<UserSpaceResponse>('/api/users/me/space', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    signal,
    timeout: 10000,
    retry: 0
  })
}

export async function fetchRegionStatistics(
  request: typeof $fetch,
  signal?: AbortSignal
): Promise<RegionCount[]> {
  const response = await request<ApiResponse<RegionCount[]>>('/api/users/region-statistics', {
    signal,
    timeout: 15000,
    retry: 0
  })
  if (!['0', '200'].includes(String(response.code)) || !Array.isArray(response.data)) {
    throw new Error('地区人数加载失败')
  }
  const codes = new Set<string>()
  for (const row of response.data) {
    if (!row || !/^\d{6}$/.test(row.adcode) || codes.has(row.adcode)
      || typeof row.belowThreshold !== 'boolean'
      || (row.belowThreshold && row.amount !== null)
      || (row.amount !== null && (!Number.isSafeInteger(row.amount) || row.amount < 10))) {
      throw new Error('地区人数格式异常')
    }
    codes.add(row.adcode)
  }
  return response.data
}
