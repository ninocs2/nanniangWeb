import {
  isAuthSessionValid,
  useAuthSessionState
} from '~/composables/auth/useAuthSession'

/**
 * 账户相关页面的路由级鉴权。
 * 未登录时直接跳登录页并带上回跳地址，避免先渲染一帧空表单再被客户端跳走。
 */
export default defineNuxtRouteMiddleware((to) => {
  const session = useAuthSessionState()
  if (isAuthSessionValid(session.value)) return

  return navigateTo({
    path: '/taffy',
    query: { login: '1', return_to: to.fullPath }
  }, { replace: true })
})
