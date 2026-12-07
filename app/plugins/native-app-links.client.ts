import { Capacitor } from '@capacitor/core'
import { closeOAuthBrowser, oauthAppLinkRoute } from '@/utils/oauth'

export default defineNuxtPlugin({
  name: 'native-app-links',
  async setup() {
    if (!Capacitor.isNativePlatform()) return

    const router = useRouter()
    const { App } = await import('@capacitor/app')
    let lastUrl = ''

    const handleUrl = async ({ url }: { url: string }) => {
      const target = oauthAppLinkRoute(url)
      if (!target || target === lastUrl) return
      lastUrl = target

      await closeOAuthBrowser()
      if (router.currentRoute.value.fullPath !== target) {
        await router.replace(target).catch(() => undefined)
      }
    }

    await App.addListener('appUrlOpen', handleUrl)
    const launchUrl = await App.getLaunchUrl()
    if (launchUrl?.url) await handleUrl(launchUrl)
  }
})
