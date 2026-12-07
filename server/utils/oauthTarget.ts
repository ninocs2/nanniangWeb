interface ProviderAuthorizeRule {
  hosts: string[]
  path: RegExp
}

/** 只允许跳转到各家官方 authorize 域名，避免 open redirect。 */
const PROVIDER_AUTHORIZE_RULES: Record<string, ProviderAuthorizeRule> = {
  github: {
    hosts: ['github.com'],
    path: /^\/login\/oauth\/authorize\/?$/i
  },
  google: {
    hosts: ['accounts.google.com'],
    path: /^\/o\/oauth2\/(?:v2\/)?auth\/?$/i
  },
  telegram: {
    hosts: ['oauth.telegram.org'],
    path: /^\/auth\/?$/i
  },
  x: {
    hosts: ['x.com', 'twitter.com'],
    path: /^\/i\/oauth2\/authorize\/?$/i
  }
}

export function validateOAuthAuthorizeTarget(
  value: unknown,
  provider: string,
  apiBase: string
): string | null {
  if (typeof value !== 'string' || !value.trim()) return null

  try {
    const base = new URL(apiBase)
    const target = new URL(value)
    const normalizedPath = target.pathname.replace(/^\/api(?=\/|$)/, '')
    const providerPattern = new RegExp(
      `^/auth/oauth/${provider}/authorize/?$`,
      'i'
    )
    if (target.origin !== base.origin || !providerPattern.test(normalizedPath)) {
      return null
    }
    return target.toString()
  } catch {
    return null
  }
}

/**
 * 账号绑定由后端生成官方 authorizeUrl，前端不能让它变成登录入口。
 * 这里只放行对应平台的官方 https 地址，其余一律拒绝（不做回退）。
 */
export function validateOAuthBindingTarget(
  value: unknown,
  provider: string
): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const rule = PROVIDER_AUTHORIZE_RULES[provider]
  if (!rule) return null

  try {
    const target = new URL(value)
    if (target.protocol !== 'https:') return null
    if (target.port || target.username || target.password) return null
    if (!rule.hosts.includes(target.hostname.toLowerCase())) return null
    if (!rule.path.test(target.pathname)) return null
    return target.toString()
  } catch {
    return null
  }
}
