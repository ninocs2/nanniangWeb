  <!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  blockPublicUser,
  fetchPublicUserBlockState,
  fetchPublicUserSpace,
  fetchPublicUserFollowState,
  normalizePublicAccount,
  togglePublicUserFollow,
  unblockPublicUser,
  type PublicUserBlockState,
  type PublicUserFollowState
} from '@/api/users'
import { useSystemConfig } from '@/api/system'
import {
  fetchPublicDynamics,
  fetchPublicUserFavorites,
  fetchPublicUserLikes,
  fetchPublicUserReposts,
  type DynamicItem
} from '@/api/dynamics'
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import UserSpacePhotos from '@/components/user-space/UserSpacePhotos.vue'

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
  () => fetchPublicUserSpace($api, account, accessToken.value || undefined),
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
  const statusCode = [403, 404].includes(Number(error.value.statusCode))
    ? Number(error.value.statusCode)
    : 502
  throw createError({
    statusCode,
    statusMessage: statusCode === 403
      ? '对方已将你拉黑，无法访问该用户空间'
      : statusCode === 404 ? '用户空间不存在' : '用户空间暂时无法加载',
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
type UserSpaceSection = 'activity' | 'photos' | 'likes' | 'favorites' | 'reposts'

const isOwner = computed(() => (
  isLoggedIn.value
  && normalizePublicAccount(session.value?.user.account ?? '')
  === normalizePublicAccount(space.profile.account)
))
const viewingAsVisitor = ref(false)
const showOwnerControls = computed(() => isOwner.value && !viewingAsVisitor.value)
const followState = ref<PublicUserFollowState>({
  following: false,
  followerCount: space.profile.followerCount
})
const followLoading = ref(false)
const unfollowDialogOpen = ref(false)
const blockState = ref<PublicUserBlockState>({ blocked: false })
const blockLoading = ref(false)
const blockDialogOpen = ref(false)

const loadFollowState = async () => {
  if (!isLoggedIn.value || !accessToken.value || isOwner.value) {
    followState.value = {
      following: false,
      followerCount: space.profile.followerCount
    }
    return
  }
  try {
    const result = await fetchPublicUserFollowState($api, accessToken.value, space.profile.account)
    if (result.data) followState.value = result.data
  } catch {
    followState.value.following = false
  }
}

const toggleFollow = async () => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo('/taffy?login=1')
    return
  }
  if (isOwner.value || followLoading.value) return
  followLoading.value = true
  try {
    const result = await togglePublicUserFollow(
      $api, accessToken.value, space.profile.account
    )
    if (!['0', '200'].includes(String(result.code)) || !result.data) {
      throw new Error(result.message || result.msg || '关注操作失败')
    }
    followState.value = result.data
    alertService.success(result.data.following ? '已关注' : '已取消关注')
  } catch {
    alertService.error('关注操作失败，请稍后重试')
  } finally {
    followLoading.value = false
  }
}

const handleFollowClick = async () => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo('/taffy?login=1')
    return
  }
  if (followState.value.following) {
    unfollowDialogOpen.value = true
    return
  }
  await toggleFollow()
}

const loadBlockState = async () => {
  if (!isLoggedIn.value || !accessToken.value || isOwner.value) {
    blockState.value.blocked = false
    return
  }
  try {
    const result = await fetchPublicUserBlockState(
      $api, accessToken.value, space.profile.account
    )
    if (result.data) blockState.value = result.data
  } catch {
    blockState.value.blocked = false
  }
}

const toggleBlock = async (blocked: boolean) => {
  if (!isLoggedIn.value || !accessToken.value || blockLoading.value) {
    if (!isLoggedIn.value) await navigateTo('/taffy?login=1')
    return
  }
  blockLoading.value = true
  try {
    const result = blocked
      ? await blockPublicUser($api, accessToken.value, space.profile.account)
      : await unblockPublicUser($api, accessToken.value, space.profile.account)
    if (!['0', '200'].includes(String(result.code)) || !result.data) {
      throw new Error(result.message || result.msg || '拉黑操作失败')
    }
    blockState.value = result.data
    if (blocked) await loadFollowState()
    alertService.success(blocked ? '已拉黑该用户' : '已解除拉黑')
  } catch {
    alertService.error('拉黑操作失败，请稍后重试')
  } finally {
    blockLoading.value = false
  }
}

const handleBlockClick = async () => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo('/taffy?login=1')
    return
  }
  if (blockState.value.blocked) {
    await toggleBlock(false)
    return
  }
  blockDialogOpen.value = true
}
const canViewLikes = computed(() => (
  showOwnerControls.value || space.profile.likesVisible !== false
))
const canViewFavorites = computed(() => (
  showOwnerControls.value || space.profile.favoritesVisible !== false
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
  if (section === 'photos') return 'photos'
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
  if (section === 'photos') {
    return
  }
  if (section === 'activity') {
    await dynamicsRequest.refresh()
  } else if (section === 'likes' && canViewLikes.value) {
    await likesRequest.refresh()
  } else if (section === 'favorites' && canViewFavorites.value) {
    await favoritesRequest.refresh()
  } else if (section === 'reposts') {
    await repostsRequest.refresh()
  }
}
const handleSpaceActivityChanged = () => {
  void ensureSectionData(activeSection.value)
}
if (activeSection.value === 'likes'
  || activeSection.value === 'favorites'
  || activeSection.value === 'reposts') {
  void ensureSectionData(activeSection.value)
}
watch(activeSection, (section) => {
  void ensureSectionData(section)
})
onMounted(() => {
  void loadFollowState()
  void loadBlockState()
})
watch(isLoggedIn, () => {
  void loadFollowState()
  void loadBlockState()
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
      :follower-count="followState.followerCount"
      :following="followState.following"
      :follow-loading="followLoading"
      :can-follow="!isOwner"
      :blocked="blockState.blocked"
      :block-loading="blockLoading"
      :can-block="!isOwner"
      :can-chat="!isOwner && !space.blockedByOwner && !blockState.blocked"
      :chat-path="`/notifications/chat/${encodeURIComponent(space.profile.account)}`"
      :can-switch-view="isOwner"
      :visitor-view="viewingAsVisitor"
      @follow="handleFollowClick"
      @block="handleBlockClick"
      @switch-view="viewingAsVisitor = !viewingAsVisitor"
    />
    <UserSpaceNav
      :account="space.profile.account"
      :is-owner="showOwnerControls"
      :active-section="activeSection"
      :show-likes="canViewLikes"
      :show-favorites="canViewFavorites"
      @select="selectSection"
    />
    <Transition
      name="space-section"
      mode="out-in"
    >
      <UserSpacePhotos
        v-if="activeSection === 'photos'"
        key="photos"
        :account="space.profile.account"
        :is-owner="showOwnerControls"
      />
      <UserSpaceActivity
        v-else-if="activeSection === 'activity'"
        key="activity"
        :account="space.profile.account"
        :dynamics="dynamics"
        :default-avatar-url="defaultAvatarUrl"
        :joined-at="joinedAt"
        :loading="sectionLoading"
        :blocked-by-owner="space.blockedByOwner"
        :read-only="viewingAsVisitor"
        @changed="handleSpaceActivityChanged"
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
        :blocked-by-owner="space.blockedByOwner"
        :read-only="viewingAsVisitor"
        @changed="handleSpaceActivityChanged"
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
        :blocked-by-owner="space.blockedByOwner"
        :read-only="viewingAsVisitor"
        @changed="handleSpaceActivityChanged"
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
        :blocked-by-owner="space.blockedByOwner"
        :read-only="viewingAsVisitor"
        @changed="handleSpaceActivityChanged"
      />
    </Transition>

    <ConfirmDialog
      v-model:show="unfollowDialogOpen"
      title="取消关注"
      :message="`确定要取消关注 @${space.profile.account} 吗？`"
      confirm-text="确认取关"
      cancel-text="继续关注"
      danger
      @confirm="toggleFollow"
    />

    <ConfirmDialog
      v-model:show="blockDialogOpen"
      title="拉黑用户"
      :message="`拉黑 @${space.profile.account} 后，对方将无法访问你的用户空间。`"
      confirm-text="确认拉黑"
      cancel-text="取消"
      danger
      @confirm="toggleBlock(true)"
    />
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
