// https://nuxt.com/docs/api/configuration/nuxt-config
const productionSiteUrl = 'https://xn--lzsz44d.com'

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui'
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
      apiBase: process.env.NUXT_PUBLIC_API_BASE || '',
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || productionSiteUrl,
      geetestCaptchaId: '',
      amapWebServiceKey: process.env.NUXT_PUBLIC_AMAP_WEB_SERVICE_KEY || ''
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
  }
})
