<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { DynamicItem } from '@/api/dynamics'
import DynamicFeedCard from '@/components/dynamics/DynamicFeedCard.vue'
import DynamicFeedSkeleton from '@/components/dynamics/DynamicFeedSkeleton.vue'

withDefaults(defineProps<{
  items: DynamicItem[]
  loading?: boolean
  defaultAvatar: string
  setContainer: (element: Element | ComponentPublicInstance | null) => void
  formatTime: (value: string) => string
  locationText: (item: DynamicItem) => string
}>(), {
  loading: false
})

const skeletonCount = 8
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    :ref="setContainer"
    class="dynamic-grid"
    :aria-busy="loading || undefined"
    :aria-label="loading ? '正在加载用户动态' : '用户动态网格'"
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

@media (prefers-reduced-motion: reduce) {
  .dynamic-grid.masonry-ready > .dynamic-card {
    transition: none;
  }
}
</style>
