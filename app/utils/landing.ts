import type { DynamicItem, DynamicMedia } from '@/api/dynamics'
import { dynamicVideoThumbnailUrl } from '@/api/dynamics'
import type { UserMapHeatmap, UserMapHeatmapPoint } from '@/api/users'
import { normalizePublicAccount } from '@/api/users'
import { parseDynamicDate } from '@/utils/dynamic-time'
import { normalizeHomeFeed } from '@/utils/home-feed'
import type { HeatDot, HomeFeed, LandingMedia } from '@/types/landing'

const countFormatter = new Intl.NumberFormat('zh-CN')

const SUPPORTING_LIMIT = 2

/** 首页所有人数展示都走这里，保证格式一致。 */
export function formatCount(value: number): string {
  return countFormatter.format(Math.max(0, Math.trunc(value)))
}

/** 时间只用于排序，展示交给 formatDynamicRelativeTime。 */
function timeOf(item: DynamicItem): number {
  return parseDynamicDate(item.createdAt)?.getTime() ?? 0
}

/**
 * 只从公开动态里挑一条主推、两条辅助，并保留全部条目给图片池使用。
 * 规则稳定：主推取「最新的一条带媒体动态」，避免首页位置随刷新跳动；
 * 辅助位优先不同作者、优先带媒体，不足时再按时间补齐。
 */
export function buildHomeFeed(input: unknown): HomeFeed {
  const items = normalizeHomeFeed(input)
    .slice()
    .sort((left, right) => timeOf(right) - timeOf(left))

  const spotlight = items.find(item => item.media.length > 0) ?? items[0] ?? null
  if (!spotlight) return { spotlight: null, supporting: [], items }

  const pool = items.filter(item => item.id !== spotlight.id)
  const supporting: DynamicItem[] = []
  const usedAccounts = new Set<string>()
  const spotlightAccount = normalizePublicAccount(spotlight.userAccount)
  if (spotlightAccount) usedAccounts.add(spotlightAccount)

  const push = (item: DynamicItem) => {
    if (supporting.some(picked => picked.id === item.id)) return
    supporting.push(item)
    const account = normalizePublicAccount(item.userAccount)
    if (account) usedAccounts.add(account)
  }

  for (const item of pool) {
    if (supporting.length >= SUPPORTING_LIMIT) break
    if (item.media.length === 0) continue
    const account = normalizePublicAccount(item.userAccount)
    if (account && usedAccounts.has(account)) continue
    push(item)
  }

  for (const item of pool) {
    if (supporting.length >= SUPPORTING_LIMIT) break
    push(item)
  }

  return { spotlight, supporting, items }
}

/** 视频统一走缩略图接口，图片直接用原地址；空地址不算可用封面。 */
export function coverOfMedia(media: DynamicMedia | undefined): { url: string, isVideo: boolean } {
  if (!media) return { url: '', isVideo: false }
  const isVideo = media.mediaType === 'VIDEO'
  const raw = isVideo ? dynamicVideoThumbnailUrl(media.id) : media.url
  return { url: typeof raw === 'string' ? raw.trim() : '', isVideo }
}

export function coverOfItem(item: DynamicItem | null | undefined): { url: string, isVideo: boolean } {
  if (!item) return { url: '', isVideo: false }
  for (const media of item.media) {
    const cover = coverOfMedia(media)
    if (cover.url) return cover
  }
  return { url: '', isVideo: false }
}

/** 从公开动态里收集去重后的真实图片，作为 Hero 与功能展示的素材池。 */
export function collectGallery(items: DynamicItem[], limit = 6): LandingMedia[] {
  const gallery: LandingMedia[] = []
  const seen = new Set<string>()

  for (const item of items) {
    for (const media of item.media) {
      const cover = coverOfMedia(media)
      if (!cover.url || seen.has(cover.url)) continue
      seen.add(cover.url)
      const ratio = media.width && media.height
        ? media.width / media.height
        : null
      gallery.push({
        url: cover.url,
        alt: cover.isVideo ? '社区动态视频缩略图' : '社区动态图片',
        isVideo: cover.isVideo,
        ratio: ratio && Number.isFinite(ratio) ? ratio : null
      })
      if (gallery.length >= limit) return gallery
    }
  }

  return gallery
}

export function avatarOf(item: DynamicItem, fallback: string): string {
  const url = typeof item.userAvatarUrl === 'string' ? item.userAvatarUrl.trim() : ''
  return url || fallback
}

export function displayNameOf(item: DynamicItem): string {
  const name = typeof item.userName === 'string' ? item.userName.trim() : ''
  return name || item.userAccount
}

export function accountOf(item: DynamicItem): string {
  const account = typeof item.userAccount === 'string' ? item.userAccount.trim() : ''
  return account ? `@${account}` : ''
}

/** 卡片只展示省市级公开位置，不渲染完整地址和任何坐标。 */
export function locationOf(item: DynamicItem): string {
  const parts: string[] = []
  for (const raw of [item.province, item.city]) {
    const part = typeof raw === 'string' ? raw.trim() : ''
    if (part && !parts.includes(part)) parts.push(part)
  }
  if (!parts.length && typeof item.district === 'string') {
    const district = item.district.trim()
    if (district) parts.push(district)
  }
  return parts.join(' ')
}

/**
 * 把后端聚合后的网格点缩放到画布百分比坐标。
 * 只消费 userCount 与网格中心点，不读取或推导任何单个用户的坐标。
 */
export function projectHeatDots(
  points: UserMapHeatmapPoint[] | null | undefined,
  max = 48
): HeatDot[] {
  if (!Array.isArray(points) || !points.length) return []

  const step = Math.max(1, Math.ceil(points.length / Math.max(1, max)))
  const sample = points.filter((_, index) => index % step === 0).slice(0, Math.max(1, max))
  if (!sample.length) return []

  const latitudes = sample.map(point => point.gridLatitude)
  const longitudes = sample.map(point => point.gridLongitude)
  const minLat = Math.min(...latitudes)
  const maxLat = Math.max(...latitudes)
  const minLng = Math.min(...longitudes)
  const maxLng = Math.max(...longitudes)
  const latSpan = Math.max(maxLat - minLat, 0.4)
  const lngSpan = Math.max(maxLng - minLng, 0.4)

  return sample.map(point => ({
    key: `${point.gridLatitude.toFixed(2)}-${point.gridLongitude.toFixed(2)}-${point.userCount}`,
    x: Number((((point.gridLongitude - minLng) / lngSpan) * 84 + 8).toFixed(2)),
    y: Number((((maxLat - point.gridLatitude) / latSpan) * 76 + 12).toFixed(2)),
    size: Number(Math.min(18, 6 + Math.log2(point.userCount + 1) * 3.2).toFixed(2)),
    userCount: point.userCount
  }))
}

export function readPublicUserCount(heatmap: UserMapHeatmap | null | undefined): number | null {
  const total = heatmap?.totalUsers
  return Number.isSafeInteger(total) && Number(total) >= 0 ? Number(total) : null
}
