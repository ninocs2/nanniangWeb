import type { ContentLocale } from '@/composables/i18n/useContentLocale'
import { useLocaleSeoHead } from '@/composables/seo/useLocaleSeoHead'
import type { PeopleSeoPayload } from '@/utils/people-seo'

export interface PeopleSeoInput {
  /** 规范链接路径（不含语言前缀），例如 /people/makeup。 */
  path: string
  /** 由 people-seo 生成的标题、描述、分享图等。 */
  payload: PeopleSeoPayload
  /** Open Graph 类型：列表页用 website，人物档案用 profile。 */
  ogType?: 'website' | 'profile'
  /** 页面结构化数据（JSON-LD），为空时不输出 script。 */
  jsonLd?: Record<string, unknown>
  /**
   * 该页面真实存在的语言版本（含简体中文原文）。
   * 传空或不传时只声明当前语言与 x-default，绝不凭空声明不存在的译文页面。
   */
  locales?: readonly ContentLocale[]
}

/**
 * 人物志页面的统一 SEO 装配：
 * 标题、描述、canonical、hreflang、Open Graph、Twitter Card 与 JSON-LD 一次生成，
 * 所有取值都来自页面实际数据，避免三个页面各写一套导致重复或遗漏。
 *
 * 多语言要点：canonical 指向当前语言自身（不会把所有语言都指向中文页），
 * hreflang 只包含后端确认存在译文的语言，另附 x-default 指向简体中文。
 */
export function usePeopleSeo(getInput: () => PeopleSeoInput) {
  return useLocaleSeoHead(() => {
    const input = getInput()
    return {
      path: input.path,
      title: input.payload.title,
      description: input.payload.description,
      image: input.payload.image,
      imageAlt: input.payload.imageAlt,
      indexable: input.payload.indexable,
      ogType: input.ogType ?? 'website',
      jsonLd: input.jsonLd,
      locales: input.locales
    }
  })
}
