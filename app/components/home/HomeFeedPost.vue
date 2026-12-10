<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Pin,
  Repeat2
} from 'lucide-vue-next'
import type { DynamicItem, DynamicMedia } from '@/api/dynamics'
import { normalizePublicAccount, publicProfilePath } from '@/api/users'
import HomeFeedMedia from '@/components/home/HomeFeedMedia.vue'
import {
  formatDynamicFullTime,
  formatDynamicRelativeTime,
  parseDynamicDate
} from '@/utils/dynamic-time'

const props = withDefaults(defineProps<{
  item: DynamicItem
  now: number
  defaultAvatar?: string
  priority?: boolean
}>(), {
  defaultAvatar: '/emoji_u1f365.svg',
  priority: false
})

const plainCountFormatter = new Intl.NumberFormat('zh-CN')
const compactCountFormatter = new Intl.NumberFormat('zh-CN', {
  notation: 'compact',
  maximumFractionDigits: 1
})

const router = useRouter()

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

const rawAccount = computed(() => text(props.item.userAccount))
const normalizedAccount = computed(() => normalizePublicAccount(rawAccount.value))
const profilePath = computed(() => (
  normalizedAccount.value ? publicProfilePath(normalizedAccount.value) : ''
))
const authorName = computed(() => (
  text(props.item.userName) || normalizedAccount.value || rawAccount.value || '匿名用户'
))

const avatarFailed = ref(false)
const defaultAvatarSrc = computed(() => props.defaultAvatar || '/emoji_u1f365.svg')
const avatarSrc = computed(() => {
  const url = text(props.item.userAvatarUrl)
  return !avatarFailed.value && url ? url : defaultAvatarSrc.value
})
const handleAvatarError = () => {
  if (avatarFailed.value) return
  avatarFailed.value = true
}
watch(() => props.item.userAvatarUrl, () => {
  avatarFailed.value = false
})

const content = computed(() => (
  typeof props.item.content === 'string' ? props.item.content : ''
))
const hasContent = computed(() => content.value.trim().length > 0)

const media = computed<DynamicMedia[]>(() => {
  if (!Array.isArray(props.item.media)) return []
  return props.item.media.filter((entry): entry is DynamicMedia => {
    if (!entry || typeof entry !== 'object') return false
    if (entry.mediaType === 'IMAGE') {
      return typeof entry.url === 'string' && entry.url.trim().length > 0
    }
    if (entry.mediaType === 'VIDEO') {
      const id = Number(entry.id)
      return Number.isSafeInteger(id) && id > 0
    }
    return false
  })
})
const hasMedia = computed(() => media.value.length > 0)

const safeCount = (value: unknown): number => {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0
}
const counts = computed(() => ({
  comment: safeCount(props.item.commentCount),
  like: safeCount(props.item.likeCount),
  repost: safeCount(props.item.repostCount)
}))
const hasCounts = computed(() => (
  counts.value.comment + counts.value.like + counts.value.repost > 0
))
const formatCount = (value: number): string => (
  value >= 10000
    ? compactCountFormatter.format(value)
    : plainCountFormatter.format(value)
)

const location = computed(() => {
  const address = text(props.item.address)
  if (address) return address
  return [text(props.item.province), text(props.item.city), text(props.item.district)]
    .filter(Boolean)
    .join(' ')
})

const createdAt = computed(() => (
  typeof props.item.createdAt === 'string' ? props.item.createdAt : ''
))
const relativeTime = computed(() => formatDynamicRelativeTime(createdAt.value, props.now))
const fullTime = computed(() => formatDynamicFullTime(createdAt.value))
const datetimeAttribute = computed(() => (
  parseDynamicDate(createdAt.value)?.toISOString()
))

const detailPath = computed(() => `/dynamics/${encodeURIComponent(String(props.item.id))}`)
const openDetail = () => {
  void router.push(detailPath.value)
}
const handleCardClick = (event: MouseEvent) => {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const target = event.target
  if (target instanceof Element && target.closest('a, button')) return
  if (window.getSelection()?.toString()) return
  openDetail()
}

const textEl = ref<HTMLElement | null>(null)
const expanded = ref(false)
const collapsible = ref(false)
let textObserver: ResizeObserver | undefined

const measureText = () => {
  const element = textEl.value
  if (!element || expanded.value) return
  collapsible.value = element.scrollHeight - element.clientHeight > 4
}
const toggleExpanded = () => {
  expanded.value = !expanded.value
  if (!expanded.value) void nextTick(measureText)
}

onMounted(() => {
  measureText()
  if (typeof ResizeObserver === 'undefined' || !textEl.value) return
  textObserver = new ResizeObserver(() => measureText())
  textObserver.observe(textEl.value)
})
onBeforeUnmount(() => {
  textObserver?.disconnect()
  textObserver = undefined
})
watch(content, () => {
  expanded.value = false
  void nextTick(measureText)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <article
    class="home-post"
    :aria-label="`${authorName}的动态`"
    @click="handleCardClick"
  >
    <header class="home-post-head">
      <NuxtLink
        v-if="profilePath"
        :to="profilePath"
        class="home-post-avatar-link"
        :aria-label="`查看${authorName}的主页`"
      >
        <img
          class="home-post-avatar"
          :src="avatarSrc"
          :alt="`${authorName}的头像`"
          width="44"
          height="44"
          loading="lazy"
          decoding="async"
          @error="handleAvatarError"
        >
      </NuxtLink>
      <span
        v-else
        class="home-post-avatar-link"
      >
        <img
          class="home-post-avatar"
          :src="avatarSrc"
          :alt="`${authorName}的头像`"
          width="44"
          height="44"
          loading="lazy"
          decoding="async"
          @error="handleAvatarError"
        >
      </span>

      <div class="home-post-meta">
        <div class="home-post-name-line">
          <NuxtLink
            v-if="profilePath"
            :to="profilePath"
            class="home-post-name"
          >
            {{ authorName }}
          </NuxtLink>
          <span
            v-else
            class="home-post-name"
          >{{ authorName }}</span>
          <span
            v-if="item.pinned"
            class="home-post-pin"
            title="作者置顶"
          >
            <Pin
              :size="11"
              aria-hidden="true"
            />
            置顶
          </span>
        </div>
        <div class="home-post-subline">
          <span
            v-if="normalizedAccount"
            class="home-post-account"
          >@{{ normalizedAccount }}</span>
          <span
            v-if="normalizedAccount"
            class="home-post-sep"
            aria-hidden="true"
          >·</span>
          <time
            class="home-post-time"
            :datetime="datetimeAttribute"
            :title="fullTime"
          >{{ relativeTime }}</time>
        </div>
      </div>
    </header>

    <div class="home-post-body">
      <p
        v-if="hasContent"
        ref="textEl"
        class="home-post-text"
        :class="{ 'is-clamped': collapsible && !expanded }"
      >
        {{ content }}
      </p>
      <button
        v-if="hasContent && collapsible"
        type="button"
        class="home-post-expand"
        :aria-expanded="expanded"
        @click.stop="toggleExpanded"
      >
        {{ expanded ? '收起' : '展开全文' }}
      </button>

      <HomeFeedMedia
        v-if="hasMedia"
        :media="media"
        :author-name="authorName"
        :priority="priority"
      />

      <p
        v-if="!hasContent && !hasMedia"
        class="home-post-empty"
      >
        这条动态暂时没有可显示的内容。
      </p>
    </div>

    <footer class="home-post-foot">
      <span
        v-if="location"
        class="home-post-place"
        :title="location"
      >
        <MapPin
          :size="13"
          aria-hidden="true"
        />
        <span class="home-post-place-text">{{ location }}</span>
      </span>

      <div class="home-post-foot-end">
        <span
          v-if="hasCounts"
          class="home-post-counts"
        >
          <span
            v-if="counts.comment"
            class="home-post-count"
            :title="`${counts.comment} 条评论`"
          >
            <MessageCircle
              :size="14"
              aria-hidden="true"
            />
            {{ formatCount(counts.comment) }}
            <span class="sr-only">条评论</span>
          </span>
          <span
            v-if="counts.repost"
            class="home-post-count"
            :title="`${counts.repost} 次转发`"
          >
            <Repeat2
              :size="14"
              aria-hidden="true"
            />
            {{ formatCount(counts.repost) }}
            <span class="sr-only">次转发</span>
          </span>
          <span
            v-if="counts.like"
            class="home-post-count"
            :title="`${counts.like} 次喜欢`"
          >
            <Heart
              :size="14"
              aria-hidden="true"
            />
            {{ formatCount(counts.like) }}
            <span class="sr-only">次喜欢</span>
          </span>
        </span>

        <NuxtLink
          :to="detailPath"
          class="home-post-open"
        >
          查看详情
          <ChevronRight
            :size="14"
            aria-hidden="true"
          />
        </NuxtLink>
      </div>
    </footer>
  </article>
</template>

<style scoped>
.home-post {
  display: block;
  position: relative;
  padding: 1.05rem 1.1rem 0.9rem;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.home-post + .home-post {
  border-top: 1px solid var(--nn-line);
}

.home-post:hover,
.home-post:focus-within {
  background: var(--nn-fill);
}

.home-post-head {
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
}

.home-post-avatar-link {
  display: block;
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.home-post-avatar {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--nn-well);
  border-radius: 50%;
  transition: filter 0.16s ease;
}

.home-post-avatar-link:hover .home-post-avatar {
  filter: brightness(1.06);
}

.home-post-meta {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  align-content: start;
  gap: 0.14rem;
}

.home-post-name-line {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.4rem;
}

.home-post-name {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.94rem;
  font-weight: 650;
  line-height: 1.35;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

a.home-post-name:hover {
  color: var(--nn-sky);
  text-decoration: underline;
}

.home-post-pin {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.15rem;
  padding: 0.05rem 0.4rem;
  color: var(--nn-sky);
  font-size: 0.68rem;
  font-weight: 650;
  line-height: 1.5;
  background: rgb(91 206 250 / 12%);
  border-radius: 999px;
}

.home-post-subline {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.28rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.4;
}

.home-post-account {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-post-sep {
  flex: 0 0 auto;
}

.home-post-time {
  flex: 0 0 auto;
}

.home-post-body {
  margin-top: 0.7rem;
  min-width: 0;
}

.home-post-text {
  margin: 0;
  color: var(--nn-text-soft);
  font-size: 0.96rem;
  line-height: 1.72;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

/* 只有真正溢出时才加折叠类，短文本与展开后的正文都不受影响。 */
.home-post-text.is-clamped {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 8;
}

.home-post-expand {
  padding: 0;
  margin-top: 0.35rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  background: none;
  border: 0;
}

.home-post-expand:hover {
  text-decoration: underline;
}

.home-post-empty {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.86rem;
  line-height: 1.6;
}

.home-post-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 0.9rem;
  margin-top: 0.8rem;
  min-width: 0;
}

.home-post-place {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  gap: 0.28rem;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
  line-height: 1.4;
}

.home-post-place :deep(svg) {
  flex: 0 0 auto;
}

.home-post-place-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.home-post-foot-end {
  display: flex;
  min-width: 0;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.9rem;
  margin-left: auto;
}

.home-post-counts {
  display: inline-flex;
  align-items: center;
  gap: 0.85rem;
  color: var(--nn-text-muted);
  font-size: 0.75rem;
}

.home-post-count {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  white-space: nowrap;
}

.home-post-open {
  display: inline-flex;
  align-items: center;
  gap: 0.1rem;
  color: var(--nn-sky);
  font-size: 0.76rem;
  font-weight: 650;
  text-decoration: none;
  white-space: nowrap;
}

.home-post-open:hover {
  text-decoration: underline;
}

@media (max-width: 720px) {
  .home-post {
    padding: 0.95rem 0.9rem 0.85rem;
  }

  .home-post-head {
    gap: 0.6rem;
  }

  .home-post-avatar-link {
    width: 40px;
    height: 40px;
  }

  .home-post-body {
    margin-top: 0.6rem;
  }

  .home-post-text {
    font-size: 0.93rem;
    line-height: 1.68;
  }

  .home-post-text.is-clamped {
    -webkit-line-clamp: 6;
  }

  .home-post-foot {
    margin-top: 0.7rem;
  }

  .home-post-counts {
    gap: 0.7rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-post,
  .home-post-avatar {
    transition: none;
  }
}
</style>
