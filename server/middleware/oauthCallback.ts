/**
 * GitHub/Google OAuth 应用允许登记两种历史回调格式：
 * - /auth/github|google/callback
 * - /auth/oauth/github|google/callback
 *
 * 这些地址可能先落到前端域名，再由 Nitro 转发至后端。
 * 使用精确白名单而不是通配路由，避免拦截 /auth/activate 等正常前端页面。
 */
const OAUTH_CALLBACK_PATHS = new Set([
  '/auth/github/callback',
  '/auth/google/callback',
  '/auth/oauth/github/callback',
  '/auth/oauth/google/callback'
])

export default defineEventHandler((event) => {
  if (event.method !== 'GET') return
  const path = getRequestURL(event).pathname
  if (!OAUTH_CALLBACK_PATHS.has(path)) return
  return redirectOAuthCallback(event, path)
})
