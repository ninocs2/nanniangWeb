import { sanitizeReturnTo } from '#shared/utils/safeRedirect'

const OAUTH_COOKIE_NAME = 'nanniang_oauth_pending'
const OAUTH_RETURN_COOKIE_NAME = 'nanniang_oauth_return_to'
const OAUTH_CALLBACK_PATHS = new Set([
  '/taffy',
  '/Taffy',
  '/settings/account'
])
const LOGIN_CALLBACK_PARAMS = [
  ['github_code', 'github_error'],
  ['google_code', 'google_error'],
  ['telegram_code', 'telegram_error'],
  ['x_code', 'x_error']
] as const

function callbackParameters(url: URL) {
  if (url.pathname.toLowerCase() === '/settings/account') {
    if (url.searchParams.has('binding') || url.searchParams.has('binding_error')) {
      return { provider: url.searchParams.get('binding') || 'oauth' }
    }
    return null
  }

  for (const [codeName, errorName] of LOGIN_CALLBACK_PARAMS) {
    if (url.searchParams.has(codeName) || url.searchParams.has(errorName)) {
      return { provider: codeName.replace('_code', '') }
    }
  }
  return null
}

export default defineEventHandler((event) => {
  if (event.method !== 'GET') return

  const url = getRequestURL(event)
  if (!OAUTH_CALLBACK_PATHS.has(url.pathname)) return
  if (url.searchParams.get('oauth_checked') === '1') return

  const callback = callbackParameters(url)
  if (!callback) return

  const pending = getCookie(event, OAUTH_COOKIE_NAME) || ''
  const returnTo = sanitizeReturnTo(getCookie(event, OAUTH_RETURN_COOKIE_NAME))
  deleteCookie(event, OAUTH_COOKIE_NAME, { path: '/' })
  deleteCookie(event, OAUTH_RETURN_COOKIE_NAME, { path: '/' })
  setResponseHeader(event, 'cache-control', 'no-store')

  const separator = pending.lastIndexOf('.')
  const nonce = separator > 0 ? pending.slice(0, separator) : ''
  const flow = separator > 0 ? pending.slice(separator + 1) : ''
  const target = new URL(url.pathname, url.origin)
  for (const [name, value] of url.searchParams) {
    target.searchParams.append(name, value)
  }
  target.searchParams.delete('return_to')
  if (returnTo) target.searchParams.set('return_to', returnTo)

  if (!nonce || !['app', 'web'].includes(flow)) {
    if (url.pathname.toLowerCase() === '/settings/account') {
      target.searchParams.delete('binding')
      target.searchParams.set('binding_error', '绑定请求已失效，请重新发起绑定')
    } else {
      for (const [codeName, errorName] of LOGIN_CALLBACK_PARAMS) {
        target.searchParams.delete(codeName)
        target.searchParams.set(errorName, '登录请求已失效，请重新发起登录')
      }
    }
    target.searchParams.set('oauth_checked', '1')
    return sendRedirect(event, `${target.pathname}${target.search}`, 302)
  }

  target.searchParams.set('app_nonce', nonce)
  target.searchParams.set('oauth_checked', '1')

  if (flow === 'app') {
    const appUrl = new URL('nanniang://auth/callback')
    for (const [name, value] of target.searchParams) {
      if (name !== 'oauth_checked') appUrl.searchParams.append(name, value)
    }
    return sendRedirect(event, appUrl.toString(), 302)
  }

  return sendRedirect(event, `${target.pathname}${target.search}`, 302)
})
