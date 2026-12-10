<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ImageOff, Play } from 'lucide-vue-next'
import { dynamicVideoThumbnailUrl, type DynamicMedia } from '@/api/dynamics'

const props = withDefaults(defineProps<{
  media: DynamicMedia[]
  authorName?: string
  priority?: boolean
}>(), {
  authorName: '用户',
  priority: false
})

const MAX_TILES = 4
const FALLBACK_RATIO = 4 / 3
/* 把真实像素收敛到常见比例，避免极端长图把信息流撑得过长。 */
const STANDARD_RATIOS = [3 / 4, 1, 4 / 3, 16 / 9, 9 / 16] as const

const rootEl = ref<HTMLElement | null>(null)
const loadedMedia = reactive(new Set<string>())
const failedMedia = reactive(new Set<string>())
const measuredRatios = reactive(new Map<string, number>())

const isUsable = (media: DynamicMedia | null | undefined): media is DynamicMedia => {
  if (!media) return false
  if (media.mediaType === 'VIDEO') {
    const id = Number(media.id)
    return Number.isSafeInteger(id) && id > 0
  }
  if (media.mediaType === 'IMAGE') {
    return typeof media.url === 'string' && media.url.trim().length > 0
  }
  return false
}

const usableMedia = computed(() => props.media.filter(isUsable))
const items = computed(() => usableMedia.value.slice(0, MAX_TILES))
const hiddenCount = computed(() => Math.max(0, usableMedia.value.length - items.value.length))
const isSingle = computed(() => items.value.length === 1)

const layoutClass = computed(() => {
  if (items.value.length === 1) return 'is-single'
  if (items.value.length === 2) return 'is-double'
  if (items.value.length === 3) return 'is-triple'
  return 'is-quad'
})

const mediaKey = (media: DynamicMedia, index: number): string => {
  const id = Number(media.id)
  if (Number.isSafeInteger(id) && id > 0) return `id:${id}`
  return `url:${typeof media.url === 'string' ? media.url : ''}:${index}`
}

const snapRatio = (width: number, height: number): number => {
  const source = width / height
  let closest: number = 1
  for (const candidate of STANDARD_RATIOS) {
    if (Math.abs(Math.log(source / candidate)) < Math.abs(Math.log(source / closest))) {
      closest = candidate
    }
  }
  return closest
}

/**
 * 优先使用后端返回的像素；老动态没有像素时返回 null，
 * 由图片加载完成后测量一次补上比例。
 */
const resolveRatio = (media: DynamicMedia, index: number): number | null => {
  const measured = measuredRatios.get(mediaKey(media, index))
  if (measured) return measured
  const width = Number(media.width)
  const height = Number(media.height)
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null
  }
  return snapRatio(width, height)
}

const singleStyle = computed<Record<string, string>>(() => {
  const first = items.value[0]
  const ratio = first ? resolveRatio(first, 0) ?? FALLBACK_RATIO : FALLBACK_RATIO
  return { '--media-ratio': String(ratio) }
})

const mediaSrc = (media: DynamicMedia): string => (
  media.mediaType === 'VIDEO'
    ? dynamicVideoThumbnailUrl(media.id)
    : media.url
)

const altFor = (media: DynamicMedia, index: number): string => (
  media.mediaType === 'VIDEO'
    ? `${props.authorName}动态里的视频封面`
    : `${props.authorName}动态里的第 ${index + 1} 张图片`
)

const groupLabel = computed(() => {
  const list = usableMedia.value
  const videos = list.filter(media => media.mediaType === 'VIDEO').length
  const images = list.length - videos
  const parts: string[] = []
  if (images > 0) parts.push(`${images} 张图片`)
  if (videos > 0) parts.push(`${videos} 个视频`)
  const head = `${props.authorName}这条动态包含${parts.join('和') || '媒体'}`
  return hiddenCount.value > 0
    ? `${head}，另有 ${hiddenCount.value} 个未在信息流展开`
    : head
})

const isLoaded = (media: DynamicMedia, index: number): boolean => (
  loadedMedia.has(mediaKey(media, index))
)

const isFailed = (media: DynamicMedia, index: number): boolean => (
  failedMedia.has(mediaKey(media, index))
)

const markLoaded = (media: DynamicMedia, index: number, image: HTMLImageElement | null) => {
  const key = mediaKey(media, index)
  failedMedia.delete(key)
  loadedMedia.add(key)
  if (!isSingle.value || resolveRatio(media, index) !== null) return
  if (!image || !image.naturalWidth || !image.naturalHeight) return
  measuredRatios.set(key, snapRatio(image.naturalWidth, image.naturalHeight))
}

const handleImageLoad = (media: DynamicMedia, index: number, event: Event) => {
  const target = event.currentTarget
  markLoaded(media, index, target instanceof HTMLImageElement ? target : null)
}

const handleImageError = (media: DynamicMedia, index: number) => {
  const key = mediaKey(media, index)
  loadedMedia.delete(key)
  failedMedia.add(key)
}

onMounted(() => {
  /* 命中缓存的图片可能在监听器挂载前就 load 完成，这里补一次状态。 */
  const images = rootEl.value?.querySelectorAll('img')
  if (!images?.length) return
  images.forEach((image, index) => {
    const media = items.value[index]
    if (!media || !image.complete || !image.naturalWidth) return
    markLoaded(media, index, image)
  })
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div
    ref="rootEl"
    class="home-media"
    :class="layoutClass"
    role="group"
    :aria-label="groupLabel"
  >
    <span
      v-for="(item, index) in items"
      :key="mediaKey(item, index)"
      class="home-media-tile"
      :class="{ 'is-video': item.mediaType === 'VIDEO' }"
      :style="isSingle ? singleStyle : undefined"
    >
      <img
        :src="mediaSrc(item)"
        :alt="altFor(item, index)"
        :loading="priority && index === 0 ? 'eager' : 'lazy'"
        :fetchpriority="priority && index === 0 ? 'high' : 'low'"
        decoding="async"
        :class="{ 'is-loaded': isLoaded(item, index) }"
        @load="handleImageLoad(item, index, $event)"
        @error="handleImageError(item, index)"
      >

      <span
        v-if="!isLoaded(item, index) && !isFailed(item, index)"
        class="nn-skeleton home-media-skeleton"
        aria-hidden="true"
      />
      <span
        v-else-if="isFailed(item, index)"
        class="home-media-fallback"
        aria-hidden="true"
      >
        <ImageOff
          v-if="item.mediaType !== 'VIDEO'"
          :size="22"
        />
        <Play
          v-else
          :size="22"
        />
      </span>

      <span
        v-if="item.mediaType === 'VIDEO'"
        class="home-media-play"
        aria-hidden="true"
      >
        <span class="home-media-play-icon">
          <Play :size="19" />
        </span>
        <span class="home-media-play-label">视频</span>
      </span>

      <span
        v-if="hiddenCount > 0 && index === items.length - 1"
        class="home-media-more"
        aria-hidden="true"
      >
        +{{ hiddenCount }}
      </span>
    </span>
  </div>
</template>

<style scoped>
.home-media {
  display: grid;
  max-width: 100%;
  min-width: 0;
  gap: 2px;
  margin-top: 0.85rem;
}

.home-media.is-double {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: minmax(0, 1fr);
  aspect-ratio: 2 / 1;
}

.home-media.is-triple {
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  grid-template-rows: repeat(2, minmax(0, 1fr));
  aspect-ratio: 3 / 2;
}

.home-media.is-triple .home-media-tile:first-child {
  grid-row: span 2;
}

.home-media.is-quad {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  aspect-ratio: 3 / 2;
}

.home-media.is-double,
.home-media.is-triple,
.home-media.is-quad {
  overflow: hidden;
  background: var(--nn-line);
  border-radius: 16px;
}

.home-media.is-double .home-media-tile,
.home-media.is-triple .home-media-tile,
.home-media.is-quad .home-media-tile {
  border-radius: 0;
}

.home-media.is-single {
  display: block;
}

.home-media-tile {
  display: block;
  position: relative;
  min-width: 0;
  overflow: hidden;
  background: var(--nn-well);
  border-radius: 16px;
}

.home-media.is-single .home-media-tile {
  width: min(100%, calc(var(--media-ratio, 1.3333) * 520px));
  max-height: 520px;
  aspect-ratio: var(--media-ratio, 4 / 3);
}

.home-media-tile img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.32s ease;
}

.home-media-tile img.is-loaded {
  opacity: 1;
}

.home-media-skeleton {
  position: absolute;
  inset: 0;
  border-radius: 0;
}

.home-media-fallback {
  display: grid;
  position: absolute;
  inset: 0;
  color: var(--nn-text-muted);
  background: var(--nn-well);
  place-items: center;
}

.home-media-play {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.home-media-play-icon {
  display: grid;
  position: absolute;
  top: 50%;
  left: 50%;
  width: 50px;
  height: 50px;
  color: var(--nn-on-media);
  background: var(--nn-media);
  border: 1px solid rgb(255 255 255 / 34%);
  border-radius: 50%;
  place-items: center;
  transform: translate(-50%, -50%);
  box-shadow: 0 6px 20px rgb(2 6 18 / 32%);
}

.home-media-play-label {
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

.home-media-more {
  display: grid;
  position: absolute;
  right: 0.5rem;
  bottom: 0.5rem;
  min-width: 30px;
  height: 24px;
  padding: 0 0.4rem;
  color: var(--nn-on-media);
  font-size: 0.78rem;
  font-weight: 650;
  background: var(--nn-media);
  border-radius: 999px;
  place-items: center;
}

@media (max-width: 720px) {
  .home-media.is-single .home-media-tile {
    width: min(100%, calc(var(--media-ratio, 1.3333) * 440px));
    max-height: 440px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .home-media-tile img {
    transition: none;
  }
}
</style>
