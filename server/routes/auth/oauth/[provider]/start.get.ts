import { sanitizeReturnTo } from '#shared/utils/safeRedirect'

const OAUTH_PROVIDERS = new Set(['github', 'google', 'telegram', 'x'])
const OAUTH_COOKIE_NAME = 'nanniang_oauth_pending'
const OAUTH_RETURN_COOKIE_NAME = 'nanniang_oauth_return_to'
const OAUTH_COOKIE_MAX_AGE = 30 * 60
const NONCE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/

export default defineEventHandler(async (event) => {
  const provider = String(getRouterParam(event, 'provider') || '').toLowerCase()
  if (!OAUTH_PROVIDERS.has(provider)) {
    throw createError({ statusCode: 404, statusMessage: '不支持的第三方登录平台' })
  }

  const query = getQuery(event)
  const nonce = typeof query.client_nonce === 'string' ? query.client_nonce : ''
  if (!NONCE_PATTERN.test(nonce)) {
    throw createError({ statusCode: 400, statusMessage: 'OAuth nonce 无效' })
  }

  const config = useRuntimeConfig(event)
  const apiBase = String(config.apiBase || '').trim().replace(/\/+$/, '')
  if (!apiBase) {
    throw createError({ statusCode: 503, statusMessage: 'NUXT_API_BASE is not configured' })
  }

  /* 登录入口只接受本站后端 authorize 地址；带了非法 target 就直接失败，不再静默回退。 */
  const providedTarget = typeof query.target === 'string' && query.target.trim()
  const target = validateOAuthAuthorizeTarget(query.target, provider, apiBase)
  if (providedTarget && !target) {
    throw createError({ statusCode: 400, statusMessage: 'OAuth 目标地址无效' })
  }

  const authorizeUrl = target || (() => {
    const backend = new URL(apiBase)
    backend.pathname = `${backend.pathname.replace(/\/+$/, '')}/auth/oauth/${provider}/authorize`
    backend.search = ''
    backend.hash = ''
    return backend.toString()
  })()

  const flow = query.flow === 'app' ? 'app' : 'web'
  setCookie(event, OAUTH_COOKIE_NAME, `${nonce}.${flow}`, {
    httpOnly: true,
    secure: getRequestProtocol(event) === 'https',
    sameSite: 'lax',
    path: '/',
    maxAge: OAUTH_COOKIE_MAX_AGE
  })
  const returnTo = sanitizeReturnTo(query.return_to)
  if (returnTo) {
    setCookie(event, OAUTH_RETURN_COOKIE_NAME, returnTo, {
      httpOnly: true,
      secure: getRequestProtocol(event) === 'https',
      sameSite: 'lax',
      path: '/',
      maxAge: OAUTH_COOKIE_MAX_AGE
    })
  } else {
    deleteCookie(event, OAUTH_RETURN_COOKIE_NAME, { path: '/' })
  }
  setResponseHeader(event, 'cache-control', 'no-store')
  const redirectTarget = await proxyOAuthRedirect(event, authorizeUrl)
  const providerRedirect = validateOAuthBindingTarget(
    redirectTarget.toString(),
    provider
  )
  if (!providerRedirect && !isTrustedFrontendRedirect(event, redirectTarget)) {
    throw createError({ statusCode: 502, statusMessage: 'OAuth  authorize 跳转地址无效' })
  }
  return sendRedirect(event, redirectTarget.toString(), 302)
})
