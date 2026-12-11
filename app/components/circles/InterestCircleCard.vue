<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { InterestCircle } from '@/api/interestCircles'

const props = defineProps<{
  circle: InterestCircle
  layoutClass: string
  priority?: boolean
}>()

const { t } = useI18n()
const { formatNumber } = useLocaleIntl()

const imageIndex = ref(0)
const imageLoaded = ref(false)
const inViewport = ref(false)
let imageTimer: ReturnType<typeof setInterval> | undefined
let imageStartTimer: ReturnType<typeof setTimeout> | undefined
let errorTimer: ReturnType<typeof setTimeout> | undefined
let visibilityObserver: IntersectionObserver | undefined
const preloadedImages = new Set<string>()

const safeAccent = (value: string) => (
  /^#[0-9a-f]{6}$/i.test(value) ? value : '#a88f79'
)
const images = computed(() => (
  Array.isArray(props.circle.backgroundImages)
    ? props.circle.backgroundImages.filter(Boolean)
    : []
))
const currentImage = computed(() => images.value[imageIndex.value] || '')
const showImageSkeleton = computed(() => (
  Boolean(currentImage.value) && !imageLoaded.value
))
const presenceText = computed(() => (
  props.circle.memberCount > 0
    ? t('circles.card.presence', { count: formatNumber(props.circle.memberCount) })
    : t('circles.card.presenceEmpty')
))

const advanceImage = () => {
  if (
    images.value.length < 2
    || !inViewport.value
    || document.visibilityState !== 'visible'
  ) {
    return
  }
  imageLoaded.value = false
  imageIndex.value = (imageIndex.value + 1) % images.value.length
}

const preloadNextImage = () => {
  if (images.value.length < 2 || !import.meta.client) return
  const nextImage = images.value[(imageIndex.value + 1) % images.value.length]
  if (!nextImage || preloadedImages.has(nextImage)) return
  preloadedImages.add(nextImage)
  const image = new Image()
  image.decoding = 'async'
  image.src = nextImage
}

const runWhenIdle = (callback: () => void) => {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(callback, { timeout: 2000 })
  } else {
    setTimeout(callback, 0)
  }
}

const stopImageRotation = () => {
  if (imageTimer) clearInterval(imageTimer)
  if (imageStartTimer) clearTimeout(imageStartTimer)
  imageTimer = undefined
  imageStartTimer = undefined
}

const startImageRotation = () => {
  stopImageRotation()
  if (
    images.value.length < 2
    || !inViewport.value
    || (import.meta.client
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  ) {
    return
  }
  const slug = props.circle.slug
  const offset = slug.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
    % 8000
  imageStartTimer = setTimeout(() => {
    runWhenIdle(advanceImage)
    imageTimer = setInterval(() => runWhenIdle(advanceImage), 18000)
  }, 12000 + offset)
}

const handleImageLoad = () => {
  imageLoaded.value = true
  runWhenIdle(preloadNextImage)
}

const handleImageError = () => {
  imageLoaded.value = false
  if (images.value.length < 2) return
  if (errorTimer) clearTimeout(errorTimer)
  errorTimer = setTimeout(advanceImage, 1200)
}

watch(images, () => {
  imageIndex.value = 0
  imageLoaded.value = false
  preloadedImages.clear()
  startImageRotation()
})

onMounted(() => {
  const card = document.querySelector(`[data-circle-card="${props.circle.slug}"]`)
  if (card) {
    visibilityObserver = new IntersectionObserver((entries) => {
      inViewport.value = entries.some(entry => entry.isIntersecting)
      startImageRotation()
    }, { rootMargin: '120px' })
    visibilityObserver.observe(card)
  }
})
onBeforeUnmount(() => {
  stopImageRotation()
  if (errorTimer) clearTimeout(errorTimer)
  visibilityObserver?.disconnect()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <NuxtLink
    :to="`/circles/${circle.slug}`"
    class="room-card"
    :class="[layoutClass, { 'has-background': Boolean(currentImage) }]"
    :data-circle-card="circle.slug"
    :style="{ '--circle-accent': safeAccent(circle.accentColor) }"
  >
    <span
      class="room-card-media"
      aria-hidden="true"
    >
      <img
        v-if="currentImage"
        :key="currentImage"
        :src="currentImage"
        alt=""
        decoding="async"
        :loading="priority ? 'eager' : 'lazy'"
        :fetchpriority="priority ? 'high' : 'low'"
        :class="{ loaded: imageLoaded }"
        @load="handleImageLoad"
        @error="handleImageError"
      >
      <span
        v-if="showImageSkeleton"
        class="room-image-skeleton"
      />
      <span class="room-card-scrim" />
    </span>

    <span
      class="room-stamp"
      aria-hidden="true"
    >
      <UIcon :name="circle.icon || 'i-lucide-door-open'" />
    </span>
    <div class="room-copy">
      <h2>{{ circle.name }}</h2>
      <p>{{ circle.description }}</p>
    </div>
    <span class="room-presence">{{ presenceText }}</span>
  </NuxtLink>
</template>

<style scoped>
.room-card {
  display: flex;
  position: relative;
  min-width: 0;
  flex-direction: column;
  justify-content: space-between;
  padding: 1.35rem 1.4rem 1.2rem;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  background: var(--nn-room-card);
  border: 1px solid var(--nn-room-line);
  border-radius: 18px;
  box-shadow: var(--nn-room-shadow);
  contain: layout paint style;
  isolation: isolate;
  transition:
    border-color 0.22s ease,
    transform 0.22s ease,
    box-shadow 0.22s ease;
}

.room-card::before {
  position: absolute;
  z-index: 2;
  width: 21rem;
  height: 21rem;
  content: "";
  pointer-events: none;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--circle-accent) 22%, transparent),
    transparent 66%
  );
  border-radius: 50%;
  inset: -11rem -9rem auto auto;
  opacity: 0.74;
}

.room-card::after {
  position: absolute;
  z-index: 2;
  width: 14rem;
  height: 14rem;
  content: "";
  pointer-events: none;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--circle-accent) 7%, transparent),
    transparent 70%
  );
  border-radius: 50%;
  inset: auto auto -9rem -8rem;
}

.room-card:hover {
  border-color: color-mix(in srgb, var(--circle-accent) 30%, rgb(240 222 207 / 10%));
  box-shadow: var(--nn-room-shadow-hover);
  transform: translateY(-2px);
}

.room-card-media,
.room-card-scrim,
.room-card-media img,
.room-image-skeleton {
  position: absolute;
  inset: 0;
}

.room-card-media {
  z-index: 0;
  overflow: hidden;
  background: var(--nn-room-panel-strong);
}

.room-card-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transform: scale(1.025);
  transition:
    opacity 0.62s ease,
    transform 1.2s ease;
}

.room-card-media img.loaded {
  opacity: 0.82;
  transform: scale(1);
}

.room-card-scrim {
  z-index: 1;
  background: var(--nn-room-image-scrim);
}

.room-image-skeleton {
  z-index: 1;
  overflow: hidden;
  background: linear-gradient(
    145deg,
    color-mix(in srgb, var(--nn-room-card) 92%, transparent),
    color-mix(in srgb, var(--nn-room-panel-strong) 96%, transparent)
  );
}

.room-image-skeleton::after {
  position: absolute;
  inset: 0;
  content: "";
  background: linear-gradient(
    105deg,
    transparent 20%,
    rgb(255 236 218 / 8%) 38%,
    transparent 56%
  );
  transform: translateX(-100%);
  animation: room-image-shimmer 1.4s ease-in-out infinite;
}

.room-stamp {
  z-index: 3;
  align-self: flex-end;
  color: var(--circle-accent);
  opacity: 0.62;
  filter: saturate(0.72);
}

.room-stamp :deep(.iconify) {
  width: 19px;
  height: 19px;
}

.room-copy {
  z-index: 3;
  display: grid;
  max-width: 34rem;
  gap: 0.55rem;
  margin-top: auto;
  padding: 2.2rem 0 1rem;
}

.room-copy h2 {
  margin: 0;
  color: var(--nn-room-text);
  font-size: clamp(1.55rem, 3vw, 2.25rem);
  font-weight: 620;
  line-height: 1.15;
  letter-spacing: -0.02em;
  text-shadow: var(--nn-room-card-text-shadow);
}

.room-card--medium .room-copy h2,
.room-card--medium-wide .room-copy h2,
.room-card--small .room-copy h2,
.room-card--half .room-copy h2 {
  font-size: clamp(1.3rem, 2.2vw, 1.7rem);
}

.room-copy p {
  margin: 0;
  color: var(--nn-room-text-soft);
  font-size: 0.88rem;
  line-height: 1.7;
  text-shadow: var(--nn-room-card-text-shadow);
}

.room-presence {
  z-index: 3;
  color: var(--nn-room-text-dim);
  font-size: 0.72rem;
  text-shadow: var(--nn-room-card-text-shadow);
}

.room-card--feature {
  min-height: 320px;
  grid-column: span 7;
}

.room-card--feature-small {
  min-height: 320px;
  grid-column: span 5;
}

.room-card--medium {
  min-height: 238px;
  grid-column: span 4;
}

.room-card--medium-wide {
  min-height: 238px;
  grid-column: span 5;
}

.room-card--small {
  min-height: 238px;
  grid-column: span 3;
}

.room-card--half {
  min-height: 205px;
  grid-column: span 6;
}

@keyframes room-image-shimmer {
  to {
    transform: translateX(100%);
  }
}

@media (max-width: 1000px) {
  .room-card--feature,
  .room-card--feature-small {
    min-height: 270px;
    grid-column: span 6;
  }

  .room-card--medium,
  .room-card--medium-wide,
  .room-card--small {
    grid-column: span 6;
  }
}

@media (max-width: 700px) {
  .room-card,
  .room-card--feature,
  .room-card--feature-small,
  .room-card--medium,
  .room-card--medium-wide,
  .room-card--small,
  .room-card--half {
    min-height: 182px;
    grid-column: 1;
  }

  .room-card--feature {
    min-height: 222px;
  }

  .room-copy {
    padding: 1.4rem 0 0.8rem;
  }

  .room-copy h2,
  .room-card--medium .room-copy h2,
  .room-card--medium-wide .room-copy h2,
  .room-card--small .room-copy h2,
  .room-card--half .room-copy h2 {
    font-size: 1.55rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .room-card,
  .room-card-media img {
    transition: none;
  }

  .room-image-skeleton::after {
    animation: none;
  }
}
</style>
