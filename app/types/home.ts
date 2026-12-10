import type { DynamicItem } from '@/api/dynamics'

/** 首页信息流的三种呈现状态。 */
export type HomeFeedStatus = 'loading' | 'error' | 'ready'

/** 首页聚集地预览的三种呈现状态。 */
export type HomeHeatmapStatus = 'loading' | 'error' | 'ready'

/**
 * 首页信息流快照。
 * 请求失败时保留错误文案，页面据此渲染失败态而不是空白列表。
 */
export interface HomeFeedSnapshot {
  items: DynamicItem[]
  error: string
}

/** 从公开动态里提取出来的作者，用于“最近活跃”。 */
export interface HomeFeedAuthor {
  account: string
  name: string
  avatarUrl: string | null
}
