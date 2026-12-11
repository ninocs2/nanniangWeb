<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next'
import {
  fetchPeoplePersons,
  unwrapPeopleData,
  type PeopleCategory,
  type PeoplePersonCard,
  type PeopleSort
} from '@/api/people'
import {
  buildPeopleCategoryJsonLd,
  buildPeopleCategorySeo
} from '@/utils/people-seo'
import { normalizeSiteBase } from '@/utils/site-url'

/**
 * 分类页主体：分类头图 + 内容导航（排序）+ 搜索 / 标签筛选 + 人物网格 + 分页。
 *
 * 所有筛选状态都写在 URL 查询参数里（keyword / tag / sort / page），
 * 因此浏览器前进后退、直接访问链接、刷新都能还原同一份列表。
 */
const props = defineProps<{
  category: PeopleCategory
}>()

const PAGE_SIZE = 12
/** 排序选项只保留文案 key，实际文案跟随当前语言。 */
const SORT_OPTIONS: Array<{ value: PeopleSort, labelKey: string }> = [
  { value: 'recommended', labelKey: 'category.sort.recommended' },
  { value: 'newest', labelKey: 'category.sort.newest' },
  { value: 'name', labelKey: 'category.sort.name' }
]

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()
const { contentLocale } = useContentLocale()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()

const readQueryString = (key: string) => {
  const value = route.query[key]
  if (Array.isArray(value)) return String(value[0] ?? '')
  return typeof value === 'string' ? value : ''
}

const activeTag = computed(() => readQueryString('tag'))
const activeSort = computed<PeopleSort>(() => {
  const value = readQueryString('sort')
  return (SORT_OPTIONS.some(option => option.value === value) ? value : 'recommended') as PeopleSort
})
const activePage = computed(() => {
  const value = Number(readQueryString('page'))
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1
})
const activeKeyword = computed(() => readQueryString('keyword'))

/** 搜索框是本地输入状态，提交后才写回 URL。 */
const keywordText = ref(activeKeyword.value)
watch(activeKeyword, (value) => {
  if (value !== keywordText.value) keywordText.value = value
})

const currentQuery = () => ({
  keyword: activeKeyword.value || undefined,
  tag: activeTag.value || undefined,
  sort: activeSort.value !== 'recommended' ? activeSort.value : undefined,
  page: activePage.value > 1 ? String(activePage.value) : undefined
})

/** 用「当前条件 + 本次改动」重建查询串，避免残留参数与动态删键。 */
const commitQuery = (
  patch: Record<string, string | number | undefined>,
  mode: 'push' | 'replace' = 'replace'
) => {
  const merged: Record<string, string | number | undefined> = {
    ...currentQuery(),
    ...patch
  }
  const query: Record<string, string> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined || value === null || value === '') continue
    query[key] = String(value)
  }
  const navigate = mode === 'push' ? router.push : router.replace
  return navigate({ query })
}

const onSearchCommit = (value: string) => {
  commitQuery({ keyword: value || undefined, page: undefined })
}

const selectTag = (tag: string) => {
  commitQuery({ tag: tag || undefined, page: undefined })
}

const selectSort = (sort: PeopleSort) => {
  commitQuery({ sort, page: undefined })
}

const goToPage = (page: number) => {
  if (page === activePage.value) return
  commitQuery({ page: page > 1 ? page : undefined }, 'push')
}

const resetFilters = () => {
  keywordText.value = ''
  commitQuery({ keyword: undefined, tag: undefined, sort: undefined, page: undefined })
}

const listKey = computed(() => [
  props.category.slug,
  activeKeyword.value,
  activeTag.value,
  activeSort.value,
  activePage.value
].join('|'))

const {
  data: personPage,
  status,
  error,
  refresh
} = await useAsyncData(
  () => `people-persons-${listKey.value}`,
  () => fetchPeoplePersons($api, props.category.slug, {
    keyword: activeKeyword.value,
    tag: activeTag.value,
    sort: activeSort.value,
    page: activePage.value,
    size: PAGE_SIZE
  }).then(response => unwrapPeopleData(response, t('category.loadError'))),
  { watch: [() => listKey.value], default: () => null }
)

const people = computed<PeoplePersonCard[]>(() => personPage.value?.items ?? [])
const total = computed(() => personPage.value?.total ?? 0)
const totalPages = computed(() => personPage.value?.totalPages ?? 0)
const loading = computed(() => status.value === 'pending')
const refreshing = computed(() => loading.value && Boolean(personPage.value))
const initialLoading = computed(() => loading.value && !personPage.value)
const hasFilters = computed(() => Boolean(
  activeKeyword.value || activeTag.value || activeSort.value !== 'recommended'
))

const accentStyle = computed(() => (
  props.category.accentColor?.trim()
    ? { '--people-accent': props.category.accentColor.trim() }
    : undefined
))

/**
 * 分类人物列表的结构化数据。
 *
 * 只有「无筛选、无排序、第一页」时才输出 ItemList：
 * 这一页的条目与 canonical 地址一一对应，不会把搜索结果的子集写进结构化数据。
 */
const runtimeConfig = useRuntimeConfig()
const requestUrl = useRequestURL()
const seoBaseUrl = normalizeSiteBase(runtimeConfig.public.siteUrl)
  || normalizeSiteBase(requestUrl.origin)
const canonicalListing = computed(() => (
  activePage.value === 1
  && !activeKeyword.value
  && !activeTag.value
  && activeSort.value === 'recommended'
))

const categoryJsonLd = computed(() => {
  if (!canonicalListing.value || !people.value.length || !seoBaseUrl) return null
  const seoContext = {
    locale: contentLocale.value,
    t,
    baseUrl: seoBaseUrl
  }
  const seoPayload = buildPeopleCategorySeo(props.category, {
    ...seoContext,
    indexable: true
  })
  return buildPeopleCategoryJsonLd(props.category, people.value, seoContext, seoPayload)
})

useHead(() => {
  const jsonLd = categoryJsonLd.value
  return {
    script: jsonLd
      ? [{
          key: 'people-category-list',
          type: 'application/ld+json',
          innerHTML: JSON.stringify(jsonLd).replace(/</g, '\\u003c')
        }]
      : []
  }
})

/** 直接访问超出总页数的链接时回到最后一页，避免「空列表 + 有分页」。 */
watch(totalPages, (last) => {
  if (last > 0 && activePage.value > last) {
    commitQuery({ page: last > 1 ? last : undefined })
  }
})

watch(activePage, () => {
  if (!import.meta.client) return
  const anchor = document.querySelector('.people-category-result')
  if (anchor instanceof HTMLElement) {
    anchor.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <section
    class="people-category-view"
    :style="accentStyle"
  >
    <PeopleCategoryHero
      :category="category"
      data-reveal
    />

    <div
      class="people-category-tools"
      data-reveal
    >
      <div class="people-category-tools-row">
        <PeopleSearch
          v-model="keywordText"
          :loading="initialLoading"
          :placeholder="t('category.search.placeholderInCategory')"
          :label="t('category.search.labelInCategory')"
          @commit="onSearchCommit"
        />

        <div
          class="people-tabs"
          role="tablist"
          :aria-label="t('category.sort.aria')"
        >
          <button
            v-for="option in SORT_OPTIONS"
            :key="option.value"
            type="button"
            role="tab"
            class="people-tab"
            :class="{ 'is-active': activeSort === option.value }"
            :aria-selected="activeSort === option.value"
            @click="selectSort(option.value)"
          >
            {{ t(option.labelKey) }}
          </button>
        </div>
      </div>

      <div
        class="people-category-filters"
        role="group"
        :aria-label="t('category.filters.aria')"
      >
        <PeopleTag
          as="button"
          :label="t('category.tags.all')"
          interactive
          :active="!activeTag"
          @click="selectTag('')"
        />
        <PeopleTag
          v-for="tag in category.tags"
          :key="tag.id"
          as="button"
          :label="tag.name"
          :count="tag.personCount"
          :color="tag.color"
          interactive
          :active="activeTag === tag.slug"
          @click="selectTag(tag.slug)"
        />
        <button
          v-if="hasFilters"
          type="button"
          class="people-category-reset"
          @click="resetFilters"
        >
          <RotateCcw
            :size="13"
            aria-hidden="true"
          />
          {{ t('category.filters.reset') }}
        </button>
      </div>
    </div>

    <div class="people-category-result">
      <p class="people-category-count">
        {{ t('category.results.countPrefix') }} <strong>{{ formatNumber(total) }}</strong> {{ t('category.results.countSuffix') }}<template v-if="activeKeyword">
          {{ t('category.results.keywordSuffix', { keyword: activeKeyword }) }}
        </template>
      </p>
      <p
        v-if="totalPages > 1"
        class="people-note"
      >
        {{ t('category.results.page', { page: formatNumber(activePage), total: formatNumber(totalPages) }) }}
      </p>
      <span
        v-if="refreshing"
        class="people-category-refreshing"
        aria-live="polite"
      >{{ t('category.results.refreshing') }}</span>
    </div>

    <div
      v-if="initialLoading"
      class="people-category-grid"
      :aria-label="t('category.results.loadingAria')"
    >
      <div
        v-for="index in 6"
        :key="index"
        class="people-category-skeleton"
      >
        <span class="nn-skeleton people-category-skeleton-cover" />
        <div class="people-category-skeleton-body">
          <span class="nn-skeleton people-category-skeleton-line" />
          <span class="nn-skeleton people-category-skeleton-line is-short" />
        </div>
      </div>
    </div>

    <PeopleEmpty
      v-else-if="error"
      variant="error"
      :title="t('category.empty.errorTitle')"
      :description="t('category.empty.errorDescription')"
      :action-label="t('category.empty.errorAction')"
      @action="refresh()"
    />

    <PeopleEmpty
      v-else-if="!people.length"
      :title="t('category.empty.noResultTitle')"
      :description="hasFilters
        ? t('category.empty.noResultDescriptionWithFilters')
        : t('category.empty.noResultDescription')"
      :action-label="hasFilters ? t('category.empty.noResultAction') : ''"
      @action="resetFilters"
    />

    <template v-else>
      <div
        class="people-category-grid"
        :class="{ 'is-refreshing': refreshing }"
      >
        <PeopleProfileCard
          v-for="(person, index) in people"
          :key="person.id"
          :person="person"
          :priority="index < 3"
          data-reveal
          :style="{ '--reveal-delay': `${Math.min(index, 8) * 55}ms` }"
        />
      </div>

      <PeoplePagination
        :page="activePage"
        :total-pages="totalPages"
        :has-previous="Boolean(personPage?.hasPrevious)"
        :has-next="Boolean(personPage?.hasNext)"
        @change="goToPage"
      />
    </template>
  </section>
</template>

<style scoped>
.people-category-view {
  display: flex;
  flex-direction: column;
  gap: var(--people-space-5);
}

/* ---------- 工具条 ---------- */

.people-category-tools {
  display: flex;
  flex-direction: column;
  gap: var(--people-space-3);
  padding: var(--people-space-3) 0;
  border-top: 1px solid var(--people-line);
  border-bottom: 1px solid var(--people-line);
}

.people-category-tools-row {
  display: flex;
  align-items: center;
  gap: var(--people-space-3);
}

.people-tabs {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: stretch;
  gap: var(--people-space-1);
}

.people-tab {
  position: relative;
  padding: 0.4rem 0.7rem;
  color: var(--people-text-3);
  font-family: inherit;
  font-size: var(--people-fs-meta);
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--people-r-xs);
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.people-tab::after {
  position: absolute;
  right: 0.5rem;
  bottom: -0.55rem;
  left: 0.5rem;
  height: 2px;
  content: '';
  background: transparent;
  border-radius: 2px;
  transition: background-color 0.16s ease;
}

.people-tab:hover {
  color: var(--people-text);
  background: var(--people-tag-bg);
}

.people-tab.is-active {
  color: var(--people-text);
}

.people-tab.is-active::after {
  background: var(--people-accent);
}

.people-category-filters {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  overflow-x: auto;
  scrollbar-width: none;
}

.people-category-filters::-webkit-scrollbar {
  display: none;
}

.people-category-reset {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.25rem;
  padding: 0.18rem 0.5rem;
  margin-left: var(--people-space-2);
  color: var(--people-text-3);
  font-family: inherit;
  font-size: var(--people-fs-chip);
  cursor: pointer;
  background: transparent;
  border: 1px dashed var(--people-line-2);
  border-radius: var(--people-r-pill);
  transition:
    color 0.16s ease,
    border-color 0.16s ease;
}

.people-category-reset:hover {
  color: var(--people-text);
  border-color: var(--people-accent-line);
}

/* ---------- 结果行 ---------- */

.people-category-result {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--people-space-2) var(--people-space-4);
  scroll-margin-top: calc(var(--nn-sticky-top, 0px) + var(--people-space-4));
}

.people-category-count {
  margin: 0;
  color: var(--people-text-3);
  font-size: var(--people-fs-meta);
}

.people-category-count strong {
  color: var(--people-text);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.people-category-refreshing {
  color: var(--people-accent);
  font-size: 0.72rem;
}

/* ---------- 网格与骨架 ---------- */

.people-category-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--people-space-4);
  transition: opacity 0.2s ease;
}

.people-category-grid.is-refreshing {
  opacity: 0.6;
}

.people-category-skeleton {
  overflow: hidden;
  background: var(--people-card);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-md);
}

.people-category-skeleton-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 0;
}

.people-category-skeleton-body {
  display: grid;
  gap: var(--people-space-2);
  padding: var(--people-space-4);
}

.people-category-skeleton-line {
  width: 70%;
  height: 11px;
}

.people-category-skeleton-line.is-short {
  width: 42%;
}

@media (max-width: 1180px) {
  .people-category-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .people-category-tools-row {
    flex-direction: column;
    align-items: stretch;
    gap: var(--people-space-2);
  }

  .people-tabs {
    width: 100%;
    justify-content: space-between;
    border-bottom: 1px solid var(--people-line);
  }

  .people-tab {
    flex: 1;
    text-align: center;
  }

  .people-tab::after {
    right: 0.35rem;
    bottom: -1px;
    left: 0.35rem;
  }

  .people-category-grid {
    gap: var(--people-space-3);
  }
}

@media (max-width: 600px) {
  .people-category-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .people-category-grid {
    transition: none;
  }
}
</style>
