export default defineEventHandler((event) => {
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

  backend.protocol = backend.protocol === 'https:' ? 'wss:' : 'ws:'
  backend.pathname = `${backend.pathname.replace(/\/+$/, '')}/ws/online`
  setResponseHeader(event, 'cache-control', 'no-store')
  return { url: backend.toString() }
})
