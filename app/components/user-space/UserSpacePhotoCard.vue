<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { ImageOff } from 'lucide-vue-next'
import type { UserPhoto } from '@/api/userPhotos'

const props = defineProps<{
  photo: UserPhoto
  index: number
  account: string
  owner: boolean
  x: number
  y: number
  width: number
  height: number
  dragging: boolean
  settling: boolean
}>()

const emit = defineEmits<{
  open: [photo: UserPhoto]
  remove: [photo: UserPhoto]
  dragstart: [photo: UserPhoto, event: PointerEvent, card: HTMLElement]
}>()

const { t } = useI18n()

/* 加载状态留在卡片自己身上：一张图加载完只会重渲染这一张卡片。 */
const loaded = ref(false)
const failed = ref(false)

watch(() => props.photo.url, () => {
  loaded.value = false
  failed.value = false
})

const cardStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  transform: `translate3d(${props.x}px, ${props.y}px, 0)`
}))

const handleLoad = () => {
  failed.value = false
  loaded.value = true
}

const handleError = () => {
  loaded.value = false
  failed.value = true
}

const handlePointerDown = (event: PointerEvent) => {
  emit('dragstart', props.photo, event, event.currentTarget as HTMLElement)
}

const handleContextMenu = (event: MouseEvent) => {
  /* 长按拖动时屏蔽浏览器图片菜单。 */
  if (props.owner) event.preventDefault()
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <figure
    class="photo-card"
    :class="{
      'can-drag': owner,
      'is-loaded': loaded,
      'is-failed': failed,
      'is-drag-source': dragging,
      'is-settling': settling
    }"
    :data-photo-id="photo.id"
    :style="cardStyle"
    :title="owner ? t('space.photos.cardHint') : undefined"
    @dragstart.prevent
    @contextmenu="handleContextMenu"
    @pointerdown="handlePointerDown"
  >
    <button
      type="button"
      class="photo-open"
      :aria-label="t('space.photos.openLabel', { index: index + 1 })"
      :aria-busy="!loaded && !failed"
      @click="emit('open', photo)"
    >
      <img
        :src="photo.url"
        :alt="t('space.photos.alt', { account, index: index + 1 })"
        :class="{ 'is-loaded': loaded }"
        decoding="async"
        draggable="false"
        loading="lazy"
        @load="handleLoad"
        @error="handleError"
      >
      <span
        v-if="failed"
        class="photo-image-fallback"
        aria-hidden="true"
      >
        <ImageOff :size="22" />
      </span>
    </button>
    <button
      v-if="owner"
      type="button"
      class="photo-delete"
      :title="t('space.photos.deleteLabel')"
      :aria-label="t('space.photos.deleteLabel')"
      @pointerdown.stop
      @click.stop="emit('remove', photo)"
    >
      <span
        class="photo-delete-icon"
        aria-hidden="true"
      />
    </button>
  </figure>
</template>

<style scoped>
.photo-card {
  position: absolute;
  top: 0;
  left: 0;
  overflow: hidden;
  background: var(--nn-well);
  transition:
    opacity 0.16s ease,
    outline-color 0.16s ease,
    background-color 0.16s ease;
}

.photo-card.can-drag {
  /* pan-y：触摸时可以正常上下滚动页面，拖动由长按接管。 */
  touch-action: pan-y;
  cursor: grab;
  user-select: none;
  -webkit-touch-callout: none;
}

.photo-open {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  overflow: hidden;
  cursor: zoom-in;
  background: transparent;
  border: 0;
}

.photo-card.can-drag .photo-open {
  cursor: grab;
}

.photo-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition:
    opacity 0.32s ease,
    transform 0.22s ease;
}

.photo-card img.is-loaded {
  opacity: 1;
}

/* 骨架用伪元素画，少一个 DOM 节点；高光用 transform 平移，避免逐帧重绘渐变。 */
.photo-open::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    100deg,
    transparent 32%,
    rgb(148 163 184 / 16%) 50%,
    transparent 68%
  );
  content: '';
  pointer-events: none;
  transform: translateX(-100%);
  animation: photo-shimmer 1.4s ease-in-out infinite;
}

.photo-card.is-loaded .photo-open::after,
.photo-card.is-failed .photo-open::after {
  opacity: 0;
  animation: none;
  transition: opacity 0.3s ease;
}

@keyframes photo-shimmer {
  from {
    transform: translateX(-100%);
  }

  to {
    transform: translateX(100%);
  }
}

.photo-image-fallback {
  display: grid;
  position: absolute;
  inset: 0;
  color: var(--nn-text-muted);
  background: var(--nn-well);
  place-items: center;
}

.photo-card.is-drag-source,
.photo-card.is-settling {
  opacity: 0.35;
  outline: 1px dashed var(--nn-line-sky);
  outline-offset: -1px;
}

.photo-card.is-drag-source {
  background: var(--nn-fill);
  opacity: 1;
}

.photo-card.is-drag-source::before {
  position: absolute;
  z-index: 1;
  inset: 8px;
  background: linear-gradient(135deg, rgb(255 255 255 / 4%), transparent);
  border: 1px dashed var(--nn-line-sky);
  border-radius: 10px;
  content: '';
}

.photo-card.is-drag-source .photo-open {
  opacity: 0.18;
  filter: grayscale(1);
  pointer-events: none;
}

.photo-card.is-drag-source .photo-delete {
  display: none;
}

.photo-card.is-drag-source .photo-open,
.photo-card.is-drag-source img {
  cursor: grabbing;
  transform: none;
}

.photo-delete {
  display: grid;
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  width: 34px;
  height: 34px;
  color: #fff;
  cursor: pointer;
  background: rgb(15 23 42 / 78%);
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 9px;
  place-items: center;
}

/* 用 mask 画垃圾桶图标，比内联 SVG 少 5 个节点；移动端也不吃 backdrop-filter。 */
.photo-delete-icon {
  width: 16px;
  height: 16px;
  background: currentColor;
  -webkit-mask: var(--photo-trash-mask) center / 16px 16px no-repeat;
  mask: var(--photo-trash-mask) center / 16px 16px no-repeat;
}

.photo-delete {
  --photo-trash-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 6h18'/%3E%3Cpath d='M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6'/%3E%3Cpath d='M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'/%3E%3Cpath d='M10 11v6'/%3E%3Cpath d='M14 11v6'/%3E%3C/svg%3E");
}

@media (hover: hover) and (pointer: fine) {
  .photo-delete {
    background: rgb(15 23 42 / 72%);
    backdrop-filter: blur(8px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .photo-card,
  .photo-card img {
    transition: none;
  }

  .photo-open::after {
    animation: none;
  }
}
</style>
