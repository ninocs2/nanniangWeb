/**
 * vue-i18n 运行时配置（由 @nuxtjs/i18n 在 SSR 与客户端共同加载）。
 *
 * 这里只放「语言无关的规则」：
 * - 界面文案缺失时回退到简体中文（内容回退由后端处理，不在前端伪造译文）；
 * - 日期、数字、相对时间的格式化模板，页面统一走 Intl / 这些模板，不手写格式。
 */
export default defineI18nConfig(() => ({
  legacy: false,
  fallbackLocale: 'zh-CN',
  fallbackWarn: false,
  missingWarn: false,
  datetimeFormats: {
    'zh-CN': {
      short: { year: 'numeric', month: '2-digit', day: '2-digit' },
      long: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' },
      time: { hour: '2-digit', minute: '2-digit' }
    },
    'zh-TW': {
      short: { year: 'numeric', month: '2-digit', day: '2-digit' },
      long: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' },
      time: { hour: '2-digit', minute: '2-digit' }
    },
    'ja': {
      short: { year: 'numeric', month: '2-digit', day: '2-digit' },
      long: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' },
      time: { hour: '2-digit', minute: '2-digit' }
    },
    'en': {
      short: { year: 'numeric', month: '2-digit', day: '2-digit' },
      long: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' },
      time: { hour: '2-digit', minute: '2-digit' }
    }
  }
}))
