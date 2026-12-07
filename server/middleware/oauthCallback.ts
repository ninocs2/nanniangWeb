/**
 * GitHub/Google/Telegram/X OAuth 应用允许登记两种回调格式：
 * - /auth/github|google|telegram|x/callback
 * - /auth/oauth/github|google|telegram|x/callback
 *
 * 这些地址可能先落到前端域名，再由 Nitro 转发至后端。
 * 使用精确白名单而不是通配路由，避免拦截 /auth/activate 等正常前端页面。
 */
const OAUTH_CALLBACK_PATHS = new Set([
  '/auth/github/callback',
  '/auth/google/callback',
  '/auth/x/callback',
  '/auth/oauth/github/callback',
  '/auth/oauth/google/callback',
  '/auth/oauth/telegram/callback',
  '/auth/oauth/x/callback',
  '/auth/oauth/github/binding/callback',
  '/auth/oauth/google/binding/callback',
  '/auth/oauth/telegram/binding/callback',
  '/auth/oauth/x/binding/callback'
])

export default defineEventHandler((event) => {
  if (event.method !== 'GET') return
  const path = getRequestURL(event).pathname
  if (!OAUTH_CALLBACK_PATHS.has(path)) return
  return redirectOAuthCallback(event, path)
})
