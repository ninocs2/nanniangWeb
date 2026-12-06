export default defineNuxtRouteMiddleware((to) => {
  if (to.path !== '/') return

  const { isLoggedIn } = useAuthSession()
  if (isLoggedIn.value) {
    return navigateTo('/dynamics', { replace: true })
  }
})
