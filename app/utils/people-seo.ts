/* eslint-disable @stylistic/quote-props -- JSON-LD 的键混用 @type / @id 与 camelCase，全部加引号反而更难读 */
import type {
  PeopleCategory,
  PeopleEventSource,
  PeopleProfileDetail
} from '@/api/people'
import type { ContentLocale } from '@/composables/i18n/useContentLocale'
import { absoluteUrl } from '@/utils/site-url'

/**
 * 人物志 SEO 文案与结构化数据的生成规则。
 *
 * 所有标题、描述、图片与 JSON-LD 都从接口返回的真实字段推导：
 * 没有的字段就不输出，不用固定文案冒充，也不编造人物身份、生日或社交账号。
 *
 * 多语言：文案模板来自 i18n 资源（`seo.people.*`），通过传入的 `t` 渲染，
 * 因此四种语言各自有对应的标题与描述；`inLanguage` 使用当前内容语言。
 * 这里不翻译人物姓名等专有名词，接口给什么就用什么。
 */

/** 描述文本的长度上限（约 150 字，避免被搜索结果截断）。 */
const MAX_DESCRIPTION = 150

/** 一个列表页最多在 ItemList 里列出的条目数（与首屏人物卡数量一致）。 */
const MAX_LIST_ITEMS = 48

export interface PeopleSeoPayload {
  title: string
  description: string
  /** 用于分享的图片，可能是绝对地址或空字符串。 */
  image: string
  imageAlt: string
  /** 是否允许收录。 */
  indexable: boolean
}

export interface PeopleSeoContext {
  /** 当前内容语言，用于 JSON-LD 的 inLanguage 与文案选择。 */
  locale: ContentLocale
  /** vue-i18n 的翻译函数。 */
  t: (key: string, named?: Record<string, unknown>) => string
  /** 站点根地址，例如 https://example.com，末尾不带斜杠。 */
  baseUrl: string
  /** 站点默认分享图（通常是首页运营横幅），可为空。 */
  fallbackImage?: string
}

/** 只接受 http(s) 绝对地址，其余（空串、相对路径、data:）一律丢弃。 */
export function absoluteImageUrl(baseUrl: string, value?: string | null): string {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  if (raw.startsWith('//')) return `https:${raw}`
  if (raw.startsWith('/')) return absoluteUrl(baseUrl, raw)
  return ''
}

/** 按优先级挑选分享图，全部缺失时返回空字符串。 */
export function pickShareImage(baseUrl: string, candidates: Array<string | null | undefined>): string {
  for (const candidate of candidates) {
    const resolved = absoluteImageUrl(baseUrl, candidate)
    if (resolved) return resolved
  }
  return ''
}

/** 压缩空白并截断到指定长度，避免描述里出现换行与超长文本。 */
export function clampDescription(value: string | null | undefined, max = MAX_DESCRIPTION): string {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  if (text.length <= max) return text
  return `${text.slice(0, max - 1).trimEnd()}…`
}

/** 去掉句末标点，避免和后面拼接的句号重复（中英日文标点都覆盖）。 */
function trimSentenceEnd(value: string): string {
  return value.replace(/[。．.！!？?；;、,，\s]+$/, '')
}

function firstSentence(value: string | null | undefined): string {
  const text = (value ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  const match = text.match(/^[^。！？!?]+[。！？!?]?/)
  return (match?.[0] ?? text).trim()
}

/**
 * 拼接名称列表。
 * 语言间连接符不同（中文用「、」，英文用逗号 + and），因此连接符由语言包提供。
 */
function joinNames(t: PeopleSeoContext['t'], values: string[], limit: number): string {
  const unique = Array.from(new Set(values.map(item => item.trim()).filter(Boolean)))
  const sliced = unique.slice(0, limit)
  if (!sliced.length) return ''
  const lastJoiner = t('seo.people.nameListLast')
  const separator = t('seo.people.nameListSeparator')
  if (sliced.length === 1) return sliced[0] as string
  const head = sliced.slice(0, -1).join(separator)
  return `${head}${lastJoiner}${sliced[sliced.length - 1]}`
}

/* ---------------------------------------------------------------- 首页 */

export function buildPeopleHomeSeo(
  categories: PeopleCategory[],
  context: PeopleSeoContext
): PeopleSeoPayload {
  const { t, baseUrl, fallbackImage } = context
  const count = categories.length
  const names = joinNames(t, categories.map(category => category.name), 4)
  const title = t('seo.people.homeTitle')
  const tail = t('seo.people.homeTail')

  const head = count > 0 && names
    ? t('seo.people.homeLead', {
        count,
        names: `${names}${count > 4 ? t('seo.people.homeNamesSuffix') : ''}`
      })
    : t('seo.people.homeLeadEmpty')
  const description = clampDescription(`${head}${tail}`)

  return {
    title,
    description,
    image: pickShareImage(baseUrl, [fallbackImage]),
    imageAlt: t('seo.people.homeImageAlt'),
    indexable: true
  }
}

/* ---------------------------------------------------------------- 分类页 */

export function buildPeopleCategorySeo(
  category: PeopleCategory,
  context: PeopleSeoContext & { indexable?: boolean }
): PeopleSeoPayload {
  const { t, baseUrl, fallbackImage } = context
  const name = category.name?.trim() || t('seo.people.categoryFallbackName')
  const title = t('seo.people.categoryTitle', { name, count: category.personCount })

  const lead = trimSentenceEnd(
    clampDescription(category.summary || category.description || '', 90)
  )
  const tagNames = joinNames(t, category.tags.map(tag => tag.name), 4)
  const facts = `${t('seo.people.categoryFacts', { persons: category.personCount, events: category.eventCount })}`
    + (tagNames ? t('seo.people.categoryTagged', { names: tagNames }) : '')

  const description = clampDescription(
    lead
      ? t('seo.people.categoryDescription', { lead, facts })
      : t('seo.people.categoryDescriptionNoLead', { name, facts })
  )

  // 只有分类自己配了封面才把分享图描述成「分类封面」，
  // 回退到站点默认横幅时改用不承诺具体画面的描述，避免图片与 alt 不符。
  const ownImage = pickShareImage(baseUrl, [category.coverImageUrl, category.avatarImageUrl])

  return {
    title,
    description,
    image: ownImage || pickShareImage(baseUrl, [fallbackImage]),
    imageAlt: ownImage
      ? t('seo.people.categoryImageAlt', { name })
      : t('seo.people.categoryImageAltFallback', { name }),
    indexable: context.indexable !== false
  }
}

/* ---------------------------------------------------------------- 人物页 */

function eventKinds(profile: PeopleProfileDetail, t: PeopleSeoContext['t']): string[] {
  const kinds: string[] = []
  if (profile.experiences.length) kinds.push(t('seo.people.kinds.experiences'))
  if (profile.milestones.length) kinds.push(t('seo.people.kinds.milestones'))
  if (profile.statements.length) kinds.push(t('seo.people.kinds.statements'))
  if (profile.works.length) kinds.push(t('seo.people.kinds.works'))
  if (profile.controversies.length) kinds.push(t('seo.people.kinds.controversies'))
  return kinds
}

export function buildPeoplePersonSeo(
  profile: PeopleProfileDetail,
  context: PeopleSeoContext
): PeopleSeoPayload {
  const { t, baseUrl, fallbackImage } = context
  const name = profile.name?.trim() || t('seo.people.personFallbackName')
  const title = t('seo.people.personTitle', { name })

  const lead = clampDescription(
    profile.headline || profile.summary || firstSentence(profile.introduction),
    80
  )
  const kinds = eventKinds(profile, t)
  const facts = [
    kinds.length ? t('seo.people.personKinds', { kinds: kinds.join(t('seo.people.kindSeparator')) }) : '',
    profile.references.length ? t('seo.people.personReferences', { count: profile.references.length }) : ''
  ].filter(Boolean).join(t('seo.people.factSeparator'))
  const factsSentence = facts ? `${facts}${t('seo.people.sentenceEnd')}` : ''
  const categorySentence = profile.categoryName
    ? t('seo.people.personCategory', { name: profile.categoryName })
    : ''

  const description = lead
    ? t('seo.people.personDescription', {
        lead: trimSentenceEnd(lead),
        facts: factsSentence,
        category: categorySentence
      })
    : t('seo.people.personDescriptionNoLead', {
        name,
        facts: factsSentence,
        category: categorySentence
      })

  // 人物自己有封面/头像时才描述成「人物档案封面」，回退到站点默认横幅时用中性描述。
  const ownImage = pickShareImage(baseUrl, [profile.coverImageUrl, profile.avatarUrl])

  return {
    title,
    description: clampDescription(description),
    image: ownImage || pickShareImage(baseUrl, [fallbackImage]),
    imageAlt: ownImage
      ? t('seo.people.personImageAlt', { name })
      : t('seo.people.personImageAltFallback', { name }),
    indexable: true
  }
}

/* ------------------------------------------------------- 结构化数据 */

type JsonLdNode = Record<string, unknown>

function websiteNode(baseUrl: string, context: PeopleSeoContext): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': `${baseUrl}/#website`,
    name: context.t('seo.people.siteName'),
    url: `${baseUrl}/`,
    inLanguage: context.locale
  }
}

function breadcrumbNode(
  baseUrl: string,
  items: Array<{ name: string, path: string }>
): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${absoluteUrl(baseUrl, items[items.length - 1]?.path ?? '/')}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(baseUrl, item.path)
    }))
  }
}

function itemListNode(
  baseUrl: string,
  id: string,
  name: string,
  items: Array<{ name: string, path: string }>
): JsonLdNode {
  return {
    '@type': 'ItemList',
    '@id': id,
    name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, MAX_LIST_ITEMS).map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: absoluteUrl(baseUrl, item.path)
    }))
  }
}

/** 人物志首页：WebSite + CollectionPage + 分类 ItemList。 */
export function buildPeopleHomeJsonLd(
  categories: PeopleCategory[],
  context: PeopleSeoContext,
  seo: Pick<PeopleSeoPayload, 'title' | 'description'>
): JsonLdNode {
  if (!context.baseUrl) return {}
  const pageUrl = absoluteUrl(context.baseUrl, '/people')
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(context.baseUrl, context),
      {
        '@type': 'CollectionPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: seo.title,
        description: seo.description,
        inLanguage: context.locale,
        isPartOf: { '@id': `${context.baseUrl}/#website` }
      },
      itemListNode(
        context.baseUrl,
        `${pageUrl}#categories`,
        context.t('seo.people.breadcrumbCategories'),
        categories.map(category => ({
          name: category.name,
          path: `/people/${encodeURIComponent(category.slug)}`
        }))
      ),
      breadcrumbNode(context.baseUrl, [
        { name: context.t('seo.people.breadcrumbPeople'), path: '/people' }
      ])
    ]
  }
}

/** 分类页：WebSite + CollectionPage + Breadcrumb + 当前页人物 ItemList。 */
export function buildPeopleCategoryJsonLd(
  category: PeopleCategory,
  persons: Array<{ name: string, slug: string }>,
  context: PeopleSeoContext,
  seo: Pick<PeopleSeoPayload, 'title' | 'description'>
): JsonLdNode {
  if (!context.baseUrl) return {}
  const categoryPath = `/people/${encodeURIComponent(category.slug)}`
  const pageUrl = absoluteUrl(context.baseUrl, categoryPath)
  const graph: JsonLdNode[] = [
    websiteNode(context.baseUrl, context),
    {
      '@type': 'CollectionPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: seo.title,
      description: seo.description,
      inLanguage: context.locale,
      isPartOf: { '@id': `${context.baseUrl}/#website` }
    },
    breadcrumbNode(context.baseUrl, [
      { name: context.t('seo.people.breadcrumbPeople'), path: '/people' },
      { name: category.name, path: categoryPath }
    ])
  ]

  if (persons.length) {
    graph.push(itemListNode(
      context.baseUrl,
      `${pageUrl}#persons`,
      context.t('seo.people.breadcrumbPersons', { name: category.name }),
      persons.map(person => ({
        name: person.name,
        path: `${categoryPath}/${encodeURIComponent(person.slug)}`
      }))
    ))
  }

  return { '@context': 'https://schema.org', '@graph': graph }
}

function collectCitationUrls(sources: PeopleEventSource[], baseUrl: string): string[] {
  const urls = new Set<string>()
  for (const source of sources) {
    const resolved = absoluteImageUrl(baseUrl, source.url) || absoluteImageUrl(baseUrl, source.archivedUrl)
    if (resolved) urls.add(resolved)
  }
  return [...urls].slice(0, 20)
}

/**
 * 人物页：WebSite + WebPage + Person + Breadcrumb。
 *
 * Person 只输出接口里确实存在的字段（名称、别名、简介、图片、地址），
 * 生日、国籍、职业、社交账号等没有可靠来源的字段一律不生成。
 */
export function buildPeoplePersonJsonLd(
  profile: PeopleProfileDetail,
  context: PeopleSeoContext,
  seo: Pick<PeopleSeoPayload, 'title' | 'description' | 'image'>
): JsonLdNode {
  if (!context.baseUrl) return {}
  const categoryPath = `/people/${encodeURIComponent(profile.categorySlug)}`
  const personPath = `${categoryPath}/${encodeURIComponent(profile.slug)}`
  const pageUrl = absoluteUrl(context.baseUrl, personPath)
  const description = clampDescription(
    profile.summary || profile.headline || firstSentence(profile.introduction),
    300
  )

  const personNode: JsonLdNode = {
    '@type': 'Person',
    '@id': `${pageUrl}#person`,
    name: profile.name,
    url: pageUrl,
    mainEntityOfPage: { '@id': `${pageUrl}#webpage` }
  }
  if (profile.aliasName?.trim()) personNode.alternateName = profile.aliasName.trim()
  if (description) personNode.description = description

  // Person.image 必须真的是这个人物的图片；没有人物图时留空，
  // 不用站点默认横幅冒充，避免结构化数据与页面内容不一致。
  const ownImage = pickShareImage(context.baseUrl, [profile.coverImageUrl, profile.avatarUrl])
  if (ownImage) personNode.image = ownImage

  const pageNode: JsonLdNode = {
    '@type': 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: seo.title,
    description: seo.description,
    inLanguage: context.locale,
    isPartOf: { '@id': `${context.baseUrl}/#website` },
    mainEntity: { '@id': `${pageUrl}#person` },
    breadcrumb: { '@id': `${pageUrl}#breadcrumb` }
  }
  if (ownImage) {
    pageNode.primaryImageOfPage = { '@type': 'ImageObject', url: ownImage }
  }
  if (profile.publishedAt) {
    const published = new Date(profile.publishedAt)
    if (!Number.isNaN(published.getTime())) pageNode.datePublished = published.toISOString()
  }
  const citations = collectCitationUrls(profile.references, context.baseUrl)
  if (citations.length) pageNode.citation = citations

  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(context.baseUrl, context),
      pageNode,
      personNode,
      breadcrumbNode(context.baseUrl, [
        { name: context.t('seo.people.breadcrumbPeople'), path: '/people' },
        { name: profile.categoryName, path: categoryPath },
        { name: profile.name, path: personPath }
      ])
    ]
  }
}

/** 从站点系统配置里挑一个默认分享图（优先生成环境里的真实横幅）。 */
export function pickDefaultShareImage(config: {
  homeBannerUrls?: string[]
  homeBannerUrl?: string
  errorImageUrl?: string
} | null | undefined): string {
  if (!config) return ''
  const banners = Array.isArray(config.homeBannerUrls) ? config.homeBannerUrls : []
  return banners.find(url => typeof url === 'string' && url.trim())
    || (typeof config.homeBannerUrl === 'string' ? config.homeBannerUrl.trim() : '')
    || (typeof config.errorImageUrl === 'string' ? config.errorImageUrl.trim() : '')
    || ''
}
