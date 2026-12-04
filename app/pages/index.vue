<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  LayoutGrid,
  MapPin,
  MessageCircle,
  Rows3,
  SquarePen
} from 'lucide-vue-next'
import {
  dynamicVideoThumbnailUrl,
  fetchDynamicCommentSummaries,
  fetchPublicDynamicsFeed,
  type DynamicCommentSummary,
  type DynamicItem
} from '@/api/dynamics'
import { useSystemConfig } from '@/api/system'

definePageMeta({
  title: '社区-用户动态'
})

type ViewMode = 'grid' | 'list'

const { $api } = useNuxtApp()
const { data: systemConfig } = useSystemConfig()
const viewModeCookie = useCookie<ViewMode>('dynamics-view', {
  default: () => 'list',
  sameSite: 'lax',
  maxAge: 60 * 60 * 24 * 365
})
const viewMode = computed<ViewMode>({
  get: () => viewModeCookie.value === 'grid' ? 'grid' : 'list',
  set: (value) => {
    viewModeCookie.value = value
  }
})
const {
  data: feedResponse,
  status,
  error,
  refresh
} = useAsyncData('public-dynamics-feed', () => (
  fetchPublicDynamicsFeed($api, 60)
), {
  server: false,
  lazy: true
})

const dynamics = computed<DynamicItem[]>(() => (
  Array.isArray(feedResponse.value?.data) ? feedResponse.value.data : []
))
const feedLoading = computed(() => (
  (status.value === 'idle' || status.value === 'pending') && !dynamics.value.length
))
const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/emoji_u1f365.svg')
const feedError = computed(() => {
  if (error.value) return '动态加载失败，请稍后重试'
  if (feedResponse.value && !['0', '200'].includes(String(feedResponse.value.code))) {
    return feedResponse.value.message || feedResponse.value.msg || '动态加载失败'
  }
  return ''
})
const dynamicIds = computed(() => dynamics.value.map(item => item.id))
const {
  data: commentSummariesData,
  status: commentSummariesStatus,
  refresh: refreshCommentSummaries
} = useAsyncData(
  'public-dynamic-comment-summaries',
  async () => {
    if (!dynamicIds.value.length) return []
    const response = await fetchDynamicCommentSummaries($api, dynamicIds.value)
    return Array.isArray(response.data) ? response.data : []
  },
  {
    server: false,
    lazy: true
  }
)
const commentSummaryMap = computed(() => new Map<number, DynamicCommentSummary>(
  (commentSummariesData.value ?? []).map(summary => [summary.dynamicId, summary])
))
const commentSummaryFor = (dynamicId: number) => commentSummaryMap.value.get(dynamicId)
const commentSummariesPending = computed(() => (
  (commentSummariesStatus.value === 'idle' || commentSummariesStatus.value === 'pending')
  && !commentSummariesData.value
))

watch(dynamicIds, (ids) => {
  if (ids.length) void refreshCommentSummaries()
}, { immediate: true })

const formatTime = (value: string) => {
  const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const date = new Date(normalized)
  if (!Number.isFinite(date.getTime())) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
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

const setViewMode = (mode: ViewMode) => {
  viewMode.value = mode
}

useSeoMeta({
  description: '浏览男娘社区用户发布的公开动态，查看文字、位置和发布时间。'
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="dynamics-home">
    <div class="dynamics-layout">
      <header class="dynamics-header">
        <div>
          <p>COMMUNITY MOMENTS</p>
          <h1>用户动态</h1>
          <span>看看社区里的大家正在分享什么。</span>
        </div>

        <div class="dynamics-toolbar">
          <div
            class="view-switch"
            role="group"
            aria-label="动态展示方式"
          >
            <button
              type="button"
              :class="{ active: viewMode === 'grid' }"
              :aria-pressed="viewMode === 'grid'"
              title="网格展示"
              @click="setViewMode('grid')"
            >
              <LayoutGrid :size="17" />
              <span>网格</span>
            </button>
            <button
              type="button"
              :class="{ active: viewMode === 'list' }"
              :aria-pressed="viewMode === 'list'"
              title="列表展示"
              @click="setViewMode('list')"
            >
              <Rows3 :size="17" />
              <span>列表</span>
            </button>
          </div>

          <NuxtLink
            to="/activities/new"
            class="publish-link"
          >
            <SquarePen :size="16" />
            发动态
          </NuxtLink>
        </div>
      </header>

      <div
        v-if="feedLoading"
      >
        <section
          v-if="viewMode === 'list'"
          class="dynamic-list"
          role="status"
          aria-busy="true"
          aria-label="正在加载用户动态"
        >
          <span class="feed-sr-only">正在加载用户动态…</span>
          <article
            v-for="index in 4"
            :key="index"
            class="dynamic-row dynamic-list-skeleton-row"
            aria-hidden="true"
          >
            <span class="row-avatar">
              <span class="nn-skeleton dynamic-list-skeleton-avatar" />
            </span>
            <div class="row-body">
              <header>
                <span class="row-author">
                  <span class="nn-skeleton dynamic-list-skeleton-name" />
                  <span class="nn-skeleton dynamic-list-skeleton-handle" />
                </span>
                <span class="nn-skeleton dynamic-list-skeleton-time" />
              </header>
              <div class="row-content dynamic-list-skeleton-copy">
                <span class="nn-skeleton" />
              </div>
              <div class="row-media row-media--single">
                <span class="nn-skeleton dynamic-list-skeleton-media" />
              </div>
            </div>
            <aside class="row-comments">
              <header>
                <span class="nn-skeleton dynamic-list-skeleton-comment-label" />
                <span class="nn-skeleton dynamic-list-skeleton-comment-count" />
              </header>
              <div class="row-comment-list">
                <div class="row-comment">
                  <span class="nn-skeleton row-comment-skeleton-avatar" />
                  <div class="row-comment-skeleton-copy">
                    <span class="nn-skeleton row-comment-skeleton-name" />
                    <span class="nn-skeleton row-comment-skeleton-text" />
                  </div>
                </div>
              </div>
            </aside>
          </article>
        </section>
        <section
          v-else
          class="dynamic-grid"
          role="status"
          aria-busy="true"
          aria-label="正在加载用户动态"
        >
          <span class="feed-sr-only">正在加载用户动态…</span>
          <article
            v-for="index in 6"
            :key="index"
            class="dynamic-card dynamic-grid-skeleton-card"
            aria-hidden="true"
          >
            <header>
              <div class="dynamic-author">
                <span class="nn-skeleton dynamic-grid-skeleton-avatar" />
                <span>
                  <span class="nn-skeleton dynamic-grid-skeleton-name" />
                  <span class="nn-skeleton dynamic-grid-skeleton-handle" />
                </span>
              </div>
              <span class="nn-skeleton dynamic-grid-skeleton-time" />
            </header>
            <div class="dynamic-content dynamic-grid-skeleton-copy">
              <span class="nn-skeleton" />
              <span class="nn-skeleton" />
              <span class="nn-skeleton" />
            </div>
            <div class="dynamic-card-media media-single">
              <span class="nn-skeleton dynamic-grid-skeleton-media" />
            </div>
          </article>
        </section>
      </div>

      <div
        v-else-if="feedError"
        class="feed-empty"
        role="alert"
      >
        <p>{{ feedError }}</p>
        <button
          type="button"
          @click="refresh()"
        >
          重新加载
        </button>
      </div>

      <div
        v-else-if="!dynamics.length"
        class="feed-empty"
      >
        <p>暂时还没有用户动态</p>
        <NuxtLink to="/activities/new">
          发布第一条动态
        </NuxtLink>
      </div>

      <Transition
        v-else
        name="feed-switch"
        mode="out-in"
      >
        <section
          v-if="viewMode === 'grid'"
          key="grid"
          class="dynamic-grid"
          aria-label="用户动态网格"
        >
          <NuxtLink
            v-for="item in dynamics"
            :key="item.id"
            :to="`/dynamics/${item.id}`"
            class="dynamic-card"
          >
            <header>
              <div class="dynamic-author">
                <img
                  :src="item.userAvatarUrl || defaultAvatar"
                  :alt="`${item.userName || item.userAccount}的头像`"
                >
                <span class="dynamic-author-meta">
                  <strong>{{ item.userName || item.userAccount }}</strong>
                  <small>@{{ item.userAccount }}</small>
                  <time :datetime="item.createdAt">{{ formatTime(item.createdAt) }}</time>
                </span>
              </div>
            </header>
            <p class="dynamic-content dynamic-content-link">
              {{ item.content }}
            </p>
            <div
              v-if="item.media?.length"
              class="dynamic-card-media"
              :class="{
                'media-single': item.media.length === 1,
                'media-double': item.media.length === 2
              }"
            >
              <template
                v-for="media in item.media.slice(0, 3)"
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
              <span v-if="item.media.length > 3">+{{ item.media.length - 3 }}</span>
            </div>
            <footer v-if="locationText(item)">
              <span>
                <MapPin :size="14" />
                {{ locationText(item) }}
              </span>
            </footer>
          </NuxtLink>
        </section>

        <section
          v-else
          key="list"
          class="dynamic-list"
          aria-label="用户动态列表"
        >
          <NuxtLink
            v-for="item in dynamics"
            :key="item.id"
            :to="`/dynamics/${item.id}`"
            class="dynamic-row"
          >
            <span class="row-avatar">
              <img
                :src="item.userAvatarUrl || defaultAvatar"
                :alt="`${item.userName || item.userAccount}的头像`"
              >
            </span>
            <div class="row-body">
              <header>
                <span class="row-author">
                  <strong>{{ item.userName || item.userAccount }}</strong>
                  <span>@{{ item.userAccount }}</span>
                  <time :datetime="item.createdAt">{{ formatTime(item.createdAt) }}</time>
                </span>
              </header>
              <p class="row-content">
                {{ item.content }}
              </p>
              <div
                v-if="item.media?.length"
                class="row-media"
                :class="{
                  'row-media--single': item.media.length === 1,
                  'row-media--pair': item.media.length === 2
                }"
              >
                <template
                  v-for="media in item.media.slice(0, 4)"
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
                <span v-if="item.media.length > 4">+{{ item.media.length - 4 }}</span>
              </div>
              <span
                v-if="locationText(item)"
                class="row-location"
              >
                <MapPin :size="13" />
                {{ locationText(item) }}
              </span>
            </div>
            <aside class="row-comments">
              <header>
                <span>
                  <MessageCircle :size="14" />
                  评论
                </span>
                <strong>{{ commentSummaryFor(item.id)?.commentCount ?? 0 }}</strong>
              </header>
              <div
                v-if="commentSummariesPending"
                class="row-comment-skeleton"
                aria-hidden="true"
              >
                <div
                  v-for="index in 2"
                  :key="index"
                >
                  <span class="nn-skeleton row-comment-skeleton-avatar" />
                  <span class="row-comment-skeleton-copy">
                    <span class="nn-skeleton row-comment-skeleton-name" />
                    <span class="nn-skeleton row-comment-skeleton-text" />
                  </span>
                </div>
              </div>
              <div
                v-else-if="commentSummaryFor(item.id)?.comments?.length"
                class="row-comment-list"
              >
                <article
                  v-for="comment in commentSummaryFor(item.id)?.comments"
                  :key="comment.id"
                  class="row-comment"
                >
                  <img
                    :src="comment.userAvatarUrl || defaultAvatar"
                    :alt="`${comment.userName || comment.userAccount}的头像`"
                    loading="lazy"
                  >
                  <div>
                    <span>
                      <strong>{{ comment.userName || comment.userAccount }}</strong>
                      <small>@{{ comment.userAccount }}</small>
                    </span>
                    <p>{{ comment.content }}</p>
                  </div>
                </article>
              </div>
              <p
                v-else
                class="row-comments-empty"
              >
                暂无评论
              </p>
            </aside>
          </NuxtLink>
        </section>
      </Transition>
    </div>
  </main>
</template>

<style scoped>
.dynamics-home {
  min-height: 100vh;
  padding: 2rem;
  color: var(--nn-text-soft);
}

.dynamics-layout {
  width: min(100%, 1440px);
  margin: 0 auto;
}

.dynamics-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
  padding-bottom: 1.35rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.dynamics-header p {
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 0.7rem;
  font-weight: 750;
  letter-spacing: 0.16em;
}

.dynamics-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.8rem, 4vw, 2.7rem);
}

.dynamics-header div > span {
  display: block;
  margin-top: 0.4rem;
  color: var(--nn-text-muted);
  font-size: 0.84rem;
}

.dynamics-toolbar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.7rem;
}

.view-switch {
  display: flex;
  padding: 0.25rem;
  background: var(--nn-panel);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 10px;
}

.view-switch button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.65rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.view-switch button.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 16%);
  box-shadow: inset 0 0 0 1px var(--nn-line-sky);
}

.publish-link {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  color: var(--nn-text);
  font-size: 0.8rem;
  font-weight: 650;
  text-decoration: none;
  background: rgb(91 206 250 / 16%);
  border: 1px solid rgb(91 206 250 / 26%);
  border-radius: 9px;
}

.publish-link:hover {
  background: rgb(91 206 250 / 26%);
}

.feed-empty {
  display: grid;
  min-height: 360px;
  align-content: center;
  justify-items: center;
  gap: 0.7rem;
  color: var(--nn-text-muted);
  text-align: center;
}

.feed-empty p {
  margin: 0;
}

.feed-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.feed-empty button,
.feed-empty a {
  padding: 0.4rem 0.75rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.78rem;
  text-decoration: none;
  cursor: pointer;
  background: rgb(91 206 250 / 14%);
  border: 0;
  border-radius: 8px;
}

.dynamic-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
  margin-top: 1.2rem;
}

.dynamic-card {
  display: flex;
  min-width: 0;
  min-height: 220px;
  flex-direction: column;
  padding: 1rem;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  background: var(--nn-card);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 16px;
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease,
    transform 0.18s ease;
}

.dynamic-card:hover {
  background: var(--nn-card-hover);
  border-color: rgb(91 206 250 / 28%);
  transform: translateY(-2px);
}

.dynamic-grid-skeleton-card {
  cursor: default;
}

.dynamic-grid-skeleton-card:hover {
  background: var(--nn-card);
  border-color: rgb(148 163 184 / 14%);
  transform: none;
}

.dynamic-grid-skeleton-avatar {
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.dynamic-grid-skeleton-name {
  width: 6.8rem;
  max-width: 100%;
  height: 0.78rem;
}

.dynamic-grid-skeleton-handle {
  width: 4.5rem;
  height: 0.62rem;
}

.dynamic-grid-skeleton-time {
  width: 5.2rem;
  height: 0.62rem;
  flex: 0 0 auto;
}

.dynamic-grid-skeleton-copy {
  display: grid;
  align-content: start;
  gap: 0.55rem;
}

.dynamic-grid-skeleton-copy > span {
  width: 100%;
  height: 0.72rem;
}

.dynamic-grid-skeleton-copy > span:nth-child(2) {
  width: 82%;
}

.dynamic-grid-skeleton-copy > span:nth-child(3) {
  width: 58%;
}

.dynamic-card-media > .dynamic-grid-skeleton-media {
  display: block;
  position: relative;
  inset: auto;
  width: 100%;
  min-width: 0;
  height: auto;
  aspect-ratio: 1;
  padding: 0;
  grid-column: 1 / -1;
  background-color: rgb(148 163 184 / 8%);
  border-radius: 10px;
}

.dynamic-card:focus-visible,
.dynamic-row:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 3px;
}

.dynamic-card > header,
.dynamic-row header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.dynamic-author {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.55rem;
  color: inherit;
  text-decoration: none;
}

.dynamic-author img {
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  object-fit: cover;
  background: var(--nn-fill);
  border-radius: 50%;
}

.dynamic-author-meta {
  display: flex;
  min-width: 0;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.12rem 0.35rem;
}

.dynamic-author strong,
.dynamic-author small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dynamic-author strong {
  color: var(--nn-text);
  font-size: 0.85rem;
}

.dynamic-author small {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.dynamic-author-meta time {
  color: var(--nn-text-muted);
  font-size: 0.68rem;
  white-space: nowrap;
}

.dynamic-card:hover .dynamic-author strong {
  color: var(--nn-sky);
}

.dynamic-card time,
.dynamic-row time {
  flex: 0 0 auto;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.dynamic-content {
  flex: 1 1 auto;
  margin: 1rem 0;
  color: var(--nn-text-soft);
  font-size: 0.9rem;
  line-height: 1.75;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.dynamic-content-link {
  color: var(--nn-text-soft);
  text-decoration: none;
}

.dynamic-content-link:hover {
  color: var(--nn-text);
}

.dynamic-card-media {
  display: grid;
  position: relative;
  align-items: start;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.3rem;
  margin-bottom: 0.8rem;
  overflow: hidden;
  border-radius: 10px;
}

.dynamic-card-media img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 400px;
  object-fit: contain;
  background: var(--nn-well);
}

.dynamic-card-media.media-single {
  grid-template-columns: 1fr;
}

.dynamic-card-media.media-double {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.dynamic-card-media > span,
.row-media > span {
  display: grid;
  position: absolute;
  right: 0.35rem;
  bottom: 0.35rem;
  min-width: 26px;
  height: 22px;
  padding: 0 0.3rem;
  color: var(--nn-on-media);
  font-size: 0.68rem;
  background: var(--nn-media);
  border-radius: 999px;
  place-items: center;
}

.dynamic-card footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  padding-top: 0.75rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  border-top: 1px solid rgb(148 163 184 / 10%);
}

.dynamic-card footer span {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.dynamic-list {
  display: grid;
  gap: 0;
  margin-top: 1.25rem;
}

.dynamic-row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 300px;
  align-items: start;
  gap: 0.9rem;
  padding: 1.25rem 0.5rem;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  border-bottom: 1px solid rgb(148 163 184 / 16%);
  transition: background-color 0.18s ease;
}

.dynamic-row:hover {
  background: rgb(91 206 250 / 6%);
}

.dynamic-row:last-child {
  border-bottom: 0;
}

.dynamic-list-skeleton-row {
  cursor: default;
}

.dynamic-list-skeleton-row:hover {
  background: transparent;
}

.dynamic-list-skeleton-avatar {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.dynamic-list-skeleton-name {
  width: 6.8rem;
  height: 0.82rem;
}

.dynamic-list-skeleton-handle {
  width: 4.5rem;
  height: 0.66rem;
}

.dynamic-list-skeleton-time {
  width: 5.6rem;
  height: 0.66rem;
}

.dynamic-list-skeleton-copy {
  display: grid;
  align-content: start;
  gap: 0.55rem;
}

.dynamic-list-skeleton-copy > span {
  width: 100%;
  height: 0.76rem;
}

.dynamic-list-skeleton-copy > span:last-child {
  width: 68%;
}

.row-media > .dynamic-list-skeleton-media {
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

.dynamic-list-skeleton-comment-label {
  width: 4.5rem;
  height: 0.68rem;
}

.dynamic-list-skeleton-comment-count {
  width: 1.2rem;
  height: 0.68rem;
}

.row-avatar {
  display: block;
  width: 48px;
  height: 48px;
}

.row-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border: 1.5px solid transparent;
  border-radius: 50%;
  background-image: linear-gradient(var(--nn-canvas), var(--nn-canvas)), var(--nn-brand);
  background-origin: border-box;
  background-clip: padding-box, border-box;
}

.row-body {
  min-width: 0;
}

.row-author {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.row-body header strong {
  color: var(--nn-text);
  font-size: 0.96rem;
}

.row-author span {
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.dynamic-row:hover .row-author strong {
  color: var(--nn-sky);
}

.row-content {
  display: block;
  margin: 0.65rem 0 0;
  color: var(--nn-text-soft);
  font-size: 0.98rem;
  line-height: 1.72;
  text-decoration: none;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.row-content:hover {
  color: var(--nn-text);
}

.row-media {
  display: grid;
  position: relative;
  align-items: start;
  width: min(100%, 480px);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
  margin-top: 0.75rem;
  overflow: hidden;
}

.row-media img {
  display: block;
  width: 100%;
  height: auto;
  max-height: 400px;
  object-fit: contain;
  background: var(--nn-well);
  border-radius: 12px;
}

.row-media--single {
  grid-template-columns: 1fr;
}

.row-location {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.7rem;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
}

.row-comments {
  min-width: 0;
  align-self: stretch;
  padding-left: 1rem;
  border-left: 1px solid rgb(148 163 184 / 14%);
}

.row-comments > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding-bottom: 0.55rem;
  color: var(--nn-text-muted);
  border-bottom: 1px solid rgb(148 163 184 / 10%);
}

.row-comments > header span {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.76rem;
  font-weight: 650;
}

.row-comments > header strong {
  color: var(--nn-sky);
  font-size: 0.76rem;
}

.row-comment-list {
  display: grid;
  gap: 0.65rem;
  margin-top: 0.65rem;
}

.row-comment-skeleton {
  display: grid;
  gap: 0.7rem;
  margin-top: 0.7rem;
}

.row-comment-skeleton > div {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  gap: 0.5rem;
}

.row-comment-skeleton-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
}

.row-comment-skeleton-copy {
  display: grid;
  gap: 0.35rem;
}

.row-comment-skeleton-name {
  width: 45%;
  height: 0.62rem;
}

.row-comment-skeleton-text {
  width: 100%;
  height: 0.58rem;
}

.row-comment {
  display: grid;
  min-width: 0;
  grid-template-columns: 26px minmax(0, 1fr);
  align-items: start;
  gap: 0.5rem;
}

.row-comment > img {
  width: 26px;
  height: 26px;
  object-fit: cover;
  background: var(--nn-fill);
  border-radius: 50%;
}

.row-comment > div {
  min-width: 0;
}

.row-comment > div > span {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 0.25rem;
}

.row-comment strong {
  overflow: hidden;
  color: var(--nn-text-soft);
  font-size: 0.74rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-comment small {
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.64rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-comment p {
  display: -webkit-box;
  margin: 0.2rem 0 0;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.row-comments-empty {
  margin: 0.7rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.feed-switch-enter-active,
.feed-switch-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.feed-switch-enter-from,
.feed-switch-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 1050px) {
  .dynamic-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .dynamic-row {
    grid-template-columns: 48px minmax(0, 1fr);
  }

  .row-comments {
    grid-column: 1 / -1;
    padding: 0.8rem 0 0;
    margin-top: 0.15rem;
    border-top: 1px solid rgb(148 163 184 / 14%);
    border-left: 0;
  }
}

@media (max-width: 720px) {
  .dynamics-home {
    padding: 1rem;
  }

  .dynamics-header {
    align-items: stretch;
    flex-direction: column;
    gap: 1rem;
  }

  .dynamics-toolbar {
    justify-content: space-between;
  }

  .dynamic-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.32rem;
  }

  .dynamic-card {
    min-height: 0;
    padding: 0.8rem;
    border-radius: 12px;
  }

  .dynamic-card > header {
    order: 4;
    align-items: center;
    flex-direction: row;
    gap: 0.3rem;
    padding-top: 0.65rem;
    margin-top: 0.65rem;
    border-top: 1px solid rgb(148 163 184 / 10%);
  }

  .dynamic-card-media {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dynamic-card-media.media-single {
    grid-template-columns: 1fr;
  }

  .dynamic-card-media.media-double {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dynamic-content {
    margin-top: 0.7rem;
    font-size: 0.84rem;
    line-height: 1.6;
  }

  .dynamic-card footer {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.35rem;
  }

  .row-comments {
    display: none;
  }

  .dynamic-row {
    grid-template-columns: 44px minmax(0, 1fr);
    gap: 0.7rem;
    padding: 1rem 0;
  }

  .row-avatar {
    width: 44px;
    height: 44px;
  }

  .view-switch button span {
    display: none;
  }

  .view-switch button {
    width: 38px;
    justify-content: center;
    padding: 0;
  }
}

@media (max-width: 390px) {
  .dynamic-grid {
    gap: 0.24rem;
  }

  .dynamic-card {
    padding: 0.65rem;
  }

  .dynamic-author {
    gap: 0.4rem;
  }

  .dynamic-author img {
    width: 32px;
    height: 32px;
  }

  .dynamic-author strong {
    font-size: 0.78rem;
  }

  .dynamic-author small {
    font-size: 0.64rem;
  }

  .dynamic-grid-skeleton-avatar {
    width: 32px;
    height: 32px;
  }
}
</style>
