<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { CircleStencil, Cropper } from 'vue-advanced-cropper'
import type { CropperResult } from 'vue-advanced-cropper'
import { alertService } from '@/utils/alertService'
import 'vue-advanced-cropper/dist/style.css'

const { t } = useI18n()
const MAX_AVATAR_BYTES = 2 * 1024 * 1024

defineProps<{
  src: string
}>()

const emit = defineEmits<{
  confirm: [file: File]
  cancel: []
}>()

type AvatarCropper = {
  getResult: () => CropperResult
}

const cropperRef = ref<AvatarCropper | null>(null)
const ready = ref(false)
const exporting = ref(false)
// 滚动锁交给共享 composable：与其它弹窗叠加时不会互相清空锁。
const bodyScroll = useBodyScrollLock()

const stencilSize = ({ boundaries }: { boundaries: { width: number, height: number } }) => {
  const size = Math.floor(Math.min(boundaries.width, boundaries.height))
  return { width: size, height: size }
}

const defaultSize = ({ imageSize }: { imageSize: { width: number, height: number } }) => {
  const size = Math.min(imageSize.width, imageSize.height)
  return { width: size, height: size }
}

const onChange = () => {
  ready.value = true
}

const requestClose = () => {
  if (exporting.value) return
  emit('cancel')
}

// Esc 关闭收敛到共享 composable，跟随组件生命周期挂载/卸载监听。
useEscapeKey(requestClose)

onMounted(() => {
  bodyScroll.lock()
})

onBeforeUnmount(() => {
  bodyScroll.unlock()
})

const canvasToBlob = (canvas: HTMLCanvasElement, quality: number) => new Promise<Blob | null>((resolve) => {
  canvas.toBlob(blob => resolve(blob), 'image/jpeg', quality)
})

const scaleCanvas = (source: HTMLCanvasElement, size: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, size, size)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, size, size)
  return canvas
}

const exportAvatarFile = async (source: HTMLCanvasElement) => {
  let size = Math.min(source.width, source.height, 1024)
  let quality = 0.92
  let canvas = size === source.width && size === source.height
    ? source
    : scaleCanvas(source, size)
  if (!canvas) throw new Error(t('settings.avatarCrop.errors.exportFailed'))
  let blob = await canvasToBlob(canvas, quality)
  while (blob && blob.size > MAX_AVATAR_BYTES && (quality > 0.5 || size > 256)) {
    if (quality > 0.5) {
      quality = Math.round((quality - 0.08) * 100) / 100
    } else {
      size = Math.max(256, Math.round(size * 0.8))
      quality = 0.86
      const scaled = scaleCanvas(source, size)
      if (!scaled) break
      canvas = scaled
    }
    blob = await canvasToBlob(canvas, quality)
  }
  if (!blob || blob.size > MAX_AVATAR_BYTES) {
    throw new Error(t('settings.avatarCrop.errors.tooLarge'))
  }
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' })
}

const confirmCrop = async () => {
  if (exporting.value) return
  const canvas = cropperRef.value?.getResult().canvas
  if (!canvas) {
    alertService.warning(t('settings.avatarCrop.errors.notReady'))
    return
  }
  exporting.value = true
  try {
    emit('confirm', await exportAvatarFile(canvas))
  } catch {
    exporting.value = false
    alertService.warning(t('settings.avatarCrop.errors.compressFailed'))
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <div
      class="avatar-crop-overlay"
      @click.self="requestClose"
      @wheel.prevent
    >
      <section
        class="avatar-crop-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-crop-title"
        @click.stop
      >
        <header class="avatar-crop-header">
          <p class="avatar-crop-eyebrow">
            Avatar
          </p>
          <h2 id="avatar-crop-title">
            {{ t('settings.avatarCrop.title') }}
          </h2>
          <p>{{ t('settings.avatarCrop.lead') }}</p>
        </header>

        <div class="avatar-crop-stage">
          <Cropper
            ref="cropperRef"
            class="avatar-cropper"
            :src="src"
            :stencil-component="CircleStencil"
            :stencil-props="{
              aspectRatio: 1,
              movable: false,
              resizable: false,
              handlers: {},
              lines: {}
            }"
            :stencil-size="stencilSize"
            :default-size="defaultSize"
            :resize-image="{
              touch: true,
              wheel: { ratio: 0.1 },
              adjustStencil: false
            }"
            :move-image="{ mouse: true, touch: true }"
            :canvas="{
              maxWidth: 1024,
              maxHeight: 1024,
              fillColor: '#ffffff'
            }"
            image-restriction="stencil"
            :transitions="false"
            @change="onChange"
            @wheel.prevent
          />
        </div>

        <footer class="avatar-crop-actions">
          <button
            type="button"
            class="avatar-crop-cancel"
            :disabled="exporting"
            @click="requestClose"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            class="avatar-crop-confirm"
            :disabled="exporting || !ready"
            @click="confirmCrop"
          >
            {{ exporting ? t('settings.avatarCrop.processing') : t('settings.avatarCrop.confirm') }}
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.avatar-crop-overlay {
  position: fixed;
  inset: 0;
  z-index: 2200;
  display: grid;
  padding: 0.9rem;
  background: var(--nn-overlay);
  backdrop-filter: blur(6px);
  place-items: center;
  animation: avatar-crop-overlay-in 0.18s ease;
}

.avatar-crop-panel {
  width: min(100%, 520px);
  max-height: calc(100dvh - 1.8rem);
  padding: 1rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-lg);
  box-shadow: var(--nn-shadow);
  animation: avatar-crop-panel-in 0.18s ease;
}

.avatar-crop-header h2 {
  margin: 0.15rem 0 0.3rem;
  color: var(--nn-text);
  font-size: 1.2rem;
  font-weight: 650;
}

.avatar-crop-header p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.5;
}

.avatar-crop-eyebrow {
  margin: 0;
  color: var(--nn-sky);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.avatar-crop-stage {
  margin-top: 0.8rem;
}

.avatar-cropper {
  width: min(100%, 52dvh, 420px);
  aspect-ratio: 1;
  margin-inline: auto;
  overflow: hidden;
  background: #000;
  border-radius: var(--nn-radius-md);
  cursor: grab;
  touch-action: none;
}

.avatar-cropper:active {
  cursor: grabbing;
}

.avatar-cropper :deep(.vue-advanced-cropper__background),
.avatar-cropper :deep(.vue-advanced-cropper__foreground) {
  background: #000;
}

.avatar-cropper :deep(.vue-advanced-cropper__foreground) {
  opacity: 0.55;
}

.avatar-cropper :deep(.vue-circle-stencil),
.avatar-cropper :deep(.vue-advanced-cropper__stencil-wrapper) {
  pointer-events: none;
}

.avatar-cropper :deep(.vue-simple-handler),
.avatar-cropper :deep(.vue-handler-wrapper),
.avatar-cropper :deep(.vue-line-wrapper),
.avatar-cropper :deep(.vue-bounding-box__handler) {
  display: none;
}

.avatar-cropper :deep(.vue-circle-stencil__preview) {
  border: 2px solid var(--nn-on-media);
}

.avatar-crop-actions {
  display: flex;
  gap: 0.6rem;
  justify-content: flex-end;
  margin-top: 0.8rem;
}

.avatar-crop-cancel,
.avatar-crop-confirm {
  min-height: 38px;
  padding: 0 0.95rem;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  cursor: pointer;
  border-radius: 10px;
}

.avatar-crop-cancel {
  color: var(--nn-text-soft);
  background: transparent;
  border: 1px solid var(--nn-line);
}

.avatar-crop-confirm {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 1px solid transparent;
}

.avatar-crop-cancel:disabled,
.avatar-crop-confirm:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

@keyframes avatar-crop-overlay-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes avatar-crop-panel-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .avatar-crop-overlay,
  .avatar-crop-panel {
    animation: none;
  }
}

@media (max-width: 640px) {
  .avatar-crop-overlay {
    display: block;
    padding: 0;
    overflow: hidden;
    background: var(--nn-canvas);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    overscroll-behavior: none;
  }

  .avatar-crop-panel {
    display: flex;
    width: 100%;
    height: 100vh;
    height: 100dvh;
    max-height: 100dvh;
    flex-direction: column;
    padding:
      max(0.8rem, env(safe-area-inset-top))
      0.9rem
      max(0.8rem, env(safe-area-inset-bottom));
    overflow: hidden;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }

  .avatar-crop-eyebrow {
    font-size: 10px;
  }

  .avatar-crop-header h2 {
    font-size: 1.08rem;
  }

  .avatar-crop-header p {
    font-size: 0.72rem;
    line-height: 1.4;
  }

  .avatar-crop-stage {
    display: grid;
    min-height: 0;
    flex: 1 1 auto;
    place-items: center;
    margin-top: 0.65rem;
  }

  .avatar-cropper {
    width: min(100%, 42dvh, 320px);
    max-width: 100%;
    max-height: 100%;
    border-radius: 12px;
  }

  .avatar-crop-actions {
    flex: none;
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: 0.5rem;
    margin-top: 0.65rem;
  }

  .avatar-crop-cancel,
  .avatar-crop-confirm {
    width: 100%;
    min-height: 40px;
    padding-inline: 0.6rem;
  }
}

@media (max-width: 640px) and (max-height: 650px) {
  .avatar-crop-header p {
    display: none;
  }

  .avatar-cropper {
    width: min(100%, 42dvh, 260px);
  }
}
</style>
