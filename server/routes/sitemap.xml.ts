/**
 * 动态 Sitemap：/sitemap.xml
 *
 * 数据来源是后端 `GET /people/sitemap`：它除了分类与人物列表，
 * 还返回每个页面**真实存在的语言版本**（简体中文原文永远存在，
 * 其它语言只有在数据库里存在译文记录时才出现）。
 *
 * 因此这里可以：
 *  - 为每种真实存在的语言生成独立 URL；
 *  - 在 <url> 内输出 xhtml:link hreflang 关联（含 x-default → 简体中文）；
 *  - 绝不生成「声明了翻译却没有内容」的重复页面，也绝不把不存在的语言列进关联。
 *
 * 管理端、搜索筛选参数页、草稿/未发布内容都不会出现在这里。
 */

interface ApiEnvelope<T> {
  code?: string | number
  data?: T | null
}

interface SitemapCategory {
  slug: string
  name: string
  lastModified: string | null
  locales: string[]
}

interface SitemapPerson {
  slug: string
  categorySlug: string
  name: string
  lastModified: string | null
  locales: string[]
}

interface SitemapPayload {
  categories: SitemapCategory[]
  persons: SitemapPerson[]
  locales: string[]
}

interface LegacyCategory {
  slug: string
  name: string
}

interface LegacyPerson {
  slug: string
  categorySlug: string
  publishedAt: string | null
}

interface LegacyPersonPage {
  items: LegacyPerson[]
  total: number
  hasNext: boolean
}

const LEGACY_PERSON_PAGE_SIZE = 48
const LEGACY_MAX_PERSON_PAGES = 500

/**
 * 语言前缀与 nuxt.config.ts 的 i18n 策略（prefix_except_default）保持一致：
 * 默认语言 zh-CN 不带前缀，其余语言使用固定前缀。
 */
const LOCALE_PREFIXES: Record<string, string> = {
  'zh-CN': '',
  'zh-TW': '/zh-TW',
  'ja': '/ja',
  'en': '/en'
}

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
  /** 不含语言前缀的规范路径，例如 /people/makeup。 */
  path: string
  lastmod?: string
  /** 该页面真实存在的语言版本。 */
  locales: string[]
}

function localePrefix(locale: string): string | null {
  return locale in LOCALE_PREFIXES ? LOCALE_PREFIXES[locale]! : null
}

function localizedUrl(siteUrl: string, locale: string, path: string): string {
  const prefix = localePrefix(locale) ?? ''
  const suffix = path === '/' ? '' : path
  return `${siteUrl}${prefix}${suffix}`
}

function renderXml(siteUrl: string, entries: SitemapEntry[]): string {
  const urls = entries.flatMap((entry) => {
    // 每种真实存在的语言各生成一个 <url>，每个 <url> 内部带完整的 hreflang 关联。
    const alternates = entry.locales
      .filter(locale => localePrefix(locale) !== null)
      .map(locale => ({
        hreflang: locale,
        href: localizedUrl(siteUrl, locale, entry.path)
      }))
    const xDefault = alternates.find(item => item.hreflang === 'zh-CN')

    return alternates.map((alternate) => {
      const lastmod = entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ''
      const links = [
        ...alternates.map(item => (
          `<xhtml:link rel="alternate" hreflang="${escapeXml(item.hreflang)}" href="${escapeXml(item.href)}"/>`
        )),
        ...(xDefault
          ? [`<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(xDefault.href)}"/>`]
          : [])
      ].join('')
      return `  <url><loc>${escapeXml(alternate.href)}</loc>${lastmod}${links}</url>`
    })
  })

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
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

/**
 * 旧后端不支持 /people/sitemap 时的兼容路径：
 * 只返回简体中文页面（仍可正常收录），不猜测其它语言是否存在。
 */
async function legacyEntries(apiBase: string): Promise<{ entries: SitemapEntry[], degraded: boolean }> {
  const categories = await fetchJson<LegacyCategory[]>(`${apiBase}/people/categories`)
  if (!categories) return { entries: [{ path: '/people', locales: ['zh-CN'] }], degraded: true }

  const entries: SitemapEntry[] = [{ path: '/people', locales: ['zh-CN'] }]
  const persons: LegacyPerson[] = []

  for (let page = 1; page <= LEGACY_MAX_PERSON_PAGES; page += 1) {
    const result = await fetchJson<LegacyPersonPage>(
      `${apiBase}/people/persons?page=${page}&size=${LEGACY_PERSON_PAGE_SIZE}&sort=newest`
    )
    if (!result || !Array.isArray(result.items)) break
    persons.push(...result.items)
    if (!result.hasNext || result.items.length === 0) break
    if (persons.length >= result.total) break
  }

  for (const category of categories) {
    const slug = String(category.slug || '').trim()
    if (!slug) continue
    entries.push({
      path: `/people/${encodeURIComponent(slug)}`,
      locales: ['zh-CN']
    })
  }

  const seen = new Set<string>()
  for (const person of persons) {
    const categorySlug = String(person.categorySlug || '').trim()
    const personSlug = String(person.slug || '').trim()
    if (!categorySlug || !personSlug) continue
    const path = `/people/${encodeURIComponent(categorySlug)}/${encodeURIComponent(personSlug)}`
    if (seen.has(path)) continue
    seen.add(path)
    const lastmod = toLastMod(person.publishedAt)
    entries.push(lastmod ? { path, lastmod, locales: ['zh-CN'] } : { path, locales: ['zh-CN'] })
  }

  return { entries, degraded: false }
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
    return renderXml(siteUrl, [{ path: '/people', locales: ['zh-CN'] }])
  }

  const payload = await fetchJson<SitemapPayload>(`${apiBase}/people/sitemap`)

  if (!payload) {
    // 后端未提供多语言 sitemap 数据时退回旧逻辑（只收录简体中文页面）。
    const legacy = await legacyEntries(apiBase)
    setHeader(event, 'cache-control', legacy.degraded ? 'no-store' : 'public, max-age=900')
    if (legacy.degraded) {
      console.warn('[sitemap] 公开接口不可用，仅输出人物志首页')
    }
    return renderXml(siteUrl, legacy.entries)
  }

  setHeader(event, 'cache-control', 'public, max-age=900')

  const entries: SitemapEntry[] = [{
    path: '/people',
    locales: payload.locales?.length ? payload.locales : ['zh-CN']
  }]

  for (const category of payload.categories ?? []) {
    const slug = String(category.slug || '').trim()
    if (!slug) continue
    entries.push({
      path: `/people/${encodeURIComponent(slug)}`,
      lastmod: toLastMod(category.lastModified),
      locales: category.locales?.length ? category.locales : ['zh-CN']
    })
  }

  for (const person of payload.persons ?? []) {
    const categorySlug = String(person.categorySlug || '').trim()
    const personSlug = String(person.slug || '').trim()
    if (!categorySlug || !personSlug) continue
    entries.push({
      path: `/people/${encodeURIComponent(categorySlug)}/${encodeURIComponent(personSlug)}`,
      lastmod: toLastMod(person.lastModified),
      locales: person.locales?.length ? person.locales : ['zh-CN']
    })
  }

  return renderXml(siteUrl, entries)
})
