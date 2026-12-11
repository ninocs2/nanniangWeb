<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { fetchPeopleCategory, type PeopleCategory } from '@/api/people'
import { useSystemConfig } from '@/api/system'
import { CONTENT_LOCALES, type ContentLocale } from '@/composables/i18n/useContentLocale'
import {
  buildPeopleCategorySeo,
  pickDefaultShareImage
} from '@/utils/people-seo'
import { normalizeSiteBase } from '@/utils/site-url'

definePageMeta({
  titleKey: 'seo.pages.peopleCategory'
})

const route = useRoute()
const { t } = useI18n()
const { contentLocale } = useContentLocale()
const { $api } = useNuxtApp()
const { data: systemConfig } = await useSystemConfig()

const categorySlug = String(route.params.category ?? '').trim()
if (!categorySlug) {
  throw createError({ statusCode: 404, statusMessage: t('people.error.categoryNotFound') })
}

/**
 * 分类数据按内容语言加载；key 带 locale，切换语言后自动重新请求。
 */
const { data, error } = await useAsyncData(
  () => `people-category:${categorySlug}:${contentLocale.value}`,
  () => fetchPeopleCategory($api, categorySlug, contentLocale.value),
  { server: true, lazy: false, watch: [contentLocale] }
)

/**
 * 服务端必须给出真实状态码：分类不存在就是 404，接口异常就是 502。
 * 客户端导航时数据可能还没就绪（例如请求被中断），此时交给模板渲染加载/错误状态，
 * 不能用一句「数据无效」把页面顶成 502。
 */
if (import.meta.server) {
  if (error.value) {
    const statusCode = error.value.statusCode === 404 ? 404 : 502
    throw createError({
      statusCode,
      statusMessage: statusCode === 404
        ? t('people.error.categoryNotFound')
        : t('people.error.categoryLoadFailed')
    })
  }

  const serverPayload = data.value
  if (!serverPayload || !['0', '200'].includes(String(serverPayload.code)) || !serverPayload.data) {
    throw createError({ statusCode: 502, statusMessage: t('people.error.categoryInvalid') })
  }
}

const category = computed<PeopleCategory | null>(() => {
  const current = data.value
  if (!current || !['0', '200'].includes(String(current.code)) || !current.data) return null
  return current.data as PeopleCategory
})

const runtimeConfig = useRuntimeConfig()
const requestUrl = useRequestURL()
const seoBaseUrl = normalizeSiteBase(runtimeConfig.public.siteUrl)
  || normalizeSiteBase(requestUrl.origin)
const shareFallback = pickDefaultShareImage(systemConfig.value)

/**
 * 只有「无筛选、无排序、第一页」的分类地址允许收录；
 * 搜索、标签、排序与分页都是同一批内容的不同切面，交给基础分类地址规范，
 * 同时用 noindex 避免搜索引擎反复抓取参数组合。
 */
const isCanonicalListing = computed(() => {
  const query = route.query
  return !query.keyword && !query.tag && !query.sort && !query.page
})

/**
 * 该分类真实存在的语言版本：原文语言 + 后端确认存在译文的语言。
 * hreflang 只声明这些，避免为没有译文的页面生成「重复的多语言版本」。
 */
const availableLocales = computed<ContentLocale[]>(() => {
  const current = category.value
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

const categorySeo = computed(() => {
  const current = category.value
  if (!current) {
    // 客户端数据未就绪时的占位：不写入可被收录的 SEO 信息。
    return {
      path: `/people/${encodeURIComponent(categorySlug)}`,
      payload: {
        title: t('seo.people.loading.categoryTitle'),
        description: t('seo.people.loading.categoryDescription'),
        image: '',
        imageAlt: t('seo.people.homeImageAlt'),
        indexable: false
      },
      ogType: 'website' as const,
      locales: availableLocales.value
    }
  }
  const seoPayload = buildPeopleCategorySeo(current, {
    ...seoContext.value,
    indexable: isCanonicalListing.value
  })
  return {
    path: `/people/${encodeURIComponent(current.slug)}`,
    payload: seoPayload,
    ogType: 'website' as const,
    locales: availableLocales.value
  }
})

usePeopleSeo(() => categorySeo.value)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <PeopleShell>
    <PeopleCategoryView
      v-if="category"
      :category="category"
    />
    <PeopleEmpty
      v-else
      :title="t('people.loading.categoryTitle')"
      :description="error ? t('people.loading.categoryErrorDescription') : t('people.loading.categoryDescription')"
      :action-label="error ? t('people.loading.reload') : ''"
      :variant="error ? 'error' : 'empty'"
      @action="$router.go(0)"
    />
  </PeopleShell>
</template>
