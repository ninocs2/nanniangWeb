const OAUTH_PROVIDERS = new Set(['github', 'google', 'telegram', 'x'])
const OAUTH_COOKIE_NAME = 'nanniang_oauth_pending'
const OAUTH_COOKIE_MAX_AGE = 30 * 60
const NONCE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/

export default defineEventHandler((event) => {
  const provider = String(getRouterParam(event, 'provider') || '').toLowerCase()
  if (!OAUTH_PROVIDERS.has(provider)) {
    throw createError({ statusCode: 404, statusMessage: '不支持的第三方账号' })
  }

  const query = getQuery(event)
  const nonce = typeof query.client_nonce === 'string' ? query.client_nonce : ''
  if (!NONCE_PATTERN.test(nonce)) {
    throw createError({ statusCode: 400, statusMessage: 'OAuth nonce 无效' })
  }

  /* 绑定只认后端给出的官方 authorize 地址；不合法就直接失败，不能退回登录流程。 */
  const target = validateOAuthBindingTarget(query.target, provider)
  if (!target) {
    throw createError({ statusCode: 400, statusMessage: '第三方绑定地址无效' })
  }

  const flow = query.flow === 'app' ? 'app' : 'web'
  setCookie(event, OAUTH_COOKIE_NAME, `${nonce}.${flow}`, {
    httpOnly: true,
    secure: getRequestProtocol(event) === 'https',
    sameSite: 'lax',
    path: '/',
    maxAge: OAUTH_COOKIE_MAX_AGE
  })
  setResponseHeader(event, 'cache-control', 'no-store')
  return sendRedirect(event, target, 302)
})
