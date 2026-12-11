<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  fetchPeopleCategories,
  unwrapPeopleData,
  type PeopleCategory
} from '@/api/people'
import { useSystemConfig } from '@/api/system'
import {
  buildPeopleHomeJsonLd,
  buildPeopleHomeSeo,
  normalizeSiteBase,
  pickDefaultShareImage
} from '@/utils/people-seo'

definePageMeta({
  title: '人物志'
})

const { $api } = useNuxtApp()
const { data: systemConfig } = await useSystemConfig()

const {
  data: categories,
  status,
  error,
  refresh
} = await useAsyncData(
  'people-categories',
  () => fetchPeopleCategories($api)
    .then(response => unwrapPeopleData<PeopleCategory[]>(response, '分类加载失败')),
  { default: () => [] as PeopleCategory[] }
)

const loading = computed(() => status.value === 'pending' && !categories.value.length)
const totalPeople = computed(() => (
  categories.value.reduce((sum, category) => sum + (category.personCount || 0), 0)
))
const totalEvents = computed(() => (
  categories.value.reduce((sum, category) => sum + (category.eventCount || 0), 0)
))
const totalTags = computed(() => {
  const slugs = new Set<string>()
  for (const category of categories.value) {
    for (const tag of category.tags) slugs.add(tag.slug)
  }
  return slugs.size
})

const stats = computed(() => [
  { label: '分类', value: categories.value.length },
  { label: '收录人物', value: totalPeople.value },
  { label: '档案记录', value: totalEvents.value },
  { label: '标签', value: totalTags.value }
])

function formatCount(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return new Intl.NumberFormat('zh-CN').format(value)
}

const runtimeConfig = useRuntimeConfig()
const requestUrl = useRequestURL()
const seoBaseUrl = normalizeSiteBase(runtimeConfig.public.siteUrl)
  || normalizeSiteBase(requestUrl.origin)
const shareFallback = pickDefaultShareImage(systemConfig.value)

const homeSeo = computed(() => {
  const payload = buildPeopleHomeSeo(categories.value, {
    baseUrl: seoBaseUrl,
    fallbackImage: shareFallback
  })
  return {
    path: '/people',
    payload,
    ogType: 'website' as const,
    jsonLd: buildPeopleHomeJsonLd(categories.value, seoBaseUrl, payload)
  }
})

usePeopleSeo(() => homeSeo.value)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <PeopleShell>
    <header
      class="people-home-head"
      data-reveal
    >
      <p class="people-kicker">
        PEOPLE ARCHIVE
      </p>
      <h1 class="people-page-title">
        人物志
      </h1>
      <span
        class="people-home-rule"
        aria-hidden="true"
      />
      <p class="people-lede">
        把人物当成档案来做。分类是一条线索，条目是时间线，
        每条记录尽量带上出处，并把「已证实事实」「公开评论」「未经证实」分开写。
      </p>

      <dl class="people-home-stats">
        <div
          v-for="item in stats"
          :key="item.label"
        >
          <dt>{{ item.label }}</dt>
          <dd>{{ formatCount(item.value) }}</dd>
        </div>
      </dl>
    </header>

    <section class="people-section">
      <div
        class="people-section-head"
        data-reveal
      >
        <h2>分类索引</h2>
        <span class="people-section-aside">
          <template v-if="loading">正在读取分类…</template>
          <template v-else>共 {{ formatCount(categories.length) }} 个分类，点击进入查看收录人物</template>
        </span>
      </div>

      <div
        v-if="loading"
        class="people-home-grid"
        aria-label="正在加载分类"
      >
        <div
          v-for="index in 5"
          :key="index"
          class="people-home-skeleton"
        >
          <span class="nn-skeleton people-home-skeleton-cover" />
          <div class="people-home-skeleton-body">
            <span class="nn-skeleton people-home-skeleton-line" />
            <span class="nn-skeleton people-home-skeleton-line is-short" />
          </div>
        </div>
      </div>

      <PeopleEmpty
        v-else-if="error"
        variant="error"
        title="分类索引没能打开"
        description="后端接口暂时没有响应，稍后可以再试一次。"
        action-label="重新加载"
        @action="refresh()"
      />

      <PeopleEmpty
        v-else-if="!categories.length"
        title="还没有可展示的分类"
        description="等第一批档案整理完成，这里会出现分类索引。"
      />

      <div
        v-else
        class="people-home-grid"
      >
        <PeopleCategoryCard
          v-for="(category, index) in categories"
          :key="category.id"
          :category="category"
          data-reveal
          :style="{ '--reveal-delay': `${Math.min(index, 8) * 60}ms` }"
        />
      </div>
    </section>

    <footer
      class="people-home-foot"
      data-reveal
    >
      <p class="people-note">
        档案中的争议内容按三级标注可信度：<strong>已证实事实</strong>需有可核查来源，
        <strong>公开评论</strong>只代表公开发表的说法，<strong>未经证实</strong>的信息仅作待查线索保留，不作为事实呈现。
      </p>
    </footer>
  </PeopleShell>
</template>

<style scoped>
.people-home-head {
  display: flex;
  flex-direction: column;
  gap: var(--people-space-3);
  padding-bottom: var(--people-space-5);
  border-bottom: 1px solid var(--people-line);
}

.people-home-head .people-page-title {
  margin-top: var(--people-space-1);
}

.people-home-rule {
  width: 56px;
  height: 3px;
  border-radius: 2px;
  background: var(--people-accent);
}

.people-home-stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--people-space-2) var(--people-space-5);
  margin: var(--people-space-2) 0 0;
}

.people-home-stats > div {
  display: flex;
  align-items: baseline;
  gap: 0.35rem;
}

.people-home-stats dt {
  color: var(--people-text-3);
  font-size: 0.72rem;
  letter-spacing: 0.02em;
}

.people-home-stats dd {
  margin: 0;
  color: var(--people-text);
  font-size: 0.95rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.people-home-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--people-space-4);
}

.people-home-skeleton {
  overflow: hidden;
  background: var(--people-card);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-md);
}

.people-home-skeleton-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 0;
}

.people-home-skeleton-body {
  display: grid;
  gap: var(--people-space-2);
  padding: var(--people-space-4);
}

.people-home-skeleton-line {
  width: 58%;
  height: 12px;
}

.people-home-skeleton-line.is-short {
  width: 34%;
}

.people-home-foot {
  padding-top: var(--people-space-5);
  margin-top: var(--people-space-7);
  border-top: 1px solid var(--people-line);
}

.people-home-foot .people-note {
  max-width: 78ch;
}

.people-home-foot strong {
  color: var(--people-text-2);
  font-weight: 650;
}

@media (max-width: 900px) {
  .people-home-grid {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  }
}

@media (max-width: 560px) {
  .people-home-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .people-home-stats {
    gap: var(--people-space-2) var(--people-space-4);
  }
}
</style>
