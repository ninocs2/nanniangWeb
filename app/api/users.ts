import type { ApiResponse } from './types'
import type { AuthUser, LoginCodeSendResult } from './auth'

export interface RegionCount {
  adcode: string
  amount: number | null
  belowThreshold: boolean
}

export type UserSpaceResponse = ApiResponse<AuthUser>

export interface PublicUserProfile {
  account: string
  userName: string
  avatarUrl: string | null
  defaultUserBannerUrl: string | null
  bio: string | null
  birthday: string | null
  sexualOrientation: string | null
  createdAt: string | null
  ipLocation: string
  followingCount: number
  followerCount: number
  likesVisible?: boolean
  favoritesVisible?: boolean
  followersVisible?: boolean
  followingVisible?: boolean
}

export interface PublicUserActivity {
  id: string
  type: 'JOINED' | 'PROFILE_UPDATED' | string
  title: string
  occurredAt: string
  href?: string
}

export interface PublicUserSpace {
  profile: PublicUserProfile
  activities: PublicUserActivity[]
  blockedByOwner: boolean
}

export interface PublicUserFollowState {
  following: boolean
  followerCount: number
}

export interface PublicUserBlockState {
  blocked: boolean
}

export type PublicUserSpaceResponse = ApiResponse<PublicUserSpace>

export interface UpdateProfileRequest {
  userName: string
  avatarUrl: string
  defaultUserBannerUrl: string
  bio: string
  birthday: string | null
  sexualOrientation: string
  avatarAssetId: number | null
  bannerAssetId: number | null
}

export interface PrivacySettingsRequest {
  showLikes: boolean
  showFavorites: boolean
  showFollowers: boolean
  showFollowing: boolean
}

export interface UploadedProfileImage {
  assetId: number
  objectKey: string
  url: string
  assetPurpose: 'AVATAR' | 'BANNER'
  mimeType: string
  sizeBytes: number
  expiresAt: string
}

export interface OAuthBinding {
  provider: 'github' | 'google'
  label: string
  connected: boolean
  email: string | null
  updatedAt: string | null
}

export interface EmailChangeCodeRequest {
  email: string
  currentPassword: string
}

export interface EmailChangeRequest extends EmailChangeCodeRequest {
  code: string
}

export interface PasswordChangeRequest {
  currentPassword: string
  newPassword: string
}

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

export function normalizePublicAccount(value: string): string | null {
  const account = value.trim().replace(/^@/, '').toLowerCase()
  return /^[a-z0-9_]{4,32}$/.test(account) ? account : null
}

export function publicProfilePath(account: string): string {
  const normalized = normalizePublicAccount(account)
  return normalized ? `/@${encodeURIComponent(normalized)}` : '/'
}

export function fetchPublicUserSpace(
  request: typeof $fetch,
  account: string,
  accessToken?: string,
  signal?: AbortSignal
): Promise<PublicUserSpaceResponse> {
  const normalized = normalizePublicAccount(account)
  if (!normalized) {
    return Promise.reject(new Error('用户账户格式不正确'))
  }
  return request<PublicUserSpaceResponse>(
    `/api/users/public/${encodeURIComponent(normalized)}/space`,
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      signal,
      timeout: 10000,
      retry: 0
    }
  )
}

export function fetchPublicUserBlockState(
  request: typeof $fetch,
  accessToken: string,
  account: string,
  signal?: AbortSignal
): Promise<ApiResponse<PublicUserBlockState>> {
  return userBlockRequest(request, accessToken, account, 'GET', signal)
}

export function blockPublicUser(
  request: typeof $fetch,
  accessToken: string,
  account: string
): Promise<ApiResponse<PublicUserBlockState>> {
  return userBlockRequest(request, accessToken, account, 'POST')
}

export function unblockPublicUser(
  request: typeof $fetch,
  accessToken: string,
  account: string
): Promise<ApiResponse<PublicUserBlockState>> {
  return userBlockRequest(request, accessToken, account, 'DELETE')
}

function userBlockRequest(
  request: typeof $fetch,
  accessToken: string,
  account: string,
  method: 'GET' | 'POST' | 'DELETE',
  signal?: AbortSignal
): Promise<ApiResponse<PublicUserBlockState>> {
  const normalized = normalizePublicAccount(account)
  if (!normalized) {
    return Promise.reject(new Error('用户账户格式不正确'))
  }
  return request<ApiResponse<PublicUserBlockState>>(
    `/api/users/public/${encodeURIComponent(normalized)}/block`,
    {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      signal,
      timeout: 10000,
      retry: 0
    }
  )
}

export function fetchPublicUserFollowState(
  request: typeof $fetch,
  accessToken: string,
  account: string,
  signal?: AbortSignal
): Promise<ApiResponse<PublicUserFollowState>> {
  const normalized = normalizePublicAccount(account)
  if (!normalized) {
    return Promise.reject(new Error('用户账户格式不正确'))
  }
  return request<ApiResponse<PublicUserFollowState>>(
    `/api/users/public/${encodeURIComponent(normalized)}/follow`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      signal,
      timeout: 10000,
      retry: 0
    }
  )
}

export function togglePublicUserFollow(
  request: typeof $fetch,
  accessToken: string,
  account: string
): Promise<ApiResponse<PublicUserFollowState>> {
  const normalized = normalizePublicAccount(account)
  if (!normalized) {
    return Promise.reject(new Error('用户账户格式不正确'))
  }
  return request<ApiResponse<PublicUserFollowState>>(
    `/api/users/public/${encodeURIComponent(normalized)}/follow`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      timeout: 10000,
      retry: 0
    }
  )
}

export function updateCurrentUserProfile(
  request: typeof $fetch,
  accessToken: string,
  body: UpdateProfileRequest
): Promise<UserSpaceResponse> {
  return request<UserSpaceResponse>('/api/users/me/profile', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

export function uploadCurrentUserAvatar(
  request: typeof $fetch,
  accessToken: string,
  file: File
): Promise<ApiResponse<UploadedProfileImage>> {
  return uploadProfileImage(request, accessToken, file, 'avatar')
}

export function uploadCurrentUserBanner(
  request: typeof $fetch,
  accessToken: string,
  file: File
): Promise<ApiResponse<UploadedProfileImage>> {
  return uploadProfileImage(request, accessToken, file, 'banner')
}

function uploadProfileImage(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  type: 'avatar' | 'banner'
): Promise<ApiResponse<UploadedProfileImage>> {
  const form = new FormData()
  form.append('file', file)
  return request<ApiResponse<UploadedProfileImage>>(`/api/uploads/user/${type}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: form,
    retry: 0,
    timeout: 30000
  })
}

export function updateCurrentUserPrivacy(
  request: typeof $fetch,
  accessToken: string,
  body: PrivacySettingsRequest
): Promise<UserSpaceResponse> {
  return request<UserSpaceResponse>('/api/users/me/privacy', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 10000
  })
}

export function fetchOAuthBindings(
  request: typeof $fetch,
  accessToken: string
): Promise<ApiResponse<OAuthBinding[]>> {
  return request<ApiResponse<OAuthBinding[]>>('/api/users/me/bindings', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    retry: 0,
    timeout: 10000
  })
}

export function beginOAuthBinding(
  request: typeof $fetch,
  accessToken: string,
  provider: OAuthBinding['provider']
): Promise<ApiResponse<{ authorizeUrl: string }>> {
  return request<ApiResponse<{ authorizeUrl: string }>>(
    `/api/users/me/bindings/${provider}/authorize`,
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

export function unbindOAuthAccount(
  request: typeof $fetch,
  accessToken: string,
  provider: OAuthBinding['provider']
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>(`/api/users/me/bindings/${provider}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    retry: 0,
    timeout: 10000
  })
}

export function sendEmailChangeCode(
  request: typeof $fetch,
  accessToken: string,
  body: EmailChangeCodeRequest
): Promise<ApiResponse<LoginCodeSendResult>> {
  return request<ApiResponse<LoginCodeSendResult>>('/api/users/me/email/code', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

export function changeCurrentUserEmail(
  request: typeof $fetch,
  accessToken: string,
  body: EmailChangeRequest
): Promise<UserSpaceResponse> {
  return request<UserSpaceResponse>('/api/users/me/email', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

export function changeCurrentUserPassword(
  request: typeof $fetch,
  accessToken: string,
  body: PasswordChangeRequest
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>('/api/users/me/password', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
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
