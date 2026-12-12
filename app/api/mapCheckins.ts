import type { ApiResponse } from './types'
import {
  readMediaDimensions,
  uploadFileWithPresignedFlow,
  type PresignedUploadTicket,
  type UploadProgressHandler
} from '@/utils/presigned-upload'

export type CheckinVisibility = 'PUBLIC' | 'ANONYMOUS' | 'PRIVATE'

export type MapCheckinTag
  = | 'EXPLORE'
    | 'MEETUP'
    | 'CONVENTION'
    | 'WALK'
    | 'MEMORIAL'

export interface CheckinUserSummary {
  account: string
  userName: string
  avatarUrl: string | null
}

export interface CheckinPhoto {
  id: number
  url: string
  mimeType: string
  sizeBytes: number
  width: number | null
  height: number | null
  sortOrder: number
}

export interface MapCheckinItem {
  id: number
  spotId: number
  spotName: string
  spotCity: string | null
  spotAddress: string | null
  latitude: number
  longitude: number
  tags: MapCheckinTag[]
  note: string | null
  visibility: CheckinVisibility
  userAccount: string
  userName: string
  avatarUrl: string | null
  createdAt: string
  photos: CheckinPhoto[]
}

export interface GatheringSpot {
  id: number
  poiId: string | null
  name: string
  category: string | null
  city: string | null
  address: string | null
  latitude: number
  longitude: number
  checkinCount: number
  recentPhotos: CheckinPhoto[]
  latestCheckin: MapCheckinItem | null
  recentUsers: CheckinUserSummary[]
}

export interface UserFootprintItem {
  id: number
  spotId: number
  spotName: string
  category: string | null
  city: string | null
  address: string | null
  latitude: number
  longitude: number
  tags: MapCheckinTag[]
  note: string | null
  visibility: CheckinVisibility
  createdAt: string
  photos: CheckinPhoto[]
}

export interface CreateCheckinPayload {
  spotId?: number | null
  poiId?: string | null
  spotName: string
  category?: string | null
  city?: string | null
  address?: string | null
  latitude: number
  longitude: number
  tags: MapCheckinTag[]
  photoAssetIds?: number[]
  note?: string | null
  visibility: CheckinVisibility
}

export interface MapSpotQuery {
  minLat?: number
  maxLat?: number
  minLng?: number
  maxLng?: number
  city?: string
}

export interface MapCheckinPage {
  items: MapCheckinItem[]
  total: number
  page: number
  size: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}

export interface UploadedMapCheckinPhoto {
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

interface CheckinPhotoUploadTicket extends PresignedUploadTicket {
  objectKey: string
  expiresAt: string
}

function isSuccessCode(code: string | number): boolean {
  return ['0', '200'].includes(String(code))
}

function isFiniteCoordinate(value: number, limit: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= limit
}

function isCheckinItem(value: MapCheckinItem): boolean {
  return Number.isSafeInteger(value.id)
    && value.id > 0
    && Number.isSafeInteger(value.spotId)
    && value.spotId > 0
    && typeof value.spotName === 'string'
    && isFiniteCoordinate(value.latitude, 90)
    && isFiniteCoordinate(value.longitude, 180)
    && Array.isArray(value.tags)
    && Array.isArray(value.photos)
    && typeof value.createdAt === 'string'
}

export async function uploadMapCheckinPhoto(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  onProgress?: UploadProgressHandler
): Promise<UploadedMapCheckinPhoto> {
  const dimensions = await readMediaDimensions(file, 'image').catch(() => ({
    width: null,
    height: null
  }))
  const response = await uploadFileWithPresignedFlow<
    UploadedMapCheckinPhoto,
    CheckinPhotoUploadTicket
  >({
    request,
    accessToken,
    file,
    onProgress,
    createPath: '/api/uploads/checkin/presign',
    createBody: {
      contentType: file.type,
      sizeBytes: file.size
    },
    completePath: '/api/uploads/checkin/complete',
    completeBody: ticket => ({
      assetId: ticket.assetId,
      width: dimensions.width,
      height: dimensions.height
    }),
    discardPath: '/api/uploads/assets/discard',
    discardBody: ticket => ({ assetIds: [ticket.assetId] })
  })
  if (!isSuccessCode(response.code) || !response.data) {
    throw new Error(response.message || response.msg || 'MAP_CHECKIN_PHOTO_UPLOAD_FAILED')
  }
  return response.data
}

export async function discardMapCheckinPhotos(
  request: typeof $fetch,
  accessToken: string,
  assetIds: number[]
): Promise<void> {
  if (!assetIds.length) return
  const response = await request<ApiResponse<{ deleted: number }>>(
    '/api/uploads/assets/discard',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      body: { assetIds },
      timeout: 10000,
      retry: 0
    }
  )
  if (!isSuccessCode(response.code)) {
    throw new Error(response.message || response.msg || 'MAP_CHECKIN_PHOTO_DISCARD_FAILED')
  }
}

export async function fetchMapSpots(
  request: typeof $fetch,
  query: MapSpotQuery,
  signal?: AbortSignal
): Promise<GatheringSpot[]> {
  const response = await request<ApiResponse<GatheringSpot[]>>('/api/map/spots', {
    query: {
      minLat: query.minLat,
      maxLat: query.maxLat,
      minLng: query.minLng,
      maxLng: query.maxLng,
      city: query.city?.trim() || undefined
    },
    signal,
    timeout: 15000,
    retry: 0
  })
  if (!isSuccessCode(response.code) || !Array.isArray(response.data)) {
    throw new Error(response.message || response.msg || 'MAP_SPOTS_LOAD_FAILED')
  }
  for (const spot of response.data) {
    if (!Number.isSafeInteger(spot.id)
      || spot.id <= 0
      || typeof spot.name !== 'string'
      || !isFiniteCoordinate(spot.latitude, 90)
      || !isFiniteCoordinate(spot.longitude, 180)
      || !Number.isSafeInteger(spot.checkinCount)
      || spot.checkinCount < 0
      || !Array.isArray(spot.recentUsers)) {
      throw new Error('MAP_SPOT_PAYLOAD_INVALID')
    }
    if (spot.latestCheckin && !isCheckinItem(spot.latestCheckin)) {
      throw new Error('MAP_CHECKIN_PAYLOAD_INVALID')
    }
  }
  return response.data
}

export async function fetchSpotCheckins(
  request: typeof $fetch,
  spotId: number,
  page = 1,
  size = 20,
  signal?: AbortSignal
): Promise<MapCheckinPage> {
  const response = await request<ApiResponse<MapCheckinPage>>(
    `/api/map/spots/${encodeURIComponent(String(spotId))}/checkins`,
    {
      query: { page, size },
      signal,
      timeout: 15000,
      retry: 0
    }
  )
  if (!isSuccessCode(response.code)
    || !response.data
    || !Array.isArray(response.data.items)
    || !response.data.items.every(isCheckinItem)) {
    throw new Error(response.message || response.msg || 'MAP_CHECKINS_LOAD_FAILED')
  }
  return response.data
}

export async function createMapCheckin(
  request: typeof $fetch,
  accessToken: string,
  payload: CreateCheckinPayload
): Promise<UserFootprintItem> {
  const response = await request<ApiResponse<UserFootprintItem>>('/api/map/checkins', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: {
      ...payload,
      spotName: payload.spotName.trim(),
      poiId: payload.poiId?.trim() || null,
      category: payload.category?.trim() || null,
      city: payload.city?.trim() || null,
      address: payload.address?.trim() || null,
      note: payload.note?.trim() || null
    },
    timeout: 15000,
    retry: 0
  })
  if (!isSuccessCode(response.code)
    || !response.data
    || !Number.isSafeInteger(response.data.id)
    || !Number.isSafeInteger(response.data.spotId)) {
    throw new Error(response.message || response.msg || 'MAP_CHECKIN_CREATE_FAILED')
  }
  return response.data
}

export async function fetchMyFootprints(
  request: typeof $fetch,
  accessToken: string,
  signal?: AbortSignal
): Promise<UserFootprintItem[]> {
  const response = await request<ApiResponse<UserFootprintItem[]>>(
    '/api/map/my-footprints',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      signal,
      timeout: 15000,
      retry: 0
    }
  )
  if (!isSuccessCode(response.code) || !Array.isArray(response.data)) {
    throw new Error(response.message || response.msg || 'MAP_FOOTPRINTS_LOAD_FAILED')
  }
  return response.data
}

export async function deleteMyCheckin(
  request: typeof $fetch,
  accessToken: string,
  checkinId: number
): Promise<void> {
  const response = await request<ApiResponse<null>>(
    `/api/map/checkins/${encodeURIComponent(String(checkinId))}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      timeout: 10000,
      retry: 0
    }
  )
  if (!isSuccessCode(response.code)) {
    throw new Error(response.message || response.msg || 'MAP_CHECKIN_DELETE_FAILED')
  }
}
