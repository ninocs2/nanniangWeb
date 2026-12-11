import { setGlobalTranslator } from '@/utils/i18n-global'

/**
 * 把 vue-i18n 的翻译函数注入到全局桥里。
 *
 * 组件之外的工具（Geetest 加载失败提示、上传校验等）通过 `globalT()` 取文案，
 * 这样它们的提示也能跟随当前界面语言，而不是写死中文。
 */
export default defineNuxtPlugin({
  name: 'i18n-translate',
  dependsOn: ['i18n:plugin'],
  setup(nuxtApp) {
    setGlobalTranslator((key, named) => {
      const composer = nuxtApp.$i18n
      return composer ? String(composer.t(key, named ?? {})) : key
    })
  }
})
