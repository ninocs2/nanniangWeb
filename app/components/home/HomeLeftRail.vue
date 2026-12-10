<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  Compass,
  House,
  LayoutList,
  Map,
  SquarePen,
  Users
} from 'lucide-vue-next'
import type { Component } from 'vue'

defineProps<{
  publishTo: string
  isLoggedIn: boolean
}>()

interface RailEntry {
  label: string
  to: string
  icon: Component
  exact?: boolean
}

const entries: RailEntry[] = [
  { label: '首页', to: '/', icon: House, exact: true },
  { label: '动态广场', to: '/dynamics', icon: LayoutList },
  { label: '兴趣圈', to: '/circles', icon: Users },
  { label: '聚集地', to: '/map', icon: Map },
  { label: '发现用户', to: '/discover', icon: Compass }
]

const route = useRoute()
const isActive = (entry: RailEntry): boolean => (
  entry.exact
    ? route.path === entry.to
    : route.path === entry.to || route.path.startsWith(`${entry.to}/`)
)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <aside
    class="rail-left"
    aria-label="社区导航"
  >
    <NuxtLink
      to="/"
      class="rail-left-brand"
      aria-label="男娘网首页"
    >
      <img
        src="/emoji_u1f365.svg"
        alt=""
        width="30"
        height="30"
      >
      <span class="rail-left-brand-copy">
        <strong>男娘网</strong>
        <small>男娘 · 伪娘 · 跨性别</small>
      </span>
    </NuxtLink>

    <nav
      class="rail-left-nav"
      aria-label="全站导航"
    >
      <NuxtLink
        v-for="entry in entries"
        :key="entry.to"
        :to="entry.to"
        class="rail-left-nav-item"
        :class="{ 'is-active': isActive(entry) }"
        :aria-current="isActive(entry) ? 'page' : undefined"
      >
        <component
          :is="entry.icon"
          :size="17"
          aria-hidden="true"
        />
        <span>{{ entry.label }}</span>
      </NuxtLink>
    </nav>

    <NuxtLink
      :to="publishTo"
      class="rail-left-publish"
    >
      <SquarePen
        :size="16"
        aria-hidden="true"
      />
      {{ isLoggedIn ? '发布动态' : '登录后发布' }}
    </NuxtLink>

    <p class="rail-left-note">
      <span
        class="rail-left-note-dot"
        aria-hidden="true"
      />
      郊狼连接、地图打卡开发中
    </p>
    <p class="rail-left-note rail-left-note--quiet">
      公开动态按发布时间排序，全站可见。
    </p>
  </aside>
</template>

<style scoped>
.rail-left {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: 0.5rem;
}

.rail-left-brand {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.55rem;
  color: inherit;
  text-decoration: none;
}

.rail-left-brand img {
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  object-fit: contain;
}

.rail-left-brand-copy {
  display: grid;
  min-width: 0;
  gap: 0.1rem;
}

.rail-left-brand-copy strong {
  color: var(--nn-text);
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.rail-left-brand-copy small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.66rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-left-nav {
  display: grid;
  gap: 0.15rem;
  margin-top: 0.6rem;
}

.rail-left-nav-item {
  display: flex;
  min-height: 40px;
  align-items: center;
  gap: 0.6rem;
  padding: 0 0.65rem;
  color: var(--nn-text-muted);
  font-size: 0.86rem;
  font-weight: 550;
  text-decoration: none;
  border-radius: 10px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.rail-left-nav-item:hover {
  color: var(--nn-text);
  background: var(--nn-fill);
}

.rail-left-nav-item.is-active {
  color: var(--nn-text);
  font-weight: 650;
  background: var(--nn-fill);
}

.rail-left-nav-item.is-active :deep(svg) {
  color: var(--nn-sky);
}

.rail-left-publish {
  display: flex;
  min-height: 42px;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  margin-top: 0.55rem;
  color: var(--nn-ink);
  font-size: 0.84rem;
  font-weight: 700;
  text-decoration: none;
  background: var(--nn-brand);
  border-radius: 999px;
  transition:
    filter 0.16s ease,
    transform 0.16s ease;
}

.rail-left-publish:hover {
  filter: brightness(1.05);
  transform: translateY(-1px);
}

.rail-left-note {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0.7rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.7rem;
  line-height: 1.5;
}

.rail-left-note--quiet {
  display: block;
  margin-top: 0.15rem;
  color: color-mix(in srgb, var(--nn-text-muted) 78%, transparent);
}

.rail-left-note-dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  background: var(--nn-pink);
  border-radius: 50%;
}

@media (prefers-reduced-motion: reduce) {
  .rail-left-nav-item,
  .rail-left-publish {
    transition: none;
  }
}
</style>
