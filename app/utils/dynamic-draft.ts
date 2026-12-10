/**
 * 发布动态页的草稿存取。
 *
 * 草稿只保存在 localStorage；读取时要剔除已过期的暂存媒体（后端过了保留期就不可用），
 * 并丢弃结构损坏的数据。这些规则集中在这里，页面只负责把结果放进响应式状态。
 */
import type { DynamicLocation, UploadedDynamicMedia } from '@/api/dynamics'

export const DRAFT_STORAGE_KEY = 'nanniang:dynamic-draft'

export interface DynamicDraft {
  content: string
  location: DynamicLocation | null
  media: UploadedDynamicMedia[]
  savedAt: string
}

export interface StoredDraftResult {
  draft: DynamicDraft | null
  /** 有媒体因为过期或结构不合法被丢弃，页面需要提示用户重新上传。 */
  droppedMedia: boolean
}

function isUsableMedia(value: unknown, now: number): value is UploadedDynamicMedia {
  if (!value || typeof value !== 'object') return false
  const media = value as Partial<UploadedDynamicMedia>
  return Number.isSafeInteger(media.assetId)
    && (media.assetId ?? 0) > 0
    && typeof media.expiresAt === 'string'
    && Date.parse(media.expiresAt) > now
    && typeof media.url === 'string'
    && (media.mediaType === 'IMAGE' || media.mediaType === 'VIDEO')
}

export function readStoredDraft(now: number = Date.now()): StoredDraftResult {
  if (!import.meta.client) return { draft: null, droppedMedia: false }
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return { draft: null, droppedMedia: false }

    const parsed = JSON.parse(raw) as Partial<DynamicDraft>
    const storedMedia = Array.isArray(parsed.media) ? parsed.media : []
    const media = storedMedia.filter(item => isUsableMedia(item, now))

    if (typeof parsed.content !== 'string'
      || !Array.isArray(parsed.media)
      || !(parsed.location === null || typeof parsed.location === 'object')) {
      return { draft: null, droppedMedia: false }
    }

    return {
      draft: {
        content: parsed.content,
        location: (parsed.location ?? null) as DynamicLocation | null,
        media,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString()
      },
      droppedMedia: media.length !== storedMedia.length
    }
  } catch {
    localStorage.removeItem(DRAFT_STORAGE_KEY)
    return { draft: null, droppedMedia: false }
  }
}

export function writeStoredDraft(draft: DynamicDraft): void {
  if (!import.meta.client) return
  localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
}

export function clearStoredDraft(): void {
  if (!import.meta.client) return
  localStorage.removeItem(DRAFT_STORAGE_KEY)
}
