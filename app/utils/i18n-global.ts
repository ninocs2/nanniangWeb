/**
 * 全局翻译桥。
 *
 * 有些工具函数（验证码、上传、API 兜底）会在组件之外被调用，
 * 拿不到 `useI18n()` 的组件上下文，但又需要给出当前语言的提示。
 * 这里由插件在启动时注入 vue-i18n 的 `t`，工具函数通过 `globalT()` 取值：
 * - 未初始化时返回键名（文案缺失可见但不至于报错）；
 * - 初始化后每次调用都读取当前语言，切换语言后新提示立即跟随。
 */
type Translate = (key: string, named?: Record<string, unknown>) => string

let translator: Translate | null = null

/** 由 app/plugins/i18n-translate.ts 在 Nuxt 启动时调用。 */
export function setGlobalTranslator(next: Translate | null) {
  translator = next
}

/** 在组件之外取当前语言的文案。 */
export function globalT(key: string, named?: Record<string, unknown>): string {
  if (!translator) return key
  try {
    return translator(key, named)
  } catch {
    return key
  }
}
