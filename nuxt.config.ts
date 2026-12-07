// https://nuxt.com/docs/api/configuration/nuxt-config
const isCapacitorBuild = process.env.CAPACITOR === 'true'
const productionApiBase = 'https://api.ninocs.com:26485'
const productionSiteUrl = 'https://xn--lzsz44d.com'

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/turnstile'
  ],

  ssr: !isCapacitorBuild,

  imports: {
    dirs: ['composables/**']
  },

  devtools: {
    enabled: true
  },

  app: {
    // Android WebView 会忽略以下划线开头的目录。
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
      apiBase: isCapacitorBuild
        ? (process.env.NUXT_PUBLIC_API_BASE || productionApiBase)
        : (process.env.NUXT_PUBLIC_API_BASE || ''),
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || productionSiteUrl,
      capacitor: isCapacitorBuild,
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
    port: 8964
  },
  compatibilityDate: '2026-06-30',

  // 地图区县数据体积较大，构建时预压缩公共资源并优先返回 gzip/brotli。
  nitro: {
    compressPublicAssets: !isCapacitorBuild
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
