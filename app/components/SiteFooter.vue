<script setup lang="ts">
const currentYear = new Date().getFullYear()
const cookieOpen = ref(false)
</script>

<template>
  <footer class="relative overflow-hidden border-t border-(--nn-line) bg-(--nn-canvas) text-(--nn-text-muted)">
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--nn-sky)_8%,transparent),transparent)]"
    />

    <UContainer class="relative max-w-[1280px] py-9 sm:py-11">
      <div class="grid gap-10 md:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)_minmax(0,0.65fr)] md:gap-12 lg:gap-20">
        <section
          class="max-w-md"
          aria-labelledby="site-footer-brand-title"
        >
          <NuxtLink
            to="/"
            aria-label="男娘网首页"
            class="inline-flex w-fit items-center gap-3 rounded-lg text-(--nn-text) outline-none transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-(--nn-sky) focus-visible:ring-offset-2 focus-visible:ring-offset-(--nn-canvas)"
          >
            <img
              src="/emoji_u1f365.svg"
              alt=""
              width="34"
              height="34"
              class="size-[34px] shrink-0"
            >
            <strong
              id="site-footer-brand-title"
              class="text-base font-bold tracking-wide"
            >
              男娘网
            </strong>
          </NuxtLink>

          <p class="mt-3 text-sm leading-6 text-(--nn-text-soft)">
            找到同好，也找到自己的位置。
          </p>
        </section>

        <div class="grid grid-cols-2 gap-8 md:contents">
          <nav
            aria-label="社区资源"
            class="min-w-0"
          >
            <h2 class="mb-2 text-xs font-bold tracking-[0.12em] text-(--nn-text)">
              社区
            </h2>
            <div class="flex flex-col items-start">
              <!--
              simple-icons 未安装时，可移除 icon 属性并回退为内联 SVG，
              SVG 使用 size-3.5 shrink-0 控制尺寸。
            -->
              <UButton
                external
                href="https://github.com/ninocs2/nanniangWeb"
                target="_blank"
                rel="noopener noreferrer"
                variant="link"
                color="neutral"
                size="sm"
                icon="i-simple-icons-github"
                label="开源项目"
                class="px-0 text-(--nn-text-muted) hover:text-(--nn-text)"
              >
                <template #trailing>
                  <UIcon
                    name="i-lucide-arrow-up-right"
                    class="size-3.5 shrink-0"
                  />
                </template>
              </UButton>
              <UButton
                external
                href="https://x.com/ernai5200"
                target="_blank"
                rel="noopener noreferrer"
                variant="link"
                color="neutral"
                size="sm"
                icon="i-simple-icons-x"
                label="原作者"
                class="px-0 text-(--nn-text-muted) hover:text-(--nn-text)"
              >
                <template #trailing>
                  <UIcon
                    name="i-lucide-arrow-up-right"
                    class="size-3.5 shrink-0"
                  />
                </template>
              </UButton>
            </div>
          </nav>

          <nav
            aria-label="协议与设置"
            class="min-w-0"
          >
            <h2 class="mb-2 text-xs font-bold tracking-[0.12em] text-(--nn-text)">
              协议
            </h2>
            <div class="flex flex-col items-start">
              <!-- public 下的静态 HTML 必须 external + href，避免 Nuxt 路由拦截。 -->
              <UButton
                external
                href="/protocal/privacyPolicy.html"
                variant="link"
                color="neutral"
                size="sm"
                label="隐私政策"
                class="px-0 text-(--nn-text-muted) hover:text-(--nn-text)"
              />
              <UButton
                external
                href="/protocal/agreement.html"
                variant="link"
                color="neutral"
                size="sm"
                label="用户协议"
                class="px-0 text-(--nn-text-muted) hover:text-(--nn-text)"
              />
              <UButton
                variant="link"
                color="neutral"
                size="sm"
                icon="i-lucide-cookie"
                label="Cookie 设置"
                class="px-0 text-(--nn-text-muted) hover:text-(--nn-text)"
                @click="cookieOpen = true"
              />
            </div>
          </nav>
        </div>
      </div>

      <USeparator class="my-6" />

      <div class="flex flex-col gap-3 text-xs text-(--nn-text-muted) sm:flex-row sm:items-center sm:justify-between">
        <p class="m-0 leading-5">
          © {{ currentYear }} 男娘网 · 一个属于兴趣、分享与真实连接的社区
        </p>
      </div>
    </UContainer>

    <CookieSettingsDialog v-model:open="cookieOpen" />
  </footer>
</template>
