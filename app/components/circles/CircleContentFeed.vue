<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarDays,
  MapPin,
  MessageCircle
} from 'lucide-vue-next'
import type {
  InterestCircleContentType,
  InterestCirclePost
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
  posts: InterestCirclePost[]
  accentColor: string
  filter: 'ALL' | InterestCircleContentType
  hasMore?: boolean
  loadingMore?: boolean
}>()

const emit = defineEmits<{
  filterChange: [value: 'ALL' | InterestCircleContentType]
  loadMore: []
  openPost: [post: InterestCirclePost]
  signup: [post: InterestCirclePost]
  cancelSignup: [post: InterestCirclePost]
}>()

const { t } = useI18n()
const { formatDateTime, formatNumber } = useLocaleIntl()

const accent = computed(() => safeCircleAccent(props.accentColor))
const circleTime = (value: string | null | undefined) => formatDateTime(value, circleTimeFormat)

const filters: Array<{
  value: 'ALL' | InterestCircleContentType
  labelKey: string
}> = [
  { value: 'ALL', labelKey: 'circles.feed.filters.all' },
  { value: 'TALK', labelKey: 'circles.feed.filters.talk' },
  { value: 'DISCOVERY', labelKey: 'circles.feed.filters.discovery' },
  { value: 'RECOMMENDATION', labelKey: 'circles.feed.filters.recommendation' },
  { value: 'MEETUP', labelKey: 'circles.feed.filters.meetup' }
]

const items = computed(() => props.posts.map(post => ({
  post,
  kind: circleContentKind(post, post.contentType === 'MEETUP' ? 'meetup' : 'share')
})))

const statusLabel = (value: string | null | undefined) => t(circleRecruitStatusLabelKey(value))
const participantText = (post: InterestCirclePost) => {
  if (typeof post.participantCount !== 'number') return t('circles.feed.participantsNone')
  const count = formatNumber(post.participantCount)
  if (!post.capacity) return t('circles.feed.participants', { count })
  return t('circles.feed.participantsOf', {
    count,
    capacity: formatNumber(post.capacity)
  })
}

const titleFor = (post: InterestCirclePost) => post.title?.trim() || ''
const isFull = (post: InterestCirclePost) => (
  String(post.recruitStatus || '').toUpperCase() === 'FULL'
)
const isEnded = (post: InterestCirclePost) => (
  String(post.recruitStatus || '').toUpperCase() === 'ENDED'
)
const feedItemClass = (kind: ReturnType<typeof circleContentKind>) => ({
  share: 'feed-item--share',
  discovery: 'feed-item--discovery',
  recommendation: 'feed-item--recommendation',
  meetup: 'feed-item--meetup'
})[kind]
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="content-feed"
    aria-labelledby="content-feed-title"
    :style="{ '--circle-accent': accent }"
  >
    <header class="section-heading">
      <div>
        <p>{{ t('circles.feed.kicker') }}</p>
        <h2 id="content-feed-title">
          {{ t('circles.feed.title') }}
        </h2>
      </div>
      <span>{{ formatNumber(items.length) }}</span>
    </header>

    <nav
      class="feed-filters"
      :aria-label="t('circles.feed.filterNavLabel')"
    >
      <button
        v-for="entry in filters"
        :key="entry.value"
        type="button"
        :class="{ active: filter === entry.value }"
        :aria-pressed="filter === entry.value"
        @click="emit('filterChange', entry.value)"
      >
        {{ t(entry.labelKey) }}
      </button>
    </nav>

    <div
      v-if="items.length"
      class="feed-list"
    >
      <article
        v-for="{ post, kind } in items"
        :key="`${kind}-${post.id}`"
        class="feed-item"
        :class="feedItemClass(kind)"
      >
        <header class="feed-head">
          <NuxtLink
            :to="`/@${post.userAccount}`"
            class="feed-author"
          >
            <img
              :src="post.avatarUrl || '/yuban.png'"
              :alt="t('circles.feed.avatarAlt', { name: post.userName })"
              loading="lazy"
            >
            <span>
              <strong>{{ post.userName }}</strong>
              <time :datetime="post.createdAt">{{ circleTime(post.createdAt) }}</time>
            </span>
          </NuxtLink>
          <span class="feed-kind">{{ t(circleKindLabelKeys[kind]) }}</span>
        </header>

        <h3 v-if="titleFor(post)">
          {{ titleFor(post) }}
        </h3>

        <div
          v-if="kind === 'meetup'"
          class="meetup-meta"
        >
          <span>
            <CalendarDays :size="14" />
            {{ post.meetupAt ? circleTime(post.meetupAt) : t('circles.feed.timeTbd') }}
          </span>
          <span>
            <MapPin :size="14" />
            {{ post.location || t('circles.feed.locationTbd') }}
          </span>
        </div>

        <p class="feed-content">
          {{ post.content }}
        </p>

        <div
          v-if="circlePostImages(post).length"
          class="feed-media"
        >
          <span
            v-for="image in circlePostImages(post)"
            :key="image"
            class="feed-media-frame"
          >
            <img
              :src="image"
              alt=""
              loading="lazy"
            >
          </span>
        </div>

        <footer
          v-if="kind === 'meetup'"
          class="feed-footer"
        >
          <span>
            {{ statusLabel(post.recruitStatus) }}
          </span>
          <span>
            {{ participantText(post) }}
          </span>
        </footer>

        <div class="feed-actions">
          <button
            type="button"
            @click="emit('openPost', post)"
          >
            {{ t('circles.feed.viewDetail') }}
          </button>
          <button
            v-if="kind === 'meetup' && post.joinedByViewer"
            type="button"
            class="feed-action-danger"
            @click="emit('cancelSignup', post)"
          >
            {{ t('circles.feed.cancelSignup') }}
          </button>
          <button
            v-else-if="kind === 'meetup'"
            type="button"
            class="feed-action-primary"
            :disabled="isFull(post) || isEnded(post)"
            @click="emit('signup', post)"
          >
            {{
              isFull(post)
                ? t('circles.feed.signupFull')
                : isEnded(post)
                  ? t('circles.feed.signupEnded')
                  : t('circles.feed.signup')
            }}
          </button>
        </div>
      </article>
    </div>

    <div
      v-else
      class="feed-empty"
    >
      <MessageCircle :size="24" />
      <p>{{ t('circles.feed.empty') }}</p>
    </div>

    <div
      v-if="hasMore"
      class="feed-more"
    >
      <button
        type="button"
        :disabled="loadingMore"
        @click="emit('loadMore')"
      >
        {{ loadingMore ? t('circles.feed.loadingMore') : t('circles.feed.loadMore') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.content-feed {
  position: relative;
  padding: 1.15rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 16px;
  animation: nn-room-reveal 460ms var(--nn-room-ease) 340ms both;
}

.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid var(--nn-room-line);
}

.section-heading p {
  margin: 0 0 0.2rem;
  color: var(--circle-accent);
  font-size: 0.68rem;
}

.section-heading h2 {
  margin: 0;
  color: var(--nn-room-text);
  font-size: 1.02rem;
  font-weight: 620;
}

.section-heading > span {
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
}

.feed-filters {
  display: flex;
  gap: 0.35rem;
  padding: 0.72rem 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.feed-filters::-webkit-scrollbar {
  display: none;
}

.feed-filters button {
  min-height: 30px;
  flex: 0 0 auto;
  padding: 0 0.68rem;
  color: var(--nn-room-text-dim);
  font: inherit;
  font-size: 0.68rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.feed-filters button.active {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

.feed-list {
  display: grid;
  gap: 0;
}

.feed-item {
  padding: 1rem 0;
  border-bottom: 1px solid var(--nn-room-line);
  transition:
    background-color 0.24s ease,
    border-color 0.24s ease;
}

.feed-item:last-child {
  padding-bottom: 0.2rem;
  border-bottom: 0;
}

.feed-item--discovery,
.feed-item--recommendation {
  padding-right: 0.8rem;
  padding-left: 0.8rem;
  margin-top: 0.8rem;
  background: color-mix(in srgb, var(--circle-accent) 5%, var(--nn-room-card));
  border: 1px solid var(--nn-room-line);
  border-radius: 12px;
}

.feed-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.feed-author {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.55rem;
  color: inherit;
  text-decoration: none;
  transition: opacity 0.2s ease;
}

.feed-author img {
  width: 32px;
  height: 32px;
  object-fit: cover;
  border-radius: 50%;
}

.feed-author span {
  display: grid;
  min-width: 0;
  gap: 0.1rem;
}

.feed-author strong {
  overflow: hidden;
  color: var(--nn-room-text);
  font-size: 0.74rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feed-author time {
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
}

.feed-kind {
  flex: 0 0 auto;
  color: var(--circle-accent);
  font-size: 0.64rem;
}

.feed-item h3 {
  margin: 0.8rem 0 0;
  color: var(--nn-room-text);
  font-size: 1rem;
  font-weight: 620;
  line-height: 1.5;
}

.feed-content {
  margin: 0.7rem 0 0;
  color: var(--nn-room-text-soft);
  font-size: 0.84rem;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.feed-item--share .feed-content {
  color: var(--nn-room-text);
  font-size: 0.9rem;
}

.meetup-meta,
.feed-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem 0.9rem;
  margin-top: 0.7rem;
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
}

.meetup-meta span {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.feed-media {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem;
  margin-top: 0.8rem;
}

.feed-media-frame {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 10px;
}

.feed-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.32s var(--nn-room-ease);
}

.feed-footer {
  padding-top: 0.65rem;
  margin-top: 0.75rem;
  border-top: 1px solid var(--nn-room-line);
}

.feed-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  padding-top: 0.7rem;
}

.feed-actions button,
.feed-more button {
  min-height: 32px;
  padding: 0 0.72rem;
  color: var(--nn-room-text-soft);
  font: inherit;
  font-size: 0.68rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.feed-actions .feed-action-primary {
  color: var(--nn-room-active-text);
  font-weight: 650;
  background: var(--nn-room-active);
  border-color: transparent;
}

.feed-actions .feed-action-danger {
  color: #d99a9a;
}

.feed-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.feed-more {
  display: flex;
  justify-content: center;
  padding-top: 1rem;
  border-top: 1px solid var(--nn-room-line);
}

.feed-empty {
  display: grid;
  min-height: 170px;
  align-content: center;
  justify-items: center;
  gap: 0.55rem;
  color: var(--nn-room-text-dim);
  text-align: center;
}

.feed-empty p {
  max-width: 360px;
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.65;
}

@media (hover: hover) and (pointer: fine) {
  .feed-item:hover {
    background: color-mix(in srgb, var(--nn-room-card) 96%, var(--circle-accent));
  }

  .feed-author:hover {
    opacity: 0.78;
  }

  .feed-media-frame:hover img {
    transform: scale(1.035);
  }
}

@media (max-width: 700px) {
  .feed-item:hover {
    background: transparent;
  }
}

@media (prefers-reduced-motion: reduce) {
  .content-feed,
  .feed-item,
  .feed-author,
  .feed-media img {
    animation: none;
    transition: none;
  }

  .feed-media-frame:hover img {
    transform: none;
  }
}
</style>
