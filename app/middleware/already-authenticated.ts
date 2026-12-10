import { START_LOCATION } from 'vue-router'
import { alertService } from '~/utils/alertService'
import {
  isAuthSessionValid,
  useAuthSessionState
} from '~/composables/auth/useAuthSession'

export default defineNuxtRouteMiddleware((to, from) => {
  // 页面文件名是 Taffy.vue，生成的路由记录为 /Taffy；站内链接统一写 /taffy。
  // 这里用忽略大小写的比较，守卫才能真正生效。
  if (to.path.toLowerCase() !== '/taffy') return
  if (from.path === to.path) return

  const session = useAuthSessionState()
  if (!isAuthSessionValid(session.value)) return

  if (from !== START_LOCATION) {
    if (import.meta.client) {
      alertService.info('您已登录，无需重复访问登录页面')
    }
    return abortNavigation()
  }
})
