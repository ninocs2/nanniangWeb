<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type {
  DynamicCommentSummary,
  DynamicItem
} from '@/api/dynamics'
import DynamicFeedRow from '@/components/dynamics/DynamicFeedRow.vue'
import DynamicFeedSkeleton from '@/components/dynamics/DynamicFeedSkeleton.vue'

withDefaults(defineProps<{
  items: DynamicItem[]
  loading?: boolean
  defaultAvatar: string
  summaryFor: (dynamicId: number) => DynamicCommentSummary | undefined
  commentsPending?: boolean
  formatTime: (value: string) => string
  locationText: (item: DynamicItem) => string
}>(), {
  loading: false,
  commentsPending: false
})

const skeletonCount = 4
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="dynamic-list"
    :aria-busy="loading || undefined"
    :aria-label="loading ? '正在加载用户动态' : '用户动态列表'"
  >
    <span
      v-if="loading"
      class="feed-sr-only"
      role="status"
    >正在加载用户动态…</span>

    <template v-if="loading">
      <DynamicFeedSkeleton
        v-for="index in skeletonCount"
        :key="`skeleton-${index}`"
        variant="list"
        :index="index"
      />
    </template>

    <DynamicFeedRow
      v-for="item in items"
      v-else
      :key="item.id"
      :item="item"
      :default-avatar="defaultAvatar"
      :time-label="formatTime(item.createdAt)"
      :location="locationText(item)"
      :summary="summaryFor(item.id)"
      :comments-pending="commentsPending"
    />
  </section>
</template>

<style scoped>
.dynamic-list {
  display: grid;
  gap: 0.8rem;
  margin-top: 1.15rem;
}

/*
 * 列表行（真实行与骨架行）的容器布局由列表统一负责。
 * 行内部由各自的组件渲染，所以这里用 :deep 让同一套栅格同时作用于两者。
 */
.dynamic-list :deep(.dynamic-row) {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  grid-template-areas:
    "avatar main"
    ". comments";
  align-items: start;
  gap: 0.85rem 0.75rem;
  padding: 0.95rem 1rem;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: 0 10px 26px rgb(2 6 18 / 14%);
  animation: dynamic-row-in 0.36s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  transition:
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.24s ease;
}

.dynamic-list :deep(.dynamic-row) > .row-avatar {
  grid-area: avatar;
}

.dynamic-list :deep(.dynamic-row) > .row-main {
  grid-area: main;
}

.dynamic-list :deep(.dynamic-row) > .row-comments {
  grid-area: comments;
  padding-top: 0.8rem;
  margin-top: 0.1rem;
  border-top: 1px solid var(--nn-line);
}

@media (hover: hover) and (pointer: fine) {
  .dynamic-list :deep(.dynamic-row):hover {
    background: var(--nn-card-hover);
    border-color: var(--nn-line-sky);
    box-shadow: 0 16px 34px rgb(2 6 18 / 24%);
    transform: translateY(-2px);
  }

  .dynamic-list :deep(.dynamic-row--skeleton):hover {
    background: var(--nn-card);
    border-color: var(--nn-line);
    box-shadow: 0 10px 26px rgb(2 6 18 / 14%);
    transform: none;
  }
}

.dynamic-list :deep(.dynamic-row):focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 3px;
}

.dynamic-list :deep(.dynamic-row--skeleton) {
  cursor: default;
}

/* 三栏阅读布局：左头像、中正文、右评论；容器足够宽时才展开评论侧栏。 */
@container dynamics-feed (min-width: 840px) {
  .dynamic-list :deep(.dynamic-row) {
    grid-template-columns: 52px minmax(0, 1fr) 250px;
    grid-template-areas: "avatar main comments";
    gap: 1.1rem;
    padding: 1.1rem 1.2rem;
  }

  .dynamic-list :deep(.dynamic-row) > .row-comments {
    align-self: stretch;
    padding: 0 0 0 1rem;
    margin-top: 0;
    border-top: 0;
    border-left: 1px solid var(--nn-line);
  }
}

@media (max-width: 720px) {
  .dynamic-list :deep(.dynamic-row) {
    padding: 0.9rem;
    gap: 0.7rem;
  }
}

.feed-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

@keyframes dynamic-row-in {
  from {
    opacity: 0;
    transform: translate3d(0, 8px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

:global(html.light) .dynamic-list :deep(.dynamic-row) {
  box-shadow: 0 8px 22px rgb(20 24 36 / 8%);
}

@media (hover: hover) and (pointer: fine) {
  :global(html.light) .dynamic-list :deep(.dynamic-row):hover {
    box-shadow: 0 14px 30px rgb(20 24 36 / 13%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .dynamic-list :deep(.dynamic-row) {
    animation: none;
    transition: none;
  }

  .dynamic-list :deep(.dynamic-row):hover {
    transform: none;
  }
}
</style>
