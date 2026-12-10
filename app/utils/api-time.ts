/**
 * 通用时间展示。
 *
 * 后端返回的是不带时区的 UTC 字符串（LocalDateTime）：缺少时区标记时按 UTC 解释，
 * 展示时统一换算到 Asia/Shanghai，避免不同浏览器时区导致时间漂移。
 *
 * 各页面原先各自 `new Intl.DateTimeFormat(...)`，列表每次渲染都会重建格式化器；
 * 这里按选项缓存复用，三种预设的选项与原来逐字一致，输出不会有任何变化。
 */
const CHINA_TIME_ZONE = 'Asia/Shanghai'

export const API_TIME_UNKNOWN = '时间未知'

const WITH_YEAR: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: CHINA_TIME_ZONE
}

const LONG_WITHOUT_YEAR: Intl.DateTimeFormatOptions = {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: CHINA_TIME_ZONE
}

const SHORT: Intl.DateTimeFormatOptions = {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: CHINA_TIME_ZONE
}

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function resolveFormatter(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(options)
  const cached = formatterCache.get(key)
  if (cached) return cached
  const formatter = new Intl.DateTimeFormat('zh-CN', options)
  formatterCache.set(key, formatter)
  return formatter
}

/** 把后端时间字符串解析成 Date；没有时区标记时按 UTC 解释。 */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (typeof value !== 'string') return null
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const date = new Date(normalized)
  return Number.isFinite(date.getTime()) ? date : null
}

export function formatApiTime(
  value: string | Date,
  options: Intl.DateTimeFormatOptions,
  fallback: string = API_TIME_UNKNOWN
): string {
  const date = typeof value === 'string' ? parseApiDate(value) : value
  if (!date || !Number.isFinite(date.getTime())) return fallback
  return resolveFormatter(options).format(date)
}

/** 年-月-日 时:分（详情、通知列表）。 */
export const formatDateTimeWithYear = (value: string | Date) => formatApiTime(value, WITH_YEAR)

/** 月-日 时:分（信息流卡片、动态列表）。 */
export const formatDateTimeLong = (value: string | Date) => formatApiTime(value, LONG_WITHOUT_YEAR)

/** 数字月-日 时:分（评论、私聊、会话列表）。 */
export const formatDateTimeShort = (value: string | Date) => formatApiTime(value, SHORT)
