import type { InterestCirclePost } from '@/api/interestCircles'

export type CircleContentKind = 'share' | 'discovery' | 'recommendation' | 'meetup'

export function safeCircleAccent(value: string | null | undefined): string {
  return /^#[0-9a-f]{6}$/i.test(value || '') ? value as string : '#a88f79'
}

export function formatCircleTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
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

export const circleKindLabels: Record<CircleContentKind, string> = {
  share: '分享',
  discovery: '发现',
  recommendation: '种草',
  meetup: '约玩'
}

export function circleRecruitStatusLabel(value: string | null | undefined): string {
  switch (String(value || '').trim().toUpperCase()) {
    case 'OPEN':
      return '招募中'
    case 'FULL':
      return '已满'
    case 'ENDED':
      return '已结束'
    case 'UNKNOWN':
      return '状态待补充'
    default:
      return value || '状态待补充'
  }
}
