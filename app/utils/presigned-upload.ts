import type { ApiResponse } from '@/api/types'

export type UploadProgressHandler = (progress: number) => void

export interface MediaDimensions {
  width: number | null
  height: number | null
}

export interface PresignedUploadTicket {
  assetId: number
  uploadUrl: string
  headers: Record<string, string>
}

interface PresignedUploadFlowOptions<TTicket extends PresignedUploadTicket> {
  request: typeof $fetch
  accessToken: string
  file: File
  createPath: string
  createBody: Record<string, unknown>
  completePath: string
  completeBody: (ticket: TTicket) => Record<string, unknown>
  discardPath?: string
  discardBody?: (ticket: TTicket) => Record<string, unknown>
  onProgress?: UploadProgressHandler
}

export async function readMediaDimensions(
  file: File,
  kind: 'image' | 'video' | 'audio'
): Promise<MediaDimensions> {
  if (kind === 'audio' || !import.meta.client) {
    return { width: null, height: null }
  }
  return kind === 'image'
    ? readImageDimensions(file)
    : readVideoDimensions(file)
}

async function readImageDimensions(file: File): Promise<MediaDimensions> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      const dimensions = { width: bitmap.width, height: bitmap.height }
      bitmap.close()
      return dimensions
    } catch {
      // Fall back to an HTMLImageElement for browsers without full image decoding.
    }
  }
  const url = URL.createObjectURL(file)
  try {
    return await new Promise<MediaDimensions>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve({
        width: image.naturalWidth || null,
        height: image.naturalHeight || null
      })
      image.onerror = () => reject(new Error('无法读取图片像素尺寸'))
      image.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function readVideoDimensions(file: File): Promise<MediaDimensions> {
  const url = URL.createObjectURL(file)
  return new Promise<MediaDimensions>((resolve, reject) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => resolve({
      width: video.videoWidth || null,
      height: video.videoHeight || null
    })
    video.onerror = () => reject(new Error('无法读取视频像素尺寸'))
    video.src = url
    video.load()
  }).finally(() => URL.revokeObjectURL(url))
}

export async function uploadFileWithPresignedFlow<
  TResult,
  TTicket extends PresignedUploadTicket = PresignedUploadTicket
>(
  options: PresignedUploadFlowOptions<TTicket>
): Promise<ApiResponse<TResult>> {
  const created = await options.request<ApiResponse<TTicket>>(
    options.createPath,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.accessToken}`
      },
      body: options.createBody,
      retry: 0,
      timeout: 15000
    }
  )
  if (!isSuccess(created) || !created.data) {
    throw new Error(created.message || created.msg || '创建上传任务失败')
  }

  const ticket = created.data
  try {
    await uploadFileToPresignedUrl(ticket, options.file, options.onProgress)
    const completed = await options.request<ApiResponse<TResult>>(
      options.completePath,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.accessToken}`
        },
        body: options.completeBody(ticket),
        retry: 0,
        timeout: 30000
      }
    )
    if (!isSuccess(completed) || !completed.data) {
      throw new Error(completed.message || completed.msg || '文件校验失败')
    }
    return completed
  } catch (error) {
    if (options.discardPath && options.discardBody) {
      void options.request(options.discardPath, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.accessToken}`
        },
        body: options.discardBody(ticket),
        retry: 0,
        timeout: 10000
      }).catch(() => undefined)
    }
    throw error
  }
}

export function uploadFileToPresignedUrl(
  upload: PresignedUploadTicket,
  file: File,
  onProgress?: UploadProgressHandler
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', upload.uploadUrl)
    xhr.timeout = 210000
    for (const [name, value] of Object.entries(upload.headers)) {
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

function isSuccess(response: ApiResponse<unknown>) {
  return ['0', '200'].includes(String(response.code))
}
