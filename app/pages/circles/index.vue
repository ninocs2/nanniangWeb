<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
import {
  fetchInterestCircles,
  type InterestCircle
} from '@/api/interestCircles'
import InterestCircleCard from '@/components/circles/InterestCircleCard.vue'

const { t } = useI18n()
const { localeTag } = useLocaleIntl()

definePageMeta({
  titleKey: 'circles.pageTitle'
})

/** 「全部」筛选项的内部值，不参与任何分类比较。 */
const ALL_FILTER = '__all__'
/** 后端没有分类、也匹配不到 slug 映射时的兜底分类值。 */
const OTHER_CATEGORY = '__other__'

/**
 * 分类值 → i18n 键。
 * 键名（左侧）是后端返回的分类原文，属于业务数据，不参与翻译；
 * 只有展示用的标签走 i18n，未收录的分类直接显示后端原文。
 */
const CATEGORY_LABEL_KEYS: Record<string, string> = {
  变娃: 'circles.index.categories.dressUp',
  夜聊: 'circles.index.categories.nightChat',
  出片: 'circles.index.categories.photoShoot',
  开黑: 'circles.index.categories.squad',
  听歌: 'circles.index.categories.music'
}

/** 种子分类的排序优先级（这些值同样是后端分类原文）。 */
const PREFERRED_FILTERS = ['变娃', '夜聊', '出片', '开黑', '听歌']
const FILTER_BY_SLUG: Record<string, string> = {
  kigurumi: '变娃',
  makeup: '变娃',
  vrchat: '夜聊',
  cosplay: '出片',
  photography: '出片',
  gaming: '开黑',
  music: '听歌'
}
const ROOM_CLASS_BY_SLUG: Record<string, string> = {
  kigurumi: 'room-card--feature',
  vrchat: 'room-card--feature-small',
  cosplay: 'room-card--medium',
  photography: 'room-card--medium-wide',
  makeup: 'room-card--small',
  gaming: 'room-card--half',
  music: 'room-card--half'
}

const { $api } = useNuxtApp()
const {
  data: circles,
  status,
  error,
  refresh
} = await useAsyncData(
  'interest-circles',
  () => fetchInterestCircles($api),
  { default: () => [] as InterestCircle[] }
)

const categoryOf = (circle: InterestCircle) => (
  circle.category?.trim() || FILTER_BY_SLUG[circle.slug] || OTHER_CATEGORY
)
const filters = computed(() => {
  const categories = new Set(circles.value.map(categoryOf))
  return [
    ALL_FILTER,
    ...PREFERRED_FILTERS.filter(category => categories.has(category)),
    ...Array.from(categories).filter(category => (
      !PREFERRED_FILTERS.includes(category)
    )).sort((left, right) => {
      // 兜底分类固定排在最后，其余按当前语言排序。
      if (left === OTHER_CATEGORY) return 1
      if (right === OTHER_CATEGORY) return -1
      return left.localeCompare(right, localeTag.value)
    })
  ]
})
/** 筛选标签：内部值不变，只把展示文案换成 i18n 键。 */
const filterLabel = (value: string) => {
  if (value === ALL_FILTER) return t('circles.index.filterAll')
  if (value === OTHER_CATEGORY) return t('circles.index.categories.other')
  const key = CATEGORY_LABEL_KEYS[value]
  return key ? t(key) : value
}
const activeFilter = ref(ALL_FILTER)
const loading = computed(() => (
  (status.value === 'idle' || status.value === 'pending') && !circles.value.length
))
const visibleCircles = computed(() => (
  activeFilter.value === ALL_FILTER
    ? circles.value
    : circles.value.filter(circle => categoryOf(circle) === activeFilter.value)
))

const roomClass = (circle: InterestCircle) => (
  ROOM_CLASS_BY_SLUG[circle.slug] || 'room-card--half'
)

watch(filters, (options) => {
  if (!options.includes(activeFilter.value)) activeFilter.value = ALL_FILTER
})

useSeoMeta({
  description: () => t('circles.index.seoDescription')
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="circles-night">
    <div class="circles-inner">
      <header class="room-header">
        <p>{{ t('circles.index.kicker') }}</p>
        <h1>{{ t('circles.index.title') }}</h1>
      </header>

      <nav
        class="room-filters"
        :aria-label="t('circles.index.filterNavLabel')"
      >
        <button
          v-for="filter in filters"
          :key="filter"
          type="button"
          class="room-filter"
          :class="{ active: activeFilter === filter }"
          :aria-pressed="activeFilter === filter"
          @click="activeFilter = filter"
        >
          {{ filterLabel(filter) }}
        </button>
      </nav>

      <div
        v-if="loading"
        class="room-grid"
        :aria-label="t('circles.index.loadingLabel')"
      >
        <div class="room-skeleton-card room-skeleton-card--feature">
          <span class="nn-skeleton room-skeleton-title" />
          <span class="nn-skeleton room-skeleton-line" />
          <span class="nn-skeleton room-skeleton-line room-skeleton-line--short" />
        </div>
        <div class="room-skeleton-card room-skeleton-card--feature-small">
          <span class="nn-skeleton room-skeleton-title" />
          <span class="nn-skeleton room-skeleton-line" />
        </div>
        <div class="room-skeleton-card room-skeleton-card--medium">
          <span class="nn-skeleton room-skeleton-title" />
          <span class="nn-skeleton room-skeleton-line" />
        </div>
      </div>

      <div
        v-else-if="error"
        class="room-state"
        role="alert"
      >
        <RefreshCw :size="24" />
        <strong>{{ t('circles.index.errorTitle') }}</strong>
        <p>{{ t('circles.index.errorText') }}</p>
        <button
          type="button"
          @click="refresh()"
        >
          {{ t('circles.index.errorRetry') }}
        </button>
      </div>

      <div
        v-else-if="!visibleCircles.length"
        class="room-state"
      >
        <strong>{{ t('circles.index.emptyTitle') }}</strong>
        <p>{{ t('circles.index.emptyText') }}</p>
      </div>

      <TransitionGroup
        v-else
        name="room-switch"
        tag="div"
        class="room-grid"
        appear
      >
        <InterestCircleCard
          v-for="(circle, index) in visibleCircles"
          :key="circle.id"
          :circle="circle"
          :layout-class="roomClass(circle)"
          :priority="index < 2"
        />
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped>
.circles-night {
  min-height: 100vh;
  min-height: 100dvh;
  color: var(--nn-room-text);
  background:
    radial-gradient(circle at 72% -8%, rgb(148 103 63 / 16%), transparent 34rem),
    radial-gradient(circle at 18% 110%, rgb(92 64 46 / 12%), transparent 30rem),
    var(--nn-room-canvas);
}

.circles-inner {
  width: min(100%, 1160px);
  margin: 0 auto;
  padding: 4rem 1.5rem 5rem;
}

:global(html.light) .circles-night {
  background:
    radial-gradient(circle at 74% -8%, rgb(91 206 250 / 9%), transparent 32rem),
    radial-gradient(circle at 10% 108%, rgb(245 169 184 / 7%), transparent 28rem),
    var(--nn-room-canvas);
}

.room-header {
  display: grid;
  gap: 0.45rem;
  margin-bottom: 1.8rem;
}

.room-header p {
  margin: 0;
  color: var(--nn-room-text-dim);
  font-size: 0.74rem;
  font-weight: 650;
  letter-spacing: 0.12em;
}

.room-header h1 {
  margin: 0;
  color: var(--nn-room-text);
  font-size: clamp(2.15rem, 5vw, 3.6rem);
  font-weight: 650;
  line-height: 1.05;
  letter-spacing: -0.025em;
}

.room-filters {
  display: flex;
  gap: 0.45rem;
  padding-bottom: 1.4rem;
  overflow-x: auto;
  scrollbar-width: none;
}

.room-filters::-webkit-scrollbar {
  display: none;
}

.room-filter {
  min-height: 32px;
  flex: 0 0 auto;
  padding: 0 0.78rem;
  color: var(--nn-room-text-dim);
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.room-filter:hover {
  color: var(--nn-room-text);
  border-color: var(--nn-room-line-strong);
}

.room-filter.active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

.room-grid {
  display: grid;
  position: relative;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-flow: dense;
  gap: 0.8rem;
}

.room-switch-move {
  transition:
    transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
}

.room-switch-enter-active,
.room-switch-leave-active {
  transition:
    opacity 0.42s ease,
    transform 0.42s cubic-bezier(0.22, 1, 0.36, 1);
}

.room-switch-enter-from {
  opacity: 0;
  transform: translateY(18px) scale(0.985);
}

.room-switch-leave-to {
  opacity: 0;
  transform: scale(0.975);
}

.room-switch-leave-active {
  position: absolute;
}

.room-skeleton-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.35rem 1.4rem 1.2rem;
  background: var(--nn-room-card);
  border: 1px solid var(--nn-room-line);
  border-radius: 18px;
}

.room-skeleton-card--feature {
  min-height: 320px;
  grid-column: span 7;
}

.room-skeleton-card--feature-small {
  min-height: 320px;
  grid-column: span 5;
}

.room-skeleton-card--medium {
  min-height: 238px;
  grid-column: span 4;
}

.room-state {
  display: grid;
  min-height: 340px;
  align-content: center;
  justify-items: center;
  gap: 0.55rem;
  padding: 2rem;
  color: var(--nn-room-text-dim);
  text-align: center;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 18px;
}

.room-state strong {
  color: var(--nn-room-text);
  font-size: 1rem;
  font-weight: 600;
}

.room-state p {
  margin: 0;
  font-size: 0.82rem;
}

.room-state button {
  min-height: 34px;
  padding: 0 0.8rem;
  margin-top: 0.35rem;
  color: var(--nn-room-text);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.room-skeleton-title {
  width: 45%;
  height: 30px;
  margin-top: auto;
}

.room-skeleton-line {
  width: 72%;
  height: 12px;
}

.room-skeleton-line--short {
  width: 44%;
}

@media (max-width: 1000px) {
  .room-skeleton-card--feature,
  .room-skeleton-card--feature-small {
    min-height: 270px;
    grid-column: span 6;
  }

  .room-skeleton-card--medium {
    grid-column: span 6;
  }
}

@media (max-width: 700px) {
  .circles-inner {
    padding: 2.5rem 0.9rem 3.5rem;
  }

  .room-header {
    margin-bottom: 1.35rem;
  }

  .room-header h1 {
    font-size: 2.35rem;
  }

  .room-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 0.7rem;
  }

  .room-skeleton-card,
  .room-skeleton-card--feature,
  .room-skeleton-card--feature-small,
  .room-skeleton-card--medium {
    min-height: 190px;
    grid-column: 1;
  }

  .room-skeleton-card--feature {
    min-height: 222px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .room-switch-move,
  .room-switch-enter-active,
  .room-switch-leave-active {
    transition: none;
  }
}
</style>
