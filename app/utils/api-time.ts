/**
 * 通用时间展示（兼容层）。
 *
 * 后端返回的是不带时区的 UTC 字符串（LocalDateTime）：缺少时区标记时按 UTC 解释，
 * 展示时统一换算到 Asia/Shanghai，避免不同浏览器时区导致时间漂移。
 *
 * 多语言改造后：新代码请使用 `useLocaleIntl()`（`formatDate/formatDateTime/formatNumber`），
 * 它按当前界面语言格式化。本文件保留给仍在使用的调用方，并新增可选的 `localeTag` 参数：
 * 不传时保持历史行为（`zh-CN`），传入当前语言即可得到本地化输出。
 * 未知时间的兜底文案也改为由调用方传入（通常是 `t('common.time.unknown')`）。
 */
const CHINA_TIME_ZONE = 'Asia/Shanghai'

/** 历史默认文案，仅作为未传 fallback 时的兼容值。 */
export const API_TIME_UNKNOWN = '时间未知'

/** 未知时间对应的 i18n 键，新代码应使用它而不是上面的中文字面量。 */
export const API_TIME_UNKNOWN_KEY = 'common.time.unknown'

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

function resolveFormatter(
  options: Intl.DateTimeFormatOptions,
  localeTag: string
): Intl.DateTimeFormat {
  const key = `${localeTag}|${JSON.stringify(options)}`
  const cached = formatterCache.get(key)
  if (cached) return cached
  const formatter = new Intl.DateTimeFormat(localeTag, options)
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
  fallback: string = API_TIME_UNKNOWN,
  localeTag = 'zh-CN'
): string {
  const date = typeof value === 'string' ? parseApiDate(value) : value
  if (!date || !Number.isFinite(date.getTime())) return fallback
  return resolveFormatter(options, localeTag).format(date)
}

/** 年-月-日 时:分（详情、通知列表）。 */
export const formatDateTimeWithYear = (
  value: string | Date,
  fallback?: string,
  localeTag?: string
) => formatApiTime(value, WITH_YEAR, fallback, localeTag)

/** 月-日 时:分（信息流卡片、动态列表）。 */
export const formatDateTimeLong = (
  value: string | Date,
  fallback?: string,
  localeTag?: string
) => formatApiTime(value, LONG_WITHOUT_YEAR, fallback, localeTag)

/** 数字月-日 时:分（评论、私聊、会话列表）。 */
export const formatDateTimeShort = (
  value: string | Date,
  fallback?: string,
  localeTag?: string
) => formatApiTime(value, SHORT, fallback, localeTag)
