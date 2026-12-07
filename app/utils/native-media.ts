import { Capacitor } from '@capacitor/core'
import type { MediaResult } from '@capacitor/camera'
import type { PickedFile } from '@capawesome/capacitor-file-picker'

const IMAGE_MIME_BY_FORMAT: Record<string, string> = {
  gif: 'image/gif',
  heic: 'image/heic',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
}

class NativeMediaSizeError extends Error {}

function assertMediaSize(size: number | undefined, maxSize: number, label: string) {
  if (typeof size === 'number' && size > maxSize) {
    const maxMegabytes = Math.floor(maxSize / 1024 / 1024)
    throw new NativeMediaSizeError(`${label}不能超过 ${maxMegabytes}MB`)
  }
}

export function nativeMediaErrorMessage(error: unknown, fallback: string) {
  return error instanceof NativeMediaSizeError ? error.message : fallback
}

function isPickerCancellation(error: unknown) {
  const message = error instanceof Error
    ? error.message
    : String((error as { message?: unknown } | null)?.message ?? error ?? '')
  return /cancel/i.test(message)
}

async function mediaResultToFile(result: MediaResult, index: number) {
  const path = result.webPath || result.uri
  if (!path) throw new Error('相机返回的图片地址无效')

  const response = await fetch(path)
  const blob = await response.blob()
  if (!blob.size) throw new Error('无法读取所选图片')
  const format = result.metadata?.format?.toLowerCase() || 'jpeg'
  const mimeType = blob.type || IMAGE_MIME_BY_FORMAT[format] || 'image/jpeg'
  return new File(
    [blob],
    `image-${Date.now()}-${index}.${format}`,
    { type: mimeType }
  )
}

async function pickedFileToFile(file: PickedFile, maxSize: number) {
  assertMediaSize(file.size, maxSize, '文件')
  const blob = file.blob
    || (file.webPath ? await (await fetch(file.webPath)).blob() : null)
  if (!blob) throw new Error('无法读取所选文件')
  return new File([blob], file.name, {
    type: file.mimeType || blob.type,
    lastModified: file.modifiedAt
  })
}

export function isNativeCapacitor() {
  return import.meta.client && Capacitor.isNativePlatform()
}

export async function pickNativeImages(
  limit = 1,
  maxSize = 20 * 1024 * 1024
): Promise<File[]> {
  if (!isNativeCapacitor()) throw new Error('原生图片选择器仅在手机包内可用')
  try {
    const { Camera, MediaTypeSelection } = await import('@capacitor/camera')
    const { results } = await Camera.chooseFromGallery({
      mediaType: MediaTypeSelection.Photo,
      allowMultipleSelection: limit > 1,
      limit,
      includeMetadata: true,
      quality: 95
    })
    return await Promise.all(
      results.map(async (result, index) => {
        assertMediaSize(result.metadata?.size, maxSize, '图片')
        return mediaResultToFile(result, index)
      })
    )
  } catch (error) {
    if (isPickerCancellation(error)) return []
    throw error
  }
}

export async function takeNativePhoto(
  maxSize = 20 * 1024 * 1024
): Promise<File | null> {
  if (!isNativeCapacitor()) throw new Error('相机仅在手机包内可用')
  try {
    const { Camera } = await import('@capacitor/camera')
    const result = await Camera.takePhoto({
      quality: 95,
      includeMetadata: true
    })
    assertMediaSize(result.metadata?.size, maxSize, '图片')
    return await mediaResultToFile(result, 0)
  } catch (error) {
    if (isPickerCancellation(error)) return null
    throw error
  }
}

export async function pickNativeVideos(
  limit = 1,
  maxSize = 200 * 1024 * 1024
): Promise<File[]> {
  if (!isNativeCapacitor()) throw new Error('原生视频选择器仅在手机包内可用')
  try {
    const { FilePicker } = await import('@capawesome/capacitor-file-picker')
    const { files } = await FilePicker.pickVideos({ limit })
    return await Promise.all(files.map(file => pickedFileToFile(file, maxSize)))
  } catch (error) {
    if (isPickerCancellation(error)) return []
    throw error
  }
}
