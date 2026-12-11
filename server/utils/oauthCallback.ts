/**
 * 服务端请求后端 OAuth 地址，提取后端重定向目标。
 * 浏览器不会访问 NUXT_API_BASE。
 */
export async function proxyOAuthRedirect(
  event: Parameters<typeof getRequestURL>[0],
  targetUrl: string
) {
  let response: Response
  try {
    response = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'accept': 'text/html,application/json',
        'x-forwarded-for': getRequestIP(event, { xForwardedFor: true }) ?? '',
        'x-forwarded-proto': getRequestProtocol(event),
        'x-forwarded-host': getRequestHost(event)
      }
    })
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'OAuth 后端服务不可用' })
  }

  for (const cookie of response.headers.getSetCookie?.() ?? []) {
    appendResponseHeader(event, 'set-cookie', cookie)
  }

  const location = response.headers.get('location')
  if (!location || response.status < 300 || response.status >= 400) {
    throw createError({ statusCode: 502, statusMessage: 'OAuth 后端返回了无效跳转' })
  }
  return new URL(location, targetUrl)
}

/** 回调最终只能回当前站点配置的前端域名。 */
export function isTrustedFrontendRedirect(
  event: Parameters<typeof getRequestURL>[0],
  target: URL
) {
  if (!['http:', 'https:'].includes(target.protocol)) return false
  const config = useRuntimeConfig(event)
  const allowedOrigins = new Set([getRequestURL(event).origin])
  try {
    allowedOrigins.add(new URL(String(config.public.siteUrl || '')).origin)
  } catch {
    // 未配置公开站点地址时只信任当前请求域名。
  }
  return allowedOrigins.has(target.origin)
}

/**
 * 将前端域名上登记的 OAuth 回调请求转发给后端，再把后端重定向结果交给浏览器。
 */
export async function redirectOAuthCallback(
  event: Parameters<typeof getRequestURL>[0],
  path: string
) {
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
  const redirectTarget = await proxyOAuthRedirect(event, target.toString())
  if (!isTrustedFrontendRedirect(event, redirectTarget)) {
    throw createError({ statusCode: 502, statusMessage: 'OAuth 回调跳转地址无效' })
  }
  return sendRedirect(event, redirectTarget.toString(), 302)
}
