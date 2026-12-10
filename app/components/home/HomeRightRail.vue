<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ChevronRight,
  Compass,
  LayoutList,
  SquarePen,
  Users
} from 'lucide-vue-next'
import type { Component } from 'vue'
import type { UserMapHeatmap } from '@/api/users'
import HomeActiveAuthors from '@/components/home/HomeActiveAuthors.vue'
import HomeMapTeaser from '@/components/home/HomeMapTeaser.vue'
import type {
  HomeFeedAuthor,
  HomeHeatmapStatus
} from '@/types/home'

defineProps<{
  heatmap: UserMapHeatmap | null
  heatmapStatus: HomeHeatmapStatus
  authors: HomeFeedAuthor[]
  authorsLoading: boolean
  defaultAvatar: string
  publishTo: string
  isLoggedIn: boolean
}>()

interface CommunityLink {
  label: string
  to: string
  description: string
  icon: Component
}

const communityLinks: CommunityLink[] = [
  {
    label: '兴趣圈',
    to: '/circles',
    description: '找到同好，聊同一个话题',
    icon: Users
  },
  {
    label: '发现用户',
    to: '/discover',
    description: '按地区认识附近的人',
    icon: Compass
  },
  {
    label: '动态广场',
    to: '/dynamics',
    description: '列表和网格两种浏览方式',
    icon: LayoutList
  }
]
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <aside
    class="rail-right"
    aria-label="社区发现与快捷入口"
  >
    <div class="rail-panel">
      <HomeMapTeaser
        class="rail-panel-section"
        :heatmap="heatmap"
        :status="heatmapStatus"
      />

      <section class="rail-panel-section rail-publish">
        <NuxtLink
          :to="publishTo"
          class="rail-publish-link"
        >
          <span class="rail-publish-icon">
            <SquarePen
              :size="17"
              aria-hidden="true"
            />
          </span>
          <span class="rail-publish-copy">
            <strong>{{ isLoggedIn ? '发一条动态' : '登录后发动态' }}</strong>
            <small>一张照片、一句话，就算开始了。</small>
          </span>
          <ChevronRight
            :size="15"
            aria-hidden="true"
          />
        </NuxtLink>
      </section>

      <section class="rail-panel-section rail-community">
        <h2 class="rail-title">
          社区入口
        </h2>
        <nav
          class="rail-community-links"
          aria-label="社区功能入口"
        >
          <NuxtLink
            v-for="link in communityLinks"
            :key="link.to"
            :to="link.to"
            class="rail-community-link"
          >
            <span class="rail-community-icon">
              <component
                :is="link.icon"
                :size="16"
                aria-hidden="true"
              />
            </span>
            <span class="rail-community-copy">
              <strong>{{ link.label }}</strong>
              <small>{{ link.description }}</small>
            </span>
            <ChevronRight
              :size="14"
              aria-hidden="true"
            />
          </NuxtLink>
        </nav>
      </section>

      <HomeActiveAuthors
        class="rail-panel-section"
        :authors="authors"
        :default-avatar="defaultAvatar"
        :loading="authorsLoading"
      />
    </div>
  </aside>
</template>

<style scoped>
.rail-right {
  min-width: 0;
}

.rail-panel {
  overflow: hidden;
  background: var(--nn-raised);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
}

.rail-panel > .rail-panel-section + .rail-panel-section {
  border-top: 1px solid var(--nn-line);
}

.rail-panel-section {
  min-width: 0;
}

.rail-publish {
  padding: 0.75rem 0.85rem;
}

.rail-publish-link {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.6rem;
  color: inherit;
  text-decoration: none;
  border-radius: 12px;
  transition: background-color 0.16s ease;
}

.rail-publish-link:hover {
  background: var(--nn-fill);
}

.rail-publish-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border: 1px solid rgb(91 206 250 / 22%);
  border-radius: 10px;
  place-items: center;
}

.rail-publish-copy {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 0.08rem;
}

.rail-publish-copy strong,
.rail-publish-copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-publish-copy strong {
  color: var(--nn-text);
  font-size: 0.83rem;
  font-weight: 650;
}

.rail-publish-copy small {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.rail-publish-link :deep(svg) {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
}

.rail-community {
  padding: 1rem 1.05rem;
}

.rail-title {
  margin: 0 0 0.55rem;
  color: var(--nn-text);
  font-size: 0.86rem;
  font-weight: 680;
}

.rail-community-links {
  display: grid;
  gap: 0.1rem;
}

.rail-community-link {
  display: flex;
  min-width: 0;
  min-height: 46px;
  align-items: center;
  gap: 0.55rem;
  padding: 0.3rem 0.35rem;
  color: inherit;
  text-decoration: none;
  border-radius: 9px;
  transition: background-color 0.16s ease;
}

.rail-community-link:hover {
  background: var(--nn-fill);
}

.rail-community-icon {
  display: grid;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  color: var(--nn-pink);
  background: rgb(245 169 184 / 10%);
  border-radius: 9px;
  place-items: center;
}

.rail-community-copy {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 0.06rem;
}

.rail-community-copy strong,
.rail-community-copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-community-copy strong {
  color: var(--nn-text);
  font-size: 0.8rem;
  font-weight: 600;
}

.rail-community-copy small {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.rail-community-link :deep(svg) {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
}

@media (max-width: 900px) {
  .rail-panel {
    border-radius: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rail-publish-link,
  .rail-community-link {
    transition: none;
  }
}
</style>
