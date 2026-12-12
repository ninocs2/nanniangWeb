# 国际化（i18n）维护说明

本站界面支持四种语言：

| 语言 | 代码 | URL 前缀 |
| --- | --- | --- |
| 简体中文（默认） | `zh-CN` | 无（`/people`） |
| 繁体中文 | `zh-TW` | `/zh-TW` |
| 日文 | `ja` | `/ja` |
| 英文 | `en` | `/en` |

## 1. 界面文案

- 方案：`@nuxtjs/i18n`（vue-i18n），SSR 与客户端共用同一份语言状态。
- 资源目录：`i18n/locales/<语言>/<模块>.json`，每个语言一个目录、每个业务模块一个文件，
  由同目录的 `index.ts` 聚合；`i18n/i18n.config.ts` 只放语言无关规则（回退、日期格式）。
- 新增文案：在**四个**语言的同名模块里加同一个键，键结构必须一致。
- 组件里用 `const { t } = useI18n()`，模板里 `{{ t('module.key') }}`。
- 日期 / 数字：用 `useLocaleIntl()` 的 `formatDate` / `formatDateTime` / `formatNumber`，不要写死 `zh-CN`。
- 页面标题：`definePageMeta({ titleKey: 'module.pageTitle' })`，由 `app.vue` 套用站名模板。
- 文案里要出现 `@` 或 `|` 时：邮箱等字面量用 `{'@'}` 转义，账号句柄作为参数传入
  （`t('key', { account: '@nino' })`），否则 vue-i18n 会当成 linked message 语法报错。
  `pnpm test` 会对全部语言包做编译校验，这类错误会在本地被拦下。

## 2. 人物志等动态内容

人物志（分类、人物、事件、标签、来源、相关人物）的**内容只有简体中文原文**，
不做内容级多语言：

- 后端 `sys_figure_*` 主表直接返回中文内容，公开接口不再接受 `locale` 参数，
  也不再返回 `locale` / `translated` 字段；原有的 `sys_figure_*_i18n` 翻译表已删除；
- 前端人物志页面仍然完整多语言：标题、按钮、空状态、时间、数字、SEO 文案都走 i18n，
  只有「人物/事件正文」按原文展示；
- 因此人物志页面的 hreflang 只声明当前界面语言与 `x-default`，
  `sitemap.xml` 只收录简体中文页面，不生成不存在的语言版本。

## 3. 新增第五种语言要做的事

1. `nuxt.config.ts` 的 `i18nLocales` 增加一项（`code` / `language` / `name` / `file` / `iso`）；
2. 新建 `i18n/locales/<code>/`，把各模块 JSON 复制一份并翻译，加同结构 `index.ts`；
3. 前端 `app/composables/i18n/useContentLocale.ts` 的 `CONTENT_LOCALES` 加上新语言码，
   语言切换器会自动出现新选项；
4. 若需要站点地图按语言输出，同步 `server/routes/sitemap.xml.ts`（当前版本只输出简体中文页面）。

## 4. 自检命令

```bash
pnpm lint        # eslint（含 better-tailwindcss 规则）
pnpm typecheck   # vue-tsc
pnpm test        # 语言包键集合 / 消息编译 / 插值参数校验
pnpm build       # 生产构建（SSR）
```
