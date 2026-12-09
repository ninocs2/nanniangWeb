<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarDays,
  MapPin,
  MessageCircle
} from 'lucide-vue-next'
import type { InterestCirclePost } from '@/api/interestCircles'
import {
  circleContentKind,
  circleKindLabels,
  circlePostImages,
  formatCircleTime,
  safeCircleAccent
} from '@/utils/interestCircleUi'

const props = defineProps<{
  talks: InterestCirclePost[]
  meetups: InterestCirclePost[]
  accentColor: string
}>()

const accent = computed(() => safeCircleAccent(props.accentColor))

const items = computed(() => [
  ...props.talks.map(post => ({
    post,
    kind: circleContentKind(post, 'share')
  })),
  ...props.meetups.map(post => ({
    post,
    kind: circleContentKind(post, 'meetup')
  }))
].sort((left, right) => (
  Date.parse(right.post.createdAt) - Date.parse(left.post.createdAt)
)))

const titleFor = (post: InterestCirclePost) => post.title?.trim() || ''
</script>

<template>
  <section
    class="content-feed"
    aria-labelledby="content-feed-title"
    :style="{ '--circle-accent': accent }"
  >
    <header class="section-heading">
      <div>
        <p>圈内最新</p>
        <h2 id="content-feed-title">
          大家最近在聊什么
        </h2>
      </div>
      <span>{{ items.length }}</span>
    </header>

    <div
      v-if="items.length"
      class="feed-list"
    >
      <article
        v-for="{ post, kind } in items"
        :key="`${kind}-${post.id}`"
        class="feed-item"
        :class="`feed-item--${kind}`"
      >
        <header class="feed-head">
          <NuxtLink
            :to="`/@${post.userAccount}`"
            class="feed-author"
          >
            <img
              :src="post.avatarUrl || '/yuban.png'"
              :alt="`${post.userName}的头像`"
              loading="lazy"
            >
            <span>
              <strong>{{ post.userName }}</strong>
              <time :datetime="post.createdAt">{{ formatCircleTime(post.createdAt) }}</time>
            </span>
          </NuxtLink>
          <span class="feed-kind">{{ circleKindLabels[kind] }}</span>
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
            {{ post.meetupAt ? formatCircleTime(post.meetupAt) : '时间待补充' }}
          </span>
          <span>
            <MapPin :size="14" />
            {{ post.location || '地点待补充' }}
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
            {{ post.recruitStatus || '招募状态待接入' }}
          </span>
          <span>
            {{ typeof post.participantCount === 'number'
              ? `${post.participantCount} 人参与`
              : '参与人数待接入' }}
          </span>
        </footer>
      </article>
    </div>

    <div
      v-else
      class="feed-empty"
    >
      <MessageCircle :size="24" />
      <p>圈里还很安静。用底部输入框说出第一句话。</p>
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
