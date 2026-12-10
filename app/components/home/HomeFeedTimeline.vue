<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CloudOff,
  MessagesSquare,
  RefreshCw,
  SquarePen
} from 'lucide-vue-next'
import type { DynamicItem } from '@/api/dynamics'
import HomeFeedPost from '@/components/home/HomeFeedPost.vue'
import type { HomeFeedStatus } from '@/types/home'

const props = withDefaults(defineProps<{
  items: DynamicItem[]
  status: HomeFeedStatus
  defaultAvatar: string
  publishTo: string
  errorMessage?: string
  initialCount?: number
  batchSize?: number
}>(), {
  errorMessage: '',
  initialCount: 10,
  batchSize: 10
})

const emit = defineEmits<{
  retry: []
}>()

const visibleCount = ref(Math.max(1, props.initialCount))
const now = ref(Date.now())
let clockTimer: ReturnType<typeof setInterval> | undefined

const visibleItems = computed(() => props.items.slice(0, visibleCount.value))
const remaining = computed(() => Math.max(0, props.items.length - visibleItems.value.length))
const hasMore = computed(() => remaining.value > 0)

const refreshClock = () => {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  now.value = Date.now()
}

const showMore = () => {
  visibleCount.value = Math.min(
    props.items.length,
    visibleCount.value + Math.max(1, props.batchSize)
  )
}

onMounted(() => {
  clockTimer = setInterval(refreshClock, 60_000)
  document.addEventListener('visibilitychange', refreshClock)
  window.addEventListener('focus', refreshClock)
})
onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer)
  clockTimer = undefined
  document.removeEventListener('visibilitychange', refreshClock)
  window.removeEventListener('focus', refreshClock)
})

/* 重新拉取后回到第一批，避免旧的分批位置影响新数据。 */
watch(() => props.items, () => {
  visibleCount.value = Math.max(1, props.initialCount)
  now.value = Date.now()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="home-timeline">
    <div
      v-if="status === 'loading'"
      class="home-timeline-skeleton"
      role="status"
      aria-live="polite"
      aria-label="正在加载最新动态"
    >
      <span class="sr-only">正在加载最新动态…</span>
      <article
        v-for="index in 4"
        :key="index"
        class="home-post-skeleton"
        aria-hidden="true"
      >
        <span class="nn-skeleton home-post-skeleton-avatar" />
        <div class="home-post-skeleton-main">
          <span class="nn-skeleton home-post-skeleton-name" />
          <span class="nn-skeleton home-post-skeleton-handle" />
          <span class="nn-skeleton home-post-skeleton-line" />
          <span class="nn-skeleton home-post-skeleton-line home-post-skeleton-line--short" />
          <span class="nn-skeleton home-post-skeleton-media" />
        </div>
      </article>
    </div>

    <div
      v-else-if="status === 'error'"
      class="home-timeline-state"
      role="alert"
    >
      <CloudOff
        :size="26"
        aria-hidden="true"
      />
      <p class="home-timeline-state-title">
        {{ errorMessage || '动态加载失败，请稍后重试' }}
      </p>
      <p class="home-timeline-state-note">
        公开动态接口暂时没有返回内容，可以重新试一次。
      </p>
      <div class="home-timeline-actions">
        <button
          type="button"
          class="home-timeline-primary"
          @click="emit('retry')"
        >
          <RefreshCw
            :size="15"
            aria-hidden="true"
          />
          重新加载
        </button>
        <NuxtLink
          to="/dynamics"
          class="home-timeline-secondary"
        >
          去动态广场
        </NuxtLink>
      </div>
    </div>

    <div
      v-else-if="!items.length"
      class="home-timeline-state"
    >
      <MessagesSquare
        :size="26"
        aria-hidden="true"
      />
      <p class="home-timeline-state-title">
        还没有公开动态
      </p>
      <p class="home-timeline-state-note">
        成为第一个在这里留下痕迹的人。
      </p>
      <div class="home-timeline-actions">
        <NuxtLink
          :to="publishTo"
          class="home-timeline-primary"
        >
          <SquarePen
            :size="15"
            aria-hidden="true"
          />
          发第一条动态
        </NuxtLink>
        <NuxtLink
          to="/circles"
          class="home-timeline-secondary"
        >
          看看兴趣圈
        </NuxtLink>
      </div>
    </div>

    <template v-else>
      <div class="home-timeline-posts">
        <HomeFeedPost
          v-for="(item, index) in visibleItems"
          :key="item.id"
          :item="item"
          :now="now"
          :default-avatar="defaultAvatar"
          :priority="index === 0"
        />
      </div>

      <div class="home-timeline-foot">
        <button
          v-if="hasMore"
          type="button"
          class="home-timeline-load"
          @click="showMore"
        >
          <span>加载更早的动态</span>
          <small>还有 {{ remaining }} 条</small>
        </button>
        <p
          v-else
          class="home-timeline-end"
        >
          <span>已经看到这次获取的全部 {{ items.length }} 条动态</span>
          <NuxtLink to="/dynamics">
            去动态广场
          </NuxtLink>
        </p>
        <span
          class="sr-only"
          aria-live="polite"
        >已显示 {{ visibleItems.length }} 条动态</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.home-timeline {
  min-width: 0;
}

.home-post-skeleton {
  display: flex;
  gap: 0.7rem;
  padding: 1.05rem 1.1rem 1rem;
}

.home-post-skeleton + .home-post-skeleton {
  border-top: 1px solid var(--nn-line);
}

.home-post-skeleton-avatar {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.home-post-skeleton-main {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  align-content: start;
  gap: 0.5rem;
}

.home-post-skeleton-name {
  width: 7rem;
  max-width: 50%;
  height: 0.78rem;
}

.home-post-skeleton-handle {
  width: 5rem;
  height: 0.62rem;
}

.home-post-skeleton-line {
  width: 100%;
  height: 0.72rem;
  margin-top: 0.25rem;
}

.home-post-skeleton-line--short {
  width: 62%;
  margin-top: 0;
}

.home-post-skeleton-media {
  width: 100%;
  aspect-ratio: 16 / 9;
  margin-top: 0.35rem;
  border-radius: 14px;
}

.home-timeline-state {
  display: grid;
  min-height: 300px;
  align-content: center;
  justify-items: center;
  gap: 0.5rem;
  padding: 2.25rem 1.25rem;
  color: var(--nn-text-muted);
  text-align: center;
}

.home-timeline-state :deep(svg) {
  color: var(--nn-sky);
}

.home-timeline-state-title {
  margin: 0.35rem 0 0;
  color: var(--nn-text);
  font-size: 0.98rem;
  font-weight: 650;
}

.home-timeline-state-note {
  max-width: 22rem;
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.6;
}

.home-timeline-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  margin-top: 0.6rem;
}

.home-timeline-primary,
.home-timeline-secondary {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.95rem;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
  border-radius: 999px;
}

.home-timeline-primary {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 1px solid transparent;
}

.home-timeline-primary:hover {
  filter: brightness(1.05);
}

.home-timeline-secondary {
  color: var(--nn-text-soft);
  background: transparent;
  border: 1px solid var(--nn-line);
}

.home-timeline-secondary:hover {
  color: var(--nn-text);
  background: var(--nn-fill-hover);
}

.home-timeline-foot {
  border-top: 1px solid var(--nn-line);
}

.home-timeline-load {
  display: flex;
  width: 100%;
  min-height: 48px;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0 1rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  cursor: pointer;
  background: transparent;
  border: 0;
  transition: background-color 0.16s ease;
}

.home-timeline-load small {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  font-weight: 500;
}

.home-timeline-load:hover {
  background: var(--nn-fill);
}

.home-timeline-end {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.35rem 0.6rem;
  margin: 0;
  padding: 0.85rem 1rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  text-align: center;
}

.home-timeline-end a {
  color: var(--nn-sky);
  font-weight: 650;
  text-decoration: none;
}

.home-timeline-end a:hover {
  text-decoration: underline;
}

@media (max-width: 720px) {
  .home-post-skeleton {
    gap: 0.6rem;
    padding: 0.95rem 0.9rem 0.9rem;
  }

  .home-post-skeleton-avatar {
    width: 40px;
    height: 40px;
  }

  .home-timeline-state {
    min-height: 260px;
    padding: 1.8rem 1rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-timeline-load {
    transition: none;
  }
}
</style>
