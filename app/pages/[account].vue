  <!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ShieldAlert } from 'lucide-vue-next'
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
import {
  fetchMyVerification,
  isVerificationSuccess,
  useVerificationConfig,
  type VerificationStatus
} from '@/api/verification'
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
  titleKey: 'space.pageTitle'
})

const { t } = useI18n()
const { formatDateTime } = useLocaleIntl()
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
const loginRoute = computed(() => ({
  path: '/taffy',
  query: { login: '1', return_to: route.fullPath }
}))

if (!account) {
  throw createError({
    statusCode: 404,
    statusMessage: t('space.errors.spaceNotFound'),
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
    lazy: true,
    immediate: false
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
  const serverMessage = String(
    (error.value as { data?: { message?: string } }).data?.message
    || error.value.message
    || ''
  )
  const statusMessage = statusCode === 403
    ? serverMessage.includes('账号限制')
      ? serverMessage
      : t('space.errors.spaceBlocked')
    : statusCode === 404
      ? t('space.errors.spaceNotFound')
      : t('space.errors.spaceLoadFailed')
  throw createError({
    statusCode,
    statusMessage,
    message: statusMessage,
    fatal: true
  })
}

const response = data.value
if (!response || !['0', '200'].includes(String(response.code)) || !response.data) {
  throw createError({
    statusCode: 502,
    statusMessage: t('space.errors.spaceInvalid'),
    fatal: true
  })
}

const space = response.data
const accountHandle = computed(() => `@${space.profile.account}`)
type UserSpaceSection = 'activity' | 'photos' | 'likes' | 'favorites' | 'reposts'

const isOwner = computed(() => (
  isLoggedIn.value
  && normalizePublicAccount(session.value?.user.account ?? '')
  === normalizePublicAccount(space.profile.account)
))

/*
 * 同好认证门槛只用于「提前提示」，最终能否私聊仍由后端判断：
 * 关闭同好认证、接口失败或状态未知时一律不做额外限制。
 */
const verificationConfigRequest = useVerificationConfig({ lazy: true })
const myVerificationStatus = ref<VerificationStatus | null>(null)
const chatRequiresVerification = computed(() => (
  isLoggedIn.value
  && verificationConfigRequest.data.value?.enabled === true
  && myVerificationStatus.value !== null
  && myVerificationStatus.value !== 'APPROVED'
))
const loadMyVerificationStatus = async () => {
  if (!import.meta.client) return
  if (!isLoggedIn.value || !accessToken.value || isOwner.value) {
    myVerificationStatus.value = null
    return
  }
  try {
    const mine = await fetchMyVerification($api, accessToken.value)
    if (!isVerificationSuccess(mine) || !mine.data) {
      myVerificationStatus.value = null
      return
    }
    myVerificationStatus.value = mine.data.status
  } catch {
    myVerificationStatus.value = null
  }
}
if (import.meta.client) {
  watch([
    isLoggedIn,
    () => verificationConfigRequest.data.value?.enabled === true
  ], () => {
    void loadMyVerificationStatus()
  }, { immediate: true })
}
const contentRestricted = space.contentRestricted === true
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
    await navigateTo(loginRoute.value)
    return
  }
  if (isOwner.value || followLoading.value) return
  followLoading.value = true
  try {
    const result = await togglePublicUserFollow(
      $api, accessToken.value, space.profile.account
    )
    if (!['0', '200'].includes(String(result.code)) || !result.data) {
      throw new Error(result.message || result.msg || t('space.errors.followFailed'))
    }
    followState.value = result.data
    alertService.success(
      result.data.following ? t('space.toast.followed') : t('space.toast.unfollowed')
    )
  } catch {
    alertService.error(t('space.toast.followFailed'))
  } finally {
    followLoading.value = false
  }
}

const handleFollowClick = async () => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo(loginRoute.value)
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
    if (!isLoggedIn.value) await navigateTo(loginRoute.value)
    return
  }
  blockLoading.value = true
  try {
    const result = blocked
      ? await blockPublicUser($api, accessToken.value, space.profile.account)
      : await unblockPublicUser($api, accessToken.value, space.profile.account)
    if (!['0', '200'].includes(String(result.code)) || !result.data) {
      throw new Error(result.message || result.msg || t('space.errors.blockFailed'))
    }
    blockState.value = result.data
    if (blocked) await loadFollowState()
    alertService.success(blocked ? t('space.toast.blocked') : t('space.toast.unblocked'))
  } catch {
    alertService.error(t('space.toast.blockFailed'))
  } finally {
    blockLoading.value = false
  }
}

const handleBlockClick = async () => {
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo(loginRoute.value)
    return
  }
  if (blockState.value.blocked) {
    await toggleBlock(false)
    return
  }
  blockDialogOpen.value = true
}
const canViewLikes = computed(() => (
  !contentRestricted
  && (showOwnerControls.value || space.profile.likesVisible !== false)
))
const canViewFavorites = computed(() => (
  !contentRestricted
  && (showOwnerControls.value || space.profile.favoritesVisible !== false)
))
const activeSection = computed<UserSpaceSection>(() => {
  if (contentRestricted) return 'activity'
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
  if (contentRestricted) return false
  return requestLoading(dynamicsRequest.status.value, dynamics.value)
})
const ensureSectionData = async (section: UserSpaceSection) => {
  if (contentRestricted) return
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
} else if (!contentRestricted) {
  void dynamicsRequest.refresh()
}
watch(activeSection, (section) => {
  void ensureSectionData(section)
})
if (import.meta.client) {
  watch(isLoggedIn, () => {
    void loadFollowState()
    void loadBlockState()
  }, { immediate: true })
}
const emptySection = computed(() => {
  if (activeSection.value === 'likes') {
    return {
      label: t('space.empty.likesLabel'),
      title: t('space.empty.likesTitle'),
      message: t('space.empty.likesMessage')
    }
  }
  if (activeSection.value === 'favorites') {
    return {
      label: t('space.empty.favoritesLabel'),
      title: t('space.empty.favoritesTitle'),
      message: t('space.empty.favoritesMessage')
    }
  }
  return {
    label: t('space.empty.repostsLabel'),
    title: t('space.empty.repostsTitle'),
    message: t('space.empty.repostsMessage')
  }
})
const joinedAt = computed(() => {
  const activities = Array.isArray(space.activities) ? space.activities : []
  return activities.find(item => item.type === 'JOINED')?.occurredAt
    ?? space.profile.createdAt
})
const defaultAvatarUrl = computed(() => systemConfig.value?.defaultAvatarUrl || '/yuban.png')
const restrictionDeadline = computed(() => {
  const value = space.restriction?.expiresAt
  if (!value) return t('space.restriction.permanent')
  const date = new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`)
  if (Number.isNaN(date.getTime())) return value
  return formatDateTime(date, {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
})

useSeoMeta({
  title: () => `${space.profile.userName} (@${space.profile.account})`,
  description: () => space.profile.bio?.trim()
    || t('space.seo.description', { name: space.profile.userName }),
  ogTitle: () => `${space.profile.userName} (@${space.profile.account})`,
  ogDescription: () => space.profile.bio?.trim()
    || t('space.seo.description', { name: space.profile.userName }),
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
      :chat-requires-verification="chatRequiresVerification"
      :viewer-logged-in="isLoggedIn"
      :can-switch-view="isOwner"
      :visitor-view="viewingAsVisitor"
      @follow="handleFollowClick"
      @block="handleBlockClick"
      @switch-view="viewingAsVisitor = !viewingAsVisitor"
    />

    <section
      v-if="contentRestricted"
      class="space-content-restricted"
      aria-labelledby="space-content-restricted-title"
      role="status"
    >
      <ShieldAlert
        :size="21"
        aria-hidden="true"
      />
      <div>
        <h2 id="space-content-restricted-title">
          {{ t('space.restriction.title') }}
        </h2>
        <p>
          {{ t('space.restriction.message') }}
        </p>
        <p v-if="space.restriction">
          {{ space.restriction.typeLabel }} · {{ space.restriction.reason }} ·
          {{ t('space.restriction.deadline', { time: restrictionDeadline }) }}
        </p>
      </div>
    </section>

    <template v-else>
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
    </template>

    <ConfirmDialog
      v-model:show="unfollowDialogOpen"
      :title="t('space.dialogs.unfollowTitle')"
      :message="t('space.dialogs.unfollowMessage', { handle: accountHandle })"
      :confirm-text="t('space.dialogs.unfollowConfirm')"
      :cancel-text="t('space.dialogs.unfollowCancel')"
      danger
      @confirm="toggleFollow"
    />

    <ConfirmDialog
      v-model:show="blockDialogOpen"
      :title="t('space.dialogs.blockTitle')"
      :message="t('space.dialogs.blockMessage', { handle: accountHandle })"
      :confirm-text="t('space.dialogs.blockConfirm')"
      :cancel-text="t('common.cancel')"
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

.space-content-restricted {
  display: flex;
  width: min(calc(100% - 2rem), 980px);
  align-items: flex-start;
  gap: 0.75rem;
  margin: 1rem auto 3rem;
  padding: 1rem 1.1rem;
  color: var(--nn-text-soft);
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.space-content-restricted > svg {
  flex: 0 0 auto;
  margin-top: 0.1rem;
  color: var(--nn-danger);
}

.space-content-restricted h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.9rem;
}

.space-content-restricted p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.6;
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
