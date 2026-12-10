import type { DynamicItem, DynamicMedia } from '@/api/dynamics'
import { normalizePublicAccount } from '@/api/users'
import type { HomeFeedAuthor } from '@/types/home'

const toText = (value: unknown): string => (typeof value === 'string' ? value : '')

const toCount = (value: unknown): number => {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0
}

const toPositiveNumber = (value: unknown): number | null => {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

const toCoordinate = (value: unknown, limit: number): number | null => {
  const parsed = Number(value)
  return Number.isFinite(parsed) && Math.abs(parsed) <= limit ? parsed : null
}

/** 只保留能安全展示的媒体，避免异常字段把整条动态渲染坏。 */
function normalizeMedia(raw: unknown): DynamicMedia | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const mediaType = record.mediaType === 'VIDEO'
    ? 'VIDEO'
    : record.mediaType === 'IMAGE' ? 'IMAGE' : null
  if (!mediaType) return null

  const id = Number(record.id)
  if (!Number.isSafeInteger(id) || id <= 0) return null
  const url = toText(record.url).trim()
  if (mediaType === 'IMAGE' && !url) return null

  return {
    id,
    mediaType,
    url,
    mimeType: toText(record.mimeType).trim() || null,
    sizeBytes: toCount(record.sizeBytes),
    width: toPositiveNumber(record.width),
    height: toPositiveNumber(record.height)
  }
}

/**
 * 整理公开动态数据。
 *
 * 只做“去重 + 字段兜底”，不重新排序：顺序完全保留后端返回的发布时间倒序，
 * 同一条动态不会出现两次，也不会按用户合并。
 */
export function normalizeHomeFeed(input: unknown): DynamicItem[] {
  if (!Array.isArray(input)) return []

  const seenIds = new Set<number>()
  const items: DynamicItem[] = []

  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue
    const record = raw as Record<string, unknown>
    const id = Number(record.id)
    if (!Number.isSafeInteger(id) || id <= 0 || seenIds.has(id)) continue
    seenIds.add(id)

    const seenMediaIds = new Set<number>()
    const media = Array.isArray(record.media)
      ? record.media
          .map(normalizeMedia)
          .filter((item): item is DynamicMedia => {
            if (!item || seenMediaIds.has(item.id)) return false
            seenMediaIds.add(item.id)
            return true
          })
      : []

    items.push({
      id,
      userAccount: toText(record.userAccount).trim(),
      userName: toText(record.userName).trim(),
      userAvatarUrl: toText(record.userAvatarUrl).trim() || null,
      content: toText(record.content),
      repostComment: toText(record.repostComment).trim() || null,
      pinned: record.pinned === true,
      latitude: toCoordinate(record.latitude, 90),
      longitude: toCoordinate(record.longitude, 180),
      address: toText(record.address).trim() || null,
      province: toText(record.province).trim() || null,
      city: toText(record.city).trim() || null,
      district: toText(record.district).trim() || null,
      adcode: toText(record.adcode).trim() || null,
      createdAt: toText(record.createdAt),
      likeCount: toCount(record.likeCount),
      commentCount: toCount(record.commentCount),
      favoriteCount: toCount(record.favoriteCount),
      repostCount: toCount(record.repostCount),
      media
    })
  }

  return items
}

/**
 * 从时间线里按“首次出现顺序”取作者，用于最近活跃用户。
 * 规则稳定：只看公开动态的顺序，去重后取前 N 位，不做随机与加权。
 */
export function pickRecentAuthors(items: DynamicItem[], limit = 5): HomeFeedAuthor[] {
  const max = Math.max(1, Math.trunc(limit))
  const seen = new Set<string>()
  const authors: HomeFeedAuthor[] = []

  for (const item of items) {
    const account = normalizePublicAccount(toText(item.userAccount))
    if (!account || seen.has(account)) continue
    seen.add(account)
    authors.push({
      account,
      name: toText(item.userName).trim() || account,
      avatarUrl: toText(item.userAvatarUrl).trim() || null
    })
    if (authors.length >= max) break
  }

  return authors
}
