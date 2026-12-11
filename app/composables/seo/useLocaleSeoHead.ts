import {
  OG_LOCALE_MAP,
  type ContentLocale,
  DEFAULT_CONTENT_LOCALE,
  CONTENT_LOCALES
} from '@/composables/i18n/useContentLocale'
import { absoluteUrl, normalizeSiteBase } from '@/utils/site-url'

/**
 * 多语言页面的 SEO 装配。
 *
 * 统一负责：canonical、hreflang（含 x-default）、og:locale / og:url、Twitter Card 与 JSON-LD。
 * 关键约束：只有**实际存在内容**的语言才允许出现在 hreflang 里，
 * 因此调用方可以传入 `locales`（人物志由后端返回已翻译语言），
 * 传空数组时退化为「只有当前语言 + x-default」，绝不为不存在的翻译生成关联。
 */

export interface LocaleSeoAlternate {
  /** 该语言是否存在可访问的对应页面。 */
  locale: ContentLocale
  /** 是否存在独立译文（人物志：标题/简介是否为本语言撰写）。 */
  translated?: boolean
}

export interface LocaleSeoInput {
  /** 不含语言前缀的规范路径，例如 /people/makeup。 */
  path: string
  title: string
  description: string
  /** 实际存在内容的语言；省略表示四种语言页面都存在（纯界面页面）。 */
  locales?: readonly ContentLocale[]
  image?: string
  imageAlt?: string
  /** 是否允许搜索引擎收录；列表页带筛选参数时传 false。 */
  indexable?: boolean
  ogType?: 'website' | 'profile' | 'article'
  jsonLd?: Record<string, unknown>
  siteName?: string
}

/** 规范化站点根地址，去掉结尾斜杠，避免拼出双斜杠。 */

function serializeJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

/**
 * 生成多语言 head。
 *
 * 内部使用 @nuxtjs/i18n 的 `useLocalePath` 计算其他语言路径，
 * 因此路由策略（前缀 / 域名）变化时这里无需同步修改。
 */
export function useLocaleSeoHead(getInput: () => LocaleSeoInput) {
  const config = useRuntimeConfig()
  const requestUrl = useRequestURL()
  const localePath = useLocalePath()
  const { locale, t } = useI18n()

  const baseUrl = computed(() => (
    normalizeSiteBase(config.public.siteUrl) || normalizeSiteBase(requestUrl.origin)
  ))

  /** 当前界面语言（用于 og:locale 与 canonical 语言判定）。 */
  const currentLocale = computed<ContentLocale>(() => {
    const value = String(locale.value)
    return (CONTENT_LOCALES as readonly string[]).includes(value)
      ? value as ContentLocale
      : DEFAULT_CONTENT_LOCALE
  })

  /** 某个路径在指定语言下的站内地址（由 i18n 路由策略决定是否带前缀）。 */
  function localizedPath(target: ContentLocale, path: string): string {
    const targetPath = path.startsWith('/') ? path : `/${path}`
    return localePath({ path: targetPath }, target)
  }

  const alternates = computed(() => {
    const input = getInput()
    // 未显式声明时，界面页面在四种语言下都存在。
    const declared = input.locales ?? CONTENT_LOCALES
    const available = new Set<ContentLocale>(declared)
    // 当前语言永远可访问：正在访问就说明页面存在。
    available.add(currentLocale.value)
    return CONTENT_LOCALES
      .filter(code => available.has(code))
      .map(code => ({
        hreflang: code,
        href: absoluteUrl(baseUrl.value, localizedPath(code, input.path))
      }))
  })

  const canonical = computed(() => (
    absoluteUrl(baseUrl.value, localizedPath(currentLocale.value, getInput().path))
  ))

  const robots = computed(() => (getInput().indexable === false
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large'))

  useSeoMeta({
    title: () => getInput().title,
    description: () => getInput().description,
    robots,
    ogType: () => getInput().ogType ?? 'website',
    ogSiteName: () => getInput().siteName ?? t('common.siteName'),
    ogLocale: () => OG_LOCALE_MAP[currentLocale.value],
    ogTitle: () => getInput().title,
    ogDescription: () => getInput().description,
    ogUrl: () => canonical.value,
    ogImage: () => getInput().image || undefined,
    ogImageAlt: () => getInput().imageAlt || undefined,
    twitterCard: () => (getInput().image ? 'summary_large_image' : 'summary'),
    twitterTitle: () => getInput().title,
    twitterDescription: () => getInput().description,
    twitterImage: () => getInput().image || undefined
  })

  useHead(() => {
    const input = getInput()
    /**
     * head 的 link/meta 由运行期数据动态拼装，形状随语言数量变化；
     * unhead 的 Link 是可辨识联合（rel 决定其它字段），无法用动态数组精确标注，
     * 因此这里显式收窄为 never（可赋给任意 ResolvableArray），并在上面的
     * HeadAlternateLink 里保住书写期约束。
     */
    interface HeadAlternateLink {
      key: string
      rel: 'alternate'
      hreflang: string
      href: string
    }
    const link: Array<HeadAlternateLink | { key: string, rel: 'canonical', href: string }> = [
      { key: 'canonical', rel: 'canonical', href: canonical.value }
    ]

    // hreflang：只列出真实存在的语言版本，x-default 指向默认语言版本。
    for (const alternate of alternates.value) {
      link.push({
        key: `alternate-${alternate.hreflang}`,
        rel: 'alternate',
        hreflang: alternate.hreflang,
        href: alternate.href
      })
    }
    const defaultAlternate = alternates.value.find(item => item.hreflang === DEFAULT_CONTENT_LOCALE)
      ?? alternates.value[0]
    if (defaultAlternate) {
      link.push({
        key: 'alternate-x-default',
        rel: 'alternate',
        hreflang: 'x-default',
        href: defaultAlternate.href
      })
    }

    const hasJsonLd = Boolean(input.jsonLd && Object.keys(input.jsonLd).length)
    return {
      link: link as never,
      // og:locale:alternate 同样只列出真实存在的其他语言。
      meta: alternates.value
        .filter(item => item.hreflang !== currentLocale.value)
        .map(item => ({
          key: `og-locale-alt-${item.hreflang}`,
          property: 'og:locale:alternate',
          content: OG_LOCALE_MAP[item.hreflang]
        })) as never,
      script: (hasJsonLd
        ? [{
            key: 'page-jsonld',
            type: 'application/ld+json',
            innerHTML: serializeJsonLd(input.jsonLd as Record<string, unknown>)
          }]
        : []) as never
    }
  })

  return { baseUrl, canonical, alternates, localizedPath }
}
