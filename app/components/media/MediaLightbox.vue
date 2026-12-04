<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { X } from 'lucide-vue-next'

const props = withDefaults(defineProps<{
  show?: boolean
  src?: string | null
  mediaType?: 'IMAGE' | 'VIDEO'
  alt?: string
}>(), {
  show: false,
  src: null,
  mediaType: 'IMAGE',
  alt: '媒体预览'
})

const emit = defineEmits<{
  'update:show': [value: boolean]
}>()

let previousBodyOverflow = ''

const close = () => {
  emit('update:show', false)
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') close()
}

watch(() => props.show, (show) => {
  if (!import.meta.client) return
  if (show) {
    previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeydown)
    return
  }
  document.body.style.overflow = previousBodyOverflow
  window.removeEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.body.style.overflow = previousBodyOverflow
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="media-lightbox">
      <div
        v-if="show && src"
        class="media-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="媒体放大预览"
        @click.self="close"
      >
        <button
          type="button"
          class="media-lightbox-close"
          aria-label="关闭媒体预览"
          @click="close"
        >
          <X :size="22" />
        </button>

        <img
          v-if="mediaType === 'IMAGE'"
          :src="src"
          :alt="alt"
          class="media-lightbox-image"
        >
        <video
          v-else
          :src="src"
          class="media-lightbox-video"
          controls
          autoplay
          playsinline
        />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.media-lightbox {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 3000;
  padding: 4.5rem 1.25rem 1.25rem;
  overflow: auto;
  background: rgb(2 6 23 / 94%);
  place-items: center;
  backdrop-filter: blur(10px);
}

.media-lightbox-close {
  display: inline-flex;
  position: fixed;
  top: calc(1rem + env(safe-area-inset-top));
  right: 1rem;
  z-index: 1;
  width: 42px;
  height: 42px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: #fff;
  cursor: pointer;
  background: rgb(15 23 42 / 78%);
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 50%;
}

.media-lightbox-image,
.media-lightbox-video {
  display: block;
  max-width: min(96vw, 1600px);
  max-height: calc(100dvh - 6rem);
  object-fit: contain;
  border-radius: 10px;
  box-shadow: 0 24px 70px rgb(0 0 0 / 55%);
}

.media-lightbox-image {
  width: auto;
  min-width: min(60vw, 360px);
  height: auto;
}

.media-lightbox-video {
  width: min(96vw, 1200px);
}

.media-lightbox-enter-active,
.media-lightbox-leave-active {
  transition: opacity 0.18s ease;
}

.media-lightbox-enter-from,
.media-lightbox-leave-to {
  opacity: 0;
}

@media (max-width: 620px) {
  .media-lightbox {
    padding: 4rem 0.5rem 0.5rem;
  }

  .media-lightbox-image,
  .media-lightbox-video {
    max-width: 100%;
    max-height: calc(100dvh - 5rem);
  }
}
</style>
