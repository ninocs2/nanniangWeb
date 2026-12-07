<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Image, ImagePlus, Trash2 } from 'lucide-vue-next'
import {
  deleteUserPhoto,
  fetchPublicUserPhotos,
  reorderUserPhotos,
  uploadUserPhoto,
  type UserPhoto
} from '@/api/userPhotos'
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import MediaLightbox from '@/components/media/MediaLightbox.vue'

const props = defineProps<{
  account: string
  isOwner: boolean
}>()

const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const photos = ref<UserPhoto[]>([])
const loading = ref(true)
const errorMessage = ref('')
const uploading = ref(false)
const uploadProgress = ref(0)
const fileInput = ref<HTMLInputElement | null>(null)
const deleteTarget = ref<UserPhoto | null>(null)
const deleting = ref(false)
const lightboxOpen = ref(false)
const activePhoto = ref<UserPhoto | null>(null)
const dragId = ref<number | null>(null)
const dragMoved = ref(false)
const dropTargetId = ref<number | null>(null)
const settlingId = ref<number | null>(null)
const savingOrder = ref(false)
const gridRef = ref<HTMLElement | null>(null)
const ghostRef = ref<HTMLElement | null>(null)
const ghost = ref<{
  src: string
  width: number
  height: number
  settling: boolean
} | null>(null)
let dragOriginX = 0
let dragOriginY = 0
let grabOffsetX = 0
let grabOffsetY = 0
let orderBeforeDrag: UserPhoto[] | null = null
let ignoreClick = false
let ghostTimer = 0
let orderSaveTimer = 0
let dragFrame = 0
let pointerX = 0
let pointerY = 0
let lastGhostX = 0
let lastGhostY = 0
let activePointerId: number | null = null
let dragCard: HTMLElement | null = null
let pointerCaptureTarget: HTMLElement | null = null
let ignoreClickTimer = 0
let masonryFrame = 0
let gridResizeObserver: ResizeObserver | null = null
let lastGridWidth = 0
let lastReorderAt = 0
const ORDER_SAVE_DELAY_MS = 1000
const REORDER_INTERVAL_MS = 60

const reducedMotion = () => (
  import.meta.client
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
)

const photoCards = () => (
  [...(gridRef.value?.querySelectorAll<HTMLElement>('.photo-card') ?? [])]
)

const layoutPhotoGrid = () => {
  masonryFrame = 0
  const grid = gridRef.value
  if (!grid?.isConnected) return
  const cards = photoCards()
  if (!cards.length) {
    grid.style.removeProperty('height')
    grid.classList.remove('masonry-measuring', 'masonry-ready')
    return
  }

  const isFirstLayout = !grid.classList.contains('masonry-ready')
  if (isFirstLayout) grid.classList.add('masonry-measuring')

  const styles = getComputedStyle(grid)
  const gap = Number.parseFloat(styles.getPropertyValue('--photo-gap')) || 0
  const preferredWidth = Number.parseFloat(
    styles.getPropertyValue('--photo-preferred-width')
  ) || 220
  const maxColumns = Math.max(
    1,
    Math.floor(Number.parseFloat(
      styles.getPropertyValue('--photo-max-columns')
    ) || 4)
  )
  const gridWidth = grid.clientWidth
  const columns = Math.max(
    1,
    Math.min(
      maxColumns,
      Math.floor((gridWidth + gap) / (preferredWidth + gap))
    )
  )
  const columnWidth = Math.max(
    0,
    (gridWidth - gap * (columns - 1)) / columns
  )

  for (const card of cards) {
    card.style.width = `${columnWidth}px`
  }
  const cardHeights = cards.map(card => card.offsetHeight)
  const columnHeights = Array<number>(columns).fill(0)

  cards.forEach((card, index) => {
    const column = columnHeights.indexOf(Math.min(...columnHeights))
    const x = column * (columnWidth + gap)
    const y = columnHeights[column] ?? 0
    card.style.transform = `translate3d(${x}px, ${y}px, 0)`
    columnHeights[column] = y + (cardHeights[index] ?? 0) + gap
  })

  grid.style.height = `${Math.max(0, Math.max(...columnHeights) - gap)}px`
  if (isFirstLayout) {
    requestAnimationFrame(() => {
      if (gridRef.value !== grid) return
      grid.classList.remove('masonry-measuring')
      grid.classList.add('masonry-ready')
    })
  }
}

const schedulePhotoLayout = () => {
  if (masonryFrame) return
  masonryFrame = requestAnimationFrame(layoutPhotoGrid)
}

const observePhotoGrid = () => {
  gridResizeObserver?.disconnect()
  gridResizeObserver = null
  lastGridWidth = 0
  const grid = gridRef.value
  if (!grid) return
  gridResizeObserver = new ResizeObserver(() => {
    if (grid.clientWidth === lastGridWidth) return
    lastGridWidth = grid.clientWidth
    schedulePhotoLayout()
  })
  gridResizeObserver.observe(grid)
  schedulePhotoLayout()
}

const handlePhotoImageLoad = (event: Event) => {
  const image = event.currentTarget
  if (!(image instanceof HTMLImageElement) || !image.naturalWidth || !image.naturalHeight) {
    return
  }
  image.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`
  schedulePhotoLayout()
}

const loadPhotos = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await fetchPublicUserPhotos(
      $api,
      props.account,
      accessToken.value || undefined
    )
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || '照片加载失败')
    }
    photos.value = response.data
  } catch {
    errorMessage.value = '照片加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

const choosePhoto = () => {
  if (uploading.value) return
  fileInput.value?.click()
}

const openPhoto = (photo: UserPhoto) => {
  activePhoto.value = photo
  lightboxOpen.value = true
}

const movePhoto = (fromId: number, toId: number) => {
  if (fromId === toId) return
  const list = photos.value.slice()
  const from = list.findIndex(photo => photo.id === fromId)
  const to = list.findIndex(photo => photo.id === toId)
  if (from < 0 || to < 0 || from === to) return
  const [item] = list.splice(from, 1)
  if (!item) return
  list.splice(to, 0, item)
  photos.value = list
}

const liftPhoto = (photo: UserPhoto, card: HTMLElement, event: PointerEvent) => {
  const rect = card.getBoundingClientRect()
  grabOffsetX = event.clientX - rect.left
  grabOffsetY = event.clientY - rect.top
  lastGhostX = rect.left
  lastGhostY = rect.top
  ghost.value = {
    src: photo.url,
    width: rect.width,
    height: rect.height,
    settling: false
  }
  void nextTick(() => setGhostTransform(lastGhostX, lastGhostY, 1))
}

const setGhostTransform = (x: number, y: number, scale: number) => {
  if (!ghostRef.value) return
  ghostRef.value.style.transform
    = `translate3d(${x}px, ${y}px, 0) scale(${scale})`
}

const photoCardLayoutRect = (card: HTMLElement) => {
  const grid = gridRef.value
  const translated = card.style.transform.match(
    /^translate3d\(([-\d.]+)px,\s*([-\d.]+)px,/
  )
  if (!grid || !translated) return card.getBoundingClientRect()
  const gridRect = grid.getBoundingClientRect()
  return new DOMRect(
    gridRect.left + Number(translated[1]),
    gridRect.top + Number(translated[2]),
    card.offsetWidth,
    card.offsetHeight
  )
}

const settleGhost = (photoId: number) => {
  window.clearTimeout(ghostTimer)
  const card = gridRef.value?.querySelector<HTMLElement>(`[data-photo-id="${photoId}"]`)
  const rect = card ? photoCardLayoutRect(card) : null
  if (!ghost.value || !rect || reducedMotion()) {
    ghost.value = null
    settlingId.value = null
    return
  }
  ghost.value = {
    ...ghost.value,
    width: rect.width,
    height: rect.height,
    settling: true
  }
  lastGhostX = rect.left
  lastGhostY = rect.top
  void nextTick(() => setGhostTransform(rect.left, rect.top, 1))
  ghostTimer = window.setTimeout(() => {
    ghost.value = null
    settlingId.value = null
    schedulePhotoLayout()
  }, 280)
}

const settleAfterDrop = async (
  photoId: number,
  persist = true
) => {
  await nextTick()
  if (!gridRef.value) {
    ghost.value = null
    settlingId.value = null
    return
  }
  layoutPhotoGrid()
  settleGhost(photoId)
  if (persist) schedulePersistOrder()
}

const persistOrder = async () => {
  if (!accessToken.value || savingOrder.value) return
  const previous = orderBeforeDrag
  const ids = photos.value.map(photo => photo.id)
  savingOrder.value = true
  try {
    const response = await reorderUserPhotos($api, accessToken.value, ids)
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '顺序保存失败')
    }
  } catch {
    if (previous) photos.value = previous
    alertService.error('照片顺序保存失败，请稍后重试')
  } finally {
    orderBeforeDrag = null
    savingOrder.value = false
  }
}

const onPhotoPointerDown = (photo: UserPhoto, event: PointerEvent) => {
  if (!props.isOwner
    || !event.isPrimary
    || event.button !== 0
    || dragId.value != null
    || uploading.value
    || savingOrder.value) return
  const target = event.target as HTMLElement | null
  if (target?.closest('.photo-delete')) return
  window.clearTimeout(orderSaveTimer)
  window.clearTimeout(ignoreClickTimer)
  activePointerId = event.pointerId
  dragId.value = photo.id
  dragMoved.value = false
  dropTargetId.value = null
  dragOriginX = event.clientX
  dragOriginY = event.clientY
  pointerX = event.clientX
  pointerY = event.clientY
  lastReorderAt = 0
  orderBeforeDrag = photos.value.slice()
  dragCard = event.currentTarget as HTMLElement
  pointerCaptureTarget = gridRef.value
  pointerCaptureTarget?.setPointerCapture(event.pointerId)
}

const flushGhostMove = () => {
  dragFrame = 0
  if (dragId.value == null || !ghost.value || ghost.value.settling) return
  moveGhostPosition()
  reorderFromPointer(false)
}

const reorderFromPointer = (force = false) => {
  if (dragId.value == null || !dragMoved.value) return
  const targetId = getDropTargetId(dragId.value)
  dropTargetId.value = targetId
  if (targetId == null) return
  const now = performance.now()
  if (!force && now - lastReorderAt < REORDER_INTERVAL_MS) return
  lastReorderAt = now
  movePhoto(dragId.value, targetId)
}

const moveGhostPosition = () => {
  if (!ghost.value || ghost.value.settling) return
  lastGhostX = pointerX - grabOffsetX
  lastGhostY = pointerY - grabOffsetY
  setGhostTransform(lastGhostX, lastGhostY, 1)
}

const onWindowPointerMove = (event: PointerEvent) => {
  if (dragId.value == null || event.pointerId !== activePointerId || !dragCard) return
  const dx = event.clientX - dragOriginX
  const dy = event.clientY - dragOriginY
  if (!dragMoved.value) {
    if (dx * dx + dy * dy < 36) return
    const photo = photos.value.find(item => item.id === dragId.value)
    if (!photo) return
    dragMoved.value = true
    liftPhoto(photo, dragCard, event)
  }
  pointerX = event.clientX
  pointerY = event.clientY
  if (!dragFrame) dragFrame = requestAnimationFrame(flushGhostMove)
}

const schedulePersistOrder = () => {
  window.clearTimeout(orderSaveTimer)
  const before = orderBeforeDrag?.map(photo => photo.id).join(',')
  const after = photos.value.map(photo => photo.id).join(',')
  if (before === after) {
    orderBeforeDrag = null
    return
  }
  orderSaveTimer = window.setTimeout(() => {
    void persistOrder()
  }, ORDER_SAVE_DELAY_MS)
}

const getDropTargetId = (draggedId: number) => {
  const hit = document.elementFromPoint(pointerX, pointerY)
  const hitCard = hit?.closest<HTMLElement>('[data-photo-id]')
  if (hitCard) {
    const id = Number(hitCard.dataset.photoId)
    return Number.isFinite(id) && id !== draggedId ? id : null
  }

  let nearestId: number | null = null
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const card of photoCards()) {
    const id = Number(card.dataset.photoId)
    if (!Number.isFinite(id) || id === draggedId) continue
    const rect = card.getBoundingClientRect()
    const dx = pointerX - Math.max(rect.left, Math.min(pointerX, rect.right))
    const dy = pointerY - Math.max(rect.top, Math.min(pointerY, rect.bottom))
    const distance = Math.hypot(dx, dy)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestId = id
    }
  }
  return nearestDistance <= 32 ? nearestId : null
}

const endPhotoDrag = (cancelled = false) => {
  if (dragFrame) {
    cancelAnimationFrame(dragFrame)
    dragFrame = 0
  }
  const moved = dragMoved.value
  const photoId = dragId.value
  const previousOrder = orderBeforeDrag
  if (cancelled && previousOrder) photos.value = previousOrder
  dragId.value = null
  dragMoved.value = false
  dropTargetId.value = null
  const pointerId = activePointerId
  activePointerId = null
  if (pointerCaptureTarget && pointerId != null
    && pointerCaptureTarget.hasPointerCapture(pointerId)) {
    pointerCaptureTarget.releasePointerCapture(pointerId)
  }
  pointerCaptureTarget = null
  dragCard = null
  if (!moved || photoId == null) {
    ghost.value = null
    settlingId.value = null
    orderBeforeDrag = null
    return
  }
  ignoreClick = true
  window.clearTimeout(ignoreClickTimer)
  ignoreClickTimer = window.setTimeout(() => {
    ignoreClick = false
  })
  settlingId.value = photoId
  if (cancelled) orderBeforeDrag = null
  void settleAfterDrop(photoId, !cancelled)
}

const onWindowPointerUp = (event: PointerEvent) => {
  if (dragId.value == null || event.pointerId !== activePointerId) return
  pointerX = event.clientX
  pointerY = event.clientY
  moveGhostPosition()
  reorderFromPointer(true)
  endPhotoDrag()
}

const onWindowPointerCancel = (event: PointerEvent) => {
  if (dragId.value == null || event.pointerId !== activePointerId) return
  endPhotoDrag(true)
}

const onWindowLostPointerCapture = (event: PointerEvent) => {
  if (dragId.value == null || event.pointerId !== activePointerId) return
  endPhotoDrag(true)
}

const handleWindowBlur = () => endPhotoDrag(true)

const onPhotoClick = (photo: UserPhoto) => {
  if (ignoreClick) {
    ignoreClick = false
    return
  }
  openPhoto(photo)
}

const handleFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !props.isOwner) return
  if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
    alertService.warning('仅支持 PNG、JPEG、WebP、GIF 图片')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    alertService.warning('照片不能超过 20MB')
    return
  }
  if (!isLoggedIn.value || !accessToken.value) {
    await navigateTo('/taffy?login=1')
    return
  }

  uploading.value = true
  uploadProgress.value = 0
  try {
    const response = await uploadUserPhoto(
      $api,
      accessToken.value,
      file,
      (progress) => { uploadProgress.value = progress }
    )
    if (!response.data) throw new Error('照片保存失败')
    photos.value = [response.data, ...photos.value]
    alertService.success('照片已上传')
  } catch {
    alertService.error('照片上传失败，请稍后重试')
  } finally {
    uploading.value = false
    uploadProgress.value = 0
  }
}

const confirmDelete = async () => {
  const target = deleteTarget.value
  if (!target || !accessToken.value || deleting.value) return
  deleting.value = true
  try {
    const response = await deleteUserPhoto($api, accessToken.value, target.id)
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '照片删除失败')
    }
    photos.value = photos.value.filter(photo => photo.id !== target.id)
    alertService.success('照片已删除')
  } catch {
    alertService.error('照片删除失败，请稍后重试')
  } finally {
    deleting.value = false
    deleteTarget.value = null
  }
}

watch(gridRef, () => {
  observePhotoGrid()
}, { flush: 'post' })
watch(
  () => photos.value.map(photo => photo.id).join(','),
  () => schedulePhotoLayout(),
  { flush: 'post' }
)

onMounted(() => {
  window.addEventListener('blur', handleWindowBlur)
  window.addEventListener('pointermove', onWindowPointerMove, { passive: true })
  window.addEventListener('pointerup', onWindowPointerUp)
  window.addEventListener('pointercancel', onWindowPointerCancel)
  window.addEventListener('lostpointercapture', onWindowLostPointerCapture)
  void loadPhotos()
})
onBeforeUnmount(() => {
  window.removeEventListener('blur', handleWindowBlur)
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
  window.removeEventListener('pointercancel', onWindowPointerCancel)
  window.removeEventListener('lostpointercapture', onWindowLostPointerCapture)
  gridResizeObserver?.disconnect()
  window.clearTimeout(ghostTimer)
  window.clearTimeout(orderSaveTimer)
  window.clearTimeout(ignoreClickTimer)
  if (dragFrame) cancelAnimationFrame(dragFrame)
  if (masonryFrame) cancelAnimationFrame(masonryFrame)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <section class="user-photos">
    <header
      v-if="isOwner"
      class="user-photos-header"
    >
      <input
        ref="fileInput"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        @change="handleFile"
      >
      <button
        type="button"
        class="photo-upload-btn"
        :disabled="uploading"
        @click="choosePhoto"
      >
        <ImagePlus :size="17" />
        {{ uploading ? `${uploadProgress}%` : '上传照片' }}
      </button>
    </header>

    <div
      v-if="uploading"
      class="photo-upload-progress"
      role="status"
    >
      <span :style="{ width: `${uploadProgress}%` }" />
    </div>

    <div
      v-if="loading"
      class="photo-grid"
    >
      <span
        v-for="index in 6"
        :key="index"
        class="nn-skeleton photo-skeleton"
      />
    </div>

    <div
      v-else-if="errorMessage"
      class="photo-empty"
    >
      <p>{{ errorMessage }}</p>
      <button
        type="button"
        @click="loadPhotos"
      >
        重新加载
      </button>
    </div>

    <div
      v-else-if="!photos.length"
      class="photo-empty"
    >
      <Image :size="30" />
      <strong>暂时没有照片哦</strong>
      <p>{{ isOwner ? '上传一张照片，丰富你的个人空间。' : '这个用户还没有公开照片。' }}</p>
      <button
        v-if="isOwner"
        type="button"
        @click="choosePhoto"
      >
        <ImagePlus :size="16" />
        上传第一张照片
      </button>
    </div>

    <div
      v-else
      ref="gridRef"
      class="photo-grid"
      :class="{ 'is-sorting': dragMoved || settlingId !== null }"
    >
      <figure
        v-for="(photo, index) in photos"
        :key="photo.id"
        class="photo-card"
        :class="{
          'can-drag': isOwner,
          'is-drag-source': dragMoved && dragId === photo.id,
          'is-drop-target': dragMoved && dropTargetId === photo.id,
          'is-settling': settlingId === photo.id
        }"
        :data-photo-id="photo.id"
        :title="isOwner ? '拖动调整顺序' : undefined"
        @dragstart.prevent
        @pointerdown="onPhotoPointerDown(photo, $event)"
      >
        <button
          type="button"
          class="photo-open"
          :aria-label="`查看第 ${index + 1} 张照片`"
          @click="onPhotoClick(photo)"
        >
          <img
            :src="photo.url"
            :alt="`${account} 的照片 ${index + 1}`"
            draggable="false"
            loading="lazy"
            @load="handlePhotoImageLoad"
          >
        </button>
        <button
          v-if="isOwner"
          type="button"
          class="photo-delete"
          title="删除照片"
          aria-label="删除照片"
          @pointerdown.stop
          @click="deleteTarget = photo"
        >
          <Trash2 :size="16" />
        </button>
      </figure>
    </div>

    <div
      v-if="ghost"
      ref="ghostRef"
      class="photo-ghost"
      :class="{ 'is-settling': ghost.settling }"
      :style="{
        width: `${ghost.width}px`,
        height: `${ghost.height}px`
      }"
    >
      <img
        :src="ghost.src"
        alt=""
        draggable="false"
      >
    </div>

    <ConfirmDialog
      :show="Boolean(deleteTarget)"
      title="删除照片"
      message="确定要删除这张照片吗？删除后无法恢复。"
      confirm-text="确认删除"
      cancel-text="取消"
      danger
      @update:show="value => { if (!value) deleteTarget = null }"
      @confirm="confirmDelete"
    />

    <MediaLightbox
      v-model:show="lightboxOpen"
      :src="activePhoto?.url"
      media-type="IMAGE"
      :alt="activePhoto ? `${account} 的照片` : '照片预览'"
    />
  </section>
</template>

<style scoped>
.user-photos {
  width: min(100%, 1180px);
  min-height: 280px;
  margin: 0 auto;
  padding: 1.5rem clamp(1.2rem, 5vw, 4rem) 3rem;
}

.user-photos-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 0.65rem;
}

.photo-upload-btn {
  display: inline-flex;
  min-height: 40px;
  align-items: center;
  gap: 0.4rem;
  padding: 0 0.9rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.photo-upload-btn:disabled {
  cursor: wait;
  opacity: 0.7;
}

.photo-upload-progress {
  height: 4px;
  margin-bottom: 0.8rem;
  overflow: hidden;
  background: var(--nn-fill);
  border-radius: 999px;
}

.photo-upload-progress span {
  display: block;
  height: 100%;
  background: var(--nn-brand-narrow);
  transition: width 0.15s ease;
}

.photo-grid {
  --photo-gap: 4px;
  --photo-max-columns: 4;
  --photo-preferred-width: 220px;
  columns: 4 220px;
  column-gap: 4px;
}

.photo-grid.masonry-measuring,
.photo-grid.masonry-ready {
  position: relative;
  columns: auto;
}

.photo-card,
.photo-skeleton {
  display: block;
  width: 100%;
  margin: 0 0 4px;
  break-inside: avoid;
}

.photo-skeleton {
  height: 180px;
}

.photo-skeleton:nth-child(3n + 2) {
  height: 260px;
}

.photo-skeleton:nth-child(3n) {
  height: 140px;
}

.photo-card {
  position: relative;
  overflow: hidden;
  background: var(--nn-well);
}

.photo-grid.masonry-measuring > .photo-card,
.photo-grid.masonry-ready > .photo-card {
  position: absolute;
  top: 0;
  left: 0;
  box-sizing: border-box;
  margin: 0;
  break-inside: auto;
}

.photo-grid.masonry-measuring > .photo-card {
  visibility: hidden;
  transition: none;
}

.photo-grid.masonry-ready > .photo-card {
  transition:
    transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
    width 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.16s ease,
    outline-color 0.16s ease,
    background-color 0.16s ease;
}

.photo-open,
.photo-card img {
  display: block;
  width: 100%;
  height: auto;
}

.photo-open {
  padding: 0;
  cursor: zoom-in;
  background: transparent;
  border: 0;
}

.photo-card img {
  aspect-ratio: 4 / 3;
  object-fit: cover;
  transition: transform 0.22s ease;
}

.photo-card:hover img {
  transform: scale(1.025);
}

.photo-grid.is-sorting .photo-card:hover img {
  transform: none;
}

.photo-card.can-drag {
  touch-action: none;
  cursor: grab;
  user-select: none;
}

.photo-card.can-drag .photo-open {
  cursor: grab;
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
  visibility: hidden;
  pointer-events: none;
}

.photo-card.is-drag-source .photo-delete {
  display: none;
}

.photo-card.is-drop-target {
  outline: 2px solid var(--nn-brand);
  outline-offset: -2px;
}

.photo-card.is-drag-source .photo-open,
.photo-card.is-drag-source img {
  cursor: grabbing;
  transform: none;
}

.photo-ghost {
  position: fixed;
  z-index: 80;
  top: 0;
  left: 0;
  overflow: hidden;
  pointer-events: none;
  background: var(--nn-well);
  box-shadow: 0 18px 42px rgb(0 0 0 / 42%);
  transform-origin: top left;
  will-change: transform;
}

.photo-ghost img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-ghost.is-settling {
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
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
  background: rgb(15 23 42 / 72%);
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 9px;
  place-items: center;
  backdrop-filter: blur(8px);
}

.photo-empty {
  display: grid;
  min-height: 260px;
  align-content: center;
  justify-items: center;
  gap: 0.45rem;
  padding: 2rem 1rem;
  color: var(--nn-text-muted);
  text-align: center;
  background: var(--nn-card);
  border: 1px dashed var(--nn-line);
  border-radius: 16px;
}

.photo-empty > svg {
  color: var(--nn-sky);
}

.photo-empty strong {
  margin-top: 0.2rem;
  color: var(--nn-text-soft);
  font-size: 1rem;
}

.photo-empty p {
  margin: 0;
  font-size: 0.8rem;
}

.photo-empty button {
  display: inline-flex;
  justify-self: center;
  min-height: 38px;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.35rem;
  padding: 0 0.85rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 9px;
}

@media (max-width: 700px) {
  .user-photos {
    padding-top: 1rem;
    padding-bottom: calc(80px + env(safe-area-inset-bottom));
  }

  .photo-grid {
    --photo-gap: 3px;
    --photo-max-columns: 2;
    --photo-preferred-width: 140px;
    columns: 2 140px;
    column-gap: 3px;
  }

  .photo-card,
  .photo-skeleton {
    margin-bottom: 3px;
  }

  .photo-upload-btn {
    min-height: 38px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .photo-card img,
  .photo-grid.masonry-ready > .photo-card,
  .photo-upload-progress span,
  .photo-ghost.is-settling {
    transition: none;
  }
}
</style>
