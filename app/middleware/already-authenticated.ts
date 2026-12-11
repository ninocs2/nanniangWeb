import { START_LOCATION } from 'vue-router'
import { alertService } from '~/utils/alertService'
import { globalT } from '~/utils/i18n-global'
import {
  isAuthSessionValid,
  useAuthSessionState
} from '~/composables/auth/useAuthSession'

export default defineNuxtRouteMiddleware((to, from) => {
  // 页面文件名是 Taffy.vue，生成的路由记录为 /Taffy；站内链接统一写 /taffy。
  // 带语言前缀时（/ja/taffy）需要先去掉前缀再比较，否则守卫在其它语言下失效。
  if (!isTaffyPath(to.path)) return
  if (from.path === to.path) return

  const session = useAuthSessionState()
  if (!isAuthSessionValid(session.value)) return

  if (from !== START_LOCATION) {
    if (import.meta.client) {
      alertService.info(globalT('auth.alreadySignedInToast'))
    }
    return abortNavigation()
  }
})

/**
 * 判断当前路径是否是登录页（兼容 /taffy、/Taffy 与 /ja/taffy 等带前缀形式）。
 * 这里按语言码枚举而不是正则模糊匹配，避免把 /en/taffy-extra 这类路径误判。
 */
function isTaffyPath(path: string): boolean {
  const normalized = path.toLowerCase().replace(/\/+$/, '')
  const withoutLocale = normalized.replace(/^\/(zh-tw|ja|en)(?=\/|$)/, '')
  return withoutLocale === '/taffy'
}
