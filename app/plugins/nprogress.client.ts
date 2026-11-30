import NProgress from 'nprogress'
import 'nprogress/nprogress.css'

export default defineNuxtPlugin((nuxtApp) => {
  NProgress.configure({
    minimum: 0.1,
    showSpinner: false,
    trickleSpeed: 300
  })

  nuxtApp.hook('page:start', () => {
    NProgress.start()
  })

  nuxtApp.hook('page:finish', () => {
    NProgress.done()
  })

  nuxtApp.hook('app:error', () => {
    NProgress.done()
  })
})
