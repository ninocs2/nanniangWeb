# 男娘网-简中区

男娘、伪娘、跨性别社区的网站前端。可以看动态、个人主页和聚集地；登录后可以发动态、私聊和修改资料。

这个仓库只有前端。后端接口不开源，也不包含在本仓库里。

## 本地运行

需要 Node.js 和 pnpm。

```bash
pnpm install
pnpm dev
```

开发地址是 http://localhost:8964。

`.env` 里配置 `NUXT_API_BASE`（后端地址）和 `NUXT_PUBLIC_GEETEST_CAPTCHA_ID`（极验验证码）。

## 许可

前端以 [GPL-3.0-only](LICENSE) 发布。后端不开源。
