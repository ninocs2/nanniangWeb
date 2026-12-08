import { Capacitor } from '@capacitor/core'
import { sanitizeReturnTo } from '#shared/utils/safeRedirect'

export type OAuthProvider = 'github' | 'google' | 'telegram' | 'x'

const OAUTH_PENDING_STORAGE_KEY = 'nanniang:oauth-pending'
const OAUTH_PENDING_MAX_AGE_MS = 30 * 60 * 1000

interface PendingOAuthFlow {
  nonce: string
  provider: OAuthProvider
  createdAt: number
}

function trimUrl(value: string) {
  return value.trim().replace(/\/+$/, '')
}

function remoteUrl(pathOrUrl: string) {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  const siteUrl = trimUrl(String(useRuntimeConfig().public.siteUrl || ''))
  if (!siteUrl) throw new Error('缺少线上站点地址')
  return `${siteUrl}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`
}

export function resolveOAuthTargetUrl(pathOrUrl: string) {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  const apiBase = trimUrl(String(useRuntimeConfig().public.apiBase || ''))
  if (!apiBase) throw new Error('缺少线上 API 地址')
  return `${apiBase}${pathOrUrl.replace(/^\/api(?=\/|$)/, '') || '/'}`
}

function createOAuthNonce() {
  const cryptoApi = globalThis.crypto
  if (!cryptoApi) throw new Error('当前设备不支持安全随机数')
  if (cryptoApi.randomUUID) return cryptoApi.randomUUID()
  return Array.from(cryptoApi.getRandomValues(new Uint8Array(24)))
    .map(value => value.toString(16).padStart(2, '0'))
    .join('')
}

function rememberOAuthNonce(provider: OAuthProvider, nonce: string) {
  const pending: PendingOAuthFlow = {
    nonce,
    provider,
    createdAt: Date.now()
  }
  sessionStorage.setItem(OAUTH_PENDING_STORAGE_KEY, JSON.stringify(pending))
}

export function consumeOAuthNonce(
  nonce: string,
  provider?: OAuthProvider
) {
  if (!import.meta.client || !nonce) return false

  const raw = sessionStorage.getItem(OAUTH_PENDING_STORAGE_KEY)
  sessionStorage.removeItem(OAUTH_PENDING_STORAGE_KEY)
  if (!raw) return false

  try {
    const pending = JSON.parse(raw) as Partial<PendingOAuthFlow>
    return (!provider || pending.provider === provider)
      && pending.nonce === nonce
      && typeof pending.createdAt === 'number'
      && Date.now() - pending.createdAt <= OAUTH_PENDING_MAX_AGE_MS
  } catch {
    return false
  }
}

export async function openOAuthUrl(pathOrUrl: string) {
  if (!import.meta.client) return

  const native = Capacitor.isNativePlatform()
  const url = native ? remoteUrl(pathOrUrl) : pathOrUrl
  if (native) {
    const { Browser } = await import('@capacitor/browser')
    await Browser.open({ url })
    return
  }

  window.location.assign(url)
}

export async function startOAuthFlow(
  provider: OAuthProvider,
  returnTo?: unknown
) {
  if (!import.meta.client) return
  const nonce = createOAuthNonce()
  rememberOAuthNonce(provider, nonce)

  const query = new URLSearchParams({
    client_nonce: nonce,
    flow: Capacitor.isNativePlatform() ? 'app' : 'web'
  })
  const safeReturnTo = sanitizeReturnTo(returnTo)
  if (safeReturnTo) query.set('return_to', safeReturnTo)
  await openOAuthUrl(`/auth/oauth/${provider}/start?${query}`)
}

/**
 * 账号绑定走独立入口：target 是后端生成的官方 authorizeUrl，
 * 由服务端校验域名后跳转，不能借用登录入口（否则只会登录、不会绑定）。
 */
export async function startOAuthBindingFlow(
  provider: OAuthProvider,
  authorizeUrl: string
) {
  if (!import.meta.client) return
  const nonce = createOAuthNonce()
  rememberOAuthNonce(provider, nonce)

  const query = new URLSearchParams({
    client_nonce: nonce,
    flow: Capacitor.isNativePlatform() ? 'app' : 'web',
    target: authorizeUrl
  })
  await openOAuthUrl(`/auth/oauth/${provider}/bind/start?${query}`)
}

export async function onOAuthBrowserFinished(callback: () => void) {
  if (!import.meta.client || !Capacitor.isNativePlatform()) {
    return () => undefined
  }

  const { Browser } = await import('@capacitor/browser')
  const listener = await Browser.addListener('browserFinished', callback)
  return () => {
    void listener.remove()
  }
}

export async function closeOAuthBrowser() {
  if (!import.meta.client || !Capacitor.isNativePlatform()) return
  const { Browser } = await import('@capacitor/browser')
  await Browser.close().catch(() => undefined)
}

export function oauthAppLinkRoute(url: string) {
  let target: URL
  let site: URL
  try {
    target = new URL(url)
    site = new URL(String(useRuntimeConfig().public.siteUrl || ''))
  } catch {
    return null
  }

  if (target.protocol === 'nanniang:' && target.hostname === 'auth') {
    if (target.pathname !== '/callback') return null
    const binding = target.searchParams.has('binding')
      || target.searchParams.has('binding_error')
    const path = binding ? '/settings/account' : '/Taffy'
    return `${path}${target.search}${target.hash}`
  }

  if (target.protocol !== 'https:' || target.hostname !== site.hostname) return null
  const path = target.pathname.toLowerCase() === '/taffy'
    ? '/Taffy'
    : target.pathname
  return `${path}${target.search}${target.hash}`
}
