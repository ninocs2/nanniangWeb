<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { fetchPeopleCategory, type PeopleCategory } from '@/api/people'
import { useSystemConfig } from '@/api/system'
import {
  buildPeopleCategorySeo,
  normalizeSiteBase,
  pickDefaultShareImage
} from '@/utils/people-seo'

definePageMeta({
  title: '人物志分类'
})

const route = useRoute()
const { $api } = useNuxtApp()
const { data: systemConfig } = await useSystemConfig()

const categorySlug = String(route.params.category ?? '').trim()
if (!categorySlug) {
  throw createError({ statusCode: 404, statusMessage: '分类不存在' })
}

const { data, error } = await useAsyncData(
  `people-category:${categorySlug}`,
  () => fetchPeopleCategory($api, categorySlug),
  { server: true, lazy: false }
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
      statusMessage: statusCode === 404 ? '分类不存在' : '人物志分类加载失败'
    })
  }

  const serverPayload = data.value
  if (!serverPayload || !['0', '200'].includes(String(serverPayload.code)) || !serverPayload.data) {
    throw createError({ statusCode: 502, statusMessage: '人物志分类数据无效' })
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

const categorySeo = computed(() => {
  const current = category.value
  if (!current) {
    // 客户端数据未就绪时的占位：不写入可被收录的 SEO 信息。
    return {
      path: `/people/${encodeURIComponent(categorySlug)}`,
      payload: {
        title: '人物志分类 - 男娘网',
        description: '男娘网人物志分类页面正在加载。',
        image: '',
        imageAlt: '男娘网人物志',
        indexable: false
      },
      ogType: 'website' as const
    }
  }
  const seoPayload = buildPeopleCategorySeo(current, {
    baseUrl: seoBaseUrl,
    fallbackImage: shareFallback,
    indexable: isCanonicalListing.value
  })
  return {
    path: `/people/${encodeURIComponent(current.slug)}`,
    payload: seoPayload,
    ogType: 'website' as const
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
      title="分类正在加载"
      :description="error ? '分类没有加载成功，请稍后重试或刷新页面。' : '正在读取分类数据…'"
      :action-label="error ? '重新加载' : ''"
      :variant="error ? 'error' : 'empty'"
      @action="$router.go(0)"
    />
  </PeopleShell>
</template>
