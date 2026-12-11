import type { InterestCirclePost } from '@/api/interestCircles'

export type CircleContentKind = 'share' | 'discovery' | 'recommendation' | 'meetup'

/**
 * 圈内时间统一格式。
 * 具体格式化交给 useLocaleIntl().formatDateTime(value, circleTimeFormat)，
 * 这样跟随界面语言，不再写死 'zh-CN'。
 */
export const circleTimeFormat: Intl.DateTimeFormatOptions = {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
}

export function safeCircleAccent(value: string | null | undefined): string {
  return /^#[0-9a-f]{6}$/i.test(value || '') ? value as string : '#a88f79'
}

export function circleContentKind(
  post: InterestCirclePost,
  fallback: CircleContentKind = 'share'
): CircleContentKind {
  const normalized = String(post.contentType || '').trim().toUpperCase()
  if (normalized === 'DISCOVERY') return 'discovery'
  if (normalized === 'RECOMMENDATION') return 'recommendation'
  if (normalized === 'MEETUP') return 'meetup'
  if (normalized === 'SHARE') return 'share'
  return fallback
}

export function circlePostImages(post: InterestCirclePost): string[] {
  return Array.isArray(post.mediaUrls)
    ? post.mediaUrls.filter(url => typeof url === 'string' && url.trim())
    : []
}

/**
 * 内容类型 → i18n 键。
 * 组件里用 t(circleKindLabelKeys[kind]) 渲染，这里不再保存中文文案。
 */
export const circleKindLabelKeys: Record<CircleContentKind, string> = {
  share: 'circles.kind.share',
  discovery: 'circles.kind.discovery',
  recommendation: 'circles.kind.recommendation',
  meetup: 'circles.kind.meetup'
}

/**
 * 招募状态 → i18n 键。
 * 后端返回新状态时不翻译枚举原文（原文不是界面文案），统一回退到通用占位键。
 */
export function circleRecruitStatusLabelKey(value: string | null | undefined): string {
  switch (String(value || '').trim().toUpperCase()) {
    case 'OPEN':
      return 'circles.status.open'
    case 'FULL':
      return 'circles.status.full'
    case 'ENDED':
      return 'circles.status.ended'
    default:
      return 'circles.status.unknown'
  }
}
