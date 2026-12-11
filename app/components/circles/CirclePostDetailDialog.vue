<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarDays,
  MapPin,
  UsersRound,
  X
} from 'lucide-vue-next'
import {
  cancelInterestCircleMeetupSignup,
  fetchInterestCircleMeetupParticipants,
  fetchInterestCirclePost,
  signupInterestCircleMeetup,
  type InterestCircleMember,
  type InterestCirclePost
} from '@/api/interestCircles'
import {
  circleContentKind,
  circleKindLabelKeys,
  circlePostImages,
  circleRecruitStatusLabelKey,
  circleTimeFormat,
  safeCircleAccent
} from '@/utils/interestCircleUi'

const props = defineProps<{
  show: boolean
  slug: string
  postId: number | null
  accentColor: string
  joined: boolean
}>()

const emit = defineEmits<{
  close: []
  updated: [post: InterestCirclePost]
  joinRequired: []
}>()

const { $api } = useNuxtApp()
const { accessToken } = useAuthSession()
const { t } = useI18n()
const { formatDateTime, formatNumber } = useLocaleIntl()
const route = useRoute()
const post = ref<InterestCirclePost | null>(null)
const participants = ref<InterestCircleMember[]>([])
const participantsCursor = ref<string | null>(null)
const participantsHasMore = ref(false)
const loading = ref(false)
const loadingParticipants = ref(false)
const acting = ref(false)
const accent = computed(() => safeCircleAccent(props.accentColor))
const kind = computed(() => circleContentKind(
  post.value || { contentType: 'TALK' } as InterestCirclePost,
  'share'
))
const isMeetup = computed(() => kind.value === 'meetup')
const isFull = computed(() => (
  String(post.value?.recruitStatus || '').toUpperCase() === 'FULL'
))
const isEnded = computed(() => (
  String(post.value?.recruitStatus || '').toUpperCase() === 'ENDED'
))

const circleTime = (value: string | null | undefined) => formatDateTime(value, circleTimeFormat)
const statusLabel = (value: string | null | undefined) => t(circleRecruitStatusLabelKey(value))

const close = () => {
  if (acting.value) return
  emit('close')
}

const loadParticipants = async (reset = false) => {
  if (!post.value || !isMeetup.value || loadingParticipants.value) return
  loadingParticipants.value = true
  try {
    const page = await fetchInterestCircleMeetupParticipants(
      $api,
      props.slug,
      post.value.id,
      reset ? null : participantsCursor.value,
      20
    )
    participants.value = reset
      ? page.items
      : [...participants.value, ...page.items]
    participantsCursor.value = page.nextCursor
    participantsHasMore.value = page.hasMore
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    loadingParticipants.value = false
  }
}

const load = async () => {
  if (!props.show || !props.postId || loading.value) return
  loading.value = true
  post.value = null
  participants.value = []
  participantsCursor.value = null
  participantsHasMore.value = false
  try {
    post.value = await fetchInterestCirclePost(
      $api,
      props.slug,
      props.postId,
      accessToken.value || undefined
    )
    if (isMeetup.value) await loadParticipants(true)
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    loading.value = false
  }
}

const goToLogin = () => navigateTo({
  path: '/taffy',
  query: { login: '1', return_to: route.fullPath }
})

const toggleSignup = async () => {
  if (!post.value || acting.value) return
  if (!accessToken.value) {
    await goToLogin()
    return
  }
  if (!props.joined && !post.value.joinedByViewer) {
    emit('joinRequired')
    return
  }
  acting.value = true
  try {
    const result = post.value.joinedByViewer
      ? await cancelInterestCircleMeetupSignup(
          $api,
          props.slug,
          post.value.id,
          accessToken.value
        )
      : await signupInterestCircleMeetup(
          $api,
          props.slug,
          post.value.id,
          accessToken.value
        )
    post.value = {
      ...post.value,
      participantCount: result.participantCount,
      capacity: result.capacity,
      joinedByViewer: result.joined,
      recruitStatus: result.recruitStatus
    }
    emit('updated', post.value)
    await loadParticipants(true)
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    acting.value = false
  }
}

// 滚动锁交给共享 composable：与发布弹窗、媒体灯箱叠加时不会互相清空锁。
const bodyScroll = useBodyScrollLock()

watch(
  () => [props.show, props.postId] as const,
  () => {
    if (!props.show) {
      bodyScroll.unlock()
      return
    }
    bodyScroll.lock()
    void load()
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  bodyScroll.unlock()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="detail-fade">
      <div
        v-if="show"
        class="detail-backdrop"
        role="presentation"
        @click.self="close"
      >
        <section
          class="detail-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="circle-post-detail-title"
          :style="{ '--circle-accent': accent }"
        >
          <button
            type="button"
            class="detail-close"
            :aria-label="t('circles.detail.close')"
            @click="close"
          >
            <X :size="18" />
          </button>

          <div
            v-if="loading"
            class="detail-loading"
          >
            <span class="nn-skeleton" />
            <span class="nn-skeleton" />
            <span class="nn-skeleton" />
          </div>

          <article
            v-else-if="post"
            class="detail-post"
          >
            <header class="detail-author">
              <NuxtLink :to="`/@${post.userAccount}`">
                <img
                  :src="post.avatarUrl || '/yuban.png'"
                  :alt="t('circles.feed.avatarAlt', { name: post.userName })"
                >
                <span>
                  <strong>{{ post.userName }}</strong>
                  <small>{{ circleTime(post.createdAt) }}</small>
                </span>
              </NuxtLink>
              <span class="detail-kind">{{ t(circleKindLabelKeys[kind]) }}</span>
            </header>

            <h2 id="circle-post-detail-title">
              {{
                post.title
                  || t('circles.detail.untitled', { kind: t(circleKindLabelKeys[kind]) })
              }}
            </h2>

            <div
              v-if="isMeetup"
              class="detail-meetup"
            >
              <span>
                <CalendarDays :size="15" />
                {{ post.meetupAt ? circleTime(post.meetupAt) : t('circles.detail.timeTbd') }}
              </span>
              <span>
                <MapPin :size="15" />
                {{ post.location || t('circles.detail.locationTbd') }}
              </span>
              <span>
                <UsersRound :size="15" />
                {{
                  t('circles.detail.participantRatio', {
                    count: formatNumber(post.participantCount || 0),
                    capacity: formatNumber(post.capacity || 0)
                  })
                }}
              </span>
              <strong>{{ statusLabel(post.recruitStatus) }}</strong>
            </div>

            <p class="detail-content">
              {{ post.content }}
            </p>

            <div
              v-if="circlePostImages(post).length"
              class="detail-images"
            >
              <img
                v-for="image in circlePostImages(post)"
                :key="image"
                :src="image"
                alt=""
                loading="lazy"
              >
            </div>

            <button
              v-if="isMeetup"
              type="button"
              class="signup-action"
              :class="{ secondary: post.joinedByViewer }"
              :disabled="acting || (!post.joinedByViewer && (isFull || isEnded))"
              @click="toggleSignup"
            >
              {{
                acting
                  ? t('circles.detail.acting')
                  : post.joinedByViewer
                    ? t('circles.detail.cancelSignup')
                    : isFull
                      ? t('circles.detail.full')
                      : isEnded
                        ? t('circles.detail.ended')
                        : !joined
                          ? t('circles.detail.joinFirst')
                          : t('circles.detail.signup')
              }}
            </button>

            <section
              v-if="isMeetup"
              class="participant-section"
            >
              <header>
                <h3>{{ t('circles.detail.participantsTitle') }}</h3>
                <span>{{
                  t('circles.detail.participantCount', {
                    count: formatNumber(post.participantCount || 0)
                  })
                }}</span>
              </header>
              <div
                v-if="participants.length"
                class="participant-list"
              >
                <NuxtLink
                  v-for="member in participants"
                  :key="member.account"
                  :to="`/@${member.account}`"
                >
                  <img
                    :src="member.avatarUrl || '/yuban.png'"
                    :alt="t('circles.members.avatarAlt', { name: member.userName })"
                    loading="lazy"
                  >
                  <span>{{ member.userName }}</span>
                </NuxtLink>
              </div>
              <p v-else>
                {{ t('circles.detail.noParticipants') }}
              </p>
              <button
                v-if="participantsHasMore"
                type="button"
                class="participant-more"
                :disabled="loadingParticipants"
                @click="loadParticipants()"
              >
                {{
                  loadingParticipants
                    ? t('circles.detail.loadingMore')
                    : t('circles.detail.loadMore')
                }}
              </button>
            </section>
          </article>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.detail-backdrop {
  display: grid;
  position: fixed;
  z-index: 90;
  padding: 1rem;
  background: rgb(4 4 5 / 70%);
  place-items: center;
  inset: 0;
  backdrop-filter: blur(12px);
}

.detail-dialog {
  position: relative;
  width: min(100%, 760px);
  max-height: min(88vh, 900px);
  overflow: auto;
  color: var(--nn-room-text);
  background:
    radial-gradient(
      circle at 100% 0%,
      color-mix(in srgb, var(--circle-accent) 13%, transparent),
      transparent 24rem
    ),
    var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 22px;
  box-shadow: 0 34px 90px rgb(0 0 0 / 52%);
}

.detail-close {
  display: grid;
  position: absolute;
  z-index: 2;
  top: 1rem;
  right: 1rem;
  width: 36px;
  height: 36px;
  color: var(--nn-room-text-dim);
  cursor: pointer;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line);
  border-radius: 50%;
  place-items: center;
}

.detail-post,
.detail-loading {
  padding: 1.4rem;
}

.detail-loading {
  display: grid;
  gap: 0.8rem;
}

.detail-loading span {
  display: block;
  height: 16px;
  border-radius: 999px;
}

.detail-loading span:first-child {
  width: 42%;
  height: 44px;
}

.detail-loading span:last-child {
  height: 160px;
}

.detail-author {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-right: 2.8rem;
}

.detail-author > a {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  color: inherit;
  text-decoration: none;
}

.detail-author img {
  width: 38px;
  height: 38px;
  object-fit: cover;
  border-radius: 50%;
}

.detail-author span {
  display: grid;
  gap: 0.1rem;
}

.detail-author strong {
  font-size: 0.78rem;
}

.detail-author small {
  color: var(--nn-room-text-dim);
  font-size: 0.64rem;
}

.detail-kind {
  color: var(--circle-accent);
  font-size: 0.68rem;
}

.detail-post h2 {
  margin: 1.4rem 0 0;
  font-size: clamp(1.55rem, 4vw, 2.4rem);
  font-weight: 640;
  line-height: 1.22;
}

.detail-meetup {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem 0.9rem;
  margin-top: 1rem;
  color: var(--nn-room-text-soft);
  font-size: 0.72rem;
}

.detail-meetup span {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.detail-meetup strong {
  padding: 0.18rem 0.45rem;
  color: var(--circle-accent);
  font-size: 0.64rem;
  background: color-mix(in srgb, var(--circle-accent) 10%, transparent);
  border-radius: 999px;
}

.detail-content {
  margin: 1.15rem 0 0;
  color: var(--nn-room-text-soft);
  font-size: 0.9rem;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.detail-images {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem;
  margin-top: 1rem;
}

.detail-images img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 12px;
}

.signup-action {
  width: 100%;
  min-height: 42px;
  margin-top: 1.2rem;
  color: var(--nn-room-active-text);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-room-active);
  border: 0;
  border-radius: 999px;
}

.signup-action.secondary {
  color: var(--nn-room-text-soft);
  background: transparent;
  border: 1px solid var(--nn-room-line);
}

.signup-action:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.participant-section {
  padding-top: 1rem;
  margin-top: 1.2rem;
  border-top: 1px solid var(--nn-room-line);
}

.participant-section header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.participant-section h3,
.participant-section p {
  margin: 0;
}

.participant-section h3 {
  font-size: 0.84rem;
}

.participant-section header span,
.participant-section p {
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
}

.participant-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  padding-top: 0.75rem;
}

.participant-list a {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.5rem 0.25rem 0.25rem;
  color: var(--nn-room-text-soft);
  font-size: 0.66rem;
  text-decoration: none;
  background: color-mix(in srgb, var(--nn-room-text) 4%, transparent);
  border-radius: 999px;
}

.participant-list img {
  width: 24px;
  height: 24px;
  object-fit: cover;
  border-radius: 50%;
}

.participant-more {
  margin-top: 0.7rem;
  padding: 0.3rem 0.65rem;
  color: var(--nn-room-text-soft);
  font: inherit;
  font-size: 0.64rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.detail-fade-enter-active,
.detail-fade-leave-active {
  transition: opacity 0.2s ease;
}

.detail-fade-enter-from,
.detail-fade-leave-to {
  opacity: 0;
}

@media (max-width: 600px) {
  .detail-backdrop {
    align-items: end;
    padding: 0;
  }

  .detail-dialog {
    width: 100%;
    max-height: 92dvh;
    border-radius: 22px 22px 0 0;
  }

  .detail-images {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-fade-enter-active,
  .detail-fade-leave-active {
    transition: none;
  }
}
</style>
