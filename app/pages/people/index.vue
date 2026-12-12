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
  pickDefaultShareImage
} from '@/utils/people-seo'
import { normalizeSiteBase } from '@/utils/site-url'

definePageMeta({
  titleKey: 'seo.pages.people'
})

const { t } = useI18n()
const { contentLocale } = useContentLocale()
const { formatNumber } = useLocaleIntl()
const { $api } = useNuxtApp()
const { data: systemConfig } = await useSystemConfig()

/**
 * 人物志内容只有简体中文原文：
 * 接口不传语言参数，界面文案与 SEO 仍按当前语言渲染。
 */
const {
  data: categories,
  status,
  error,
  refresh
} = await useAsyncData(
  'people-categories',
  () => fetchPeopleCategories($api)
    .then(response => unwrapPeopleData<PeopleCategory[]>(
      response,
      t('people.home.errorDescription')
    )),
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
  { label: t('people.home.stats.categories'), value: categories.value.length },
  { label: t('people.home.stats.persons'), value: totalPeople.value },
  { label: t('people.home.stats.records'), value: totalEvents.value },
  { label: t('people.home.stats.tags'), value: totalTags.value }
])

const runtimeConfig = useRuntimeConfig()
const requestUrl = useRequestURL()
const seoBaseUrl = normalizeSiteBase(runtimeConfig.public.siteUrl)
  || normalizeSiteBase(requestUrl.origin)
const shareFallback = pickDefaultShareImage(systemConfig.value)

const seoContext = computed(() => ({
  locale: contentLocale.value,
  t,
  baseUrl: seoBaseUrl,
  fallbackImage: shareFallback
}))

const homeSeo = computed(() => {
  const payload = buildPeopleHomeSeo(categories.value, seoContext.value)
  return {
    path: '/people',
    payload,
    ogType: 'website' as const,
    locales: [contentLocale.value],
    jsonLd: buildPeopleHomeJsonLd(categories.value, seoContext.value, payload)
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
        {{ t('people.home.kicker') }}
      </p>
      <h1 class="people-page-title">
        {{ t('people.home.title') }}
      </h1>
      <span
        class="people-home-rule"
        aria-hidden="true"
      />
      <p class="people-lede">
        {{ t('people.home.lede') }}
      </p>

      <dl class="people-home-stats">
        <div
          v-for="item in stats"
          :key="item.label"
        >
          <dt>{{ item.label }}</dt>
          <dd>{{ formatNumber(item.value) }}</dd>
        </div>
      </dl>
    </header>

    <section class="people-section">
      <div
        class="people-section-head"
        data-reveal
      >
        <h2>{{ t('people.home.sectionTitle') }}</h2>
        <span class="people-section-aside">
          <template v-if="loading">
            {{ t('people.home.loadingAside') }}
          </template>
          <template v-else>
            {{ t('people.home.countAside', { count: formatNumber(categories.length) }) }}
          </template>
        </span>
      </div>

      <div
        v-if="loading"
        class="people-home-grid"
        :aria-label="t('people.home.loadingAria')"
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
        :title="t('people.home.errorTitle')"
        :description="t('people.home.errorDescription')"
        :action-label="t('people.home.reload')"
        @action="refresh()"
      />

      <PeopleEmpty
        v-else-if="!categories.length"
        :title="t('people.home.emptyTitle')"
        :description="t('people.home.emptyDescription')"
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
      <i18n-t
        keypath="people.home.footNote"
        tag="p"
        class="people-note"
        scope="global"
      >
        <template #fact>
          <strong>{{ t('people.verification.fact') }}</strong>
        </template>
        <template #statement>
          <strong>{{ t('people.verification.statement') }}</strong>
        </template>
        <template #unverified>
          <strong>{{ t('people.verification.unverified') }}</strong>
        </template>
      </i18n-t>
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
