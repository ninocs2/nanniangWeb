// https://nuxt.com/docs/api/configuration/nuxt-config
const productionSiteUrl = 'https://xn--lzsz44d.com'

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/turnstile'
  ],

  ssr: true,

  imports: {
    dirs: ['composables/**']
  },

  devtools: {
    enabled: true
  },

  app: {
    buildAssetsDir: '/nuxt/'
  },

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
      geetestCaptchaId: ''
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

  // 地图区县数据体积较大，构建时预压缩公共资源并优先返回 gzip/brotli。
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
