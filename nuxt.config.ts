// https://nuxt.com/docs/api/configuration/nuxt-config
const productionSiteUrl = 'https://xn--lzsz44d.com'
const siteUrl = (process.env.NUXT_PUBLIC_SITE_URL || productionSiteUrl).replace(/\/+$/, '')

/**
 * 国际化语言清单。
 *
 * - `zh-CN` 为默认语言，沿用现有 URL（/people），不加前缀，保证已收录链接不失效；
 * - 其余语言使用固定前缀（/zh-TW/people、/ja/people、/en/people），
 *   由 @nuxtjs/i18n 的 prefix_except_default 策略统一生成，页面代码不判断语言。
 */
const i18nLocales = [
  { code: 'zh-CN', language: 'zh-CN', name: '简体中文', file: 'zh-CN/index.ts', iso: 'zh-CN' },
  { code: 'zh-TW', language: 'zh-TW', name: '繁體中文', file: 'zh-TW/index.ts', iso: 'zh-TW' },
  { code: 'ja', language: 'ja', name: '日本語', file: 'ja/index.ts', iso: 'ja' },
  { code: 'en', language: 'en', name: 'English', file: 'en/index.ts', iso: 'en' }
]

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/i18n'
  ],

  ssr: true,

  // composables 按 auth / realtime / ui / data 分子目录存放；Nuxt 默认只扫描
  // composables 顶层与「带 index 的目录」，这里显式递归注册，不能删。
  imports: {
    dirs: ['composables/**']
  },

  app: {
    buildAssetsDir: '/nuxt/'
  },

  // 单文件入口：Tailwind v4 只在引入 tailwindcss 的 CSS 文件里处理 @theme，
  // 且 color-mix 的降级写法与所在文件相关，因此这里不做拆分（拆分会导致品牌色板丢失）。
  css: ['~/assets/css/main.css'],

  colorMode: {
    preference: 'dark',
    fallback: 'dark'
  },

  ui: {
    fonts: false // 禁用 @nuxt/fonts 模块
  },

  runtimeConfig: {
    apiBase: '',
    public: {
      siteUrl,
      geetestCaptchaId: '',
      // 内容语言清单：前端只用于展示与回退提示，真正的内容判定在后端完成。
      contentLocales: i18nLocales.map(locale => locale.code)
    }
  },

  routeRules: {
    '/': {
      prerender: false,
      headers: { 'cache-control': 'private, no-store' }
    }
  },

  devServer: {
    host: '0.0.0.0',
    port: 8964
  },
  compatibilityDate: '2026-06-30',

  // 公共资源总量很小（13 个静态文件），保留预压缩不会带来额外构建负担，
  // 同时让上游 CDN 直接拿到 gzip/brotli 版本。
  nitro: {
    compressPublicAssets: true
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  /**
   * 国际化（@nuxtjs/i18n）：SSR 与客户端共用同一份语言状态。
   *
   * - 语言写入 Cookie `nn_locale`，服务端首屏据此渲染；
   * - 首次访问（还没有 Cookie）时，任何不带语言前缀的地址都会参考浏览器
   *   `Accept-Language` 跳到对应语言版本；已有 Cookie 时以用户选择为准，不再跳转；
   * - 用户手动选择的语言由 `middleware/locale-prefix.global.ts` 保证站内跳转不丢失。
   */
  i18n: {
    defaultLocale: 'zh-CN',
    strategy: 'prefix_except_default',
    langDir: 'locales',
    locales: i18nLocales,
    baseUrl: siteUrl,
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'nn_locale',
      cookieSecure: process.env.NODE_ENV === 'production',
      cookieCrossOrigin: false,
      // 首次访问按浏览器语言跳转（任何无前缀地址），有 Cookie 后不再自动跳转。
      redirectOn: 'no prefix',
      alwaysRedirect: false,
      fallbackLocale: 'zh-CN'
    },
    // 关闭翻译指令优化：本项目通过 useI18n().t() 取值，不使用 v-t 指令，
    // 保留默认编译行为可避免构建期做无意义的指令改写。
    vueI18n: 'i18n.config.ts'
  }
})
