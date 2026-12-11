<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { fetchPublicDynamicsFeed } from '@/api/dynamics'
import { fetchInterestCircles, type InterestCircle } from '@/api/interestCircles'
import { fetchPeopleCategories, unwrapPeopleData, type PeopleCategory } from '@/api/people'
import { fetchUserMapHeatmap } from '@/api/users'
import { useSystemConfig } from '@/api/system'
import type { HomeFeed } from '@/types/landing'
import {
  buildHomeFeed,
  collectGallery,
  projectHeatDots,
  readPublicUserCount
} from '@/utils/landing'
import { useScrollReveal } from '@/composables/ui/useScrollReveal'
import LandingMasthead from '@/components/landing/LandingMasthead.vue'
import LandingHero from '@/components/landing/LandingHero.vue'
import LandingManifesto from '@/components/landing/LandingManifesto.vue'
import LandingFeatureShowcase from '@/components/landing/LandingFeatureShowcase.vue'
import LandingCommunity from '@/components/landing/LandingCommunity.vue'
import LandingPeopleArchive from '@/components/landing/LandingPeopleArchive.vue'
import LandingMapShowcase from '@/components/landing/LandingMapShowcase.vue'
import LandingRoadmap from '@/components/landing/LandingRoadmap.vue'
import LandingJoinCta from '@/components/landing/LandingJoinCta.vue'
import LandingSiteFooter from '@/components/landing/LandingSiteFooter.vue'

definePageMeta({
  title: '首页'
})

const { $api } = useNuxtApp()
const { isLoggedIn } = useAuthSession()
const { data: systemConfig } = useSystemConfig()
const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/emoji_u1f365.svg')

const {
  data: feedData,
  status: feedStatus,
  error: feedError
} = useAsyncData<HomeFeed>('home-live-feed', async () => {
  const response = await fetchPublicDynamicsFeed($api, 60)
  if (!['0', '200'].includes(String(response.code))) {
    throw new Error(response.message || '公开动态加载失败')
  }
  return buildHomeFeed(response.data)
}, {
  server: false,
  lazy: true
})

const { data: circlesData } = useAsyncData<InterestCircle[]>('home-landing-circles', async () => {
  try {
    return await fetchInterestCircles($api)
  } catch {
    return []
  }
}, {
  server: false,
  lazy: true
})

const { data: heatmapData } = useAsyncData('home-heatmap', async () => {
  try {
    return await fetchUserMapHeatmap($api)
  } catch {
    return null
  }
}, {
  server: false,
  lazy: true
})

/**
 * 人物志分类索引：首页的推广段需要真实分类，直接在服务端取一次；
 * 接口异常时退化为空数组，页面仍然完整（不伪造分类与人数）。
 */
const { data: peopleCategories } = await useAsyncData<PeopleCategory[]>(
  'home-people-categories',
  async () => {
    try {
      const response = await fetchPeopleCategories($api)
      return unwrapPeopleData<PeopleCategory[]>(response, '人物志分类加载失败')
    } catch {
      return []
    }
  },
  { server: true, lazy: false }
)

const homeFeed = computed<HomeFeed>(() => (
  feedData.value ?? { spotlight: null, supporting: [], items: [] }
))
const gallery = computed(() => collectGallery(homeFeed.value.items, 6))
const heatDots = computed(() => projectHeatDots(heatmapData.value?.points ?? [], 48))
const publicUserCount = computed(() => readPublicUserCount(heatmapData.value))
const feedLoading = computed(() => (
  (feedStatus.value === 'idle' || feedStatus.value === 'pending') && !feedData.value
))
const feedFailed = computed(() => (
  feedStatus.value === 'error' || Boolean(feedError.value)
))

const registrationEnabled = computed(() => systemConfig.value?.registrationEnabled !== false)
const joinTo = computed<RouteLocationRaw>(() => {
  if (isLoggedIn.value) return '/circles'
  if (registrationEnabled.value) {
    return {
      path: '/taffy',
      query: { register: '1', return_to: '/circles' }
    }
  }
  return '/taffy'
})

const description = '男娘网是一个属于兴趣、分享与真实连接的社区。分享动态、探索兴趣圈、查看社区聚集地，也可以在人物志里翻阅各圈子的档案。'

useSeoMeta({
  description,
  ogTitle: '男娘网 · 不必成为谁，做自己就好。',
  ogDescription: description
})

const pageEl = ref<HTMLElement | null>(null)
useScrollReveal(pageEl)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    ref="pageEl"
    class="landing"
  >
    <LandingMasthead
      :is-logged-in="isLoggedIn"
      :join-to="joinTo"
    />

    <div class="landing__main">
      <LandingHero
        :gallery="gallery"
        :spotlight="homeFeed.spotlight"
        :join-to="joinTo"
        :public-user-count="publicUserCount"
      />

      <LandingManifesto />

      <LandingFeatureShowcase
        :gallery="gallery"
        :circles="circlesData ?? []"
        :heat-dots="heatDots"
        :public-user-count="publicUserCount"
      />

      <LandingCommunity
        :spotlight="homeFeed.spotlight"
        :supporting="homeFeed.supporting"
        :default-avatar="defaultAvatar"
        :loading="feedLoading"
        :failed="feedFailed"
      />

      <LandingPeopleArchive :categories="peopleCategories ?? []" />

      <LandingMapShowcase
        :dots="heatDots"
        :public-user-count="publicUserCount"
      />

      <LandingRoadmap />

      <LandingJoinCta :join-to="joinTo" />
    </div>

    <LandingSiteFooter :join-to="joinTo" />
  </div>
</template>

<style scoped>
.landing {
  --lp-max: 1240px;
  --lp-gutter: clamp(1.1rem, 3.4vw, 3.25rem);
  --lp-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --lp-mono: ui-monospace, "SFMono-Regular", "Cascadia Mono", "Menlo", monospace;

  position: relative;
  color: var(--nn-text-soft);
  background: transparent;
}

.landing__main {
  display: block;
  min-width: 0;
}

@media (max-width: 900px) {
  .landing {
    --lp-gutter: clamp(1.1rem, 4vw, 2.25rem);
  }
}

@media (max-width: 430px) {
  .landing {
    --lp-gutter: 1.1rem;
  }
}
</style>
