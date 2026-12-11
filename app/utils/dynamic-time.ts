/**
 * 动态时间解析与展示。
 *
 * 后端返回的是不带时区的 UTC 时间（LocalDateTime），缺少时区标记时统一按 UTC 处理，
 * 展示时再换算到 Asia/Shanghai，避免不同浏览器时区导致时间漂移。
 *
 * 文案与格式都不再写死中文：
 * - 相对时间（刚刚 / N 分钟前 / N 小时前 / 昨天 / N 天前）走 `common.time.*` 键，
 *   调用方用 `formatRelativeTime(value, { t, localeTag })` 传入 vue-i18n 的 `t`；
 * - 绝对日期用 `Intl.DateTimeFormat(localeTag)`，localeTag 由调用方从 `useLocaleIntl()` 取；
 * - 省略 `t` / `localeTag` 时回退到中国大陆中文，保持旧调用方（例如落地页）输出不变。
 */

const CHINA_TIME_ZONE = 'Asia/Shanghai'
const DEFAULT_LOCALE_TAG = 'zh-CN'
/** Asia/Shanghai 常年 UTC+8，用于换算「哪一天」。 */
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** 与 vue-i18n 的 `t` 兼容的最小子集，避免 utils 依赖具体 i18n 实例。 */
export type DynamicTimeTranslate = (
  key: string,
  named?: Record<string, unknown>
) => string

export interface DynamicTimeFormatOptions {
  /** vue-i18n 的 `t`，用于相对时间文案；省略时回退简体中文。 */
  t?: DynamicTimeTranslate
  /** 语言标签，通常来自 `useLocaleIntl().localeTag`；省略时回退 zh-CN。 */
  localeTag?: string
  /** 参照的「现在」时间戳，默认 Date.now()。 */
  now?: number
}

const FULL_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
}

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'long',
  day: 'numeric'
}

const DATE_WITH_YEAR_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  day: 'numeric'
}

const YEAR_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric'
}

/** 格式化器按「语言标签 + 选项」缓存，重复渲染不再重建。 */
const formatterCache = new Map<string, Intl.DateTimeFormat>()

function resolveFormatter(
  localeTag: string,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
  const key = `${localeTag}|${JSON.stringify(options)}`
  const cached = formatterCache.get(key)
  if (cached) return cached
  const formatter = new Intl.DateTimeFormat(localeTag, {
    ...options,
    timeZone: CHINA_TIME_ZONE
  })
  formatterCache.set(key, formatter)
  return formatter
}

/** 时间无法解析时的兜底文案（简体中文，供没有 t 的旧调用方使用）。 */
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

/** 时间戳落在 Asia/Shanghai 的第几天（用于判断「昨天」）。 */
function shanghaiDayIndex(timestamp: number): number {
  return Math.floor((timestamp + SHANGHAI_OFFSET_MS) / DAY_MS)
}

/**
 * 完整时间，用于 title 提示与无障碍描述。
 * 新增可选参数 `options`：传入 `localeTag` 即按当前语言输出，不传仍是简体中文。
 */
export function formatDynamicFullTime(
  value: string | null | undefined,
  options: DynamicTimeFormatOptions = {}
): string {
  const localeTag = options.localeTag ?? DEFAULT_LOCALE_TAG
  const date = parseDynamicDate(value)
  if (!date) {
    return options.t ? options.t('dynamics.time.unknown') : DYNAMIC_TIME_UNKNOWN
  }
  return resolveFormatter(localeTag, FULL_OPTIONS).format(date)
}

/**
 * 信息流里的相对时间：刚刚 / N 分钟前 / N 小时前 / 昨天 / N 天前，
 * 超过一周显示日期，跨年时补上年份。
 *
 * 文案走 `common.time.*`；没有传 `t` 时回退到等价的中文文案。
 */
export function formatRelativeTime(
  value: string | null | undefined,
  options: DynamicTimeFormatOptions = {}
): string {
  const now = options.now ?? Date.now()
  const localeTag = options.localeTag ?? DEFAULT_LOCALE_TAG
  const translate = (key: string, fallback: string, named?: Record<string, unknown>) => (
    options.t ? options.t(key, named) : fallback
  )

  const date = parseDynamicDate(value)
  if (!date) return translate('dynamics.time.unknown', DYNAMIC_TIME_UNKNOWN)

  const diff = Math.max(0, now - date.getTime())
  const minute = 60_000
  const hour = 60 * minute

  if (diff < minute) return translate('common.time.justNow', '刚刚')
  if (diff < hour) {
    const minutes = Math.floor(diff / minute)
    return translate('common.time.minutesAgo', `${minutes} 分钟前`, { count: minutes })
  }
  if (diff < DAY_MS) {
    const hours = Math.floor(diff / hour)
    return translate('common.time.hoursAgo', `${hours} 小时前`, { count: hours })
  }

  // 日历意义上刚好跨到前一天时用「昨天」，比「1 天前」更贴近母语表达。
  if (shanghaiDayIndex(now) - shanghaiDayIndex(date.getTime()) === 1) {
    return translate('common.time.yesterday', '昨天')
  }
  if (diff < 7 * DAY_MS) {
    const days = Math.floor(diff / DAY_MS)
    return translate('common.time.daysAgo', `${days} 天前`, { count: days })
  }

  const yearFormatter = resolveFormatter(localeTag, YEAR_OPTIONS)
  const sameYear = yearFormatter.format(date) === yearFormatter.format(new Date(now))
  return sameYear
    ? resolveFormatter(localeTag, DATE_OPTIONS).format(date)
    : resolveFormatter(localeTag, DATE_WITH_YEAR_OPTIONS).format(date)
}

/**
 * 旧签名的兼容入口：第二个参数既能传「现在」的时间戳，也能传选项对象。
 * 新代码请直接用 `formatRelativeTime(value, { t, localeTag })`。
 */
export function formatDynamicRelativeTime(
  value: string | null | undefined,
  nowOrOptions: number | DynamicTimeFormatOptions = Date.now()
): string {
  return formatRelativeTime(
    value,
    typeof nowOrOptions === 'number' ? { now: nowOrOptions } : nowOrOptions
  )
}
