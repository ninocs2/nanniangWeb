export default defineNuxtPlugin((nuxtApp) => {
  const routeLoading = useState<boolean>('global-route-loading', () => false)
  const router = useRouter()
  let showTimer: ReturnType<typeof setTimeout> | undefined
  let navigationPending = false

  const start = () => {
    if (navigationPending) return
    navigationPending = true
    if (showTimer) clearTimeout(showTimer)
    showTimer = setTimeout(() => {
      if (navigationPending) routeLoading.value = true
    }, 120)
  }

  const finish = () => {
    navigationPending = false
    if (showTimer) {
      clearTimeout(showTimer)
      showTimer = undefined
    }
    routeLoading.value = false
  }

  router.beforeEach((to, from) => {
    if (!from.name || to.path === from.path || to.fullPath === from.fullPath) return
    start()
  })
  router.afterEach(() => {
    finish()
  })
  router.onError(() => {
    finish()
  })
  nuxtApp.hook('page:finish', finish)
  nuxtApp.hook('app:error', finish)
})
