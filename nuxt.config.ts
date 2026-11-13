// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/turnstile'
  ],

  ui: {
    fonts: false // 禁用 @nuxt/fonts 模块
  },

  devtools: {
    enabled: true
  },

  devServer: {
    port: 8964
  },

  runtimeConfig: {
    apiBase: ''
  },

  // 地图区县数据体积较大，构建时预压缩公共资源并优先返回 gzip/brotli。
  nitro: {
    compressPublicAssets: true
  },

  routeRules: {
    '/': {
      prerender: false,
      headers: { 'cache-control': 'private, no-store' }
    }
  },

  css: ['~/assets/css/main.css'],
  compatibilityDate: '2026-06-30',

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
