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

  // 统计包含当前访客的投票记录，不能让共享缓存复用其他人的响应。
  setResponseHeader(event, 'cache-control', 'private, no-store')
  const url = getRequestURL(event)
  // 只去掉本地 /api 前缀，保留查询参数；目标主机只取自服务端配置。
  const path = url.pathname.replace(/^\/api(?=\/|$)/, '')
  return proxyRequest(event, `${base}${path}${url.search}`, {
    fetchOptions: {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000)
    },
    onResponse: (proxyEvent) => {
      setResponseHeader(proxyEvent, 'cache-control', 'private, no-store')
    }
  })
})
