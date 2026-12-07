<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Image, ImageOff, ImagePlus, Trash2 } from 'lucide-vue-next'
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

/** 连拖多张时合并保存顺序，避免每次都发请求。 */
const ORDER_SAVE_DELAY_MS = 1000
/** 与 .photo-ghost.is-settling 的过渡时长保持一致。 */
const GHOST_SETTLE_MS = 280
/** 后端没有返回尺寸时的兜底比例。 */
const FALLBACK_ASPECT_RATIO = 4 / 3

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
const savingOrder = ref(false)
const gridRef = ref<HTMLElement | null>(null)
const ghostRef = ref<HTMLElement | null>(null)

/* 每张照片单独记录加载状态：未加载完成先显示骨架，加载失败显示占位图标。 */
const loadedPhotoIds = reactive(new Set<number>())
const failedPhotoIds = reactive(new Set<number>())

const isPhotoLoaded = (id: number) => loadedPhotoIds.has(id)
const isPhotoFailed = (id: number) => failedPhotoIds.has(id)

const markPhotoLoaded = (id: number) => {
  failedPhotoIds.delete(id)
  loadedPhotoIds.add(id)
}

const markPhotoFailed = (id: number) => {
  loadedPhotoIds.delete(id)
  failedPhotoIds.add(id)
}

interface PhotoLayoutItem {
  photo: UserPhoto
  x: number
  y: number
  width: number
  height: number
}

interface GridMetrics {
  width: number
  gap: number
  columns: number
  columnWidth: number
}

const gridMetrics = ref<GridMetrics>({
  width: 0,
  gap: 0,
  columns: 0,
  columnWidth: 0
})

const photoAspectRatio = (photo: UserPhoto) => {
  const width = Number(photo.width)
  const height = Number(photo.height)
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
    ? width / height
    : FALLBACK_ASPECT_RATIO
}

/**
 * 最短列优先的瀑布流。卡片高度直接由后端返回的像素算出，
 * 因此不依赖图片解码，也不读取 DOM。拖动时会用它模拟不同插入位置。
 */
const layoutPhotos = (list: UserPhoto[], metrics: GridMetrics): PhotoLayoutItem[] => {
  const { gap, columns, columnWidth } = metrics
  if (!list.length || columns < 1 || columnWidth <= 0) return []
  const columnHeights = Array<number>(columns).fill(0)
  return list.map((photo) => {
    let column = 0
    for (let index = 1; index < columns; index += 1) {
      if ((columnHeights[index] ?? 0) < (columnHeights[column] ?? 0)) column = index
    }
    const height = Math.max(1, Math.round(columnWidth / photoAspectRatio(photo)))
    const y = columnHeights[column] ?? 0
    columnHeights[column] = y + height + gap
    return {
      photo,
      x: column * (columnWidth + gap),
      y,
      width: columnWidth,
      height
    }
  })
}

const photoLayout = computed<PhotoLayoutItem[]>(() => (
  layoutPhotos(photos.value, gridMetrics.value)
))

const photoLayoutById = computed(() => (
  new Map(photoLayout.value.map(item => [item.photo.id, item]))
))

const photoGridHeight = computed(() => (
  photoLayout.value.reduce((height, item) => Math.max(height, item.y + item.height), 0)
))

const photoCardStyle = (item: PhotoLayoutItem) => ({
  width: `${item.width}px`,
  height: `${item.height}px`,
  transform: `translate3d(${item.x}px, ${item.y}px, 0)`
})

const gridStyle = computed(() => (
  photoGridHeight.value > 0 ? { height: `${photoGridHeight.value}px` } : undefined
))

let gridResizeObserver: ResizeObserver | null = null

const measurePhotoGrid = () => {
  const grid = gridRef.value
  if (!grid?.isConnected) return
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
  const width = grid.clientWidth
  const columns = Math.max(
    1,
    Math.min(maxColumns, Math.floor((width + gap) / (preferredWidth + gap)))
  )
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns)
  const current = gridMetrics.value
  if (current.width === width
    && current.gap === gap
    && current.columns === columns
    && current.columnWidth === columnWidth) return
  gridMetrics.value = { width, gap, columns, columnWidth }
}

const observePhotoGrid = () => {
  gridResizeObserver?.disconnect()
  gridResizeObserver = null
  const grid = gridRef.value
  if (!grid) return
  gridResizeObserver = new ResizeObserver(measurePhotoGrid)
  gridResizeObserver.observe(grid)
  measurePhotoGrid()
}

watch(gridRef, observePhotoGrid, { flush: 'post' })

interface DropPreview {
  index: number
  x: number
  y: number
  width: number
  height: number
}

/* 拖动只更新 dropPreview，松手时才真正换序，避免手指下卡片来回跳。 */
const drag = reactive({
  id: null as number | null,
  moved: false
})

/* 预测松手后这张照片会落到的位置，用虚线占位框画出来。 */
const dropPreview = ref<DropPreview | null>(null)

const settlingId = ref<number | null>(null)
const ghost = ref<{
  src: string
  width: number
  height: number
  settling: boolean
} | null>(null)

const dragSession = {
  pointerId: null as number | null,
  startX: 0,
  startY: 0,
  x: 0,
  y: 0,
  grabX: 0,
  grabY: 0,
  startDistance: 8,
  reorderDistance: 16,
  card: null as HTMLElement | null,
  captureTarget: null as HTMLElement | null,
  frame: 0
}

/** 服务端最后确认的照片顺序，用来判断是否需要保存以及保存失败时回滚。 */
const savedOrderIds = ref('')
let ignoreClick = false
let ignoreClickTimer = 0
let ghostTimer = 0
let orderSaveTimer = 0

const currentOrderIds = () => photos.value.map(photo => photo.id).join(',')

const rememberSavedOrder = () => {
  savedOrderIds.value = currentOrderIds()
}

const restoreSavedOrder = () => {
  const ids = savedOrderIds.value
    .split(',')
    .filter(Boolean)
    .map(Number)
  if (!ids.length || ids.length !== photos.value.length) return
  const photosById = new Map(photos.value.map(photo => [photo.id, photo]))
  const restored: UserPhoto[] = []
  for (const id of ids) {
    const photo = photosById.get(id)
    if (!photo) return
    restored.push(photo)
  }
  photos.value = restored
}

const reducedMotion = () => (
  import.meta.client
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
)

const setGhostTransform = (x: number, y: number) => {
  if (!ghostRef.value) return
  ghostRef.value.style.transform = `translate3d(${x}px, ${y}px, 0)`
}

const moveGhostToPointer = () => {
  setGhostTransform(
    dragSession.x - dragSession.grabX,
    dragSession.y - dragSession.grabY
  )
}

const liftGhost = (photo: UserPhoto, card: HTMLElement) => {
  const rect = card.getBoundingClientRect()
  ghost.value = {
    src: photo.url,
    width: rect.width,
    height: rect.height,
    settling: false
  }
  void nextTick(moveGhostToPointer)
}

const isPastReorderDistance = () => {
  const dx = dragSession.x - dragSession.startX
  const dy = dragSession.y - dragSession.startY
  return dx * dx + dy * dy
    >= dragSession.reorderDistance * dragSession.reorderDistance
}

/** 指针到卡片矩形的距离，落在卡片内就是 0。 */
const rectDistance = (
  x: number,
  y: number,
  item: { x: number, y: number, width: number, height: number }
) => {
  let dx = 0
  if (x < item.x) {
    dx = item.x - x
  } else if (x > item.x + item.width) {
    dx = x - item.x - item.width
  }
  let dy = 0
  if (y < item.y) {
    dy = item.y - y
  } else if (y > item.y + item.height) {
    dy = y - item.y - item.height
  }
  return dx * dx + dy * dy
}

/**
 * 枚举插入位置，用同一套瀑布流算法模拟出照片的最终落点，
 * 取离指针最近的那个。这样往左/右拖才会真的换到那一列，
 * 而不是只按目标卡片的上半/下半决定前后。
 */
const findDropPreview = (): DropPreview | null => {
  const grid = gridRef.value
  const dragged = photos.value.find(item => item.id === drag.id)
  if (!grid || !dragged) return null
  const metrics = gridMetrics.value
  const rest = photos.value.filter(item => item.id !== dragged.id)
  if (!rest.length || metrics.columnWidth <= 0) return null

  const gridRect = grid.getBoundingClientRect()
  const pointerX = dragSession.x - gridRect.left
  const pointerY = dragSession.y - gridRect.top
  const currentById = photoLayoutById.value
  let nearestIndex = 0
  let nearestDistance = Number.POSITIVE_INFINITY
  rest.forEach((photo, index) => {
    const item = currentById.get(photo.id)
    if (!item) return
    const distance = rectDistance(pointerX, pointerY, item)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestIndex = index
    }
  })

  let best: DropPreview | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  const from = Math.max(0, nearestIndex - 4)
  const to = Math.min(rest.length, nearestIndex + 4)
  for (let index = from; index <= to; index += 1) {
    const order = [...rest.slice(0, index), dragged, ...rest.slice(index)]
    const item = layoutPhotos(order, metrics).find(entry => entry.photo.id === dragged.id)
    if (!item) continue
    const distance = rectDistance(pointerX, pointerY, item)
    if (distance < bestDistance) {
      bestDistance = distance
      best = {
        index,
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height
      }
    }
  }
  return best
}

const updateDropPreview = () => {
  if (drag.id === null || !drag.moved || !isPastReorderDistance()) {
    dropPreview.value = null
    return
  }
  const preview = findDropPreview()
  const current = dropPreview.value
  if (current && preview
    && current.index === preview.index
    && current.x === preview.x
    && current.y === preview.y
    && current.width === preview.width
    && current.height === preview.height) {
    return
  }
  dropPreview.value = preview
}

const flushDragFrame = () => {
  dragSession.frame = 0
  if (drag.id === null || !ghost.value || ghost.value.settling) return
  moveGhostToPointer()
  updateDropPreview()
}

const resetDragSession = () => {
  drag.id = null
  drag.moved = false
  dropPreview.value = null
  const pointerId = dragSession.pointerId
  const captureTarget = dragSession.captureTarget
  dragSession.pointerId = null
  dragSession.card = null
  dragSession.captureTarget = null
  if (captureTarget && pointerId !== null
    && captureTarget.hasPointerCapture(pointerId)) {
    captureTarget.releasePointerCapture(pointerId)
  }
}

const settleGhost = (photoId: number) => {
  window.clearTimeout(ghostTimer)
  const grid = gridRef.value
  const item = photoLayoutById.value.get(photoId)
  const current = ghost.value
  if (!grid || !item || !current || reducedMotion()) {
    ghost.value = null
    settlingId.value = null
    return
  }
  const gridRect = grid.getBoundingClientRect()
  const targetX = gridRect.left + item.x
  const targetY = gridRect.top + item.y
  ghost.value = {
    ...current,
    width: item.width,
    height: item.height,
    settling: true
  }
  void nextTick(() => setGhostTransform(targetX, targetY))
  ghostTimer = window.setTimeout(() => {
    ghost.value = null
    settlingId.value = null
  }, GHOST_SETTLE_MS)
}

const beginGhostSettle = (photoId: number) => {
  ignoreClick = true
  window.clearTimeout(ignoreClickTimer)
  ignoreClickTimer = window.setTimeout(() => {
    ignoreClick = false
  })
  settlingId.value = photoId
  void nextTick(() => settleGhost(photoId))
}

const movePhotoToIndex = (photoId: number, index: number) => {
  const dragged = photos.value.find(photo => photo.id === photoId)
  if (!dragged) return false
  const list = photos.value.filter(photo => photo.id !== photoId)
  list.splice(Math.max(0, Math.min(index, list.length)), 0, dragged)
  if (list.every((photo, position) => photo.id === photos.value[position]?.id)) {
    return false
  }
  photos.value = list
  return true
}

const persistOrder = async () => {
  if (!accessToken.value) return
  if (savingOrder.value) {
    schedulePersistOrder()
    return
  }
  const ids = photos.value.map(photo => photo.id)
  savingOrder.value = true
  try {
    const response = await reorderUserPhotos($api, accessToken.value, ids)
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || '顺序保存失败')
    }
    savedOrderIds.value = ids.join(',')
  } catch {
    restoreSavedOrder()
    alertService.error('照片顺序保存失败，请稍后重试')
  } finally {
    savingOrder.value = false
  }
}

const schedulePersistOrder = () => {
  window.clearTimeout(orderSaveTimer)
  if (currentOrderIds() === savedOrderIds.value) return
  orderSaveTimer = window.setTimeout(() => {
    void persistOrder()
  }, ORDER_SAVE_DELAY_MS)
}

const beginPhotoDrag = (photo: UserPhoto, event: PointerEvent) => {
  if (!props.isOwner
    || !event.isPrimary
    || event.button !== 0
    || drag.id !== null
    || uploading.value
    || savingOrder.value) return
  if ((event.target as HTMLElement | null)?.closest('.photo-delete')) return
  window.clearTimeout(orderSaveTimer)
  window.clearTimeout(ignoreClickTimer)
  window.clearTimeout(ghostTimer)
  settlingId.value = null
  dragSession.pointerId = event.pointerId
  dragSession.startX = event.clientX
  dragSession.startY = event.clientY
  dragSession.x = event.clientX
  dragSession.y = event.clientY
  dragSession.startDistance = event.pointerType === 'touch' ? 12 : 8
  dragSession.reorderDistance = event.pointerType === 'touch' ? 24 : 16
  dragSession.card = event.currentTarget as HTMLElement
  const rect = dragSession.card.getBoundingClientRect()
  dragSession.grabX = event.clientX - rect.left
  dragSession.grabY = event.clientY - rect.top
  drag.id = photo.id
  drag.moved = false
  dropPreview.value = null
  dragSession.captureTarget = gridRef.value
}

const handlePointerMove = (event: PointerEvent) => {
  if (drag.id === null
    || event.pointerId !== dragSession.pointerId
    || !dragSession.card) return
  dragSession.x = event.clientX
  dragSession.y = event.clientY
  if (!drag.moved) {
    const dx = event.clientX - dragSession.startX
    const dy = event.clientY - dragSession.startY
    if (dx * dx + dy * dy < dragSession.startDistance * dragSession.startDistance) {
      return
    }
    const photo = photos.value.find(item => item.id === drag.id)
    if (!photo) return
    drag.moved = true
    liftGhost(photo, dragSession.card)
    /* 触摸指针本来就有隐式捕获（落在 pointerdown 的目标上），
       再改卡到 grid 会触发一次 lostpointercapture 把拖动自己取消掉。 */
    if (event.pointerType !== 'touch' && dragSession.captureTarget) {
      try {
        dragSession.captureTarget.setPointerCapture(event.pointerId)
      } catch {
        dragSession.captureTarget = null
      }
    }
  }
  if (!dragSession.frame) dragSession.frame = requestAnimationFrame(flushDragFrame)
}

const handlePointerUp = (event: PointerEvent) => {
  if (drag.id === null || event.pointerId !== dragSession.pointerId) return
  dragSession.x = event.clientX
  dragSession.y = event.clientY
  moveGhostToPointer()
  const draggedId = drag.id
  const wasMoved = drag.moved
  const preview = wasMoved && isPastReorderDistance() ? findDropPreview() : null
  const inserted = preview ? movePhotoToIndex(draggedId, preview.index) : false
  resetDragSession()
  if (!wasMoved) {
    ghost.value = null
    settlingId.value = null
    const photo = photos.value.find(item => item.id === draggedId)
    if (photo) openPhoto(photo)
    return
  }
  beginGhostSettle(draggedId)
  if (inserted) schedulePersistOrder()
}

const cancelPhotoDrag = () => {
  if (drag.id === null) return
  if (dragSession.frame) {
    cancelAnimationFrame(dragSession.frame)
    dragSession.frame = 0
  }
  const draggedId = drag.id
  const wasMoved = drag.moved
  resetDragSession()
  schedulePersistOrder()
  if (!wasMoved) {
    ghost.value = null
    settlingId.value = null
    return
  }
  beginGhostSettle(draggedId)
}

const handlePointerCancel = (event: PointerEvent) => {
  if (drag.id === null || event.pointerId !== dragSession.pointerId) return
  cancelPhotoDrag()
}

const handleLostPointerCapture = (event: PointerEvent) => {
  /* 触摸时隐式捕获的释放会冒泡到这里，那不是我们的捕获目标，忽略即可。 */
  if (event.target !== dragSession.captureTarget) return
  if (drag.id === null || event.pointerId !== dragSession.pointerId) return
  cancelPhotoDrag()
}

const handleWindowBlur = () => cancelPhotoDrag()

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
    rememberSavedOrder()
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

const handlePhotoClick = (photo: UserPhoto) => {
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
    rememberSavedOrder()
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
    loadedPhotoIds.delete(target.id)
    failedPhotoIds.delete(target.id)
    rememberSavedOrder()
    alertService.success('照片已删除')
  } catch {
    alertService.error('照片删除失败，请稍后重试')
  } finally {
    deleting.value = false
    deleteTarget.value = null
  }
}

onMounted(() => {
  window.addEventListener('blur', handleWindowBlur)
  window.addEventListener('pointermove', handlePointerMove, { passive: true })
  window.addEventListener('pointerup', handlePointerUp)
  window.addEventListener('pointercancel', handlePointerCancel)
  window.addEventListener('lostpointercapture', handleLostPointerCapture)
  void loadPhotos()
})

onBeforeUnmount(() => {
  window.removeEventListener('blur', handleWindowBlur)
  window.removeEventListener('pointermove', handlePointerMove)
  window.removeEventListener('pointerup', handlePointerUp)
  window.removeEventListener('pointercancel', handlePointerCancel)
  window.removeEventListener('lostpointercapture', handleLostPointerCapture)
  gridResizeObserver?.disconnect()
  gridResizeObserver = null
  window.clearTimeout(ghostTimer)
  window.clearTimeout(orderSaveTimer)
  window.clearTimeout(ignoreClickTimer)
  if (dragSession.frame) cancelAnimationFrame(dragSession.frame)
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
      class="photo-grid photo-masonry"
      :class="{ 'is-sorting': drag.moved || settlingId !== null }"
      :style="gridStyle"
    >
      <figure
        v-for="(item, index) in photoLayout"
        :key="item.photo.id"
        class="photo-card"
        :class="{
          'can-drag': isOwner,
          'is-drag-source': drag.moved && drag.id === item.photo.id,
          'is-settling': settlingId === item.photo.id
        }"
        :data-photo-id="item.photo.id"
        :style="photoCardStyle(item)"
        :title="isOwner ? '拖动调整顺序' : undefined"
        @dragstart.prevent
        @pointerdown="beginPhotoDrag(item.photo, $event)"
      >
        <button
          type="button"
          class="photo-open"
          :aria-label="`查看第 ${index + 1} 张照片`"
          :aria-busy="!isPhotoLoaded(item.photo.id) && !isPhotoFailed(item.photo.id)"
          @click="handlePhotoClick(item.photo)"
        >
          <img
            :src="item.photo.url"
            :alt="`${account} 的照片 ${index + 1}`"
            :class="{ 'is-loaded': isPhotoLoaded(item.photo.id) }"
            decoding="async"
            draggable="false"
            loading="lazy"
            @load="markPhotoLoaded(item.photo.id)"
            @error="markPhotoFailed(item.photo.id)"
          >
          <span
            v-if="isPhotoFailed(item.photo.id)"
            class="photo-image-fallback"
            aria-hidden="true"
          >
            <ImageOff :size="22" />
          </span>
          <span
            v-else
            class="nn-skeleton photo-image-skeleton"
            :class="{ 'is-hidden': isPhotoLoaded(item.photo.id) }"
            aria-hidden="true"
          />
        </button>
        <button
          v-if="isOwner"
          type="button"
          class="photo-delete"
          title="删除照片"
          aria-label="删除照片"
          @pointerdown.stop
          @click="deleteTarget = item.photo"
        >
          <Trash2 :size="16" />
        </button>
      </figure>

      <div
        v-if="dropPreview"
        class="photo-drop-slot"
        :style="{
          width: `${dropPreview.width}px`,
          height: `${dropPreview.height}px`,
          transform: `translate3d(${dropPreview.x}px, ${dropPreview.y}px, 0)`
        }"
        aria-hidden="true"
      />
    </div>

    <Teleport to="body">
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
    </Teleport>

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

/* 变量同时给 loading 骨架的 CSS 多列和 JS 计算使用。 */
.photo-grid {
  --photo-gap: 4px;
  --photo-max-columns: 4;
  --photo-preferred-width: 220px;

  columns: 4 220px;
  column-gap: var(--photo-gap);
}

.photo-skeleton {
  display: block;
  width: 100%;
  height: 180px;
  margin: 0 0 var(--photo-gap);
  break-inside: avoid;
}

.photo-skeleton:nth-child(3n + 2) {
  height: 260px;
}

.photo-skeleton:nth-child(3n) {
  height: 140px;
}

/* 瀑布流容器：卡片位置与容器高度都由 photoLayout 计算后写进行内样式。 */
.photo-masonry {
  position: relative;
  columns: auto;
}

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

.photo-masonry.is-sorting > .photo-card {
  transition:
    transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
    width 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
    height 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.16s ease,
    outline-color 0.16s ease,
    background-color 0.16s ease;
  will-change: transform;
}

/* 拖动时预测的落点：虚线占位框会跟着指针左右移动。 */
.photo-drop-slot {
  position: absolute;
  z-index: 2;
  top: 0;
  left: 0;
  background: rgb(91 206 250 / 8%);
  border: 2px dashed var(--nn-line-sky);
  border-radius: 10px;
  box-shadow: inset 0 0 24px rgb(91 206 250 / 10%);
  pointer-events: none;
  transition:
    transform 0.16s ease,
    width 0.16s ease,
    height 0.16s ease;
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

/* 图片解码完成前铺骨架，加载完成后淡出。 */
.photo-image-skeleton {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      100deg,
      rgb(148 163 184 / 9%) 20%,
      rgb(148 163 184 / 18%) 38%,
      rgb(148 163 184 / 9%) 56%
    ),
    var(--nn-surface);
  background-size: 220% 100%;
  border-radius: 0;
  transition: opacity 0.32s ease;
}

.photo-image-skeleton.is-hidden {
  opacity: 0;
  pointer-events: none;
  animation: none;
}

.photo-image-fallback {
  display: grid;
  position: absolute;
  inset: 0;
  color: var(--nn-text-muted);
  background: var(--nn-well);
  place-items: center;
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

.photo-ghost {
  position: fixed;
  z-index: 2147483000;
  top: 0;
  left: 0;
  overflow: hidden;
  visibility: visible;
  opacity: 1;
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
  }

  .photo-upload-btn {
    min-height: 38px;
  }
}

@media (hover: hover) and (pointer: fine) {
  .photo-card:hover img {
    transform: scale(1.025);
  }

  .photo-grid.is-sorting .photo-card:hover img {
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .photo-card,
  .photo-masonry.is-sorting > .photo-card,
  .photo-card img,
  .photo-image-skeleton,
  .photo-upload-progress span,
  .photo-ghost.is-settling {
    transition: none;
  }
}
</style>
