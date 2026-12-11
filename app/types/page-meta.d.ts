/**
 * 页面元信息扩展：`titleKey` 指向 i18n 资源里的标题键。
 *
 * 页面只声明键名（例如 `titleKey: 'seo.pages.people'`），
 * 具体文案由 app.vue 用 `t()` 解析并套用站名模板，
 * 因此新增语言时不需要逐个页面改标题。
 */
declare module '#app' {
  interface PageMeta {
    /** i18n 标题资源键，例如 seo.pages.people。 */
    titleKey?: string
  }
}

export {}
