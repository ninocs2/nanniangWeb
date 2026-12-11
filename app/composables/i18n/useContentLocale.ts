/**
 * 内容语言工具：把界面语言（vue-i18n locale）收敛成后端使用的标准语言码。
 *
 * 界面文案由 i18n 资源文件负责；人物志等「动态内容」的语言由后端按 locale 返回，
 * 两边必须使用同一套标准码：zh-CN / zh-TW / ja / en。
 * 页面不写 `if (locale === 'ja')` 这种判断，统一从这里取语言码再交给接口与格式化。
 */

/** 全站支持的内容语言，顺序与语言切换器一致。 */
export const CONTENT_LOCALES = ['zh-CN', 'zh-TW', 'ja', 'en'] as const

export type ContentLocale = (typeof CONTENT_LOCALES)[number]

/** 默认语言：沿用原有 URL（不带语言前缀），也是所有翻译的回退语言。 */
export const DEFAULT_CONTENT_LOCALE: ContentLocale = 'zh-CN'

/** Open Graph 使用的 locale 写法（下划线）。 */
export const OG_LOCALE_MAP: Record<ContentLocale, string> = {
  'zh-CN': 'zh_CN',
  'zh-TW': 'zh_TW',
  'ja': 'ja_JP',
  'en': 'en_US'
}

/**
 * 把任意来源的语言标签（Bcp47、Accept-Language 片段、旧写法）收敛到四种内容语言之一。
 * 无法识别时回退简体中文，绝不返回空值，避免后端收到空 locale。
 */
export function normalizeContentLocale(raw: unknown): ContentLocale {
  if (typeof raw !== 'string') return DEFAULT_CONTENT_LOCALE
  const value = raw.split(',')[0]?.split(';')[0]?.trim().toLowerCase() ?? ''
  if (!value) return DEFAULT_CONTENT_LOCALE
  if (value === 'zh' || value.startsWith('zh-hans') || value === 'zh-cn' || value === 'zh-sg') {
    return 'zh-CN'
  }
  if (value.startsWith('zh-hant') || value === 'zh-tw' || value === 'zh-hk' || value === 'zh-mo') {
    return 'zh-TW'
  }
  if (value.startsWith('zh-')) return 'zh-TW'
  if (value === 'ja' || value.startsWith('ja-')) return 'ja'
  if (value === 'en' || value.startsWith('en-')) return 'en'
  return DEFAULT_CONTENT_LOCALE
}

/** 判断某个语言码是否是四种受支持的内容语言之一。 */
export function isContentLocale(value: unknown): value is ContentLocale {
  return typeof value === 'string' && (CONTENT_LOCALES as readonly string[]).includes(value)
}

/**
 * 当前界面语言对应的内容语言。
 * 组件与页面只用它向接口传 `locale`，以及判断后端是否回退了原文。
 */
export function useContentLocale() {
  const { locale } = useI18n()
  const contentLocale = computed<ContentLocale>(() => normalizeContentLocale(locale.value))
  return { contentLocale }
}

/**
 * 与当前语言绑定的 Intl 格式化。
 * 日期、时间、数字统一走这里，避免各页面写死 'zh-CN' 或手写分隔符。
 */
export function useLocaleIntl() {
  const { contentLocale } = useContentLocale()

  const localeTag = computed(() => contentLocale.value)

  function formatNumber(
    value: number | bigint | null | undefined,
    options?: Intl.NumberFormatOptions
  ): string {
    if (value === null || value === undefined) return ''
    const numeric = typeof value === 'bigint' ? value : Number(value)
    if (typeof numeric === 'number' && !Number.isFinite(numeric)) return ''
    return new Intl.NumberFormat(localeTag.value, options).format(numeric)
  }

  function formatDateTime(
    value: string | number | Date | null | undefined,
    options?: Intl.DateTimeFormatOptions
  ): string {
    if (value === null || value === undefined || value === '') return ''
    const date = value instanceof Date ? value : new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    return new Intl.DateTimeFormat(localeTag.value, options ?? {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(date)
  }

  function formatDate(
    value: string | number | Date | null | undefined,
    options?: Intl.DateTimeFormatOptions
  ): string {
    return formatDateTime(value, options ?? { year: 'numeric', month: '2-digit', day: '2-digit' })
  }

  return { localeTag, formatNumber, formatDateTime, formatDate }
}
