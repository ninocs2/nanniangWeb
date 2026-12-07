import type { ApiResponse } from './types'
import {
  readMediaDimensions,
  uploadFileWithPresignedFlow,
  type PresignedUploadTicket,
  type UploadProgressHandler
} from '@/utils/presigned-upload'

export interface UserPhoto {
  id: number
  url: string
  mimeType: string
  sizeBytes: number
  width: number | null
  height: number | null
  createdAt: string
}

interface PhotoUploadTicket extends PresignedUploadTicket {
  objectKey: string
  expiresAt: string
}

export function fetchPublicUserPhotos(
  request: typeof $fetch,
  account: string,
  accessToken?: string
): Promise<ApiResponse<UserPhoto[]>> {
  return request<ApiResponse<UserPhoto[]>>(
    `/api/users/public/${encodeURIComponent(account)}/photos`,
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      retry: 0,
      timeout: 15000
    }
  )
}

export async function uploadUserPhoto(
  request: typeof $fetch,
  accessToken: string,
  file: File,
  onProgress?: UploadProgressHandler
): Promise<ApiResponse<UserPhoto>> {
  const dimensions = await readMediaDimensions(file, 'image').catch(() => ({
    width: null,
    height: null
  }))
  return uploadFileWithPresignedFlow<UserPhoto, PhotoUploadTicket>({
    request,
    accessToken,
    file,
    onProgress,
    createPath: '/api/users/me/photos/presign',
    createBody: {
      contentType: file.type,
      sizeBytes: file.size
    },
    completePath: '/api/users/me/photos/complete',
    completeBody: ticket => ({
      assetId: ticket.assetId,
      width: dimensions.width,
      height: dimensions.height
    }),
    discardPath: '/api/uploads/assets/discard',
    discardBody: ticket => ({ assetIds: [ticket.assetId] })
  })
}

export function deleteUserPhoto(
  request: typeof $fetch,
  accessToken: string,
  photoId: number
) {
  return request<ApiResponse<null>>(`/api/users/me/photos/${photoId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    retry: 0,
    timeout: 15000
  })
}

export function reorderUserPhotos(
  request: typeof $fetch,
  accessToken: string,
  ids: number[]
) {
  return request<ApiResponse<null>>('/api/users/me/photos/order', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: { ids },
    retry: 0,
    timeout: 15000
  })
}
