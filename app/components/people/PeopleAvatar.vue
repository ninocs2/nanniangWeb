<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import type { Component } from 'vue'
import MediaLightbox from '@/components/media/MediaLightbox.vue'

/**
 * 人物志统一头像。
 *
 * 尺寸只允许 sm / md / lg 三档，全部来自设计令牌；
 * 1:1 裁剪 + object-fit: cover，缺失或加载失败时依次回退到
 * 传入的图标（分类标识）与名称首字。
 */
const props = withDefaults(defineProps<{
  src?: string
  name: string
  size?: 'sm' | 'md' | 'lg'
  ring?: boolean
  eager?: boolean
  icon?: Component | null
  preview?: boolean
}>(), {
  src: '',
  size: 'md',
  ring: true,
  eager: false,
  icon: null,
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
const initial = computed(() => props.name?.trim().slice(0, 1) || t('category.avatarFallbackGlyph'))
const avatarAlt = computed(() => t('category.avatarAlt', { name: props.name }))
const iconSize = computed(() => (props.size === 'lg' ? 34 : props.size === 'md' ? 24 : 20))
/** 1:1 头像的宽高提示，配合容器固定尺寸避免布局偏移。 */
const pixelSize = computed(() => (props.size === 'lg' ? 110 : props.size === 'md' ? 72 : 64))
const openPreview = (event: MouseEvent) => {
  if (!props.preview) return
  event.preventDefault()
  event.stopPropagation()
  previewOpen.value = true
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes, better-tailwindcss/no-concatenated-classes -->
<template>
  <span
    class="people-avatar"
    :class="[`is-${size}`, { 'has-ring': ring, 'is-previewable': preview }]"
  >
    <img
      v-if="showImage"
      :src="src"
      :alt="avatarAlt"
      :width="pixelSize"
      :height="pixelSize"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      :class="{ 'is-loaded': isLoaded(mediaKey) }"
      @click="openPreview"
      @load="markLoaded(mediaKey)"
      @error="markFailed(mediaKey)"
    >
    <MediaSkeletonOverlay
      v-if="showImage"
      :show="isPending(mediaKey)"
      radius="50%"
    />
    <component
      :is="icon"
      v-else-if="icon"
      :size="iconSize"
      class="people-avatar-icon"
      aria-hidden="true"
    />
    <span
      v-else
      class="people-avatar-initial"
      aria-hidden="true"
    >{{ initial }}</span>
  </span>

  <MediaLightbox
    v-if="preview"
    v-model:show="previewOpen"
    :src="previewSrc"
    media-type="IMAGE"
    :alt="avatarAlt"
  />
</template>

<style scoped>
.people-avatar {
  position: relative;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  overflow: hidden;
  background: var(--people-surface-2);
  border-radius: 50%;
}

.people-avatar.has-ring {
  border: var(--people-avatar-ring) solid var(--people-bg);
  box-shadow:
    0 0 0 1px var(--people-line-2),
    0 4px 14px rgb(2 6 18 / 32%);
}

.people-avatar.is-lg {
  width: var(--people-avatar-lg);
  height: var(--people-avatar-lg);
}

.people-avatar.is-md {
  width: var(--people-avatar-md);
  height: var(--people-avatar-md);
}

.people-avatar.is-sm {
  width: var(--people-avatar-sm);
  height: var(--people-avatar-sm);
}

.people-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.people-avatar img.is-loaded {
  opacity: 1;
}

.people-avatar.is-previewable img {
  cursor: zoom-in;
}

.people-avatar-initial {
  color: color-mix(in srgb, var(--people-accent) 58%, white);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  user-select: none;
}

.people-avatar-icon {
  color: var(--people-accent);
}

.people-avatar.is-lg .people-avatar-initial {
  font-size: 1.9rem;
}

.people-avatar.is-md .people-avatar-initial {
  font-size: 1.35rem;
}

.people-avatar.is-sm .people-avatar-initial {
  font-size: 1.15rem;
}

@media (prefers-reduced-motion: reduce) {
  .people-avatar img {
    transition: none;
  }
}
</style>
