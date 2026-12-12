<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CircleCheck,
  MessageSquareQuote,
  Play,
  Quote,
  TriangleAlert
} from 'lucide-vue-next'
import type { PeopleEvent } from '@/api/people'
import MediaLightbox from '@/components/media/MediaLightbox.vue'

/**
 * 人物事件展示：经历 / 重要事件用时间线，公开言论 / 作品 / 争议用卡片。
 *
 * 可信度标注由 showVerification 控制，争议栏目必须开启；
 * 来源默认折叠，争议条目默认展开。
 */
const props = withDefaults(defineProps<{
  entries: PeopleEvent[]
  layout?: 'timeline' | 'card'
  showVerification?: boolean
  tone?: 'default' | 'controversy'
  emptyText?: string
}>(), {
  layout: 'timeline',
  showVerification: false,
  tone: 'default'
})

const { t, te } = useI18n()
const { formatDate, formatNumber } = useLocaleIntl()

const TONES: Record<string, 'fact' | 'statement' | 'unverified'> = {
  FACT: 'fact',
  PUBLIC_STATEMENT: 'statement',
  UNVERIFIED: 'unverified'
}

const TYPE_ICONS: Record<string, unknown> = {
  CONTROVERSY: TriangleAlert,
  STATEMENT: MessageSquareQuote,
  WORK: Quote
}

/** 事件类型码 → 语言包键名，仅在接口没有返回 eventTypeLabel 时兜底。 */
const EVENT_TYPE_KEYS: Record<string, string> = {
  EXPERIENCE: 'experience',
  MILESTONE: 'milestone',
  STATEMENT: 'statement',
  WORK: 'work',
  CONTROVERSY: 'controversy'
}

/** 枚举标签：后端已按当前语言返回 eventTypeLabel，缺失时才回退到语言包。 */
const labelOrFallback = (value: string | undefined, key: string) => {
  const label = value?.trim()
  if (label) return label
  return te(key) ? t(key) : ''
}

const VIDEO_EXTENSIONS = new Set([
  'mp4', 'webm', 'mov', 'm4v', 'ogv', 'ogg', 'avi', 'mkv'
])

const mediaTypeOf = (url: string): 'IMAGE' | 'VIDEO' => {
  const path = url.trim().split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || ''
  const fileName = path.split('/').pop() || ''
  const extension = fileName.includes('.')
    ? fileName.slice(fileName.lastIndexOf('.') + 1).toLowerCase()
    : ''
  return VIDEO_EXTENSIONS.has(extension) ? 'VIDEO' : 'IMAGE'
}

interface ActiveMedia {
  src: string
  mediaType: 'IMAGE' | 'VIDEO'
  alt: string
}

const mediaLightboxOpen = ref(false)
const activeMedia = ref<ActiveMedia | null>(null)
const {
  isLoaded: isLoadedKey,
  isPending: isPendingKey,
  markLoaded: markLoadedKey,
  markFailed: markFailedKey
} = useMediaLoadState()

const mediaKey = (entryId: string | number, index: number, src: string) => (
  `${entryId}:${index}:${src}`
)
const isMediaLoaded = (key: string) => isLoadedKey(key)
const isMediaPending = (key: string) => isPendingKey(key)
const markMediaLoaded = (key: string) => markLoadedKey(key)
const markMediaFailed = (key: string) => markFailedKey(key)

const openMedia = (src: string, alt: string) => {
  activeMedia.value = {
    src,
    mediaType: mediaTypeOf(src),
    alt
  }
  mediaLightboxOpen.value = true
}

/** 发生时间按当前语言渲染；没有精确日期时沿用后端给的可读标签。 */
function resolveDateLabel(entry: PeopleEvent) {
  if (entry.occurredOn) {
    const date = new Date(`${entry.occurredOn}T00:00:00+08:00`)
    if (!Number.isNaN(date.getTime())) {
      return formatDate(date, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'Asia/Shanghai'
      })
    }
  }
  return entry.occurredLabel || ''
}

const items = computed(() => props.entries.map((entry) => {
  const typeLabel = labelOrFallback(
    entry.eventTypeLabel,
    `profile.eventType.${EVENT_TYPE_KEYS[entry.eventType] ?? 'unknown'}`
  )
  const media = (entry.images ?? []).map((src, index) => {
    const mediaType = mediaTypeOf(src)
    return {
      src,
      mediaType,
      alt: t('profile.timeline.mediaAlt', { title: entry.title, index: index + 1 }),
      openAria: t(
        mediaType === 'VIDEO'
          ? 'profile.timeline.mediaOpenAria.video'
          : 'profile.timeline.mediaOpenAria.image',
        { title: entry.title, index: index + 1 }
      )
    }
  })
  return {
    ...entry,
    media,
    dateLabel: resolveDateLabel(entry),
    tone: TONES[entry.verificationStatus] ?? 'unverified',
    typeIcon: TYPE_ICONS[entry.eventType] ?? null,
    typeLabel,
    sourcesLabel: t('profile.timeline.sourcesCount', {
      count: formatNumber(entry.sources.length)
    })
  }
}))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <div
    v-if="items.length"
    class="people-events"
    :class="[`is-${layout}`, { 'is-controversy': tone === 'controversy' }]"
  >
    <article
      v-for="entry in items"
      :key="entry.id"
      class="people-event"
      :class="`tone-${entry.tone}`"
    >
      <div
        v-if="layout === 'timeline'"
        class="people-event-rail"
        aria-hidden="true"
      >
        <span class="people-event-dot" />
      </div>

      <div class="people-event-body">
        <div class="people-event-meta">
          <time
            v-if="entry.dateLabel"
            :datetime="entry.occurredOn || undefined"
            class="people-event-date"
          >{{ entry.dateLabel }}</time>
          <span
            v-if="entry.typeIcon"
            class="people-event-type"
          >
            <component
              :is="entry.typeIcon"
              :size="12"
              aria-hidden="true"
            />
            {{ entry.typeLabel }}
          </span>
        </div>

        <h3 class="people-event-title">
          {{ entry.title }}
        </h3>

        <p
          v-if="entry.summary"
          class="people-event-summary"
        >
          {{ entry.summary }}
        </p>

        <p
          v-if="entry.content"
          class="people-event-content"
        >
          {{ entry.content }}
        </p>

        <div
          v-if="entry.media.length"
          class="people-event-gallery"
          :class="`count-${Math.min(entry.media.length, 3)}`"
        >
          <button
            v-for="(media, index) in entry.media"
            :key="`${media.src}-${index}`"
            type="button"
            class="people-event-figure"
            :aria-label="media.openAria"
            @click="openMedia(media.src, media.alt)"
          >
            <img
              v-if="media.mediaType === 'IMAGE'"
              :src="media.src"
              :alt="media.alt"
              width="800"
              height="450"
              loading="lazy"
              decoding="async"
              :class="{ 'is-loaded': isMediaLoaded(mediaKey(entry.id, index, media.src)) }"
              @load="markMediaLoaded(mediaKey(entry.id, index, media.src))"
              @error="markMediaFailed(mediaKey(entry.id, index, media.src))"
            >
            <video
              v-else
              :src="media.src"
              muted
              playsinline
              preload="metadata"
              aria-hidden="true"
              :class="{ 'is-loaded': isMediaLoaded(mediaKey(entry.id, index, media.src)) }"
              @loadeddata="markMediaLoaded(mediaKey(entry.id, index, media.src))"
              @error="markMediaFailed(mediaKey(entry.id, index, media.src))"
            />
            <MediaSkeletonOverlay
              :show="isMediaPending(mediaKey(entry.id, index, media.src))"
            />
            <span
              v-if="media.mediaType === 'VIDEO'"
              class="people-event-play"
              aria-hidden="true"
            >
              <Play
                :size="18"
                fill="currentColor"
              />
            </span>
          </button>
        </div>

        <p
          v-if="showVerification"
          class="people-event-verification"
          :class="`is-${entry.tone}`"
        >
          <CircleCheck
            v-if="entry.tone === 'fact'"
            :size="13"
            aria-hidden="true"
          />
          <TriangleAlert
            v-else
            :size="13"
            aria-hidden="true"
          />
          <strong>{{ entry.verificationLabel }}</strong>
          <span>{{ entry.verificationHint }}</span>
        </p>

        <div
          v-if="entry.responseNote"
          class="people-event-response"
        >
          <span class="people-event-response-label">{{ t('profile.timeline.responseLabel') }}</span>
          <p>{{ entry.responseNote }}</p>
        </div>

        <details
          v-if="entry.sources.length"
          class="people-event-sources"
          :open="tone === 'controversy' && entry.tone !== 'fact'"
        >
          <summary>{{ entry.sourcesLabel }}</summary>
          <PeopleSourceList :sources="entry.sources" />
        </details>
      </div>
    </article>
  </div>

  <p
    v-else
    class="people-note"
  >
    {{ emptyText || t('profile.timeline.empty') }}
  </p>

  <MediaLightbox
    v-model:show="mediaLightboxOpen"
    :src="activeMedia?.src"
    :media-type="activeMedia?.mediaType"
    :alt="activeMedia?.alt"
  />
</template>

<style scoped>
.people-events {
  min-width: 0;
}

.people-event {
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--people-space-3);
}

.people-event-body {
  min-width: 0;
  padding-bottom: var(--people-space-5);
}

/* ---------- 时间线布局 ---------- */

.people-events.is-timeline .people-event:last-child .people-event-body {
  padding-bottom: 0;
}

.people-event-rail {
  position: relative;
  display: flex;
  width: 12px;
  justify-content: center;
}

.people-event-rail::after {
  position: absolute;
  top: 6px;
  bottom: 0;
  width: 1px;
  content: '';
  background: var(--people-line);
}

.people-events.is-timeline .people-event:last-child .people-event-rail::after {
  display: none;
}

.people-event-dot {
  position: relative;
  z-index: 1;
  width: 7px;
  height: 7px;
  margin-top: 7px;
  background: var(--people-accent);
  border-radius: 50%;
  box-shadow: 0 0 0 3px var(--people-bg);
}

.people-event.tone-statement .people-event-dot {
  background: var(--people-text-2);
}

.people-event.tone-unverified .people-event-dot {
  background: var(--people-warn);
}

/* ---------- 卡片布局 ---------- */

.people-events.is-card {
  display: grid;
  gap: var(--people-space-3);
}

.people-events.is-card .people-event {
  grid-template-columns: minmax(0, 1fr);
  padding: var(--people-space-4);
  background: var(--people-card);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-md);
}

.people-events.is-card .people-event-body {
  padding-bottom: 0;
}

.people-events.is-controversy .people-event {
  border-left: 2px solid color-mix(in srgb, var(--people-danger) 52%, transparent);
}

.people-events.is-controversy .people-event.tone-unverified {
  border-left-style: dashed;
  border-left-color: color-mix(in srgb, var(--people-warn) 62%, transparent);
}

/* ---------- 内容 ---------- */

.people-event-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 0.55rem;
  margin-bottom: 0.25rem;
}

.people-event-date {
  color: var(--people-text-3);
  font-size: 0.72rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}

.people-event-type {
  display: inline-flex;
  align-items: center;
  gap: 0.22rem;
  padding: 0.06rem 0.4rem;
  color: var(--people-text-3);
  font-size: 0.68rem;
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-pill);
}

.people-event-title {
  margin: 0;
  color: var(--people-text);
  font-size: 0.96rem;
  font-weight: 650;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.people-event-summary {
  margin: 0.3rem 0 0;
  color: var(--people-text-2);
  font-size: 0.86rem;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.people-event-content {
  margin: 0.4rem 0 0;
  color: var(--people-text-3);
  font-size: 0.82rem;
  line-height: 1.8;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

/* ---------- 事件配图 ---------- */

.people-event-gallery {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.4rem;
  margin-top: 0.55rem;
}

.people-event-gallery.count-2,
.people-event-gallery.count-3 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.people-event-gallery.count-3 .people-event-figure:first-child {
  grid-column: span 2;
}

.people-event-figure {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  overflow: hidden;
  color: #fff;
  cursor: zoom-in;
  background: var(--people-tag-bg);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-sm);
  transition: border-color 0.16s ease;
}

.people-event-figure:hover {
  border-color: var(--people-line-2);
}

.people-event-figure img,
.people-event-figure video {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.people-event-figure img.is-loaded,
.people-event-figure video.is-loaded {
  opacity: 1;
}

.people-event-play {
  display: grid;
  position: absolute;
  inset: 0;
  width: 42px;
  height: 42px;
  padding-left: 2px;
  margin: auto;
  background: rgb(3 7 18 / 72%);
  border: 1px solid rgb(255 255 255 / 28%);
  border-radius: 50%;
  place-items: center;
  pointer-events: none;
  backdrop-filter: blur(6px);
}

@media (max-width: 640px) {
  .people-event-gallery.count-3 .people-event-figure:first-child {
    grid-column: auto;
  }
}

.people-event-verification {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem 0.4rem;
  padding: 0.3rem 0.55rem;
  margin: 0.6rem 0 0;
  color: var(--people-text-3);
  font-size: 0.73rem;
  line-height: 1.45;
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-xs);
}

.people-event-verification strong {
  font-weight: 700;
}

.people-event-verification.is-fact {
  color: var(--people-ok);
  background: color-mix(in srgb, var(--people-ok) 8%, transparent);
  border-color: color-mix(in srgb, var(--people-ok) 26%, transparent);
}

.people-event-verification.is-statement {
  color: var(--people-accent);
  background: var(--people-accent-soft);
  border-color: var(--people-accent-line);
}

.people-event-verification.is-unverified {
  color: var(--people-warn);
  background: color-mix(in srgb, var(--people-warn) 8%, transparent);
  border-color: color-mix(in srgb, var(--people-warn) 30%, transparent);
  border-style: dashed;
}

.people-event-response {
  padding: var(--people-space-2) var(--people-space-3);
  margin-top: 0.55rem;
  background: var(--people-tag-bg);
  border-left: 2px solid var(--people-line-2);
  border-radius: 0 var(--people-r-xs) var(--people-r-xs) 0;
}

.people-event-response-label {
  display: block;
  color: var(--people-text-3);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.people-event-response p {
  margin: 0.15rem 0 0;
  color: var(--people-text-2);
  font-size: 0.79rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.people-event-sources {
  margin-top: 0.5rem;
}

.people-event-sources summary {
  color: var(--people-text-3);
  font-size: 0.73rem;
  cursor: pointer;
  transition: color 0.16s ease;
}

.people-event-sources summary:hover {
  color: var(--people-text-2);
}

.people-event-sources[open] summary {
  margin-bottom: var(--people-space-2);
}

@media (max-width: 640px) {
  .people-events.is-card .people-event {
    padding: var(--people-space-3);
  }

  .people-event {
    gap: var(--people-space-2);
  }
}

@media (prefers-reduced-motion: reduce) {
  .people-event-figure img,
  .people-event-figure video {
    transition: none;
  }
}
</style>
