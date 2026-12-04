<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Activity, CalendarDays, ChevronRight, MapPin, UserPlus } from 'lucide-vue-next'
import {
  dynamicVideoThumbnailUrl,
  type DynamicItem
} from '@/api/dynamics'

const props = withDefaults(defineProps<{
  account: string
  dynamics: DynamicItem[]
  defaultAvatarUrl: string
  joinedAt?: string | null
  includeJoined?: boolean
  sectionId?: string
  emptyTitle?: string
  emptyMessage?: string
  repostContext?: boolean
  loading?: boolean
}>(), {
  includeJoined: true,
  sectionId: 'activity',
  emptyTitle: '暂时没有用户动态',
  emptyMessage: '这个用户还没有发布公开动态。',
  repostContext: false,
  loading: false
})

const parseTime = (value: string) => {
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const timestamp = Date.parse(normalized)
  return Number.isFinite(timestamp) ? timestamp : 0
}

const formatTime = (value: string) => {
  const date = new Date(parseTime(value))
  if (!Number.isFinite(date.getTime()) || date.getTime() === 0) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Shanghai'
  }).format(date)
}

const locationText = (item: DynamicItem) => (
  item.address
  || [item.province, item.city, item.district].filter(Boolean).join(' ')
)

interface JoinedSpaceActivity {
  kind: 'join'
  key: string
  occurredAt: string
}

interface DynamicSpaceActivity {
  kind: 'dynamic'
  key: string
  occurredAt: string
  item: DynamicItem
}

type SpaceActivityEntry = JoinedSpaceActivity | DynamicSpaceActivity

const activityEntries = computed<SpaceActivityEntry[]>(() => {
  const entries: SpaceActivityEntry[] = props.dynamics.map(item => ({
    kind: 'dynamic',
    key: `dynamic-${item.id}`,
    occurredAt: item.createdAt,
    item
  }))
  if (props.includeJoined && props.joinedAt) {
    entries.push({
      kind: 'join',
      key: 'joined',
      occurredAt: props.joinedAt
    })
  }
  return entries.sort((left, right) => (
    parseTime(right.occurredAt) - parseTime(left.occurredAt)
  ))
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section
    :id="sectionId"
    class="space-activity"
    :aria-label="`@${account} 的公开动态列表`"
  >
    <ol
      v-if="loading"
      class="space-dynamic-list"
      aria-busy="true"
    >
      <li
        v-for="index in 4"
        :key="index"
        class="space-dynamic-row space-skeleton-row"
      >
        <div
          class="space-dynamic-row-link space-skeleton-row-link"
          aria-hidden="true"
        >
          <span class="space-dynamic-avatar">
            <span class="nn-skeleton space-skeleton-avatar" />
          </span>
          <div class="space-dynamic-body">
            <header>
              <span class="nn-skeleton space-skeleton-name" />
              <span class="nn-skeleton space-skeleton-time" />
            </header>
            <div class="space-dynamic-content space-skeleton-copy">
              <span class="nn-skeleton" />
              <span class="nn-skeleton" />
            </div>
            <div class="space-dynamic-media media-single">
              <span class="nn-skeleton space-skeleton-media" />
            </div>
            <footer>
              <span class="nn-skeleton space-skeleton-location" />
              <span class="nn-skeleton space-skeleton-detail" />
            </footer>
          </div>
        </div>
      </li>
    </ol>

    <ol
      v-else-if="activityEntries.length"
      class="space-dynamic-list"
    >
      <li
        v-for="entry in activityEntries"
        :key="entry.key"
        :class="entry.kind === 'join' ? 'space-join-row' : 'space-dynamic-row'"
      >
        <template v-if="entry.kind === 'join'">
          <span class="space-join-icon">
            <UserPlus :size="18" />
          </span>
          <div>
            <strong>加入了男娘网</strong>
            <time :datetime="entry.occurredAt">
              <CalendarDays :size="13" />
              {{ formatTime(entry.occurredAt) }}
            </time>
          </div>
        </template>
        <NuxtLink
          v-else
          :to="`/dynamics/${entry.item.id}`"
          class="space-dynamic-row-link"
          :aria-label="`查看 ${entry.item.userName || account} 的动态详情`"
        >
          <span class="space-dynamic-avatar">
            <img
              :src="entry.item.userAvatarUrl || defaultAvatarUrl"
              :alt="`${entry.item.userName || account}的头像`"
            >
          </span>

          <div class="space-dynamic-body">
            <header>
              <strong>{{ entry.item.userName || account }}</strong>
              <time :datetime="entry.item.createdAt">
                <CalendarDays :size="13" />
                {{ formatTime(entry.item.createdAt) }}
              </time>
            </header>

            <p
              v-if="repostContext && entry.item.repostComment"
              class="space-repost-thought"
            >
              {{ entry.item.repostComment }}
            </p>
            <div
              v-if="repostContext"
              class="space-repost-original"
            >
              <span>转发自 @{{ entry.item.userAccount }}</span>
              <p>{{ entry.item.content || '这条动态只包含图片或视频。' }}</p>
            </div>
            <p
              v-else
              class="space-dynamic-content"
            >
              {{ entry.item.content || '这条动态只包含图片或视频。' }}
            </p>

            <div
              v-if="entry.item.media?.length"
              class="space-dynamic-media"
              :class="{
                'media-single': entry.item.media.length === 1,
                'media-pair': entry.item.media.length === 2
              }"
            >
              <template
                v-for="media in entry.item.media.slice(0, 4)"
                :key="media.id || media.url"
              >
                <img
                  v-if="media.mediaType === 'VIDEO'"
                  :src="dynamicVideoThumbnailUrl(media.id)"
                  alt="动态视频缩略图"
                  loading="lazy"
                >
                <img
                  v-else
                  :src="media.url"
                  alt="动态图片"
                  loading="lazy"
                >
              </template>
              <span v-if="entry.item.media.length > 4">
                +{{ entry.item.media.length - 4 }}
              </span>
            </div>

            <footer>
              <span v-if="locationText(entry.item)">
                <MapPin :size="13" />
                {{ locationText(entry.item) }}
              </span>
              <span v-else>未添加定位</span>
              <span class="space-dynamic-detail">
                查看动态详情
                <ChevronRight :size="14" />
              </span>
            </footer>
          </div>
        </NuxtLink>
      </li>
    </ol>

    <div
      v-else
      class="dynamic-empty"
    >
      <Activity :size="26" />
      <strong>{{ emptyTitle }}</strong>
      <p>{{ emptyMessage }}</p>
    </div>
  </section>
</template>

<style scoped>
.space-activity {
  width: min(calc(100% - 2rem), 1040px);
  margin: 0 auto;
  padding: clamp(2rem, 6vw, 4.5rem) 0 6rem;
  scroll-margin-top: 130px;
}

.space-dynamic-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.space-dynamic-row {
  display: block;
  border-bottom: 1px solid rgb(148 163 184 / 15%);
}

.space-dynamic-row-link {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  gap: 0.95rem;
  padding: 1.25rem 0.35rem;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 0.18s ease;
}

.space-dynamic-row-link:hover {
  background: rgb(91 206 250 / 6%);
}

.space-dynamic-row-link:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.space-join-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 0.2rem;
  border-bottom: 1px solid rgb(148 163 184 / 15%);
}

.space-join-icon {
  display: grid;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-radius: 10px;
  place-items: center;
}

.space-join-row > div {
  display: grid;
  gap: 0.25rem;
}

.space-join-row strong {
  color: var(--nn-text-soft);
  font-size: 0.85rem;
}

.space-join-row time {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.space-dynamic-row:last-child {
  border-bottom: 0;
}

.space-skeleton-row-link {
  cursor: default;
}

.space-skeleton-row-link:hover {
  background: transparent;
}

.space-skeleton-avatar {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.space-skeleton-name {
  width: 7.5rem;
  height: 0.84rem;
}

.space-skeleton-time {
  width: 7.5rem;
  height: 0.68rem;
}

.space-skeleton-copy {
  display: grid;
  align-content: start;
  gap: 0.5rem;
}

.space-skeleton-copy > span {
  width: 100%;
  height: 0.74rem;
}

.space-skeleton-copy > span:last-child {
  width: 68%;
}

.space-dynamic-media > .space-skeleton-media {
  display: block;
  position: relative;
  inset: auto;
  width: min(100%, 480px);
  min-width: 0;
  height: auto;
  max-height: 400px;
  aspect-ratio: 6 / 5;
  padding: 0;
  background-color: rgb(148 163 184 / 8%);
  border-radius: 12px;
}

.space-skeleton-location {
  width: 7.2rem;
  height: 0.68rem;
}

.space-skeleton-detail {
  width: 6.2rem;
  height: 0.68rem;
}

.space-dynamic-avatar {
  display: block;
  width: 52px;
  height: 52px;
}

.space-dynamic-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.space-dynamic-body {
  min-width: 0;
}

.space-dynamic-body > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
}

.space-dynamic-body > header strong {
  color: var(--nn-text);
  font-size: 0.98rem;
}

.space-dynamic-body > header time {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.25rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.space-dynamic-content {
  display: block;
  margin-top: 0.65rem;
  color: var(--nn-text-soft);
  font-size: 0.98rem;
  line-height: 1.75;
  text-decoration: none;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.space-repost-thought {
  margin: 0.65rem 0 0;
  color: var(--nn-text);
  font-size: 0.96rem;
  line-height: 1.72;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.space-repost-original {
  padding: 0.75rem;
  margin-top: 0.65rem;
  background: var(--nn-field);
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 12px;
}

.space-repost-original > span {
  color: var(--nn-sky);
  font-size: 0.7rem;
  font-weight: 600;
}

.space-repost-original p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.84rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.space-dynamic-row-link:hover .space-dynamic-content {
  color: var(--nn-text);
}

.space-dynamic-media {
  display: grid;
  position: relative;
  align-items: start;
  width: min(100%, 480px);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
  margin-top: 0.75rem;
  overflow: hidden;
}

.space-dynamic-media img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 400px;
  object-fit: contain;
  background: var(--nn-well);
  border-radius: 12px;
}

.space-dynamic-media.media-single {
  grid-template-columns: 1fr;
}

.space-dynamic-media > span {
  display: grid;
  position: absolute;
  right: 0.35rem;
  bottom: 0.35rem;
  min-width: 28px;
  height: 22px;
  color: var(--nn-on-media);
  font-size: 0.68rem;
  background: var(--nn-media);
  border-radius: 999px;
  place-items: center;
}

.space-dynamic-body > footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  margin-top: 0.75rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
}

.space-dynamic-body > footer span {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.3rem;
  overflow-wrap: anywhere;
}

.space-dynamic-body > footer .space-dynamic-detail {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.2rem;
  color: var(--nn-sky);
  text-decoration: none;
}

.space-dynamic-row-link:hover .space-dynamic-detail {
  color: var(--nn-text);
}

.dynamic-empty {
  display: grid;
  justify-items: center;
  gap: 0.4rem;
  padding: 3rem 1rem;
  color: var(--nn-text-muted);
  text-align: center;
  background: var(--nn-panel);
  border: 1px dashed rgb(148 163 184 / 16%);
  border-radius: 16px;
}

.dynamic-empty strong {
  margin-top: 0.3rem;
  color: var(--nn-text-soft);
}

.dynamic-empty p {
  margin: 0;
  font-size: 0.8rem;
}

@media (max-width: 720px) {
  .space-activity {
    width: 100%;
    padding: 1.5rem 1rem calc(2.5rem + env(safe-area-inset-bottom));
  }

  .space-dynamic-row-link {
    grid-template-columns: 44px minmax(0, 1fr);
    gap: 0.7rem;
    padding: 1rem 0;
  }

  .space-dynamic-avatar {
    width: 44px;
    height: 44px;
  }

  .space-dynamic-body > header {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.2rem;
  }

  .space-dynamic-body > footer {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
