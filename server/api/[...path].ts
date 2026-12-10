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
  const legacyOAuthAuthorizePath = /^\/api\/auth\/oauth\/[a-z0-9_-]+\/authorize$/i
  if (legacyOAuthAuthorizePath.test(url.pathname)
    || url.pathname === '/api/auth/github/authorize') {
    // 旧入口不经过 /auth/oauth/{provider}/start，无法建立 pending cookie，
    // 回调一定会被判成“登录请求已失效”。直接送回登录页，让用户走新入口。
    setResponseHeader(event, 'cache-control', 'no-store')
    return sendRedirect(event, '/taffy?login=1', 302)
  }

  // 只去掉本地 /api 前缀，保留查询参数；目标主机只取自服务端配置。
  const path = url.pathname.replace(/^\/api(?=\/|$)/, '')
  // 同好认证的证明材料图片同样走 multipart，需与 /api/uploads 使用同一档长超时，
  // 否则手机拍摄的大图会在 15 秒处被网关先掐断。
  const proxyTimeout = (/^\/api\/uploads\//.test(url.pathname)
    || /^\/api\/kyc\/me\/images$/.test(url.pathname)
    || /^\/api\/community-verification\/me\/proofs\/images\/?$/.test(url.pathname))
    ? 210000
    : 15000
  return proxyRequest(event, `${base}${path}${url.search}`, {
    // h3 1.x 的 proxyRequest 没有 xfwd 选项，手动转发真实客户端信息给上游。
    // 若 Nuxt 前面还有 Nginx / Cloudflare 等代理，必须读取上游 X-Forwarded-For，
    // 否则转发给后端的是最近一层代理的地址（常见为 127.0.0.1 或局域网 IP）。
    headers: {
      'x-forwarded-for': getRequestIP(event, { xForwardedFor: true }) ?? '',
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
