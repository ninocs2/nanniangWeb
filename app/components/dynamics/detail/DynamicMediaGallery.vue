<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ImageOff,
  Maximize2,
  Play
} from 'lucide-vue-next'
import { dynamicVideoThumbnailUrl, type DynamicMedia } from '@/api/dynamics'

const props = withDefaults(defineProps<{
  media: DynamicMedia[]
  authorName?: string
}>(), {
  authorName: ''
})

const emit = defineEmits<{
  open: [media: DynamicMedia]
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const authorLabel = computed(() => (
  props.authorName?.trim() || t('dynamics.user.defaultName')
))

const FALLBACK_IMAGE_RATIO = 4 / 3
const FALLBACK_VIDEO_RATIO = 16 / 9
const MIN_FRAME_RATIO = 0.25
const MAX_FRAME_RATIO = 4

const rootEl = ref<HTMLElement | null>(null)

const isUsable = (media: DynamicMedia | null | undefined): media is DynamicMedia => {
  if (!media || typeof media !== 'object') return false
  if (media.mediaType === 'VIDEO') {
    const id = Number(media.id)
    return Number.isSafeInteger(id) && id > 0
  }
  if (media.mediaType === 'IMAGE') {
    return typeof media.url === 'string' && media.url.trim().length > 0
  }
  return false
}

const items = computed(() => (Array.isArray(props.media) ? props.media.filter(isUsable) : []))
const count = computed(() => items.value.length)

const layoutClass = computed(() => {
  if (count.value === 1) return 'is-single'
  if (count.value === 2) return 'is-pair'
  if (count.value === 3) return 'is-triple'
  if (count.value === 4) return 'is-quad'
  return 'is-grid'
})

const mediaKey = (media: DynamicMedia, index: number): string => {
  const id = Number(media.id)
  if (Number.isSafeInteger(id) && id > 0) return `id:${id}`
  return `url:${typeof media.url === 'string' ? media.url : ''}:${index}`
}

const loadedMedia = reactive(new Set<string>())
const failedMedia = reactive(new Set<string>())
const measuredRatios = reactive(new Map<string, number>())

const mediaSrc = (media: DynamicMedia): string => (
  media.mediaType === 'VIDEO'
    ? dynamicVideoThumbnailUrl(media.id)
    : media.url
)

const altFor = (media: DynamicMedia, index: number): string => (
  media.mediaType === 'VIDEO'
    ? t('dynamics.media.videoCoverAlt', { name: authorLabel.value })
    : t('dynamics.media.imageIndexAlt', {
        name: authorLabel.value,
        index: formatNumber(index + 1)
      })
)

const ratioFor = (media: DynamicMedia, index: number): number => {
  const measured = measuredRatios.get(mediaKey(media, index))
  if (measured) return measured
  const width = Number(media.width)
  const height = Number(media.height)
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
    return width / height
  }
  return media.mediaType === 'VIDEO' ? FALLBACK_VIDEO_RATIO : FALLBACK_IMAGE_RATIO
}

/* 单图用真实比例撑开，既不会裁切，也不会被极端长图撑爆页面。 */
const singleStyle = computed<Record<string, string>>(() => {
  const first = items.value[0]
  if (!first) return { '--media-ratio': String(FALLBACK_IMAGE_RATIO) }
  const ratio = Math.min(MAX_FRAME_RATIO, Math.max(MIN_FRAME_RATIO, ratioFor(first, 0)))
  return { '--media-ratio': String(ratio) }
})

const isLoaded = (media: DynamicMedia, index: number) => (
  loadedMedia.has(mediaKey(media, index))
)

const isFailed = (media: DynamicMedia, index: number) => (
  failedMedia.has(mediaKey(media, index))
)

const commitLoaded = (media: DynamicMedia, index: number, image: HTMLImageElement | null) => {
  const key = mediaKey(media, index)
  failedMedia.delete(key)
  loadedMedia.add(key)
  if (measuredRatios.has(key)) return
  const width = Number(media.width)
  const height = Number(media.height)
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) return
  if (!image?.naturalWidth || !image.naturalHeight) return
  measuredRatios.set(key, image.naturalWidth / image.naturalHeight)
}

const handleImageLoad = (media: DynamicMedia, index: number, event: Event) => {
  const target = event.currentTarget
  commitLoaded(media, index, target instanceof HTMLImageElement ? target : null)
}

const markFailed = (media: DynamicMedia, index: number) => {
  const key = mediaKey(media, index)
  loadedMedia.delete(key)
  failedMedia.add(key)
}

const groupLabel = computed(() => {
  const videos = items.value.filter(media => media.mediaType === 'VIDEO').length
  const images = items.value.length - videos
  const parts: string[] = []
  if (images > 0) {
    parts.push(t('dynamics.media.groupImages', { count: formatNumber(images) }, images))
  }
  if (videos > 0) {
    parts.push(t('dynamics.media.groupVideos', { count: formatNumber(videos) }, videos))
  }
  const summary = parts.join(t('dynamics.media.groupJoin')) || t('dynamics.media.groupMedia')
  return t('dynamics.media.groupLabel', { name: authorLabel.value, summary })
})

onMounted(() => {
  /* 命中缓存的图片可能在监听器挂载前就 load 完成，这里补一次状态。 */
  const images = rootEl.value?.querySelectorAll('img')
  if (!images?.length) return
  images.forEach((image, index) => {
    const media = items.value[index]
    if (!media || !image.complete || !image.naturalWidth) return
    commitLoaded(media, index, image)
  })
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    v-if="items.length"
    ref="rootEl"
    class="detail-media-gallery"
    :class="layoutClass"
    role="group"
    :aria-label="groupLabel"
  >
    <button
      v-for="(mediaItem, index) in items"
      :key="mediaKey(mediaItem, index)"
      type="button"
      class="media-tile"
      :class="{ 'is-video': mediaItem.mediaType === 'VIDEO' }"
      :style="count === 1 ? singleStyle : undefined"
      :aria-label="mediaItem.mediaType === 'VIDEO'
        ? t('dynamics.media.openVideoAria')
        : t('dynamics.media.zoomImageAria', { index: formatNumber(index + 1) })"
      @click="emit('open', mediaItem)"
    >
      <img
        :src="mediaSrc(mediaItem)"
        :alt="altFor(mediaItem, index)"
        :loading="index === 0 ? 'eager' : 'lazy'"
        :fetchpriority="index === 0 ? 'high' : 'auto'"
        decoding="async"
        :class="{ 'is-loaded': isLoaded(mediaItem, index) }"
        @load="handleImageLoad(mediaItem, index, $event)"
        @error="markFailed(mediaItem, index)"
      >

      <span
        v-if="!isLoaded(mediaItem, index) && !isFailed(mediaItem, index)"
        class="nn-skeleton media-skeleton"
        aria-hidden="true"
      />
      <span
        v-else-if="isFailed(mediaItem, index)"
        class="media-fallback"
        aria-hidden="true"
      >
        <ImageOff :size="22" />
      </span>

      <span
        v-if="mediaItem.mediaType === 'VIDEO'"
        class="media-play"
        aria-hidden="true"
      >
        <span class="media-play-icon">
          <Play
            :size="18"
            fill="currentColor"
          />
        </span>
        <span class="media-play-label">{{ t('dynamics.media.videoLabel') }}</span>
      </span>

      <span
        v-else-if="count === 1"
        class="media-zoom-hint"
        aria-hidden="true"
      >
        <Maximize2 :size="14" />
        {{ t('dynamics.media.zoomLabel') }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.detail-media-gallery {
  display: grid;
  gap: 6px;
  margin-top: 1.2rem;
  animation: gallery-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: 90ms;
}

.media-tile {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  cursor: zoom-in;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.media-tile img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition:
    opacity 0.3s ease,
    transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
}

.media-tile img.is-loaded {
  opacity: 1;
}

.media-tile:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

/* 单图：按真实比例决定画框，最大高度约 640px，不裁切、不拉伸。 */
.detail-media-gallery.is-single {
  display: flex;
  justify-content: center;
  gap: 0;
}

.is-single .media-tile {
  width: min(100%, calc(var(--media-ratio, 1.3333) * 640px));
  height: auto;
  aspect-ratio: var(--media-ratio, 4 / 3);
  border-radius: 16px;
}

.is-single .media-tile img {
  object-fit: contain;
}

/* 双图：两列等高。 */
.detail-media-gallery.is-pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  aspect-ratio: 2 / 1;
}

/* 三图：一张主图 + 两张辅助图。 */
.detail-media-gallery.is-triple {
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  grid-template-rows: repeat(2, minmax(0, 1fr));
  aspect-ratio: 3 / 2;
}

.detail-media-gallery.is-triple .media-tile:first-child {
  grid-row: span 2;
}

/* 四图：2×2。 */
.detail-media-gallery.is-quad {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  aspect-ratio: 3 / 2;
}

/* 五图及以上：全部展示，统一方格。 */
.detail-media-gallery.is-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.is-grid .media-tile {
  aspect-ratio: 1;
}

.media-skeleton {
  position: absolute;
  inset: 0;
  border-radius: 0;
}

.media-fallback {
  display: grid;
  position: absolute;
  inset: 0;
  color: var(--nn-text-muted);
  background: var(--nn-well);
  place-items: center;
}

.media-play {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.media-play-icon {
  display: grid;
  position: absolute;
  top: 50%;
  left: 50%;
  width: 52px;
  height: 52px;
  color: var(--nn-on-media);
  background: var(--nn-media);
  border: 1px solid rgb(255 255 255 / 30%);
  border-radius: 50%;
  box-shadow: 0 8px 22px rgb(2 6 18 / 30%);
  place-items: center;
  transform: translate(-50%, -50%);
}

.media-play-label {
  position: absolute;
  bottom: 0.55rem;
  left: 0.55rem;
  padding: 0.1rem 0.45rem;
  color: var(--nn-on-media);
  font-size: 0.68rem;
  font-weight: 650;
  line-height: 1.5;
  background: var(--nn-media);
  border-radius: 999px;
}

.media-zoom-hint {
  display: inline-flex;
  position: absolute;
  right: 0.6rem;
  bottom: 0.6rem;
  align-items: center;
  gap: 0.28rem;
  padding: 0.3rem 0.5rem;
  color: var(--nn-on-media);
  font-size: 0.72rem;
  font-weight: 600;
  background: var(--nn-media);
  border-radius: 999px;
  pointer-events: none;
}

@keyframes gallery-in {
  from {
    opacity: 0;
    transform: translate3d(0, 8px, 0);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (hover: hover) and (pointer: fine) {
  .media-tile:hover img.is-loaded {
    transform: scale(1.02);
  }

  .media-tile:hover {
    border-color: var(--nn-line-sky);
  }
}

@media (max-width: 560px) {
  .detail-media-gallery {
    gap: 4px;
    margin-top: 1rem;
  }

  .detail-media-gallery.is-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .media-tile {
    border-radius: 10px;
  }

  .is-single .media-tile {
    border-radius: 14px;
  }

  .media-play-icon {
    width: 46px;
    height: 46px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .detail-media-gallery {
    animation: none;
  }

  .media-tile img {
    transition: none;
  }

  .media-tile:hover img.is-loaded {
    transform: none;
  }
}
</style>
