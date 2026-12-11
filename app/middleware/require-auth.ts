import {
  isAuthSessionValid,
  useAuthSessionState
} from '~/composables/auth/useAuthSession'

/**
 * 账户相关页面的路由级鉴权。
 * 未登录时直接跳登录页并带上回跳地址，避免先渲染一帧空表单再被客户端跳走。
 *
 * 多语言：登录页地址用 `localePath` 计算，因此从 /ja/settings 进入时会跳到
 * /ja/taffy，而不是被丢回默认语言的登录页；`return_to` 仍保留完整路径（含语言前缀）。
 */
export default defineNuxtRouteMiddleware((to) => {
  const session = useAuthSessionState()
  if (isAuthSessionValid(session.value)) return

  const localePath = useLocalePath()
  // 路由来自 Taffy.vue，解析结果会带大写 T；站内统一使用小写 /taffy。
  const loginPath = localePath('/taffy').replace(/\/taffy$/i, '/taffy')

  return navigateTo({
    path: loginPath,
    query: { login: '1', return_to: to.fullPath }
  }, { replace: true })
})
