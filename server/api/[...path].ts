export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  const base = String(config.apiBase || '').trim().replace(/\/+$/, '')

  if (!base) {
    throw createError({
      statusCode: 503,
      statusMessage: 'NUXT_API_BASE is not configured'
    })
  }

  let target: URL
  try {
    target = new URL(base)
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Invalid API base URL' })
  }
  if (!['http:', 'https:'].includes(target.protocol) || target.search || target.hash || target.username || target.password) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Invalid API base URL'
    })
  }

  const url = getRequestURL(event)
  const oauthAuthorizePath = /^\/api\/auth\/oauth\/[a-z0-9_-]+\/authorize$/i
  if (oauthAuthorizePath.test(url.pathname)
    || url.pathname === '/api/auth/github/authorize') {
    // OAuth 入口必须让浏览器接收 302；通用 proxyRequest 的 redirect: follow
    // 会在 Nitro 内部请求 GitHub，导致浏览器停在前端代理地址。
    const backendPath = url.pathname.replace(/^\/api/, '')
    return sendRedirect(event, `${base}${backendPath}`, 302)
  }

  // 只去掉本地 /api 前缀，保留查询参数；目标主机只取自服务端配置。
  const path = url.pathname.replace(/^\/api(?=\/|$)/, '')
  const proxyTimeout = /^\/api\/uploads\//.test(url.pathname) ? 210000 : 15000
  return proxyRequest(event, `${base}${path}${url.search}`, {
    // h3 1.x 没有 xfwd 选项，手动转发真实客户端信息给上游。
    headers: {
      'x-forwarded-for': getRequestIP(event) ?? '',
      'x-forwarded-proto': getRequestProtocol(event),
      'x-forwarded-host': getRequestHost(event)
    },
    fetchOptions: {
      // h3 1.x 无法转发 opaque redirect（会变成空 200），因此跟随上游重定向。
      redirect: 'follow',
      signal: AbortSignal.timeout(proxyTimeout)
    },
    onResponse: (proxyEvent) => {
      // 统计包含当前访客的投票记录，不能让共享缓存复用其他人的响应。
      setResponseHeader(proxyEvent, 'cache-control', 'private, no-store')
    }
  })
})
