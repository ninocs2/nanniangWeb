<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  joinTo: RouteLocationRaw
}>()

const year = new Date().getFullYear()
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <footer class="foot">
    <div class="foot__inner">
      <div class="foot__brand">
        <NuxtLink
          to="/"
          class="foot__lockup"
          aria-label="男娘网首页"
        >
          <img
            src="/emoji_u1f365.svg"
            alt=""
            width="28"
            height="28"
            loading="lazy"
          >
          <strong>男娘网</strong>
          <span>COMMUNITY</span>
        </NuxtLink>
        <p>
          一个属于兴趣、分享与真实连接的社区。<br>
          不必成为谁，做自己就好。
        </p>
      </div>

      <nav
        class="foot__nav"
        aria-label="社区页面"
      >
        <h2>社区</h2>
        <NuxtLink to="/">
          首页
        </NuxtLink>
        <NuxtLink to="/dynamics">
          动态
        </NuxtLink>
        <NuxtLink to="/circles">
          兴趣圈
        </NuxtLink>
        <NuxtLink to="/people">
          人物志
        </NuxtLink>
        <NuxtLink to="/map">
          聚集地
        </NuxtLink>
      </nav>

      <nav
        class="foot__nav"
        aria-label="加入社区"
      >
        <h2>加入</h2>
        <NuxtLink to="/taffy">
          登录
        </NuxtLink>
        <NuxtLink :to="joinTo">
          加入社区
        </NuxtLink>
        <NuxtLink to="/activities/new">
          发动态
        </NuxtLink>
      </nav>
    </div>

    <div class="foot__bottom">
      <p>© {{ year }} 男娘网 · 不必成为谁，做自己就好。</p>
      <p class="foot__en">
        SHARE · CONNECT · BE YOURSELF
      </p>
    </div>
  </footer>
</template>

<style scoped>
.foot {
  padding: clamp(2.25rem, 4vw, 3.5rem) 0 clamp(1.5rem, 3vw, 2.25rem);
  border-top: 1px solid var(--nn-line);
}

.foot__inner {
  display: grid;
  width: min(100%, var(--lp-max, 1240px));
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 0.55fr) minmax(0, 0.55fr);
  gap: clamp(1.75rem, 4vw, 4rem);
  margin: 0 auto;
  padding: 0 var(--lp-gutter, 2rem);
}

.foot__brand {
  min-width: 0;
}

.foot__lockup {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--nn-text);
  text-decoration: none;
}

.foot__lockup img {
  width: 28px;
  height: 28px;
}

.foot__lockup strong {
  font-size: 0.98rem;
  font-weight: 750;
  letter-spacing: 0.03em;
}

.foot__lockup span {
  padding-top: 2px;
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.58rem;
  letter-spacing: 0.2em;
}

.foot__brand p {
  max-width: 24rem;
  margin: 0.9rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.82rem;
  line-height: 1.85;
}

.foot__nav {
  display: grid;
  align-content: start;
  gap: 0.15rem;
  min-width: 0;
}

.foot__nav h2 {
  margin: 0 0 0.35rem;
  color: var(--nn-text-muted);
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.foot__nav a {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  color: var(--nn-text-soft);
  font-size: 0.82rem;
  text-decoration: none;
  transition: color 0.2s ease;
}

.foot__nav a:hover {
  color: var(--nn-sky);
}

.foot__bottom {
  display: flex;
  width: min(100%, var(--lp-max, 1240px));
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin: clamp(1.75rem, 3vw, 2.5rem) auto 0;
  padding: clamp(1rem, 2vw, 1.35rem) var(--lp-gutter, 2rem) 0;
  border-top: 1px solid var(--nn-line);
}

.foot__bottom p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.foot__en {
  font-family: var(--lp-mono, ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace);
  letter-spacing: 0.16em;
  opacity: 0.7;
}

@media (max-width: 900px) {
  .foot__inner {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  .foot__brand {
    grid-column: 1 / -1;
  }
}

@media (max-width: 640px) {
  .foot {
    padding: 2rem 0 1.5rem;
  }

  .foot__inner {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 1.6rem;
  }

  .foot__brand p {
    font-size: 0.8rem;
  }

  .foot__nav a {
    min-height: 44px;
    font-size: 0.84rem;
  }

  .foot__bottom {
    margin-top: 1.5rem;
    padding-top: 1rem;
  }

  .foot__en {
    display: none;
  }
}

:global(html.light .foot__nav a:hover) {
  color: var(--nn-sky-deep);
}
</style>
