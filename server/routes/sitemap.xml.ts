/**
 * 动态 Sitemap：/sitemap.xml
 *
 * 数据来源是后端公开接口（分类 + 人物列表），只收录：
 * 人物志首页、公开分类页、已发布人物详情页。
 * 管理端、搜索筛选参数页、草稿/未发布内容都不会出现在这里。
 */

interface ApiEnvelope<T> {
  code?: string | number
  data?: T | null
}

interface CategoryItem {
  slug: string
  name: string
  personCount: number
}

interface PersonItem {
  slug: string
  categorySlug: string
  publishedAt: string | null
}

interface PersonPage {
  items: PersonItem[]
  total: number
  hasNext: boolean
}

const PERSON_PAGE_SIZE = 48
const MAX_PERSON_PAGES = 500

function trimBase(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** 只接受真实日期，非法值直接丢弃，避免编造 lastmod。 */
function toLastMod(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString()
}

interface SitemapEntry {
  loc: string
  lastmod?: string
}

function renderXml(entries: SitemapEntry[]): string {
  const urls = entries.map((entry) => {
    const lastmod = entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ''
    return `  <url><loc>${escapeXml(entry.loc)}</loc>${lastmod}</url>`
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    ''
  ].join('\n')
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const response = await $fetch<ApiEnvelope<T>>(url, {
      timeout: 8000,
      retry: 0,
      headers: { accept: 'application/json' }
    })
    if (!response || (response.code !== undefined && !['0', '200'].includes(String(response.code)))) {
      return null
    }
    return response.data ?? null
  } catch {
    return null
  }
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const siteUrl = trimBase(String(config.public.siteUrl || ''))
  const apiBase = trimBase(String(config.apiBase || ''))

  setHeader(event, 'content-type', 'application/xml; charset=utf-8')

  // 没有站点域名或后端地址时，退化为只输出人物志首页，绝不输出相对或伪造地址。
  if (!siteUrl || !apiBase) {
    setHeader(event, 'cache-control', 'no-store')
    console.warn('[sitemap] 缺少 siteUrl 或 apiBase，仅输出人物志首页')
    return renderXml([{ loc: `${siteUrl}/people` }])
  }

  const categories = await fetchJson<CategoryItem[]>(`${apiBase}/people/categories`)
  const persons: PersonItem[] = []

  if (categories) {
    for (let page = 1; page <= MAX_PERSON_PAGES; page += 1) {
      const result = await fetchJson<PersonPage>(
        `${apiBase}/people/persons?page=${page}&size=${PERSON_PAGE_SIZE}&sort=newest`
      )
      if (!result || !Array.isArray(result.items)) break
      persons.push(...result.items)
      if (!result.hasNext || result.items.length === 0) break
      if (persons.length >= result.total) break
    }
  }

  const degraded = !categories
  setHeader(event, 'cache-control', degraded ? 'no-store' : 'public, max-age=900')

  if (degraded) {
    console.warn('[sitemap] 公开接口不可用，仅输出人物志首页')
    return renderXml([{ loc: `${siteUrl}/people` }])
  }

  const entries: SitemapEntry[] = [{ loc: `${siteUrl}/people` }]

  const lastmodByCategory = new Map<string, string>()
  for (const person of persons) {
    const lastmod = toLastMod(person.publishedAt)
    if (!lastmod) continue
    const current = lastmodByCategory.get(person.categorySlug)
    if (!current || current < lastmod) lastmodByCategory.set(person.categorySlug, lastmod)
  }

  for (const category of categories ?? []) {
    const slug = String(category.slug || '').trim()
    if (!slug) continue
    entries.push({
      loc: `${siteUrl}/people/${encodeURIComponent(slug)}`,
      lastmod: lastmodByCategory.get(slug)
    })
  }

  const seen = new Set<string>()
  for (const person of persons) {
    const categorySlug = String(person.categorySlug || '').trim()
    const personSlug = String(person.slug || '').trim()
    if (!categorySlug || !personSlug) continue
    const loc = `${siteUrl}/people/${encodeURIComponent(categorySlug)}/${encodeURIComponent(personSlug)}`
    if (seen.has(loc)) continue
    seen.add(loc)
    const lastmod = toLastMod(person.publishedAt)
    entries.push(lastmod ? { loc, lastmod } : { loc })
  }

  return renderXml(entries)
})
