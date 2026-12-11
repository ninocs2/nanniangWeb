<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ArrowUp,
  ChevronLeft,
  RefreshCw
} from 'lucide-vue-next'
import {
  cancelInterestCircleMeetupSignup,
  createInterestCircleTalk,
  fetchInterestCircleMembers,
  fetchInterestCirclePosts,
  fetchInterestCircleRoom,
  joinInterestCircle,
  leaveInterestCircle,
  signupInterestCircleMeetup,
  type InterestCircleContentType,
  type InterestCircleMember,
  type InterestCirclePost,
  type InterestCircleRoom
} from '@/api/interestCircles'
import CircleContentComposer from '@/components/circles/CircleContentComposer.vue'
import CircleContentFeed from '@/components/circles/CircleContentFeed.vue'
import CircleFeaturedSection from '@/components/circles/CircleFeaturedSection.vue'
import CircleMembersPanel from '@/components/circles/CircleMembersPanel.vue'
import CircleMeetupPanel from '@/components/circles/CircleMeetupPanel.vue'
import CirclePostDetailDialog from '@/components/circles/CirclePostDetailDialog.vue'
import CirclePublishDock from '@/components/circles/CirclePublishDock.vue'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import { alertService } from '@/utils/alertService'

const route = useRoute()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { t } = useI18n()
const { formatNumber } = useLocaleIntl()
const slug = computed(() => String(route.params.slug || '').trim().toLowerCase())
const {
  data: room,
  status,
  error,
  refresh
} = await useAsyncData(
  () => `interest-circle-room-${slug.value}-${isLoggedIn.value ? 'member' : 'guest'}`,
  () => fetchInterestCircleRoom(
    $api,
    slug.value,
    accessToken.value || undefined
  ),
  { default: () => null as InterestCircleRoom | null }
)

const {
  data: initialFeed,
  error: feedError
} = await useAsyncData(
  () => `interest-circle-feed-${slug.value}-${isLoggedIn.value ? 'member' : 'guest'}`,
  () => fetchInterestCirclePosts($api, slug.value, {
    limit: 30,
    accessToken: accessToken.value || undefined
  }),
  { default: () => null }
)

const {
  data: initialMembers,
  status: memberStatus
} = await useAsyncData(
  () => `interest-circle-members-${slug.value}`,
  () => fetchInterestCircleMembers($api, slug.value, null, 20),
  { default: () => null }
)

const feedItems = ref<InterestCirclePost[]>([])
const feedCursor = ref<string | null>(null)
const feedHasMore = ref(false)
const feedFilter = ref<'ALL' | InterestCircleContentType>('ALL')
const feedLoadingMore = ref(false)
const members = ref<InterestCircleMember[]>([])
const memberCursor = ref<string | null>(null)
const memberHasMore = ref(false)
const memberLoadingMore = ref(false)
const composerOpen = ref(false)
const composerType = ref<InterestCircleContentType>('TALK')
const detailPostId = ref<number | null>(null)
const signupPostId = ref<number | null>(null)
const showLeaveConfirm = ref(false)
const feedFailed = ref(Boolean(feedError.value))
let feedRequestSequence = 0

watch(initialFeed, (page) => {
  if (!page) return
  feedFailed.value = false
  if (feedFilter.value !== 'ALL') {
    void reloadFeed(true)
    return
  }
  feedItems.value = page.items
  feedCursor.value = page.nextCursor
  feedHasMore.value = page.hasMore
}, { immediate: true })

watch(initialMembers, (page) => {
  if (!page) return
  members.value = page.items
  memberCursor.value = page.nextCursor
  memberHasMore.value = page.hasMore
}, { immediate: true })

const talkInput = ref('')
const composerInput = ref<HTMLInputElement | null>(null)
const heroRef = ref<HTMLElement | null>(null)
const heroImageIndex = ref(0)
const heroImageLoaded = ref(false)
const heroHasLoadedOnce = ref(false)
const heroInViewport = ref(false)
const joining = ref(false)
const sending = ref(false)
let heroObserver: IntersectionObserver | undefined
let heroTimer: ReturnType<typeof setInterval> | undefined
let heroStartTimer: ReturnType<typeof setTimeout> | undefined
let heroErrorTimer: ReturnType<typeof setTimeout> | undefined
const heroPreloaded = new Map<string, HTMLImageElement>()
const loading = computed(() => (
  (status.value === 'idle' || status.value === 'pending') && !room.value
))
const accent = computed(() => safeAccent(room.value?.accentColor || ''))
const heroImages = computed(() => (
  room.value?.backgroundImages?.filter(Boolean) ?? []
))
const currentHeroImage = computed(() => (
  heroImages.value[heroImageIndex.value] || ''
))
const showHeroImageSkeleton = computed(() => (
  Boolean(currentHeroImage.value)
  && !heroImageLoaded.value
  && !heroHasLoadedOnce.value
))
const presence = computed(() => {
  if (!room.value) return ''
  if (room.value.memberCount === 0) return t('circles.room.presenceEmpty')
  return t('circles.room.presence', { count: formatNumber(room.value.memberCount) })
})
const memberLoading = computed(() => (
  (memberStatus.value === 'idle' || memberStatus.value === 'pending')
  && !members.value.length
))
const feedUnavailable = computed(() => feedFailed.value && !feedItems.value.length)

watch(accessToken, () => {
  if (import.meta.client) void refresh()
})

const stopHeroRotation = () => {
  if (heroTimer) clearInterval(heroTimer)
  if (heroStartTimer) clearTimeout(heroStartTimer)
  heroTimer = undefined
  heroStartTimer = undefined
}

const loadHeroImage = (url: string) => {
  const cached = heroPreloaded.get(url)
  if (cached) return Promise.resolve(cached)
  const image = new Image()
  image.decoding = 'async'
  image.src = url
  heroPreloaded.set(url, image)
  return Promise.resolve(image)
}

const preloadNextHeroImage = () => {
  if (heroImages.value.length < 2) return
  const nextUrl = heroImages.value[
    (heroImageIndex.value + 1) % heroImages.value.length
  ]
  if (nextUrl) void loadHeroImage(nextUrl)
}

const advanceHeroImage = async () => {
  if (
    heroImages.value.length < 2
    || !heroInViewport.value
    || document.visibilityState !== 'visible'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return
  }
  const nextIndex = (heroImageIndex.value + 1) % heroImages.value.length
  const nextUrl = heroImages.value[nextIndex]
  if (!nextUrl) return
  const image = await loadHeroImage(nextUrl)
  try {
    if (!image.complete) {
      await new Promise<void>((resolve, reject) => {
        image.addEventListener('load', () => resolve(), { once: true })
        image.addEventListener('error', () => reject(), { once: true })
      })
    }
    if (!image.naturalWidth) return
    heroImageIndex.value = nextIndex
    heroImageLoaded.value = true
    heroHasLoadedOnce.value = true
    preloadNextHeroImage()
  } catch {
    // 单张背景失败时保留当前图片，下一轮再尝试。
  }
}

const startHeroRotation = () => {
  stopHeroRotation()
  if (
    heroImages.value.length < 2
    || !heroInViewport.value
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return
  }
  heroStartTimer = setTimeout(() => {
    void advanceHeroImage()
    heroTimer = setInterval(() => void advanceHeroImage(), 10000)
  }, 5500)
}

const observeHero = () => {
  heroObserver?.disconnect()
  if (!heroRef.value) return
  if (!('IntersectionObserver' in window)) {
    heroInViewport.value = true
    startHeroRotation()
    return
  }
  heroObserver = new IntersectionObserver((entries) => {
    heroInViewport.value = entries.some(entry => entry.isIntersecting)
    startHeroRotation()
  }, { rootMargin: '80px' })
  heroObserver.observe(heroRef.value)
}

watch(heroImages, () => {
  heroImageIndex.value = 0
  heroImageLoaded.value = false
  heroHasLoadedOnce.value = false
  heroPreloaded.clear()
  if (import.meta.client) void nextTick(observeHero)
}, { immediate: true })

onMounted(() => {
  void nextTick(observeHero)
})

onBeforeUnmount(() => {
  stopHeroRotation()
  heroObserver?.disconnect()
  if (heroErrorTimer) clearTimeout(heroErrorTimer)
})

useHead(() => ({
  title: room.value
    ? t('circles.room.seoTitle', { name: room.value.name })
    : t('circles.pageTitle'),
  meta: [{
    name: 'description',
    content: room.value?.description || t('circles.room.seoDescriptionFallback')
  }]
}))

const safeAccent = (value: string) => (
  /^#[0-9a-f]{6}$/i.test(value) ? value : '#a88f79'
)

const handleHeroImageLoad = () => {
  heroImageLoaded.value = true
  heroHasLoadedOnce.value = true
  preloadNextHeroImage()
}

const handleHeroImageError = () => {
  heroImageLoaded.value = false
  if (heroImages.value.length < 2) return
  if (heroErrorTimer) clearTimeout(heroErrorTimer)
  heroErrorTimer = setTimeout(() => void advanceHeroImage(), 1200)
}

const goToLogin = () => navigateTo({
  path: '/taffy',
  query: { login: '1', return_to: route.fullPath }
})

const applyMembership = (joined: boolean, memberCount: number) => {
  if (!room.value) return
  room.value = {
    ...room.value,
    joined,
    memberCount
  }
}

const joinRoom = async () => {
  await ensureMembership()
}

const leaveRoom = async () => {
  if (!accessToken.value || !room.value || joining.value) return
  joining.value = true
  try {
    const membership = await leaveInterestCircle(
      $api,
      slug.value,
      accessToken.value
    )
    applyMembership(membership.joined, membership.memberCount)
    await Promise.all([
      reloadFeed(true),
      reloadMembers(true)
    ])
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    joining.value = false
  }
}

const submitTalk = async () => {
  const content = talkInput.value.trim()
  if (!content || sending.value || !room.value) return
  if (!isLoggedIn.value || !accessToken.value) {
    await goToLogin()
    return
  }
  if (content.length > 500) {
    alertService.warning(t('circles.room.talkTooLong'))
    return
  }

  sending.value = true
  try {
    if (!room.value.joined) {
      const membership = await joinInterestCircle(
        $api,
        slug.value,
        accessToken.value
      )
      applyMembership(membership.joined, membership.memberCount)
    }
    await createInterestCircleTalk(
      $api,
      slug.value,
      accessToken.value,
      content
    )
    talkInput.value = ''
    feedFilter.value = 'TALK'
    await Promise.all([
      refresh(),
      reloadFeed(true)
    ])
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    sending.value = false
  }
}

const reloadFeed = async (reset = false) => {
  if (!reset && feedLoadingMore.value) return
  const requestId = ++feedRequestSequence
  if (!reset) feedLoadingMore.value = true
  try {
    const page = await fetchInterestCirclePosts($api, slug.value, {
      type: feedFilter.value === 'ALL' ? null : feedFilter.value,
      cursor: reset ? null : feedCursor.value,
      limit: 30,
      accessToken: accessToken.value || undefined
    })
    if (requestId !== feedRequestSequence) return
    feedItems.value = reset
      ? page.items
      : [...feedItems.value, ...page.items]
    feedCursor.value = page.nextCursor
    feedHasMore.value = page.hasMore
    feedFailed.value = false
  } catch {
    feedFailed.value = true
    // 全局请求层负责显示服务端错误。
  } finally {
    if (requestId === feedRequestSequence) feedLoadingMore.value = false
  }
}

const changeFeedFilter = async (value: 'ALL' | InterestCircleContentType) => {
  if (feedFilter.value === value) return
  feedFilter.value = value
  await reloadFeed(true)
}

const reloadMembers = async (reset = false) => {
  if (!reset && memberLoadingMore.value) return
  if (!reset) memberLoadingMore.value = true
  try {
    const page = await fetchInterestCircleMembers(
      $api,
      slug.value,
      reset ? null : memberCursor.value,
      20
    )
    members.value = reset ? page.items : [...members.value, ...page.items]
    memberCursor.value = page.nextCursor
    memberHasMore.value = page.hasMore
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    memberLoadingMore.value = false
  }
}

const ensureMembership = async () => {
  if (!isLoggedIn.value || !accessToken.value) {
    await goToLogin()
    return false
  }
  if (room.value?.joined) return true
  if (!room.value || joining.value) return false
  joining.value = true
  try {
    const membership = await joinInterestCircle(
      $api,
      slug.value,
      accessToken.value
    )
    applyMembership(membership.joined, membership.memberCount)
    await Promise.all([
      reloadFeed(true),
      reloadMembers(true)
    ])
    return membership.joined
  } catch {
    return false
  } finally {
    joining.value = false
  }
}

const openComposer = async (type: InterestCircleContentType) => {
  if (!(await ensureMembership())) return
  composerType.value = type
  composerOpen.value = true
}

const handleComposerSubmitted = async (post: InterestCirclePost) => {
  composerOpen.value = false
  feedFilter.value = post.contentType === 'MEETUP'
    ? 'MEETUP'
    : post.contentType === 'DISCOVERY'
      ? 'DISCOVERY'
      : post.contentType === 'RECOMMENDATION'
        ? 'RECOMMENDATION'
        : 'TALK'
  await Promise.all([
    reloadFeed(true),
    refresh()
  ])
}

const applyPostUpdate = (updated: InterestCirclePost) => {
  feedItems.value = feedItems.value.map(post => (
    post.id === updated.id ? { ...post, ...updated } : post
  ))
  if (!room.value) return
  room.value = {
    ...room.value,
    talks: room.value.talks.map(post => (
      post.id === updated.id ? { ...post, ...updated } : post
    )),
    meetups: room.value.meetups.map(post => (
      post.id === updated.id ? { ...post, ...updated } : post
    ))
  }
}

const toggleSignup = async (post: InterestCirclePost) => {
  if (signupPostId.value !== null) return
  if (!accessToken.value) {
    await goToLogin()
    return
  }
  if (!post.joinedByViewer && !(await ensureMembership())) return
  signupPostId.value = post.id
  try {
    const result = post.joinedByViewer
      ? await cancelInterestCircleMeetupSignup(
          $api,
          slug.value,
          post.id,
          accessToken.value
        )
      : await signupInterestCircleMeetup(
          $api,
          slug.value,
          post.id,
          accessToken.value
        )
    applyPostUpdate({
      ...post,
      participantCount: result.participantCount,
      capacity: result.capacity,
      joinedByViewer: result.joined,
      recruitStatus: result.recruitStatus
    })
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    signupPostId.value = null
  }
}

const reloadPage = async () => {
  await Promise.all([
    refresh(),
    reloadFeed(true),
    reloadMembers(true)
  ])
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="room-page">
    <div
      v-if="loading"
      class="room-loading"
    >
      <span class="nn-skeleton room-loading-kicker" />
      <span class="nn-skeleton room-loading-title" />
      <span class="nn-skeleton room-loading-line" />
    </div>

    <div
      v-else-if="error || !room"
      class="room-error"
      role="alert"
    >
      <RefreshCw :size="25" />
      <strong>{{ t('circles.room.errorTitle') }}</strong>
      <p>{{ t('circles.room.errorText') }}</p>
      <div>
        <NuxtLink to="/circles">
          {{ t('circles.room.errorBack') }}
        </NuxtLink>
        <button
          type="button"
          @click="reloadPage()"
        >
          {{ t('circles.room.errorRetry') }}
        </button>
      </div>
    </div>

    <template v-else>
      <section
        ref="heroRef"
        class="room-hero"
        :style="{ '--room-accent': accent }"
      >
        <div
          v-if="heroImages.length"
          class="hero-media"
          aria-hidden="true"
        >
          <Transition
            name="hero-image"
            mode="out-in"
          >
            <img
              v-if="currentHeroImage"
              :key="currentHeroImage"
              :src="currentHeroImage"
              alt=""
              decoding="async"
              :class="{ loaded: heroImageLoaded }"
              @load="handleHeroImageLoad"
              @error="handleHeroImageError"
            >
          </Transition>
          <span
            v-if="showHeroImageSkeleton"
            class="hero-image-skeleton"
          />
          <span class="hero-image-scrim" />
        </div>

        <NuxtLink
          to="/circles"
          class="room-back"
        >
          <ChevronLeft :size="17" />
          {{ t('circles.room.back') }}
        </NuxtLink>

        <div class="room-hero-copy">
          <span
            class="room-hero-stamp"
            aria-hidden="true"
          >
            <UIcon :name="room.icon || 'i-lucide-door-open'" />
          </span>
          <p class="room-presence">
            {{ presence }}
          </p>
          <h1>{{ room.name }}</h1>
          <p class="room-description">
            {{ room.description }}
          </p>
          <div class="room-membership">
            <button
              v-if="!room.joined"
              type="button"
              :disabled="joining"
              @click="joinRoom"
            >
              {{ joining ? t('circles.room.joining') : t('circles.room.join') }}
            </button>
            <button
              v-else
              type="button"
              class="room-leave"
              :disabled="joining"
              @click="showLeaveConfirm = true"
            >
              {{ t('circles.room.joinedLeave') }}
            </button>
          </div>
        </div>
      </section>

      <main class="room-body">
        <CirclePublishDock
          :style="{ '--circle-accent': accent }"
          @select="openComposer"
        />

        <div
          v-if="feedUnavailable"
          class="feed-warning"
          role="alert"
        >
          {{ t('circles.room.feedUnavailable') }}
          <button
            type="button"
            @click="reloadFeed(true)"
          >
            {{ t('circles.room.feedReload') }}
          </button>
        </div>

        <div class="room-layout">
          <div class="room-main">
            <CircleFeaturedSection
              :posts="feedItems.slice(0, 3)"
              :accent-color="room.accentColor"
              @compose="openComposer('TALK')"
            />

            <CircleContentFeed
              :posts="feedItems"
              :accent-color="room.accentColor"
              :filter="feedFilter"
              :has-more="feedHasMore"
              :loading-more="feedLoadingMore"
              @filter-change="changeFeedFilter"
              @load-more="reloadFeed()"
              @open-post="post => detailPostId = post.id"
              @signup="toggleSignup"
              @cancel-signup="toggleSignup"
            />
          </div>

          <aside
            class="room-aside"
            :aria-label="t('circles.room.asideLabel')"
          >
            <CircleMeetupPanel
              :meetups="room.meetups"
              :accent-color="room.accentColor"
              @open-post="post => detailPostId = post.id"
              @signup="toggleSignup"
              @cancel-signup="toggleSignup"
            />

            <CircleMembersPanel
              :members="members"
              :total-count="room.memberCount"
              :has-more="memberHasMore"
              :loading="memberLoading || memberLoadingMore"
              @load-more="reloadMembers()"
            />
          </aside>
        </div>
      </main>

      <form
        class="room-composer"
        @submit.prevent="submitTalk"
      >
        <input
          ref="composerInput"
          v-model="talkInput"
          maxlength="500"
          autocomplete="off"
          :aria-label="t('circles.room.talkPlaceholder')"
          :placeholder="t('circles.room.talkPlaceholder')"
          :disabled="sending"
        >
        <button
          type="submit"
          :disabled="sending || !talkInput.trim()"
          :aria-label="t('circles.room.sendLabel')"
        >
          <ArrowUp :size="19" />
        </button>
      </form>

      <CircleContentComposer
        :show="composerOpen"
        :slug="slug"
        :type="composerType"
        :accent-color="accent"
        @close="composerOpen = false"
        @submitted="handleComposerSubmitted"
      />

      <CirclePostDetailDialog
        :show="detailPostId !== null"
        :slug="slug"
        :post-id="detailPostId"
        :accent-color="accent"
        :joined="room.joined"
        @close="detailPostId = null"
        @updated="applyPostUpdate"
        @join-required="ensureMembership"
      />

      <ConfirmDialog
        v-model:show="showLeaveConfirm"
        :title="t('circles.room.leaveConfirmTitle')"
        :message="t('circles.room.leaveConfirmMessage')"
        :confirm-text="t('circles.room.leaveConfirmOk')"
        :cancel-text="t('circles.room.leaveConfirmCancel')"
        danger
        @confirm="leaveRoom"
      />
    </template>
  </div>
</template>

<style scoped>
.room-page {
  min-height: 100vh;
  min-height: 100dvh;
  padding-bottom: 5rem;
  color: var(--nn-room-text);
  background: var(--nn-room-canvas);
}

.room-hero {
  position: relative;
  display: flex;
  min-height: min(58vh, 560px);
  flex-direction: column;
  padding: 1.5rem clamp(1rem, 5vw, 4rem) 3rem;
  overflow: hidden;
  isolation: isolate;
  background:
    radial-gradient(
      circle at 78% 8%,
      color-mix(in srgb, var(--room-accent) 30%, transparent),
      transparent 36rem
    ),
    radial-gradient(
      circle at 8% 105%,
      color-mix(in srgb, var(--room-accent) 12%, transparent),
      transparent 28rem
    ),
    linear-gradient(
      165deg,
      var(--nn-room-panel-strong),
      var(--nn-room-canvas) 68%
    );
  border-bottom: 1px solid var(--nn-room-line);
}

.room-hero::after {
  z-index: 1;
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 120px;
  content: "";
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    transparent,
    color-mix(in srgb, var(--nn-room-canvas) 88%, transparent)
  );
}

.hero-media,
.hero-media img,
.hero-image-scrim,
.hero-image-skeleton {
  position: absolute;
  inset: 0;
}

.hero-media {
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.hero-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  filter: saturate(0.72) contrast(0.96);
  transform: scale(1.015);
  transition:
    opacity 0.8s ease,
    transform 1.4s var(--nn-room-ease);
}

.hero-media img.loaded {
  opacity: 0.4;
  transform: scale(1);
}

.hero-image-scrim {
  background:
    linear-gradient(
      90deg,
      var(--nn-room-canvas) 0%,
      color-mix(in srgb, var(--nn-room-canvas) 74%, transparent) 55%,
      transparent 100%
    ),
    linear-gradient(
      0deg,
      var(--nn-room-canvas) 0%,
      color-mix(in srgb, var(--nn-room-canvas) 58%, transparent) 42%,
      transparent 82%
    );
}

.hero-image-skeleton {
  background:
    linear-gradient(
      100deg,
      color-mix(in srgb, var(--nn-room-panel-strong) 92%, transparent) 20%,
      color-mix(in srgb, var(--nn-room-text) 7%, transparent) 38%,
      color-mix(in srgb, var(--nn-room-panel-strong) 92%, transparent) 56%
    );
  background-size: 220% 100%;
  animation: hero-image-shimmer 1.5s ease-in-out infinite;
}

.hero-image-enter-active,
.hero-image-leave-active {
  transition: opacity 0.72s ease;
}

.hero-image-enter-from,
.hero-image-leave-to {
  opacity: 0;
}

@keyframes hero-image-shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: -100% 0;
  }
}

.room-back {
  display: inline-flex;
  position: relative;
  z-index: 2;
  width: fit-content;
  align-items: center;
  gap: 0.15rem;
  color: var(--nn-room-text-dim);
  font-size: 0.78rem;
  text-decoration: none;
  transition: color 0.18s ease;
  animation: nn-room-reveal 380ms var(--nn-room-ease) both;
}

.room-back:hover {
  color: var(--nn-room-text);
}

.room-hero-copy {
  display: grid;
  position: relative;
  z-index: 2;
  width: min(100%, 920px);
  gap: 0.65rem;
  margin: auto 0 0;
  animation: nn-room-reveal 500ms var(--nn-room-ease) 40ms both;
}

.room-hero-stamp {
  color: var(--room-accent);
  opacity: 0.56;
}

.room-hero-stamp :deep(.iconify) {
  width: 20px;
  height: 20px;
}

.room-presence {
  margin: 0;
  color: var(--nn-room-text-dim);
  font-size: 0.74rem;
}

.room-hero h1 {
  max-width: 900px;
  margin: 0;
  color: var(--nn-room-text);
  font-size: clamp(2.8rem, 8vw, 6.2rem);
  font-weight: 650;
  line-height: 0.96;
  letter-spacing: -0.045em;
}

.room-description {
  max-width: 620px;
  margin: 0.5rem 0 0;
  color: var(--nn-room-text-soft);
  font-size: clamp(0.9rem, 2vw, 1.05rem);
  line-height: 1.75;
}

.room-membership {
  display: flex;
  margin-top: 1rem;
}

.room-membership button {
  min-height: 38px;
  padding: 0 1rem;
  color: var(--nn-room-active-text);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-room-active);
  border: 0;
  border-radius: 999px;
  transition:
    filter 0.22s ease,
    transform 0.22s var(--nn-room-ease),
    background-color 0.22s ease;
}

.room-membership button:disabled {
  cursor: wait;
  opacity: 0.6;
}

@media (hover: hover) and (pointer: fine) {
  .room-membership button:not(:disabled):hover {
    filter: brightness(1.05);
    transform: translateY(-1px);
  }
}

.room-membership button:not(:disabled):active {
  transform: scale(0.97);
}

.room-membership .room-leave {
  color: var(--nn-room-text-dim);
  font-weight: 500;
  background: transparent;
  border: 1px solid var(--nn-room-line);
}

.room-body {
  display: grid;
  position: relative;
  z-index: 2;
  width: min(100%, 1180px);
  gap: 0.9rem;
  margin: -1rem auto 0;
  padding: 0 1.1rem 1.6rem;
}

.feed-warning {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.7rem 0.9rem;
  color: var(--nn-room-text-soft);
  font-size: 0.72rem;
  background: color-mix(in srgb, #c9788a 9%, var(--nn-room-panel));
  border: 1px solid color-mix(in srgb, #c9788a 24%, var(--nn-room-line));
  border-radius: 12px;
}

.feed-warning button {
  flex: 0 0 auto;
  padding: 0.25rem 0.6rem;
  color: var(--nn-room-text-soft);
  font: inherit;
  font-size: 0.66rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.room-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 310px;
  align-items: start;
  gap: 0.9rem;
}

.room-main,
.room-aside {
  display: grid;
  min-width: 0;
  gap: 0.9rem;
}

.room-aside {
  position: sticky;
  top: 1rem;
}

.room-composer {
  display: flex;
  position: sticky;
  bottom: 1rem;
  z-index: 20;
  width: min(calc(100% - 2rem), 720px);
  min-height: 48px;
  align-items: center;
  gap: 0.5rem;
  padding: 0.32rem 0.35rem 0.32rem 1rem;
  margin: 0 auto;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 999px;
  box-shadow: var(--nn-room-shadow-hover);
  backdrop-filter: blur(18px);
  animation: nn-room-reveal 420ms var(--nn-room-ease) 360ms both;
}

.room-composer input {
  min-width: 0;
  flex: 1;
  color: var(--nn-room-text);
  font: inherit;
  font-size: 0.84rem;
  background: transparent;
  border: 0;
  outline: 0;
}

.room-composer input::placeholder {
  color: var(--nn-room-text-dim);
}

.room-composer button {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  color: var(--nn-room-active-text);
  cursor: pointer;
  background: var(--nn-room-active);
  border: 0;
  border-radius: 50%;
  place-items: center;
  transition:
    filter 0.2s ease,
    transform 0.2s var(--nn-room-ease),
    opacity 0.2s ease;
}

@media (hover: hover) and (pointer: fine) {
  .room-composer button:not(:disabled):hover {
    filter: brightness(1.06);
    transform: translateY(-1px);
  }
}

.room-composer button:not(:disabled):active {
  transform: scale(0.96);
}

.room-composer button:disabled {
  cursor: default;
  opacity: 0.34;
}

.room-loading,
.room-error {
  display: grid;
  width: min(calc(100% - 2rem), 960px);
  min-height: 70vh;
  align-content: center;
  gap: 0.8rem;
  margin: 0 auto;
}

.room-loading-kicker {
  width: 84px;
  height: 12px;
}

.room-loading-title {
  width: min(70%, 520px);
  height: 72px;
}

.room-loading-line {
  width: min(48%, 340px);
  height: 14px;
}

.room-error {
  justify-items: start;
  color: var(--nn-room-text-dim);
}

.room-error strong {
  color: var(--nn-room-text);
  font-size: 1.15rem;
}

.room-error p {
  margin: 0;
  font-size: 0.84rem;
}

.room-error div {
  display: flex;
  gap: 0.6rem;
  margin-top: 0.4rem;
}

.room-error a,
.room-error button {
  min-height: 34px;
  padding: 0 0.85rem;
  color: var(--nn-room-text);
  font: inherit;
  font-size: 0.76rem;
  line-height: 34px;
  text-decoration: none;
  cursor: pointer;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

@media (max-width: 960px) {
  .room-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .room-aside {
    position: static;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .room-page {
    padding-bottom: 7rem;
  }

  .room-hero {
    min-height: min(50vh, 460px);
    padding: 1rem 1rem 2rem;
  }

  .room-hero h1 {
    font-size: clamp(2.65rem, 15vw, 4.4rem);
  }

  .room-body {
    margin-top: -0.45rem;
    padding: 0.85rem 0.75rem 1.25rem;
  }

  .room-aside {
    grid-template-columns: minmax(0, 1fr);
  }

  .room-composer {
    bottom: calc(66px + env(safe-area-inset-bottom));
    width: calc(100% - 1.5rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .room-back,
  .room-hero-copy,
  .room-membership button,
  .room-composer,
  .room-composer button {
    animation: none;
    transition: none;
  }

  .hero-media img,
  .hero-image-skeleton,
  .hero-image-enter-active,
  .hero-image-leave-active {
    animation: none;
    transition: none;
  }

  .room-membership button:not(:disabled):active,
  .room-composer button:not(:disabled):active {
    transform: none;
  }
}
</style>
