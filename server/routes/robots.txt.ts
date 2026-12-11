/**
 * robots.txt：/robots.txt
 *
 * - 生产环境：允许抓取公开页面（含人物志与静态资源），屏蔽接口与需要登录的后台路径，
 *   并声明 Sitemap 地址。
 * - 非生产环境：整站禁止抓取，避免测试站点被搜索引擎收录。
 *
 * robots.txt 只是抓取建议，真正的访问控制仍然由后端鉴权负责。
 */

function trimBase(value: string): string {
  return String(value || '').trim().replace(/\/+$/, '')
}

export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  const siteUrl = trimBase(String(config.public.siteUrl || ''))

  // 是否允许收录：
  // - NODE_ENV=production 时默认允许；
  // - SEO_ALLOW_INDEX=false 可在预发/测试环境强制禁止；=true 可强制允许（例如正式站预发验证）。
  const flag = String(process.env.SEO_ALLOW_INDEX ?? '').trim().toLowerCase()
  const indexable = flag === 'true'
    ? true
    : flag === 'false'
      ? false
      : process.env.NODE_ENV === 'production'

  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setHeader(event, 'cache-control', indexable ? 'public, max-age=3600' : 'no-store')

  if (!indexable) {
    return [
      'User-agent: *',
      'Disallow: /',
      '',
      '# 当前环境禁止抓取（NODE_ENV 非 production 或 SEO_ALLOW_INDEX=false）',
      '# 正式上线时请设置 NODE_ENV=production，或显式设置 SEO_ALLOW_INDEX=true',
      ''
    ].join('\n')
  }

  const lines = [
    'User-agent: *',
    'Allow: /',
    '',
    '# 接口与后台：只提供 JSON 或需要管理员权限，不参与收录',
    'Disallow: /api/',
    'Disallow: /admin',
    '',
    '# 需要登录或属于一次性流程的页面',
    'Disallow: /taffy',
    'Disallow: /auth/',
    'Disallow: /settings',
    'Disallow: /notifications',
    'Disallow: /activities/new',
    'Disallow: /challenge',
    'Disallow: /dma',
    ''
  ]

  // 人物志的搜索/筛选地址通过页面 noindex 控制，这里不屏蔽，
  // 否则爬虫拿不到 noindex 标签；只声明 sitemap 入口。
  if (siteUrl) {
    lines.push(`Sitemap: ${siteUrl}/sitemap.xml`, '')
  } else {
    lines.push('# 未配置站点域名，暂不声明 Sitemap', '')
  }

  return lines.join('\n')
})
