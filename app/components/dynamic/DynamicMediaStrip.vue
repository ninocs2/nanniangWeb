<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ImageOff, Play } from 'lucide-vue-next'
import { dynamicVideoThumbnailUrl, type DynamicMedia } from '@/api/dynamics'

const props = withDefaults(defineProps<{
  media: DynamicMedia[]
  variant?: 'grid' | 'row'
  maxCount?: number
  baseMaxWidth?: number
}>(), {
  variant: 'grid',
  maxCount: 3,
  baseMaxWidth: 420
})

const { t } = useI18n()

/* 把后端返回的真实像素收敛到常见比例，避免极端长图把卡片撑得过长。 */
const STANDARD_MEDIA_RATIOS = [9 / 16, 3 / 4, 1, 4 / 3, 16 / 9] as const

const items = computed(() => props.media.slice(0, props.maxCount))
const hiddenCount = computed(() => Math.max(0, props.media.length - props.maxCount))
const isSingle = computed(() => items.value.length === 1)
/* 三张图改成「上二下一」的大图块，避免窄卡片里出现三张过小的缩略图。 */
const isTriple = computed(() => items.value.length === 3)

/* 每张图单独记录加载状态，未加载完先铺骨架，失败显示占位。 */
const loadedMedia = reactive(new Set<string>())
const failedMedia = reactive(new Set<string>())
/* 老动态没有返回像素时，用图片自身的尺寸补一次比例，行为与旧版一致。 */
const measuredRatios = reactive(new Map<string, number>())

const mediaKey = (media: DynamicMedia) => String(media.id || media.url)

const snapMediaRatio = (width: number, height: number) => {
  const source = width / height
  let closest: number = 1
  for (const candidate of STANDARD_MEDIA_RATIOS) {
    if (Math.abs(Math.log(source / candidate)) < Math.abs(Math.log(source / closest))) {
      closest = candidate
    }
  }
  return closest
}

/**
 * 优先用后端返回的像素；没有像素的老数据返回 null，
 * 由图片 load 后测量补上，避免把历史图片强行裁成 4:3。
 */
const resolveMediaRatio = (media: DynamicMedia) => {
  const measured = measuredRatios.get(mediaKey(media))
  if (measured) return measured
  const width = Number(media.width)
  const height = Number(media.height)
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null
  }
  return snapMediaRatio(width, height)
}

/**
 * 单图用比例撑开，多图是固定方格。
 * 因此有像素的图片在解码前就确定了卡片高度，瀑布流不会重排。
 */
const frameStyle = (media: DynamicMedia) => {
  if (!isSingle.value) return undefined
  const ratio = resolveMediaRatio(media)
  if (ratio === null) return undefined
  return {
    '--media-ratio': String(ratio),
    '--media-max-width': `${Math.round(props.baseMaxWidth * ratio)}px`
  }
}

const markMediaLoaded = (media: DynamicMedia, event: Event) => {
  const key = mediaKey(media)
  failedMedia.delete(key)
  loadedMedia.add(key)
  if (resolveMediaRatio(media) !== null) return
  const image = event.currentTarget
  if (!(image instanceof HTMLImageElement) || !image.naturalWidth || !image.naturalHeight) {
    return
  }
  measuredRatios.set(key, snapMediaRatio(image.naturalWidth, image.naturalHeight))
}

const markMediaFailed = (key: string) => {
  loadedMedia.delete(key)
  failedMedia.add(key)
}

const mediaSrc = (media: DynamicMedia) => (
  media.mediaType === 'VIDEO'
    ? dynamicVideoThumbnailUrl(media.id)
    : media.url
)
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    class="dynamic-media"
    :class="{
      'dynamic-media--grid': variant === 'grid',
      'dynamic-media--row': variant === 'row',
      'is-single': isSingle,
      'is-double': items.length === 2,
      'is-triple': isTriple
    }"
  >
    <span
      v-for="mediaItem in items"
      :key="mediaKey(mediaItem)"
      class="dynamic-media-item"
      :class="{ 'is-single': isSingle }"
      :style="frameStyle(mediaItem)"
    >
      <img
        :src="mediaSrc(mediaItem)"
        :alt="mediaItem.mediaType === 'VIDEO'
          ? t('dynamics.media.videoThumbnailAlt')
          : t('dynamics.media.imageAlt')"
        :class="{ 'is-loaded': loadedMedia.has(mediaKey(mediaItem)) }"
        decoding="async"
        loading="lazy"
        @load="markMediaLoaded(mediaItem, $event)"
        @error="markMediaFailed(mediaKey(mediaItem))"
      >
      <span
        v-if="mediaItem.mediaType === 'VIDEO'"
        class="dynamic-media-play"
        aria-hidden="true"
      >
        <Play
          :size="16"
          fill="currentColor"
        />
      </span>
      <span
        v-if="failedMedia.has(mediaKey(mediaItem))"
        class="dynamic-media-fallback"
        aria-hidden="true"
      >
        <ImageOff :size="20" />
      </span>
      <span
        v-else
        class="nn-skeleton dynamic-media-skeleton"
        :class="{ 'is-hidden': loadedMedia.has(mediaKey(mediaItem)) }"
        aria-hidden="true"
      />
    </span>
    <span
      v-if="hiddenCount > 0"
      class="dynamic-media-more"
    >+{{ hiddenCount }}</span>
  </div>
</template>

<style scoped>
.dynamic-media {
  display: grid;
  position: relative;
  align-items: start;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  gap: 0.3rem;
  margin-top: 0.75rem;
  overflow: hidden;
  border-radius: 12px;
}

.dynamic-media--grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.dynamic-media--row {
  width: min(100%, 520px);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem;
  margin-top: 0.7rem;
  border-radius: 0;
}

.dynamic-media.is-single {
  grid-template-columns: minmax(0, 1fr);
}

.dynamic-media.is-double {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

/* 三张图的「上二下一」构图：前两张等宽，第三张横跨整行。 */
.dynamic-media.is-triple {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.dynamic-media.is-triple .dynamic-media-item:nth-child(3) {
  grid-column: 1 / -1;
  aspect-ratio: 16 / 9;
}

.dynamic-media-item {
  display: block;
  position: relative;
  width: 100%;
  overflow: hidden;
  aspect-ratio: 1;
  background: var(--nn-well);
  border-radius: 12px;
}

.dynamic-media-item.is-single {
  aspect-ratio: var(--media-ratio, 4 / 3);
}

.dynamic-media--row .dynamic-media-item.is-single {
  width: min(100%, var(--media-max-width, 520px));
  justify-self: start;
}

.dynamic-media-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.3s ease;
}

.dynamic-media-item img.is-loaded {
  opacity: 1;
}

.dynamic-media-skeleton {
  position: absolute;
  inset: 0;
  border-radius: 0;
  transition: opacity 0.3s ease;
}

.dynamic-media-skeleton.is-hidden {
  opacity: 0;
  pointer-events: none;
  animation: none;
}

.dynamic-media-fallback {
  display: grid;
  position: absolute;
  inset: 0;
  color: var(--nn-text-muted);
  background: var(--nn-well);
  place-items: center;
}

/* 视频只显示真实缩略图与播放标识，不自动播放。 */
.dynamic-media-play {
  display: grid;
  position: absolute;
  z-index: 1;
  inset: 0;
  color: var(--nn-on-media);
  pointer-events: none;
  place-items: center;
}

.dynamic-media-play :deep(svg) {
  box-sizing: content-box;
  padding: 0.5rem;
  background: var(--nn-media);
  border-radius: 50%;
}

.dynamic-media-more {
  display: grid;
  position: absolute;
  z-index: 1;
  top: 0.4rem;
  right: 0.4rem;
  min-width: 26px;
  height: 22px;
  padding: 0 0.35rem;
  color: var(--nn-on-media);
  font-size: 0.75rem;
  background: var(--nn-media);
  border-radius: 999px;
  place-items: center;
}

@media (max-width: 720px) {
  .dynamic-media--grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dynamic-media--grid.is-single,
  .dynamic-media--row.is-single {
    grid-template-columns: minmax(0, 1fr);
  }

  .dynamic-media--row {
    width: 100%;
    max-width: 100%;
    margin-top: 0.8rem;
  }

  .dynamic-media--row .dynamic-media-item.is-single {
    width: 100%;
    max-width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dynamic-media-item img,
  .dynamic-media-skeleton {
    transition: none;
  }
}
</style>
