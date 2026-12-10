/**
 * 动态时间解析与展示。
 *
 * 后端返回的是不带时区的 UTC 时间（LocalDateTime），缺少时区标记时统一按 UTC 处理，
 * 展示时再换算到 Asia/Shanghai，避免不同浏览器时区导致时间漂移。
 */

const CHINA_TIME_ZONE = 'Asia/Shanghai'

const fullTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: CHINA_TIME_ZONE
})

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  timeZone: CHINA_TIME_ZONE
})

const dateWithYearFormatter = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: CHINA_TIME_ZONE
})

const yearFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  timeZone: CHINA_TIME_ZONE
})

export const DYNAMIC_TIME_UNKNOWN = '时间未知'

/** 把后端时间字符串解析成 Date；没有时区标记时按 UTC 解释。 */
export function parseDynamicDate(value: string | null | undefined): Date | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed) ? trimmed : `${trimmed}Z`
  const date = new Date(normalized)
  return Number.isFinite(date.getTime()) ? date : null
}

/** 完整时间，用于 title 提示与无障碍描述。 */
export function formatDynamicFullTime(value: string | null | undefined): string {
  const date = parseDynamicDate(value)
  return date ? fullTimeFormatter.format(date) : DYNAMIC_TIME_UNKNOWN
}

/**
 * 信息流里的相对时间：刚刚 / N 分钟前 / N 小时前 / N 天前，
 * 超过一周显示日期，跨年时补上年份。
 */
export function formatDynamicRelativeTime(
  value: string | null | undefined,
  now: number = Date.now()
): string {
  const date = parseDynamicDate(value)
  if (!date) return DYNAMIC_TIME_UNKNOWN

  const diff = Math.max(0, now - date.getTime())
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour

  if (diff < minute) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`

  const sameYear = yearFormatter.format(date) === yearFormatter.format(new Date(now))
  return sameYear
    ? dateFormatter.format(date)
    : dateWithYearFormatter.format(date)
}
