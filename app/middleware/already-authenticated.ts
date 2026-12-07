import { START_LOCATION } from 'vue-router'
import { alertService } from '~/utils/alertService'
import {
  isAuthSessionValid,
  useAuthSessionState
} from '~/composables/auth/useAuthSession'

export default defineNuxtRouteMiddleware((to, from) => {
  if (to.path !== '/taffy') return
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
