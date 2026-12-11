import {
  PEOPLE_SITE_NAME,
  absoluteUrl,
  normalizeSiteBase,
  type PeopleSeoPayload
} from '@/utils/people-seo'

export interface PeopleSeoInput {
  /** 规范链接路径，例如 /people/makeup。 */
  path: string
  /** 由 people-seo 生成的标题、描述、分享图等。 */
  payload: PeopleSeoPayload
  /** Open Graph 类型：列表页用 website，人物档案用 profile。 */
  ogType?: 'website' | 'profile'
  /** 页面结构化数据（JSON-LD），为空时不输出 script。 */
  jsonLd?: Record<string, unknown>
}

/** 把 JSON-LD 序列化成不会提前闭合 script 标签的字符串。 */
function serializeJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

/**
 * 人物志页面的统一 SEO 装配：
 * 标题、描述、canonical、Open Graph、Twitter Card 与 JSON-LD 一次生成，
 * 所有取值都来自页面实际数据，避免三个页面各写一套导致重复或遗漏。
 */
export function usePeopleSeo(getInput: () => PeopleSeoInput) {
  const config = useRuntimeConfig()
  const requestUrl = useRequestURL()

  const baseUrl = computed(() => (
    normalizeSiteBase(config.public.siteUrl)
    || normalizeSiteBase(requestUrl.origin)
  ))

  useSeoMeta({
    title: () => getInput().payload.title,
    description: () => getInput().payload.description,
    robots: () => (getInput().payload.indexable
      ? 'index, follow, max-image-preview:large'
      : 'noindex, follow'),
    ogType: () => getInput().ogType ?? 'website',
    ogSiteName: PEOPLE_SITE_NAME,
    ogLocale: 'zh_CN',
    ogTitle: () => getInput().payload.title,
    ogDescription: () => getInput().payload.description,
    ogUrl: () => absoluteUrl(baseUrl.value, getInput().path),
    ogImage: () => getInput().payload.image || undefined,
    ogImageAlt: () => getInput().payload.imageAlt,
    twitterCard: 'summary_large_image',
    twitterTitle: () => getInput().payload.title,
    twitterDescription: () => getInput().payload.description,
    twitterImage: () => getInput().payload.image || undefined
  })

  useHead(() => {
    const input = getInput()
    const canonical = absoluteUrl(baseUrl.value, input.path)
    const hasJsonLd = Boolean(input.jsonLd && Object.keys(input.jsonLd).length)

    return {
      link: canonical
        ? [{ key: 'people-canonical', rel: 'canonical', href: canonical }]
        : [],
      script: hasJsonLd
        ? [{
            key: 'people-jsonld',
            type: 'application/ld+json',
            innerHTML: serializeJsonLd(input.jsonLd as Record<string, unknown>)
          }]
        : []
    }
  })
}
