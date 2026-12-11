# 国际化（i18n）维护说明

本站支持四种内容语言：

| 语言 | 代码 | URL 前缀 |
| --- | --- | --- |
| 简体中文（默认、原文语言） | `zh-CN` | 无（`/people`） |
| 繁体中文 | `zh-TW` | `/zh-TW` |
| 日文 | `ja` | `/ja` |
| 英文 | `en` | `/en` |

## 1. 界面文案

- 方案：`@nuxtjs/i18n`（vue-i18n），SSR 与客户端共用同一份语言状态。
- 资源目录：`i18n/locales/<语言>/<模块>.json`，每个语言一个目录、每个业务模块一个文件，
  由同目录的 `index.ts` 聚合；`i18n/i18n.config.ts` 只放语言无关规则（回退、日期格式）。
- 新增文案：在**四个**语言的同名模块里加同一个键，键结构必须一致（`tools` 之外没有构建期校验，
  合并前请跑一次键集合对比）。
- 组件里用 `const { t } = useI18n()`，模板里 `{{ t('module.key') }}`。
- 日期 / 数字：用 `useLocaleIntl()` 的 `formatDate` / `formatDateTime` / `formatNumber`，不要写死 `zh-CN`。
- 页面标题：`definePageMeta({ titleKey: 'module.pageTitle' })`，由 `app.vue` 套用站名模板。

## 2. 人物志等动态内容

动态内容（分类、人物、事件、标签、来源、相关人物说明）由后端按 `locale` 返回：

- 原文存放在 `sys_figure_*` 主表（简体中文），译文存放在 `sys_figure_*_i18n` 表，
  主键 `(业务ID, locale)`，同一数据同一语言只有一条；
- 查询时逐字段 `COALESCE(NULLIF(译文,''), 原文)`，缺译字段回退原文；
- 响应里每条数据带 `locale`（实际内容语言）与 `translated`（是否有该语言译文），
  前端据此显示「暂无当前语言译文」提示，不会把中文当成英文内容。

写入译文：`PUT /admin/people/{entity}/{id}/translations/{locale}`（实体为
`categories / profiles / events / tags / sources`），或直接在管理后台人物志页面点「翻译」。
简体中文是原文语言，接口拒绝为 `zh-CN` 写译文。

## 3. 新增第五种语言要做的事

1. `nuxt.config.ts` 的 `i18nLocales` 增加一项（`code` / `language` / `name` / `file` / `iso`）；
2. 新建 `i18n/locales/<code>/`，把 22 个模块 JSON 复制一份并翻译，加同结构 `index.ts`；
3. 后端 `FigureLocale` 枚举加一项（语言码），`FigureText` 补该语言的枚举型文案；
4. 数据库无需改表：`*_i18n.locale` 是 `VARCHAR(16)`，直接写新语言码；
5. 前端 `CONTENT_LOCALES` 加上新语言码，语言切换器会自动出现新选项；
6. `server/routes/sitemap.xml.ts` 的 `LOCALE_PREFIXES` 增加前缀映射。

## 4. 自检命令

```bash
pnpm lint        # eslint（含 better-tailwindcss 规则）
pnpm typecheck   # vue-tsc
pnpm build       # 生产构建（SSR）
```
