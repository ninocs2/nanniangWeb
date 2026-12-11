<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
/**
 * 动态信息流的两种视图：网格（瀑布流）与列表。
 *
 * 两个视图原先分别是 DynamicFeedGrid / DynamicFeedList：模板骨架、骨架屏数量、
 * 无障碍文案与根类名不同，选择器互不重叠（除同一份 .feed-sr-only），
 * 合并成一个带 variant 的组件即可，DOM 结构与 CSS 声明逐字保持不变。
 */
import type { ComponentPublicInstance } from 'vue'
import type {
  DynamicCommentSummary,
  DynamicItem
} from '@/api/dynamics'
import DynamicFeedCard from '@/components/dynamics/DynamicFeedCard.vue'
import DynamicFeedRow from '@/components/dynamics/DynamicFeedRow.vue'
import DynamicFeedSkeleton from '@/components/dynamics/DynamicFeedSkeleton.vue'

const props = withDefaults(defineProps<{
  variant: 'grid' | 'list'
  items: DynamicItem[]
  loading?: boolean
  defaultAvatar: string
  setContainer: (element: Element | ComponentPublicInstance | null) => void
  summaryFor: (dynamicId: number) => DynamicCommentSummary | undefined
  commentsPending?: boolean
  formatTime: (value: string) => string
  locationText: (item: DynamicItem) => string
}>(), {
  loading: false,
  commentsPending: false
})

const { t } = useI18n()

// 网格 8 个骨架、列表 4 个骨架，与合并前各自的数量一致。
const skeletonCount = computed(() => (props.variant === 'grid' ? 8 : 4))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    v-if="variant === 'grid'"
    :ref="setContainer"
    class="dynamic-grid"
    :aria-busy="loading || undefined"
    :aria-label="loading ? t('dynamics.feed.loadingAria') : t('dynamics.feed.gridAria')"
  >
    <span
      v-if="loading"
      class="feed-sr-only"
      role="status"
    >{{ t('dynamics.feed.loadingStatus') }}</span>

    <template v-if="loading">
      <DynamicFeedSkeleton
        v-for="index in skeletonCount"
        :key="`skeleton-${index}`"
        variant="grid"
        :index="index"
      />
    </template>

    <DynamicFeedCard
      v-for="(item, index) in items"
      v-else
      :key="item.id"
      :item="item"
      :default-avatar="defaultAvatar"
      :time-label="formatTime(item.createdAt)"
      :location="locationText(item)"
      :order="index"
    />
  </section>

  <section
    v-else
    class="dynamic-list"
    :aria-busy="loading || undefined"
    :aria-label="loading ? t('dynamics.feed.loadingAria') : t('dynamics.feed.listAria')"
  >
    <span
      v-if="loading"
      class="feed-sr-only"
      role="status"
    >{{ t('dynamics.feed.loadingStatus') }}</span>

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
.dynamic-grid {
  --masonry-columns: 1;
  --masonry-gap: 12px;
  column-count: var(--masonry-columns);
  column-gap: var(--masonry-gap);
  margin-top: 1.15rem;
}

/* 容器宽度由 .dynamics-feed 提供，和 JS 的列数策略保持一致。 */
@container dynamics-feed (min-width: 528px) {
  .dynamic-grid {
    --masonry-columns: 2;
  }
}

@container dynamics-feed (min-width: 560px) {
  .dynamic-grid {
    --masonry-gap: 16px;
  }
}

@container dynamics-feed (min-width: 816px) {
  .dynamic-grid {
    --masonry-columns: 3;
  }
}

@container dynamics-feed (min-width: 900px) {
  .dynamic-grid {
    --masonry-gap: 18px;
  }
}

@container dynamics-feed (min-width: 1135px) {
  .dynamic-grid {
    --masonry-columns: 4;
  }
}

@container dynamics-feed (min-width: 1513px) {
  .dynamic-grid {
    --masonry-columns: 5;
  }
}

/* JS 生效前的 CSS 多列降级：只在这一阶段承担布局。 */
.dynamic-grid:not(.masonry-ready):not(.masonry-measuring) > .dynamic-card {
  margin-bottom: var(--masonry-gap);
  -webkit-column-break-inside: avoid;
  break-inside: avoid;
}

/* JS 瀑布流阶段：容器改成绝对定位卡片，CSS 多列彻底让位。 */
.dynamic-grid.masonry-measuring,
.dynamic-grid.masonry-ready {
  position: relative;
  column-count: auto;
}

.dynamic-grid.masonry-measuring > .dynamic-card,
.dynamic-grid.masonry-ready > .dynamic-card {
  position: absolute;
  top: 0;
  left: 0;
  margin: 0;
  box-sizing: border-box;
}

.dynamic-grid.masonry-measuring > .dynamic-card {
  visibility: hidden;
}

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

  .dynamic-grid.masonry-ready > .dynamic-card {
    transition: none;
  }
}
</style>
