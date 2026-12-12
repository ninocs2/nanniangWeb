<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import MediaLightbox from '@/components/media/MediaLightbox.vue'

/**
 * 人物志统一封面。
 *
 * variant="hero" 用于分类页与详情页横幅（固定高度、大圆角）；
 * variant="card" 用于列表卡片封面（16:9）。
 * 没有图片时使用「强调色淡底 + 首字」的统一占位，尺寸完全一致，避免图片加载后跳动。
 */
const props = withDefaults(defineProps<{
  src?: string
  alt: string
  initial?: string
  variant?: 'hero' | 'card'
  accent?: string
  eager?: boolean
  scrim?: boolean
  preview?: boolean
}>(), {
  src: '',
  initial: '',
  variant: 'card',
  accent: '',
  eager: false,
  scrim: true,
  preview: true
})

const previewOpen = ref(false)
const {
  isLoaded,
  isFailed,
  isPending,
  markLoaded,
  markFailed,
  resetKey
} = useMediaLoadState()

const { t } = useI18n()

const mediaKey = computed(() => props.src?.trim() || '')
watch(mediaKey, (key, previous) => {
  if (previous) resetKey(previous)
})

const showImage = computed(() => Boolean(mediaKey.value) && !isFailed(mediaKey.value))
const previewSrc = computed(() => props.src?.trim() || '')
const glyph = computed(() => props.initial?.trim().slice(0, 1) || t('category.coverFallbackGlyph'))
const accentStyle = computed(() => (
  props.accent?.trim() ? { '--cover-accent': props.accent.trim() } : undefined
))
const openPreview = (event: MouseEvent) => {
  if (!props.preview) return
  event.preventDefault()
  event.stopPropagation()
  previewOpen.value = true
}
/** 给 img 提供宽高比提示，避免图片加载前后发生布局偏移。 */
const intrinsicSize = computed(() => (
  props.variant === 'hero'
    ? { width: 1200, height: 480 }
    : { width: 800, height: 450 }
))
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <div
    class="people-cover"
    :class="[`is-${variant}`, { 'is-previewable': preview }]"
    :style="accentStyle"
  >
    <img
      v-if="showImage"
      :src="src"
      :alt="alt"
      :width="intrinsicSize.width"
      :height="intrinsicSize.height"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : 'auto'"
      decoding="async"
      class="people-cover-image"
      :class="{ 'is-loaded': isLoaded(mediaKey) }"
      @click="openPreview"
      @load="markLoaded(mediaKey)"
      @error="markFailed(mediaKey)"
    >
    <MediaSkeletonOverlay
      v-if="showImage"
      :show="isPending(mediaKey)"
    />
    <span
      v-else
      class="people-cover-fallback"
      role="img"
      :aria-label="alt"
    >
      <span
        class="people-cover-initial"
        aria-hidden="true"
      >{{ glyph }}</span>
    </span>

    <span
      v-if="scrim && (!showImage || isLoaded(mediaKey))"
      class="people-cover-scrim"
      aria-hidden="true"
    />

    <slot />
  </div>

  <MediaLightbox
    v-if="preview"
    v-model:show="previewOpen"
    :src="previewSrc"
    media-type="IMAGE"
    :alt="alt"
  />
</template>

<style scoped>
.people-cover {
  position: relative;
  overflow: hidden;
  background: var(--people-surface-2);
}

.people-cover.is-hero {
  height: var(--people-hero-height);
  border: 1px solid var(--people-line);
  border-radius: var(--people-r-lg);
}

.people-cover.is-card {
  aspect-ratio: 16 / 9;
  border-radius: var(--people-r-md) var(--people-r-md) 0 0;
}

.people-cover-image,
.people-cover-fallback,
.people-cover-scrim {
  position: absolute;
  inset: 0;
}

.people-cover-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  opacity: 0;
  transition: opacity 0.24s ease;
}

.people-cover-image.is-loaded {
  opacity: 1;
}

.people-cover.is-previewable .people-cover-image {
  cursor: zoom-in;
}

/* 横幅通常是人像/场景，焦点略偏上更耐看；卡片封面保持居中 */
.people-cover.is-hero .people-cover-image {
  object-position: center 35%;
}

.people-cover-fallback {
  display: grid;
  place-items: center;
  background: color-mix(
    in srgb,
    var(--cover-accent, var(--people-accent)) 12%,
    var(--people-surface-2)
  );
}

.people-cover-initial {
  color: color-mix(
    in srgb,
    var(--cover-accent, var(--people-accent)) 40%,
    transparent
  );
  font-size: clamp(2.6rem, 5vw, 3.6rem);
  font-weight: 750;
  line-height: 1;
  letter-spacing: -0.05em;
  user-select: none;
}

.people-cover.is-hero .people-cover-initial {
  font-size: clamp(4rem, 11vw, 6.5rem);
}

.people-cover-scrim {
  background: linear-gradient(
    180deg,
    transparent 54%,
    rgb(4 8 16 / 40%) 100%
  );
  pointer-events: none;
}

@media (max-width: 640px) {
  .people-cover.is-hero {
    height: var(--people-hero-height-mobile);
  }

  .people-cover-initial {
    font-size: 2.2rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .people-cover-image {
    transition: none;
  }
}
</style>
