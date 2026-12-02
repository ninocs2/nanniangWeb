/**
 * 将前端域名上登记的 OAuth 回调请求原样转发给后端。
 * 目标主机只来自 NUXT_API_BASE，查询参数中的 code/state 等会完整保留。
 */
export function redirectOAuthCallback(event: Parameters<typeof getRequestURL>[0], path: string) {
  const config = useRuntimeConfig(event)
  const base = String(config.apiBase || '').trim().replace(/\/+$/, '')
  if (!base) {
    throw createError({ statusCode: 503, statusMessage: 'NUXT_API_BASE is not configured' })
  }

  let target: URL
  try {
    target = new URL(base)
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Invalid API base URL' })
  }
  if (!['http:', 'https:'].includes(target.protocol)) {
    throw createError({ statusCode: 503, statusMessage: 'Invalid API base URL' })
  }

  target.pathname = `${target.pathname.replace(/\/+$/, '')}${path}`
  target.search = getRequestURL(event).search
  setResponseHeader(event, 'cache-control', 'no-store')
  return sendRedirect(event, target.toString(), 302)
}
