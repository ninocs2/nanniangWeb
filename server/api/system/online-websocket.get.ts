export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const base = String(config.apiBase || '').trim()

  if (!base) {
    throw createError({
      statusCode: 503,
      statusMessage: 'NUXT_API_BASE is not configured'
    })
  }

  let backend: URL
  try {
    backend = new URL(base)
  } catch {
    throw createError({
      statusCode: 503,
      statusMessage: 'Invalid API base URL'
    })
  }
  if (!['http:', 'https:'].includes(backend.protocol)
    || backend.search
    || backend.hash
    || backend.username
    || backend.password) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Invalid API base URL'
    })
  }

  const authorization = getHeader(event, 'authorization')
  if (!authorization) {
    throw createError({
      statusCode: 401,
      statusMessage: '登录后才能建立在线状态连接'
    })
  }

  let ticket = ''
  try {
    const response = await $fetch<{ data?: { ticket?: unknown } }>(
      `${base.replace(/\/+$/, '')}/system/online-websocket/ticket`,
      {
        headers: {
          authorization,
          'x-forwarded-for': getRequestIP(event, { xForwardedFor: true }) ?? '',
          'x-forwarded-proto': getRequestProtocol(event),
          'x-forwarded-host': getRequestHost(event)
        },
        retry: 0,
        timeout: 5000
      }
    )
    if (typeof response.data?.ticket === 'string') {
      ticket = response.data.ticket
    }
  } catch {
    throw createError({
      statusCode: 401,
      statusMessage: '登录状态无效或在线状态暂不可用'
    })
  }
  if (!ticket) {
    throw createError({
      statusCode: 503,
      statusMessage: '在线连接票据签发失败'
    })
  }

  backend.protocol = backend.protocol === 'https:' ? 'wss:' : 'ws:'
  backend.pathname = `${backend.pathname.replace(/\/+$/, '')}/ws/online`
  backend.searchParams.set('ticket', ticket)
  setResponseHeader(event, 'cache-control', 'no-store')
  return { url: backend.toString() }
})
