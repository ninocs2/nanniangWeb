import { initGeetestGlobal } from '~/utils/captcha/geetest'

// 按 Geetest 官方要求，在业务页面加载时初始化，以采集验证所需的行为数据。
export default defineNuxtPlugin(() => {
  if (useRoute().path === '/challenge') return
  const captchaId = String(useRuntimeConfig().public.geetestCaptchaId || '').trim()
  if (!captchaId) return

  void initGeetestGlobal(captchaId).catch((error: unknown) => {
    console.error('页面加载时初始化 Geetest 失败:', error)
  })
})
