# Nuxt Starter Template

## 首页 SSR 与后端配置

首页 `/` 使用 `await useFetch('/api/vote/statistics')` 在服务端等待数据，
Nuxt 把结果写入首屏 HTML 和 payload，浏览器水合时复用结果。
点击重试或提交投票时才会额外发起请求。不要将首页设置为 SPA、预渲染或共享缓存。

`server/api/[...path].ts` 使用 `proxyRequest` 转发到后端，移除 `/api` 前缀，
保留 HTTP 方法、查询参数和请求体。开发与生产均使用同一条同源 API 路由，
无需额外配置 `nitro.devProxy`，也不需要浏览器跨域访问后端。

唯一的后端地址配置是私有 `runtimeConfig.apiBase`，对应：

```dotenv
NUXT_API_BASE=https://api.mcgo.ninocs.com:24264
```

登录弹窗直接使用 Geetest GT4，需要通过公开运行时配置提供验证码 ID：

```dotenv
NUXT_PUBLIC_GEETEST_CAPTCHA_ID=你的_Geetest_验证码_ID
```

不再使用 `NUXT_PUBLIC_API_BASE` 或 `NUXT_API_PROXY_TARGET`。
开发和构建时 Nuxt 自动读取根目录 `.env`，直接运行生产包时不会自动读取。
Ubuntu 部署完整 `.output` 后，在项目根目录运行：

```bash
NUXT_API_BASE='https://api.mcgo.ninocs.com:24264' \
PORT=8964 node .output/server/index.mjs
```

## PM2 生产环境

根目录的 `ecosystem.config.cjs` 统一设置生产运行变量：

- `NODE_ENV=production`
- `HOST=0.0.0.0`
- `PORT=8964`
- `NUXT_API_BASE=https://api.mcgo.ninocs.com:24264`

安装 PM2、构建并启动：

```bash
npm install -g pm2
pnpm install
pnpm build
pnpm pm2:start
pm2 save
```

更新构建后重新加载：

```bash
pnpm build
pnpm pm2:reload
pm2 save
```

部署机已有同名服务时，用下面的命令读取最新配置和环境变量：

```bash
pm2 reload ecosystem.config.cjs --env production --update-env
pm2 save
```

PM2 不会自动读取项目根目录的 `.env`。需要临时覆盖配置时，在启动或重载命令前设置
shell 环境变量即可，例如：

```bash
NUXT_API_BASE='https://api.example.com' PORT=8965 \
pm2 start ecosystem.config.cjs --env production
```

如果直接上传 `.output` 的内容，启动路径为 `server/index.mjs`。
此时需要把 `ecosystem.config.cjs` 中的 `script` 改为该路径。也可在 Node 20.6+
使用 `node --env-file=/实际路径/.env .output/server/index.mjs`。

验收：`curl -s http://localhost:8964/` 的 HTML 中应直接包含“已有”及后端返回的总票数；
刷新浏览器后，Network 中不应出现水合触发的 `/api/vote/statistics` 请求。
上游不可用时页面显示错误和“重新加载”，而不是伪装成零票。

统计响应包含按 IP 区分的 `userVote`：部署的 Nginx/CDN 必须正确设置真实客户端
IP 请求头，后端只能信任来自受控代理的转发头。相对 URL 的 SSR `useFetch` 会转发
请求头，API 代理也会保留转发头，但后端若只读取 TCP 对端 IP，仍会识别成 Nuxt
服务器；需要在后端的可信代理设置中处理，不能仅靠前端修复。
首页和代理响应设置了 `Cache-Control: private, no-store`，CDN 也不能强制缓存首页或投票 API。

官方参考：
- [Nuxt 数据获取](https://nuxt.com/docs/4.x/getting-started/data-fetching)
- [useFetch](https://nuxt.com/docs/4.x/api/composables/use-fetch)
- [运行时配置](https://nuxt.com/docs/4.x/guide/going-further/runtime-config)
- [服务端路由](https://nuxt.com/docs/4.x/directory-structure/server)

[![Nuxt UI](https://img.shields.io/badge/Made%20with-Nuxt%20UI-00DC82?logo=nuxt&labelColor=020420)](https://ui.nuxt.com)

Use this template to get started with [Nuxt UI](https://ui.nuxt.com) quickly.

- [Live demo](https://starter-template.nuxt.dev/)
- [Documentation](https://ui.nuxt.com/docs/getting-started/installation/nuxt)

<a href="https://starter-template.nuxt.dev/" target="_blank">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://ui.nuxt.com/assets/templates/nuxt/starter-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="https://ui.nuxt.com/assets/templates/nuxt/starter-light.png">
    <img alt="Nuxt Starter Template" src="https://ui.nuxt.com/assets/templates/nuxt/starter-light.png" width="830" height="466">
  </picture>
</a>

> The starter template for Vue is on https://github.com/nuxt-ui-templates/starter-vue.

## Quick Start

```bash [Terminal]
npm create nuxt@latest -- -t ui
```

## Deploy your own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-name=starter&repository-url=https%3A%2F%2Fgithub.com%2Fnuxt-ui-templates%2Fstarter&demo-image=https%3A%2F%2Fui.nuxt.com%2Fassets%2Ftemplates%2Fnuxt%2Fstarter-dark.png&demo-url=https%3A%2F%2Fstarter-template.nuxt.dev%2F&demo-title=Nuxt%20Starter%20Template&demo-description=A%20minimal%20template%20to%20get%20started%20with%20Nuxt%20UI.)

## Setup

Make sure to install the dependencies:

```bash
pnpm install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
pnpm dev
```

## Production

Build the application for production:

```bash
pnpm build
```

Locally preview production build:

```bash
pnpm preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## Renovate integration

Install [Renovate GitHub app](https://github.com/apps/renovate/installations/select_target) on your repository and you are good to go.
