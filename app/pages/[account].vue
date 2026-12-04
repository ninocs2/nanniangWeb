  <!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  fetchPublicUserSpace,
  normalizePublicAccount
} from '@/api/users'
import { useSystemConfig } from '@/api/system'
import {
  fetchPublicDynamics,
  fetchPublicUserFavorites,
  fetchPublicUserLikes,
  fetchPublicUserReposts,
  type DynamicItem
} from '@/api/dynamics'

definePageMeta({
  title: '用户空间'
})

const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken } = useAuthSession()
const routeAccount = Array.isArray(route.params.account)
  ? route.params.account[0] ?? ''
  : route.params.account
const rawAccount = String(routeAccount ?? '')
const account = rawAccount.startsWith('@')
  ? normalizePublicAccount(rawAccount)
  : null

if (!account) {
  throw createError({
    statusCode: 404,
    statusMessage: '用户空间不存在',
    fatal: true
  })
}

// 顶层 await 让 SSR 在输出首屏前拿到空间数据；客户端导航同样等待完成后再渲染。
const profileRequest = useAsyncData(
  `public-user-space:${account}`,
  () => fetchPublicUserSpace($api, account),
  {
    server: true,
    lazy: false
  }
)
const configRequest = useSystemConfig()
const dynamicsRequest = useAsyncData(
  `public-user-dynamics:${account}`,
  () => fetchPublicDynamics($api, account, 50),
  {
    server: false,
    lazy: true
  }
)
const [
  { data, error },
  { data: systemConfig }
] = await Promise.all([profileRequest, configRequest])
const dynamicsResponse = dynamicsRequest.data

if (error.value) {
  const statusCode = error.value.statusCode === 404 ? 404 : 502
  throw createError({
    statusCode,
    statusMessage: statusCode === 404 ? '用户空间不存在' : '用户空间暂时无法加载',
    fatal: true
  })
}

const response = data.value
if (!response || !['0', '200'].includes(String(response.code)) || !response.data) {
  throw createError({
    statusCode: 502,
    statusMessage: '用户空间数据无效',
    fatal: true
  })
}

const space = response.data
type UserSpaceSection = 'activity' | 'likes' | 'favorites' | 'reposts'

const isOwner = computed(() => (
  isLoggedIn.value
  && normalizePublicAccount(session.value?.user.account ?? '') === space.profile.account
))
const canViewLikes = computed(() => (
  isOwner.value || space.profile.likesVisible !== false
))
const canViewFavorites = computed(() => (
  isOwner.value || space.profile.favoritesVisible !== false
))
const activeSection = computed<UserSpaceSection>(() => {
  const section = Array.isArray(route.query.section)
    ? route.query.section[0]
    : route.query.section
  if (section === 'likes') {
    return canViewLikes.value ? 'likes' : 'activity'
  }
  if (section === 'favorites') {
    return canViewFavorites.value ? 'favorites' : 'activity'
  }
  return section === 'reposts' ? 'reposts' : 'activity'
})
const selectSection = (section: UserSpaceSection) => {
  const currentSection = Array.isArray(route.query.section)
    ? route.query.section[0]
    : route.query.section
  if (currentSection === section) return
  void router.push({
    query: {
      ...route.query,
      section
    }
  })
}
const dynamics = computed<DynamicItem[]>(() => (
  Array.isArray(dynamicsResponse.value?.data) ? dynamicsResponse.value.data : []
))
const likesRequest = useAsyncData(
  `public-user-likes:${account}:${session.value?.user.account ?? 'guest'}`,
  () => fetchPublicUserLikes($api, account, 50, accessToken.value || undefined),
  {
    server: false,
    lazy: false,
    immediate: false
  }
)
const favoritesRequest = useAsyncData(
  `public-user-favorites:${account}:${session.value?.user.account ?? 'guest'}`,
  () => fetchPublicUserFavorites($api, account, 50, accessToken.value || undefined),
  {
    server: false,
    lazy: false,
    immediate: false
  }
)
const repostsRequest = useAsyncData(
  `public-user-reposts:${account}`,
  () => fetchPublicUserReposts($api, account, 50),
  {
    server: false,
    lazy: false,
    immediate: false
  }
)
const likedDynamics = computed<DynamicItem[]>(() => (
  Array.isArray(likesRequest.data.value?.data) ? likesRequest.data.value.data : []
))
const favoriteDynamics = computed<DynamicItem[]>(() => (
  Array.isArray(favoritesRequest.data.value?.data) ? favoritesRequest.data.value.data : []
))
const repostedDynamics = computed<DynamicItem[]>(() => (
  Array.isArray(repostsRequest.data.value?.data) ? repostsRequest.data.value.data : []
))
const requestLoading = (requestStatus: string, items: DynamicItem[]) => (
  (requestStatus === 'idle' || requestStatus === 'pending') && !items.length
)
const sectionLoading = computed(() => {
  if (activeSection.value === 'likes') {
    return requestLoading(likesRequest.status.value, likedDynamics.value)
  }
  if (activeSection.value === 'favorites') {
    return requestLoading(favoritesRequest.status.value, favoriteDynamics.value)
  }
  if (activeSection.value === 'reposts') {
    return requestLoading(repostsRequest.status.value, repostedDynamics.value)
  }
  return requestLoading(dynamicsRequest.status.value, dynamics.value)
})
const ensureSectionData = async (section: UserSpaceSection) => {
  if (section === 'likes' && canViewLikes.value) {
    await likesRequest.refresh()
  } else if (section === 'favorites' && canViewFavorites.value) {
    await favoritesRequest.refresh()
  } else if (section === 'reposts') {
    await repostsRequest.refresh()
  }
}
if (activeSection.value === 'likes'
  || activeSection.value === 'favorites'
  || activeSection.value === 'reposts') {
  void ensureSectionData(activeSection.value)
}
watch(activeSection, (section) => {
  void ensureSectionData(section)
})
const emptySection = computed(() => {
  if (activeSection.value === 'likes') {
    return {
      label: '公开喜欢',
      title: '暂时没有公开喜欢',
      message: '这个用户还没有公开喜欢任何动态。'
    }
  }
  if (activeSection.value === 'favorites') {
    return {
      label: '公开收藏',
      title: '暂时没有公开收藏',
      message: '这个用户还没有公开收藏任何动态。'
    }
  }
  return {
    label: '公开转发',
    title: '暂时没有公开转发',
    message: '这个用户暂时没有公开转发。'
  }
})
const joinedAt = computed(() => {
  const activities = Array.isArray(space.activities) ? space.activities : []
  return activities.find(item => item.type === 'JOINED')?.occurredAt
    ?? space.profile.createdAt
})
const defaultAvatarUrl = computed(() => systemConfig.value?.defaultAvatarUrl || '/yuban.png')

useSeoMeta({
  title: () => `${space.profile.userName} (@${space.profile.account})`,
  description: () => space.profile.bio?.trim() || `${space.profile.userName}在男娘社区的个人空间`,
  ogTitle: () => `${space.profile.userName} (@${space.profile.account})`,
  ogDescription: () => space.profile.bio?.trim() || `${space.profile.userName}在男娘社区的个人空间`,
  ogImage: () => space.profile.avatarUrl || undefined,
  twitterCard: () => 'summary'
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="user-space-page">
    <UserSpaceBanner
      :profile="space.profile"
      :default-avatar-url="defaultAvatarUrl"
    />
    <UserSpaceNav
      :account="space.profile.account"
      :is-owner="isOwner"
      :active-section="activeSection"
      :show-likes="canViewLikes"
      :show-favorites="canViewFavorites"
      @select="selectSection"
    />
    <Transition
      name="space-section"
      mode="out-in"
    >
      <UserSpaceActivity
        v-if="activeSection === 'activity'"
        key="activity"
        :account="space.profile.account"
        :dynamics="dynamics"
        :default-avatar-url="defaultAvatarUrl"
        :joined-at="joinedAt"
        :loading="sectionLoading"
      />
      <UserSpaceActivity
        v-else-if="activeSection === 'likes'"
        key="likes"
        section-id="likes"
        :account="space.profile.account"
        :dynamics="likedDynamics"
        :default-avatar-url="defaultAvatarUrl"
        :include-joined="false"
        :empty-title="emptySection.title"
        :empty-message="emptySection.message"
        :loading="sectionLoading"
      />
      <UserSpaceActivity
        v-else-if="activeSection === 'favorites'"
        key="favorites"
        section-id="favorites"
        :account="space.profile.account"
        :dynamics="favoriteDynamics"
        :default-avatar-url="defaultAvatarUrl"
        :include-joined="false"
        :empty-title="emptySection.title"
        :empty-message="emptySection.message"
        :loading="sectionLoading"
      />
      <UserSpaceActivity
        v-else
        key="reposts"
        section-id="reposts"
        :account="space.profile.account"
        :dynamics="repostedDynamics"
        :default-avatar-url="defaultAvatarUrl"
        :include-joined="false"
        repost-context
        :empty-title="emptySection.title"
        :empty-message="emptySection.message"
        :loading="sectionLoading"
      />
    </Transition>
  </main>
</template>

<style scoped>
.user-space-page {
  min-height: 100vh;
  min-height: 100dvh;
  overflow-x: clip;
  background: var(--nn-canvas);
}

.space-section-enter-active,
.space-section-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.space-section-enter-from {
  opacity: 0;
  transform: translateY(7px);
}

.space-section-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

@media (prefers-reduced-motion: reduce) {
  .space-section-enter-active,
  .space-section-leave-active {
    transition: none;
  }
}

@media (max-width: 720px) {
}
</style>
