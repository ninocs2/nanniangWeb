// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/turnstile'
  ],

  turnstile: {
    siteKey: process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY || '0x4AAAAAAAS2444444444444'
  },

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
