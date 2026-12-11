<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next'
import {
  fetchPeopleProfileInCategory,
  type PeopleProfileDetail
} from '@/api/people'
import { useSystemConfig } from '@/api/system'
import { CONTENT_LOCALES, type ContentLocale } from '@/composables/i18n/useContentLocale'
import {
  buildPeoplePersonJsonLd,
  buildPeoplePersonSeo,
  pickDefaultShareImage
} from '@/utils/people-seo'
import { normalizeSiteBase } from '@/utils/site-url'

definePageMeta({
  titleKey: 'seo.pages.person'
})

const route = useRoute()
const { t } = useI18n()
const { contentLocale } = useContentLocale()
const { formatNumber } = useLocaleIntl()
const { $api } = useNuxtApp()
const { data: systemConfig } = await useSystemConfig()

const categorySlug = String(route.params.category ?? '').trim()
const personSlug = String(route.params.person ?? '').trim()
if (!categorySlug || !personSlug) {
  throw createError({ statusCode: 404, statusMessage: t('people.error.personNotFound') })
}

/**
 * 人物档案按内容语言加载；key 带 locale，切换语言后自动重新请求。
 */
const { data, error } = await useAsyncData(
  () => `people-person:${categorySlug}:${personSlug}:${contentLocale.value}`,
  () => fetchPeopleProfileInCategory($api, categorySlug, personSlug, contentLocale.value),
  { server: true, lazy: false, watch: [contentLocale] }
)

/**
 * 服务端必须给出真实状态码：人物不存在（或不属于该分类）是 404，接口异常是 502。
 * 客户端导航时数据可能尚未就绪，交给模板渲染加载/错误状态，不在这里抛 502。
 */
if (import.meta.server) {
  if (error.value) {
    const statusCode = error.value.statusCode === 404 ? 404 : 502
    throw createError({
      statusCode,
      statusMessage: statusCode === 404
        ? t('people.error.personNotFound')
        : t('people.error.personLoadFailed')
    })
  }

  const serverPayload = data.value
  if (!serverPayload || !['0', '200'].includes(String(serverPayload.code)) || !serverPayload.data) {
    throw createError({ statusCode: 502, statusMessage: t('people.error.personInvalid') })
  }
}

const profile = computed<PeopleProfileDetail | null>(() => {
  const current = data.value
  if (!current || !['0', '200'].includes(String(current.code)) || !current.data) return null
  return current.data as PeopleProfileDetail
})

const accentStyle = computed(() => (
  profile.value?.categoryAccentColor?.trim()
    ? { '--people-accent': profile.value.categoryAccentColor.trim() }
    : undefined
))

const introParagraphs = computed(() => (
  (profile.value?.introduction ?? '')
    .split(/\n+/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean)
))

/** 目录只列出页面上真实存在的分区，标题走 i18n。 */
const sections = computed(() => {
  const list: Array<{ id: string, label: string }> = []
  const current = profile.value
  if (!current) return list
  list.push({ id: 'introduction', label: t('people.sections.introduction') })
  if (current.experiences.length) list.push({ id: 'experience', label: t('people.sections.experiences') })
  if (current.milestones.length) list.push({ id: 'milestones', label: t('people.sections.milestones') })
  if (current.statements.length) list.push({ id: 'statements', label: t('people.sections.statements') })
  if (current.works.length) list.push({ id: 'works', label: t('people.sections.works') })
  if (current.controversies.length) list.push({ id: 'controversy', label: t('people.sections.controversies') })
  if (current.references.length) list.push({ id: 'references', label: t('people.sections.references') })
  return list
})

const referenceCount = computed(() => profile.value?.references.length ?? 0)

const runtimeConfig = useRuntimeConfig()
const requestUrl = useRequestURL()
const seoBaseUrl = normalizeSiteBase(runtimeConfig.public.siteUrl)
  || normalizeSiteBase(requestUrl.origin)
const shareFallback = pickDefaultShareImage(systemConfig.value)

/** 该档案真实存在的语言版本（原文语言 + 后端确认有译文的语言）。 */
const availableLocales = computed<ContentLocale[]>(() => {
  const current = profile.value
  const available = new Set<ContentLocale>(['zh-CN', contentLocale.value])
  if (current?.availableLocales) {
    for (const locale of CONTENT_LOCALES) {
      if (current.availableLocales.includes(locale)) available.add(locale)
    }
  }
  return CONTENT_LOCALES.filter(locale => available.has(locale))
})

const seoContext = computed(() => ({
  locale: contentLocale.value,
  t,
  baseUrl: seoBaseUrl,
  fallbackImage: shareFallback
}))

const personSeo = computed(() => {
  const current = profile.value
  if (!current) {
    // 客户端数据未就绪时的占位：不写入可被收录的 SEO 信息。
    return {
      path: `/people/${encodeURIComponent(categorySlug)}/${encodeURIComponent(personSlug)}`,
      payload: {
        title: t('seo.people.loading.personTitle'),
        description: t('seo.people.loading.personDescription'),
        image: '',
        imageAlt: t('seo.people.homeImageAlt'),
        indexable: false
      },
      ogType: 'profile' as const,
      locales: availableLocales.value
    }
  }
  const seoPayload = buildPeoplePersonSeo(current, seoContext.value)
  return {
    path: `/people/${encodeURIComponent(current.categorySlug)}/${encodeURIComponent(current.slug)}`,
    payload: seoPayload,
    ogType: 'profile' as const,
    locales: availableLocales.value,
    jsonLd: buildPeoplePersonJsonLd(current, seoContext.value, seoPayload)
  }
})

usePeopleSeo(() => personSeo.value)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <PeopleShell>
    <article
      v-if="profile"
      class="people-detail"
      :style="accentStyle"
    >
      <PeopleProfileHero
        :profile="profile"
        data-reveal
      />

      <ContentLocaleNotice
        :translated="profile.translated"
        :locale="profile.locale"
      />

      <div class="people-detail-body">
        <main class="people-detail-main">
          <section
            id="introduction"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>{{ t('people.sections.introduction') }}</h2>
            </div>
            <div
              v-if="introParagraphs.length"
              class="people-prose"
            >
              <p
                v-for="(paragraph, index) in introParagraphs"
                :key="index"
              >
                {{ paragraph }}
              </p>
            </div>
            <p
              v-else
              class="people-note"
            >
              {{ t('people.notes.introductionEmpty') }}
            </p>
          </section>

          <section
            v-if="profile.experiences.length"
            id="experience"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>{{ t('people.sections.experiences') }}</h2>
              <span class="people-section-aside">{{ t('people.counts.records', { count: formatNumber(profile.experiences.length) }) }}</span>
            </div>
            <PeopleTimeline
              :entries="profile.experiences"
              layout="timeline"
            />
          </section>

          <section
            v-if="profile.milestones.length"
            id="milestones"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>{{ t('people.sections.milestones') }}</h2>
              <span class="people-section-aside">{{ t('people.counts.records', { count: formatNumber(profile.milestones.length) }) }}</span>
            </div>
            <PeopleTimeline
              :entries="profile.milestones"
              layout="card"
            />
          </section>

          <section
            v-if="profile.statements.length"
            id="statements"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>{{ t('people.sections.statements') }}</h2>
              <span class="people-section-aside">{{ t('people.counts.records', { count: formatNumber(profile.statements.length) }) }}</span>
            </div>
            <p class="people-note people-detail-note">
              {{ t('people.notes.statements') }}
            </p>
            <PeopleTimeline
              :entries="profile.statements"
              layout="card"
              show-verification
            />
          </section>

          <section
            v-if="profile.works.length"
            id="works"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>{{ t('people.sections.works') }}</h2>
              <span class="people-section-aside">{{ t('people.counts.records', { count: formatNumber(profile.works.length) }) }}</span>
            </div>
            <PeopleTimeline
              :entries="profile.works"
              layout="card"
            />
          </section>

          <section
            v-if="profile.controversies.length"
            id="controversy"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>
                <ShieldCheck
                  :size="16"
                  aria-hidden="true"
                />
                {{ t('people.sections.controversies') }}
              </h2>
              <span class="people-section-aside">{{ t('people.counts.records', { count: formatNumber(profile.controversies.length) }) }}</span>
            </div>
            <i18n-t
              keypath="people.notes.controversies"
              tag="p"
              class="people-note people-detail-note"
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
            <PeopleTimeline
              :entries="profile.controversies"
              layout="card"
              show-verification
              tone="controversy"
            />
          </section>

          <section
            v-if="profile.references.length"
            id="references"
            class="people-section people-detail-section"
            data-reveal
          >
            <div class="people-section-head">
              <h2>{{ t('people.sections.references') }}</h2>
              <span class="people-section-aside">{{ t('people.counts.sources', { count: formatNumber(referenceCount) }) }}</span>
            </div>
            <PeopleSourceList
              :sources="profile.references"
              show-event-title
            />
          </section>
        </main>

        <PeopleSidebar
          class="people-detail-aside"
          :sections="sections"
          :related="profile.related"
          :reference-count="referenceCount"
        />
      </div>
    </article>

    <PeopleEmpty
      v-else
      :title="t('people.loading.personTitle')"
      :description="error ? t('people.loading.personErrorDescription') : t('people.loading.personDescription')"
      :action-label="error ? t('people.loading.reload') : ''"
      :variant="error ? 'error' : 'empty'"
      @action="$router.go(0)"
    />
  </PeopleShell>
</template>

<style scoped>
.people-detail {
  display: flex;
  flex-direction: column;
}

.people-detail-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 288px;
  align-items: start;
  gap: var(--people-space-6) var(--people-space-7);
  padding-top: var(--people-space-6);
  margin-top: var(--people-space-6);
  border-top: 1px solid var(--people-line);
}

.people-detail-main {
  min-width: 0;
}

.people-detail-section {
  scroll-margin-top: calc(var(--nn-sticky-top, 0px) + var(--people-space-4));
}

.people-detail-main .people-detail-section {
  margin-top: var(--people-space-7);
}

.people-detail-main .people-detail-section:first-child {
  margin-top: 0;
}

.people-detail-note {
  margin: calc(var(--people-space-2) * -1) 0 var(--people-space-4);
}

.people-detail-note strong {
  color: var(--people-text-2);
  font-weight: 650;
}

.people-prose {
  display: grid;
  gap: var(--people-space-3);
}

.people-prose p {
  margin: 0;
  color: var(--people-text-2);
  font-size: var(--people-fs-body);
  line-height: 1.95;
  overflow-wrap: anywhere;
}

.people-detail-aside {
  min-width: 0;
}

@media (max-width: 1180px) {
  .people-detail-body {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--people-space-6);
  }

  .people-detail-aside {
    padding-top: var(--people-space-5);
    border-top: 1px solid var(--people-line);
  }
}
</style>
