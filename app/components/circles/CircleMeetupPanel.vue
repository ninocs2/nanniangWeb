<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  UsersRound
} from 'lucide-vue-next'
import type { InterestCirclePost } from '@/api/interestCircles'
import {
  circleRecruitStatusLabel,
  formatCircleTime,
  safeCircleAccent
} from '@/utils/interestCircleUi'

const props = defineProps<{
  meetups: InterestCirclePost[]
  accentColor: string
}>()

const emit = defineEmits<{
  openPost: [post: InterestCirclePost]
  signup: [post: InterestCirclePost]
  cancelSignup: [post: InterestCirclePost]
}>()

const accent = computed(() => safeCircleAccent(props.accentColor))

const meetupTitle = (post: InterestCirclePost) => {
  if (post.title?.trim()) return post.title.trim()
  const content = post.content.trim()
  return content.length > 30 ? `${content.slice(0, 30)}…` : content
}

const isFull = (post: InterestCirclePost) => (
  String(post.recruitStatus || '').toUpperCase() === 'FULL'
)
const isEnded = (post: InterestCirclePost) => (
  String(post.recruitStatus || '').toUpperCase() === 'ENDED'
)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    class="meetup-panel"
    aria-labelledby="meetup-title"
    :style="{ '--circle-accent': accent }"
  >
    <header class="section-heading">
      <div>
        <p>近期约玩</p>
        <h2 id="meetup-title">
          一起去做点什么
        </h2>
      </div>
      <span>{{ meetups.length }}</span>
    </header>

    <div
      v-if="meetups.length"
      class="meetup-list"
    >
      <article
        v-for="meetup in meetups"
        :key="meetup.id"
        class="meetup-item"
      >
        <div class="meetup-top">
          <span class="meetup-status">
            {{ circleRecruitStatusLabel(meetup.recruitStatus) }}
          </span>
          <time :datetime="meetup.createdAt">{{ formatCircleTime(meetup.createdAt) }}</time>
        </div>
        <h3>{{ meetupTitle(meetup) }}</h3>
        <dl>
          <div>
            <dt><CalendarDays :size="14" /></dt>
            <dd>{{ meetup.meetupAt ? formatCircleTime(meetup.meetupAt) : '活动时间待补充' }}</dd>
          </div>
          <div>
            <dt><MapPin :size="14" /></dt>
            <dd>{{ meetup.location || '活动地点待补充' }}</dd>
          </div>
          <div>
            <dt><UsersRound :size="14" /></dt>
            <dd>
              {{ typeof meetup.participantCount === 'number'
                ? `${meetup.participantCount} 人参与`
                : '参与人数待接入' }}
            </dd>
          </div>
        </dl>
        <div class="meetup-footer">
          <NuxtLink :to="`/@${meetup.userAccount}`">
            {{ meetup.userName }} 发起
          </NuxtLink>
          <div>
            <button
              type="button"
              @click="emit('openPost', meetup)"
            >
              详情
              <ArrowUpRight :size="12" />
            </button>
            <button
              v-if="meetup.joinedByViewer"
              type="button"
              @click="emit('cancelSignup', meetup)"
            >
              取消报名
            </button>
            <button
              v-else
              type="button"
              class="primary"
              :disabled="isFull(meetup) || isEnded(meetup)"
              @click="emit('signup', meetup)"
            >
              {{ isFull(meetup) ? '已满' : isEnded(meetup) ? '已结束' : '报名' }}
            </button>
          </div>
        </div>
      </article>
    </div>

    <div
      v-else
      class="meetup-empty"
    >
      <p>还没有人发起约玩。</p>
      <span>你可以从上方“约玩”入口发起第一场活动。</span>
    </div>
  </section>
</template>

<style scoped>
.meetup-panel {
  position: relative;
  padding: 1rem;
  background: var(--nn-room-panel);
  border: 1px solid var(--nn-room-line);
  border-radius: 16px;
  animation: nn-room-reveal 450ms var(--nn-room-ease) 280ms both;
}

.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.8rem;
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
  font-size: 0.94rem;
  font-weight: 620;
}

.section-heading > span {
  color: var(--nn-room-text-dim);
  font-size: 0.68rem;
}

.meetup-list {
  display: grid;
  gap: 0.7rem;
  padding-top: 0.8rem;
}

.meetup-item {
  padding: 0.85rem;
  background: var(--nn-room-card);
  border: 1px solid var(--nn-room-line);
  border-radius: 12px;
  transition:
    background-color 0.24s ease,
    border-color 0.24s ease,
    transform 0.26s var(--nn-room-ease);
}

.meetup-top,
.meetup-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.meetup-top time {
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
}

.meetup-status {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.18rem 0.42rem;
  color: var(--circle-accent);
  font-size: 0.62rem;
  background: color-mix(in srgb, var(--circle-accent) 10%, transparent);
  border-radius: 999px;
}

.meetup-status::before {
  width: 5px;
  height: 5px;
  content: "";
  background: var(--circle-accent);
  border-radius: 50%;
}

.meetup-item h3 {
  margin: 0.65rem 0;
  color: var(--nn-room-text);
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.45;
}

.meetup-item dl {
  display: grid;
  gap: 0.4rem;
  margin: 0;
}

.meetup-item dl div {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr);
  gap: 0.35rem;
  align-items: center;
}

.meetup-item dt {
  display: flex;
  color: var(--nn-room-text-dim);
}

.meetup-item dd {
  margin: 0;
  color: var(--nn-room-text-soft);
  font-size: 0.7rem;
}

.meetup-footer {
  padding-top: 0.65rem;
  margin-top: 0.7rem;
  border-top: 1px solid var(--nn-room-line);
}

.meetup-footer > div {
  display: flex;
  gap: 0.35rem;
}

.meetup-footer button {
  display: inline-flex;
  min-height: 27px;
  align-items: center;
  gap: 0.18rem;
  padding: 0 0.55rem;
  color: var(--nn-room-text-dim);
  font: inherit;
  font-size: 0.62rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.meetup-footer button.primary {
  color: var(--nn-room-active-text);
  background: var(--nn-room-active);
  border-color: transparent;
}

.meetup-footer button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.meetup-footer a {
  color: var(--nn-room-text-soft);
  font-size: 0.66rem;
  text-decoration: none;
  transition: color 0.2s ease;
}

.meetup-empty {
  display: grid;
  gap: 0.35rem;
  padding: 1rem 0 0.2rem;
  color: var(--nn-room-text-dim);
}

.meetup-empty p {
  margin: 0;
  color: var(--nn-room-text-soft);
  font-size: 0.8rem;
}

.meetup-empty span {
  font-size: 0.68rem;
  line-height: 1.5;
}

@media (hover: hover) and (pointer: fine) {
  .meetup-item:hover {
    background: color-mix(in srgb, var(--nn-room-card) 94%, var(--circle-accent));
    border-color: color-mix(in srgb, var(--circle-accent) 24%, var(--nn-room-line));
    transform: translateY(-2px);
  }

  .meetup-footer a:hover {
    color: var(--circle-accent);
  }
}

.meetup-item:active {
  transform: scale(0.992);
}

@media (max-width: 960px) {
  .meetup-item:hover {
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .meetup-panel,
  .meetup-item,
  .meetup-footer a {
    animation: none;
    transition: none;
  }

  .meetup-item:active {
    transform: none;
  }

  .meetup-item:hover {
    transform: none;
  }
}
</style>
