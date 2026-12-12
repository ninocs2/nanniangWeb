import type { ApiResponse } from './types'

/**
 * 人物志公开接口的类型定义与请求封装。
 *
 * 后端统一返回 `{ code, message, data }`，`code` 为字符串 `"0"` 表示成功；
 * 这里只做类型收敛与错误归一，不缓存、不改写业务字段。
 */

export interface PeopleTag {
  id: number
  slug: string
  name: string
  description: string
  color: string
  personCount: number
}

export interface PeopleCategory {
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
}

export interface PeoplePersonCard {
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
}

export interface PeopleEventSource {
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

export interface PeopleEvent {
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

export interface PeopleRelatedPerson {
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
}

export interface PeopleSocialLink {
  type: string
  label: string
  value: string
  url: string
}

export interface PeopleProfileDetail {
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
}

export interface PeopleEventDetail {
  profileSlug: string
  profileName: string
  profileAvatarUrl: string
  categorySlug: string
  categoryName: string
  event: PeopleEvent
}

export interface PeoplePersonCount {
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
  request: typeof $fetch
): Promise<ApiResponse<PeopleCategory[]>> {
  return request<ApiResponse<PeopleCategory[]>>('/api/people/categories')
}

/** 分类详情。 */
export function fetchPeopleCategory(
  request: typeof $fetch,
  categorySlug: string
): Promise<ApiResponse<PeopleCategory>> {
  return request<ApiResponse<PeopleCategory>>(
    `/api/people/categories/${encodeURIComponent(categorySlug)}`
  )
}

/** 分类下的收录人数。 */
export function fetchPeoplePersonCount(
  request: typeof $fetch,
  categorySlug: string
): Promise<ApiResponse<PeoplePersonCount>> {
  return request<ApiResponse<PeoplePersonCount>>(
    `/api/people/categories/${encodeURIComponent(categorySlug)}/person-count`
  )
}

/** 分类下的人物分页列表。 */
export function fetchPeoplePersons(
  request: typeof $fetch,
  categorySlug: string,
  query: PeoplePersonsQuery = {}
): Promise<ApiResponse<PeoplePage<PeoplePersonCard>>> {
  const search = buildQuery({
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
  personSlug: string
): Promise<ApiResponse<PeopleProfileDetail>> {
  return request<ApiResponse<PeopleProfileDetail>>(
    `/api/people/persons/${encodeURIComponent(personSlug)}`
  )
}

/** 人物详情，限定分类；人物不属于该分类时后端返回 404。 */
export function fetchPeopleProfileInCategory(
  request: typeof $fetch,
  categorySlug: string,
  personSlug: string
): Promise<ApiResponse<PeopleProfileDetail>> {
  return request<ApiResponse<PeopleProfileDetail>>(
    `/api/people/categories/${encodeURIComponent(categorySlug)}/persons/${encodeURIComponent(personSlug)}`
  )
}

/** 人物事件列表。 */
export function fetchPeopleEvents(
  request: typeof $fetch,
  personSlug: string,
  type?: PeopleEventType
): Promise<ApiResponse<PeopleEvent[]>> {
  const search = buildQuery({ type })
  return request<ApiResponse<PeopleEvent[]>>(
    `/api/people/persons/${encodeURIComponent(personSlug)}/events${search}`
  )
}

/** 单条事件详情。 */
export function fetchPeopleEvent(
  request: typeof $fetch,
  eventId: number | string
): Promise<ApiResponse<PeopleEventDetail>> {
  return request<ApiResponse<PeopleEventDetail>>(
    `/api/people/events/${encodeURIComponent(String(eventId))}`
  )
}

/** 单条事件的来源列表。 */
export function fetchPeopleEventSources(
  request: typeof $fetch,
  eventId: number | string
): Promise<ApiResponse<PeopleEventSource[]>> {
  return request<ApiResponse<PeopleEventSource[]>>(
    `/api/people/events/${encodeURIComponent(String(eventId))}/sources`
  )
}

/** 标签列表，可按分类收窄统计口径。 */
export function fetchPeopleTags(
  request: typeof $fetch,
  categorySlug?: string
): Promise<ApiResponse<PeopleTag[]>> {
  const search = buildQuery({ category: categorySlug?.trim() || undefined })
  return request<ApiResponse<PeopleTag[]>>(`/api/people/tags${search}`)
}
