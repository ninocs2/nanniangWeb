import type { DynamicItem } from '@/api/dynamics'

/**
 * 品牌首页消费的公开动态集合。
 *
 * spotlight 用于杂志式主推位，supporting 用于辅助位，items 保留完整列表
 * 以便 Hero 和功能展示复用同一批真实图片。
 */
export interface HomeFeed {
  spotlight: DynamicItem | null
  supporting: DynamicItem[]
  items: DynamicItem[]
}

/** 首页视觉位使用的真实图片（视频统一使用缩略图接口）。 */
export interface LandingMedia {
  url: string
  alt: string
  isVideo: boolean
  /** 原始宽高比；未知时为 null，由容器自行决定裁切比例。 */
  ratio: number | null
}

/** 兴趣圈展示位使用的图片与圈子名称。 */
export interface CircleShowcase {
  images: LandingMedia[]
  names: string[]
}

/** 聚集地画布上的聚合点，坐标已按画布归一化，不含任何真实经纬度。 */
export interface HeatDot {
  key: string
  x: number
  y: number
  size: number
  userCount: number
}
