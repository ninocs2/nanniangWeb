import { isContentLocale, type ContentLocale } from '@/composables/i18n/useContentLocale'

/**
 * 语言前缀守卫：保证「用户选过的语言」在站内任意跳转后都不丢。
 *
 * 背景：@nuxtjs/i18n 默认只按当前地址判断语言，站内的 `<NuxtLink to="/dynamics">`
 * 这类不含前缀的链接会把语言切回默认的简体中文。逐个改链接既容易漏、也不覆盖
 * `router.push` 与第三方组件，因此统一在这里处理：
 *
 * 1. 地址带语言前缀（/zh-TW /ja /en）：把 Cookie 校正成该语言，刷新/后退都一致；
 * 2. 地址不带前缀但 Cookie 里是其它语言：补上前缀（保留查询参数与锚点），
 *    这样点侧边栏、页脚、任何站内链接都会留在用户选的语言里；
 * 3. 没有 Cookie（首次访问）或 Cookie 就是默认语言：放行，
 *    首次访问的语言识别交给 @nuxtjs/i18n 的 detectBrowserLanguage。
 */
export default defineNuxtRouteMiddleware((to) => {
  // 静态资源、协议页、接口代理不是页面路由，不参与语言前缀处理。
  if (to.path.startsWith('/api/') || to.path.startsWith('/_')) return
  if (/\.[a-z0-9]{2,5}$/i.test(to.path)) return

  const cookie = useCookie<string | null>('nn_locale', {
    path: '/',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365
  })
  const localePath = useLocalePath()

  const segments = to.path.split('/').filter(Boolean)
  const first = segments[0]

  // 1) 地址里已有前缀：以后续语言为准，并同步 Cookie（含用户直接手改地址的情况）
  if (first && isContentLocale(first)) {
    if (cookie.value !== first) cookie.value = first
    return
  }

  // 2) 无前缀：沿用用户上次选择的语言
  const preferred = toPreferredLocale(cookie.value)
  if (!preferred || preferred === 'zh-CN') return

  // 登录页真实路由文件名是 Taffy.vue，localePath 会还原成 /Taffy，这里统一改回小写
  const target = (localePath({ path: to.path }, preferred) ?? '').replace(/\/Taffy$/i, '/taffy')
  if (!target || target === to.path) return

  return navigateTo({
    path: target,
    query: to.query,
    hash: to.hash,
    replace: true
  })
})

/** Cookie 只接受四种受支持语言码，其它值当作「没选过」。 */
function toPreferredLocale(value: unknown): ContentLocale | null {
  if (typeof value !== 'string') return null
  const normalized = value.trim()
  return isContentLocale(normalized) ? normalized : null
}
