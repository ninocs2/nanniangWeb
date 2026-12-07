// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/turnstile'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  imports: {
    dirs: ['composables/**']
  },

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
