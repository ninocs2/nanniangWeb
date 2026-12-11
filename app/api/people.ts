import type { ApiResponse } from './types'
import type { ContentLocale } from '@/composables/i18n/useContentLocale'

/**
 * 人物志公开接口的类型定义与请求封装。
 *
 * 后端统一返回 `{ code, message, data }`，`code` 为字符串 `"0"` 表示成功；
 * 这里只做类型收敛与错误归一，不缓存、不改写业务字段。
 *
 * 多语言：所有请求都可以带 `locale`，后端按「locale 参数 → Accept-Language → zh-CN」
 * 的优先级决定内容语言；响应里每条数据都带 `locale` 与 `translated`，
 * 前端据此判断当前内容是真的译文还是回退的简体中文原文。
 */

/** 内容语言码，与后端 FigureLocale 枚举保持一致。 */
export type PeopleLocale = ContentLocale

/** 所有人物志数据结构共用的多语言标记。 */
export interface PeopleLocalized {
  /** 后端返回该内容时使用的语言码。 */
  locale: string
  /** 是否存在该语言的翻译记录；false 表示回退到简体中文原文。 */
  translated: boolean
}

export interface PeopleTag extends PeopleLocalized {
  id: number
  slug: string
  name: string
  description: string
  color: string
  personCount: number
}

export interface PeopleCategory extends PeopleLocalized {
  id: number
  slug: string
  name: string
  subtitle: string
  summary: string
  description: string
  coverImageUrl: string
  avatarImageUrl: string
  accentColor: string
  emblem: string
  personCount: number
  eventCount: number
  tags: PeopleTag[]
  /** 该分类实际存在译文（含原文）的语言列表，用于 hreflang。 */
  availableLocales: string[]
}

export interface PeoplePersonCard extends PeopleLocalized {
  id: number
  slug: string
  name: string
  aliasName: string
  avatarUrl: string
  coverImageUrl: string
  headline: string
  summary: string
  occupation: string
  originPlace: string
  activePeriod: string
  publishedAt: string | null
  featured: boolean
  categorySlug: string
  categoryName: string
  categoryAccentColor: string
  tags: PeopleTag[]
  /** 所属分类是否存在该语言的翻译记录。 */
  categoryTranslated: boolean
  /** 该人物实际存在译文（含原文）的语言列表，用于 hreflang。 */
  availableLocales: string[]
}

export interface PeopleEventSource extends PeopleLocalized {
  id: number
  title: string
  publisher: string
  sourceType: string
  sourceTypeLabel: string
  url: string
  archivedUrl: string
  publishedOn: string | null
  note: string
  /** 参考资料汇总时才有值，事件内嵌时为空字符串。 */
  eventTitle: string
}

export interface PeopleEvent extends PeopleLocalized {
  id: number
  eventType: PeopleEventType | 'UNKNOWN'
  eventTypeLabel: string
  title: string
  summary: string
  content: string
  images: string[]
  occurredOn: string | null
  occurredLabel: string
  verificationStatus: PeopleVerificationStatus
  verificationLabel: string
  verificationHint: string
  responseNote: string
  sources: PeopleEventSource[]
}

export type PeopleEventType
  = | 'EXPERIENCE'
    | 'MILESTONE'
    | 'STATEMENT'
    | 'WORK'
    | 'CONTROVERSY'

export type PeopleVerificationStatus
  = | 'FACT'
    | 'PUBLIC_STATEMENT'
    | 'UNVERIFIED'

export interface PeopleRelatedPerson extends PeopleLocalized {
  slug: string
  name: string
  aliasName: string
  avatarUrl: string
  headline: string
  categorySlug: string
  categoryName: string
  relationType: string
  relationTypeLabel: string
  note: string
  /** 关联人物所属分类是否存在该语言的翻译记录。 */
  categoryTranslated: boolean
}

export interface PeopleSocialLink {
  type: string
  label: string
  value: string
  url: string
}

export interface PeopleProfileDetail extends PeopleLocalized {
  id: number
  slug: string
  name: string
  aliasName: string
  avatarUrl: string
  coverImageUrl: string
  headline: string
  summary: string
  introduction: string
  birthDate: string | null
  deathDate: string | null
  originPlace: string
  occupation: string
  activePeriod: string
  socialLinks: PeopleSocialLink[]
  publishedAt: string | null
  featured: boolean
  categorySlug: string
  categoryName: string
  categoryAccentColor: string
  tags: PeopleTag[]
  experiences: PeopleEvent[]
  milestones: PeopleEvent[]
  statements: PeopleEvent[]
  works: PeopleEvent[]
  controversies: PeopleEvent[]
  related: PeopleRelatedPerson[]
  references: PeopleEventSource[]
  /** 所属分类是否存在该语言的翻译记录。 */
  categoryTranslated: boolean
  /** 该人物实际存在译文（含原文）的语言列表，用于 hreflang。 */
  availableLocales: string[]
}

export interface PeopleEventDetail {
  profileSlug: string
  profileName: string
  profileAvatarUrl: string
  categorySlug: string
  categoryName: string
  event: PeopleEvent
  locale: string
}

export interface PeoplePersonCount extends PeopleLocalized {
  categorySlug: string
  categoryName: string
  personCount: number
  eventCount: number
}

/** 与后端 common.dto.PageResult 对应的分页结构。 */
export interface PeoplePage<T> {
  items: T[]
  total: number
  page: number
  size: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}

export type PeopleSort = 'recommended' | 'newest' | 'name'

export interface PeoplePersonsQuery {
  category?: string
  keyword?: string
  tag?: string
  sort?: PeopleSort | string
  page?: number
  size?: number
  /** 内容语言；缺省由后端按 Accept-Language 或默认语言决定。 */
  locale?: PeopleLocale | string
}

/** 站点地图条目：`locales` 为该页面真实存在的语言版本。 */
export interface PeopleSitemapEntry {
  slug: string
  name: string
  lastModified: string | null
  locales: string[]
}

export interface PeopleSitemapPersonEntry extends PeopleSitemapEntry {
  categorySlug: string
}

export interface PeopleSitemap {
  categories: PeopleSitemapEntry[]
  persons: PeopleSitemapPersonEntry[]
  locales: string[]
}

const OK_CODES = ['0', '200']

function isOk(response: ApiResponse<unknown>) {
  return OK_CODES.includes(String(response.code))
}

/** 只接受后端成功响应，失败时抛出可读错误，由调用方决定是否转成 404。 */
export function unwrapPeopleData<T>(response: ApiResponse<T>, fallbackMessage: string): T {
  if (!isOk(response)) {
    const message = typeof response.message === 'string' && response.message.trim()
      ? response.message.trim()
      : fallbackMessage
    throw new Error(message)
  }
  if (response.data === null || response.data === undefined) {
    throw new Error(fallbackMessage)
  }
  return response.data
}

/**
 * 读取接口失败时的 HTTP 状态码。
 * ofetch 的 FetchError 把状态放在 response.status，少数包装场景只在顶层。
 */
export function peopleApiErrorStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null
  const record = error as Record<string, unknown>
  const response = record.response as Record<string, unknown> | undefined
  const candidates = [
    response?.status,
    record.statusCode,
    record.status
  ]
  for (const candidate of candidates) {
    const status = Number(candidate)
    if (Number.isInteger(status) && status > 0) return status
  }
  return null
}

function buildQuery(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

/** 首页分类列表。 */
export function fetchPeopleCategories(
  request: typeof $fetch,
  locale?: string
): Promise<ApiResponse<PeopleCategory[]>> {
  const search = buildQuery({ locale })
  return request<ApiResponse<PeopleCategory[]>>(`/api/people/categories${search}`)
}

/** 分类详情。 */
export function fetchPeopleCategory(
  request: typeof $fetch,
  categorySlug: string,
  locale?: string
): Promise<ApiResponse<PeopleCategory>> {
  const search = buildQuery({ locale })
  return request<ApiResponse<PeopleCategory>>(
    `/api/people/categories/${encodeURIComponent(categorySlug)}${search}`
  )
}

/** 分类下的收录人数。 */
export function fetchPeoplePersonCount(
  request: typeof $fetch,
  categorySlug: string,
  locale?: string
): Promise<ApiResponse<PeoplePersonCount>> {
  const search = buildQuery({ locale })
  return request<ApiResponse<PeoplePersonCount>>(
    `/api/people/categories/${encodeURIComponent(categorySlug)}/person-count${search}`
  )
}

/** 分类下的人物分页列表。 */
export function fetchPeoplePersons(
  request: typeof $fetch,
  categorySlug: string,
  query: PeoplePersonsQuery = {}
): Promise<ApiResponse<PeoplePage<PeoplePersonCard>>> {
  const search = buildQuery({
    locale: query.locale,
    keyword: query.keyword?.trim() || undefined,
    tag: query.tag?.trim() || undefined,
    sort: query.sort,
    page: query.page,
    size: query.size
  })
  return request<ApiResponse<PeoplePage<PeoplePersonCard>>>(
    `/api/people/categories/${encodeURIComponent(categorySlug)}/persons${search}`
  )
}

/** 全站人物搜索，可按分类与标签收窄。 */
export function fetchPeopleSearch(
  request: typeof $fetch,
  query: PeoplePersonsQuery = {}
): Promise<ApiResponse<PeoplePage<PeoplePersonCard>>> {
  const search = buildQuery({
    locale: query.locale,
    category: query.category?.trim() || undefined,
    keyword: query.keyword?.trim() || undefined,
    tag: query.tag?.trim() || undefined,
    sort: query.sort,
    page: query.page,
    size: query.size
  })
  return request<ApiResponse<PeoplePage<PeoplePersonCard>>>(
    `/api/people/persons${search}`
  )
}

/** 人物详情，不限分类。 */
export function fetchPeopleProfile(
  request: typeof $fetch,
  personSlug: string,
  locale?: string
): Promise<ApiResponse<PeopleProfileDetail>> {
  const search = buildQuery({ locale })
  return request<ApiResponse<PeopleProfileDetail>>(
    `/api/people/persons/${encodeURIComponent(personSlug)}${search}`
  )
}

/** 人物详情，限定分类；人物不属于该分类时后端返回 404。 */
export function fetchPeopleProfileInCategory(
  request: typeof $fetch,
  categorySlug: string,
  personSlug: string,
  locale?: string
): Promise<ApiResponse<PeopleProfileDetail>> {
  const search = buildQuery({ locale })
  return request<ApiResponse<PeopleProfileDetail>>(
    `/api/people/categories/${encodeURIComponent(categorySlug)}/persons/${encodeURIComponent(personSlug)}${search}`
  )
}

/** 人物事件列表。 */
export function fetchPeopleEvents(
  request: typeof $fetch,
  personSlug: string,
  type?: PeopleEventType,
  locale?: string
): Promise<ApiResponse<PeopleEvent[]>> {
  const search = buildQuery({ type, locale })
  return request<ApiResponse<PeopleEvent[]>>(
    `/api/people/persons/${encodeURIComponent(personSlug)}/events${search}`
  )
}

/** 单条事件详情。 */
export function fetchPeopleEvent(
  request: typeof $fetch,
  eventId: number | string,
  locale?: string
): Promise<ApiResponse<PeopleEventDetail>> {
  const search = buildQuery({ locale })
  return request<ApiResponse<PeopleEventDetail>>(
    `/api/people/events/${encodeURIComponent(String(eventId))}${search}`
  )
}

/** 单条事件的来源列表。 */
export function fetchPeopleEventSources(
  request: typeof $fetch,
  eventId: number | string,
  locale?: string
): Promise<ApiResponse<PeopleEventSource[]>> {
  const search = buildQuery({ locale })
  return request<ApiResponse<PeopleEventSource[]>>(
    `/api/people/events/${encodeURIComponent(String(eventId))}/sources${search}`
  )
}

/** 标签列表，可按分类收窄统计口径。 */
export function fetchPeopleTags(
  request: typeof $fetch,
  categorySlug?: string,
  locale?: string
): Promise<ApiResponse<PeopleTag[]>> {
  const search = buildQuery({ category: categorySlug?.trim() || undefined, locale })
  return request<ApiResponse<PeopleTag[]>>(`/api/people/tags${search}`)
}

/**
 * 站点地图数据：分类页与人物详情页，以及各自真实存在的语言版本。
 * 供 server/routes/sitemap.xml.ts 生成多语言关联，前端页面不使用。
 */
export function fetchPeopleSitemap(
  request: typeof $fetch
): Promise<ApiResponse<PeopleSitemap>> {
  return request<ApiResponse<PeopleSitemap>>('/api/people/sitemap')
}
