import type { ApiResponse } from './types'
import type { AuthUser, LoginCodeSendResult } from './auth'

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
  location: string
  /** 省级属地，例如「广西壮族自治区」。 */
  ipProvince?: string | null
  /** 仅当访问者获授权时才有市级属地，否则为 null。 */
  ipCity?: string | null
  /** 当前访问者是否能看到市级属地。 */
  cityIpVisible?: boolean
  /** 是否因为同好认证门槛隐藏了市级属地。 */
  locationProtected?: boolean
  /** 被查看用户是否已通过同好认证。 */
  communityVerified?: boolean
  socialLinks: PublicSocialLink[]
  followingCount: number
  followerCount: number
  likesVisible?: boolean
  favoritesVisible?: boolean
  followersVisible?: boolean
  followingVisible?: boolean
}

export interface PublicSocialLink {
  provider: 'github' | 'telegram' | 'x'
  label: string
  url: string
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
  contentRestricted?: boolean
  restriction?: {
    type: string
    typeLabel: string
    reason: string
    expiresAt: string | null
  } | null
}

export interface PublicUserFollowState {
  following: boolean
  followerCount: number
}

export interface PublicUserBlockState {
  blocked: boolean
}

export interface UserRestrictionStatus {
  id: number
  account: string
  type: 'MUTE' | 'LOGIN_DENY' | 'FREEZE' | string
  typeLabel: string
  reason: string
  spaceVisible: boolean
  contentAction: 'KEEP' | 'HIDE_ALL' | string
  contentActionLabel: string
  startsAt: string
  expiresAt: string | null
  active: boolean
  canLogin: boolean
  canPublish: boolean
  canComment: boolean
  canInteract: boolean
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
  showLocation: boolean
  showSocialLinks: boolean
  latitude: number | null
  longitude: number | null
  ipLocation: string | null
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
  provider: 'github' | 'google' | 'telegram' | 'x'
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

export interface TotpSetupResult {
  secret: string
  otpauthUri: string
  expiresIn: number
}

export interface AccountDeletionCodeRequest {
  password: string
}

export interface AccountDeletionRequest extends AccountDeletionCodeRequest {
  code: string
}

export interface AccountDeletionResult {
  scheduledAt: string
}

export interface UserMapHeatmapPoint {
  gridLatitude: number
  gridLongitude: number
  userCount: number
}

export interface UserMapHeatmap {
  totalUsers: number
  points: UserMapHeatmapPoint[]
  gridSizeDegrees: number
  truncated: boolean
}

export interface DiscoverUser {
  account: string
  userName: string
  avatarUrl: string | null
  bannerUrl: string | null
  bio: string | null
  ipLocation: string | null
  distanceLabel: string | null
  followerCount?: number
}

export interface RecommendedUser extends DiscoverUser {
  followerCount: number
}

export interface DiscoverRegionSearchRequest {
  q?: string
  province?: string
  city?: string
  district?: string
  adcode?: string
  limit?: number
}

export type AmapDistrictLevel = 'country' | 'province' | 'city' | 'district'

export interface AmapDistrictOption {
  name: string
  adcode: string
  level: Exclude<AmapDistrictLevel, 'country'>
}

export interface AmapAdministrativeLocation {
  country: string
  province: string
  city: string
  district: string
  formattedAddress: string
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
  return /^[a-z0-9_-]{4,32}$/.test(account) ? account : null
}

export function fetchCurrentUserRestriction(
  request: typeof $fetch,
  accessToken: string,
  signal?: AbortSignal
): Promise<ApiResponse<UserRestrictionStatus | null>> {
  return request<ApiResponse<UserRestrictionStatus | null>>(
    '/api/users/me/restriction',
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

export function beginTotpSetup(
  request: typeof $fetch,
  accessToken: string,
  currentPassword: string
): Promise<ApiResponse<TotpSetupResult>> {
  return request<ApiResponse<TotpSetupResult>>('/api/users/me/totp/setup', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: { currentPassword },
    retry: 0,
    timeout: 15000
  })
}

export function enableTotp(
  request: typeof $fetch,
  accessToken: string,
  code: string
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>('/api/users/me/totp/enable', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: { code },
    retry: 0,
    timeout: 15000
  })
}

export function disableTotp(
  request: typeof $fetch,
  accessToken: string,
  currentPassword: string,
  code: string
): Promise<ApiResponse<null>> {
  return request<ApiResponse<null>>('/api/users/me/totp/disable', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: { currentPassword, code },
    retry: 0,
    timeout: 15000
  })
}

export function sendAccountDeletionCode(
  request: typeof $fetch,
  accessToken: string,
  body: AccountDeletionCodeRequest
): Promise<ApiResponse<LoginCodeSendResult>> {
  return request<ApiResponse<LoginCodeSendResult>>('/api/users/me/deletion/code', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

export function requestAccountDeletion(
  request: typeof $fetch,
  accessToken: string,
  body: AccountDeletionRequest
): Promise<ApiResponse<AccountDeletionResult>> {
  return request<ApiResponse<AccountDeletionResult>>('/api/users/me/deletion', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body,
    retry: 0,
    timeout: 15000
  })
}

export async function fetchUserMapHeatmap(
  request: typeof $fetch,
  signal?: AbortSignal
): Promise<UserMapHeatmap> {
  const response = await request<ApiResponse<UserMapHeatmap>>('/api/users/map-heatmap', {
    signal,
    timeout: 15000,
    retry: 0
  })
  if (!['0', '200'].includes(String(response.code)) || !response.data) {
    throw new Error('地图人数加载失败')
  }
  const { totalUsers, points, gridSizeDegrees, truncated } = response.data
  if (!Number.isSafeInteger(totalUsers) || totalUsers < 0
    || !Array.isArray(points)
    || !Number.isFinite(gridSizeDegrees)
    || gridSizeDegrees <= 0
    || typeof truncated !== 'boolean') {
    throw new Error('地图人数格式异常')
  }
  const normalizedPoints: UserMapHeatmapPoint[] = []
  for (const point of points) {
    if (!point
      || !Number.isFinite(point.gridLatitude)
      || !Number.isFinite(point.gridLongitude)
      || !Number.isSafeInteger(point.userCount)
      || point.userCount < 1) {
      throw new Error('地图点位格式异常')
    }
    let latitude = point.gridLatitude
    let longitude = point.gridLongitude
    if (Math.abs(latitude) > 90 && Math.abs(longitude) <= 90) {
      [latitude, longitude] = [longitude, latitude]
    }
    if (latitude < -90 || latitude > 90
      || longitude < -180 || longitude > 180) {
      continue
    }
    normalizedPoints.push({
      gridLatitude: latitude,
      gridLongitude: longitude,
      userCount: point.userCount
    })
  }
  return {
    ...response.data,
    points: normalizedPoints
  }
}

export async function fetchDiscoverUsers(
  request: typeof $fetch,
  accessToken: string,
  options: {
    q?: string
    nearby?: boolean
    limit?: number
  },
  signal?: AbortSignal
): Promise<DiscoverUser[]> {
  const response = await request<ApiResponse<DiscoverUser[]>>('/api/users/discover', {
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    query: {
      q: options.q?.trim() || undefined,
      nearby: options.nearby ? 'true' : 'false',
      limit: options.limit ?? 30
    },
    signal,
    timeout: 10000,
    retry: 0
  })
  if (!['0', '200'].includes(String(response.code)) || !Array.isArray(response.data)) {
    throw new Error(response.message || response.msg || '用户加载失败')
  }
  return response.data
}

export async function fetchDiscoverUsersByRegion(
  request: typeof $fetch,
  accessToken: string,
  body: DiscoverRegionSearchRequest,
  signal?: AbortSignal
): Promise<DiscoverUser[]> {
  const response = await request<ApiResponse<DiscoverUser[]>>('/api/users/discover/region', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: {
      q: body.q?.trim() || undefined,
      province: body.province?.trim() || undefined,
      city: body.city?.trim() || undefined,
      district: body.district?.trim() || undefined,
      adcode: body.adcode?.trim() || undefined,
      limit: body.limit ?? 30
    },
    signal,
    timeout: 15000,
    retry: 0
  })
  if (!['0', '200'].includes(String(response.code)) || !Array.isArray(response.data)) {
    throw new Error(response.message || response.msg || '地区用户加载失败')
  }
  return response.data
}

export async function fetchAmapDistrictOptions(
  request: typeof $fetch,
  accessToken: string,
  keyword: string,
  level: AmapDistrictLevel,
  signal?: AbortSignal
): Promise<AmapDistrictOption[]> {
  const response = await request<ApiResponse<AmapDistrictOption[]>>(
    '/api/users/location/districts',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      query: { keyword, level },
      signal,
      timeout: 10000,
      retry: 0
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !Array.isArray(response.data)) {
    throw new Error(response.message || response.msg || '行政区列表加载失败')
  }
  return response.data
}

export async function reverseGeocodeUserLocation(
  request: typeof $fetch,
  accessToken: string,
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<AmapAdministrativeLocation | null> {
  const response = await request<ApiResponse<AmapAdministrativeLocation | null>>(
    '/api/users/location/reverse',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      query: { latitude, longitude },
      signal,
      timeout: 10000,
      retry: 0
    }
  )
  if (!['0', '200'].includes(String(response.code))) {
    throw new Error(response.message || response.msg || '位置解析失败')
  }
  return response.data
}

export async function fetchRecommendedUsers(
  request: typeof $fetch,
  accessToken: string,
  limit = 30,
  signal?: AbortSignal
): Promise<RecommendedUser[]> {
  const response = await request<ApiResponse<RecommendedUser[]>>(
    '/api/users/discover/recommended',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      query: { limit },
      signal,
      timeout: 10000,
      retry: 0
    }
  )
  if (!['0', '200'].includes(String(response.code)) || !Array.isArray(response.data)) {
    throw new Error(response.message || response.msg || '推荐用户加载失败')
  }
  return response.data
}
