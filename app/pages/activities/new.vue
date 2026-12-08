<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ImagePlus,
  MapPin,
  Save,
  Send,
  SquarePen,
  Trash2,
  Video,
  X
} from 'lucide-vue-next'
import { onBeforeRouteLeave } from 'vue-router'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'
import { useSystemConfig } from '@/api/system'
import {
  createDynamic,
  discardUploadedAssets,
  uploadDynamicImage,
  uploadDynamicVideo,
  type CreateDynamicRequest,
  type DynamicLocation,
  type UploadedDynamicMedia
} from '@/api/dynamics'
import { alertService } from '@/utils/alertService'
import {
  isNativeCapacitor,
  nativeMediaErrorMessage,
  pickNativeImages,
  pickNativeVideos
} from '@/utils/native-media'

definePageMeta({
  title: '发布动态'
})

const DRAFT_STORAGE_KEY = 'nanniang:dynamic-draft'
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken } = useAuthSession()
const { data: systemConfig } = await useSystemConfig()
const content = ref('')
const location = ref<DynamicLocation | null>(null)
const draftLocation = ref<DynamicLocation | null>(null)
const locationDialogOpen = ref(false)
const dirty = ref(false)
const savedDraft = ref<DynamicDraft | null>(null)
const leaveDialogOpen = ref(false)
const pendingPath = ref<string | null>(null)
const submitting = ref(false)
const assetsCommitted = ref(false)
const contentTextarea = ref<HTMLTextAreaElement | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)
let textareaMediaQuery: MediaQueryList | null = null

interface PendingMedia {
  localId: string
  mediaType: 'IMAGE' | 'VIDEO'
  previewUrl: string
  status: 'UPLOADING' | 'READY'
  progress: number
  uploaded?: UploadedDynamicMedia
}

interface DynamicDraft {
  content: string
  location: DynamicLocation | null
  media: UploadedDynamicMedia[]
  savedAt: string
}

const pendingMedia = ref<PendingMedia[]>([])
const imageCount = computed(() => pendingMedia.value.filter(item => item.mediaType === 'IMAGE').length)
const videoCount = computed(() => pendingMedia.value.filter(item => item.mediaType === 'VIDEO').length)
const uploadingMedia = computed(() => pendingMedia.value.some(item => item.status === 'UPLOADING'))

const remaining = computed(() => 2000 - content.value.length)
const draftSavedTime = computed(() => {
  if (!savedDraft.value?.savedAt) return ''
  const date = new Date(savedDraft.value.savedAt)
  if (!Number.isFinite(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
})
const canSubmit = computed(() => (
  (Boolean(content.value.trim()) || pendingMedia.value.some(item => item.status === 'READY'))
  && content.value.length <= 2000
  && !uploadingMedia.value
  && !submitting.value
  && isLoggedIn.value
))
const hasDraftContent = computed(() => (
  Boolean(content.value.trim())
  || Boolean(location.value)
  || pendingMedia.value.length > 0
))

const resizeContentTextarea = () => {
  if (!import.meta.client || !contentTextarea.value) return
  if (!textareaMediaQuery?.matches) {
    contentTextarea.value.style.removeProperty('height')
    return
  }
  contentTextarea.value.style.height = 'auto'
  contentTextarea.value.style.height = `${contentTextarea.value.scrollHeight}px`
}

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

const discardStagedAssets = async (assetIds: number[]) => {
  if (!assetIds.length || !accessToken.value) return
  try {
    await discardUploadedAssets($api, accessToken.value, assetIds)
  } catch {
    // 删除失败不会阻断离开页面，后端会在 24 小时后自动清理。
  }
}

const uploadedAssetIds = (media: UploadedDynamicMedia[] = pendingMedia.value
  .flatMap(item => item.uploaded ? [item.uploaded] : [])) => (
  media.map(item => item.assetId).filter(id => Number.isSafeInteger(id) && id > 0)
)

const publish = async () => {
  const text = content.value.trim()
  if (!text && !pendingMedia.value.length) {
    alertService.warning('请填写文字或上传图片/视频')
    return
  }
  if (text.length > 2000) {
    alertService.warning('动态内容不能超过 2000 个字符')
    return
  }
  if (!isLoggedIn.value || !accessToken.value) {
    redirectToLogin()
    return
  }
  if (uploadingMedia.value) {
    alertService.warning('请等待媒体上传完成')
    return
  }

  const body: CreateDynamicRequest = {
    content: text,
    latitude: location.value?.latitude ?? null,
    longitude: location.value?.longitude ?? null,
    address: location.value?.address || null,
    province: location.value?.province || null,
    city: location.value?.city || null,
    district: location.value?.district || null,
    adcode: location.value?.adcode || null,
    media: pendingMedia.value
      .filter((item): item is PendingMedia & { uploaded: UploadedDynamicMedia } => (
        item.status === 'READY' && Boolean(item.uploaded)
      ))
      .map(item => ({
        assetId: item.uploaded.assetId,
        mediaType: item.mediaType
      }))
  }

  submitting.value = true
  try {
    const response = await createDynamic($api, accessToken.value, body)
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || '动态发布失败')
    }
    assetsCommitted.value = true
    clearSavedDraft()
    dirty.value = false
    alertService.success('动态已发布')
    const account = response.data.userAccount || session.value?.user.account
    await router.push(account ? `/@${account}` : '/')
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    submitting.value = false
  }
}

const createLocalId = () => (
  globalThis.crypto?.randomUUID?.()
  || `${Date.now()}-${Math.random().toString(36).slice(2)}`
)

const uploadImageFiles = async (files: File[]) => {
  if (!files.length || !accessToken.value) return
  if (imageCount.value + files.length > 9) {
    alertService.warning('动态最多上传 9 张图片')
    return
  }
  await uploadSelectedMedia(files, 'IMAGE')
}

const uploadVideoFiles = async (files: File[]) => {
  if (!files.length || !accessToken.value) return
  if (videoCount.value + files.length > 1) {
    alertService.warning('动态最多上传 1 个视频')
    return
  }
  await uploadSelectedMedia(files, 'VIDEO')
}

const handleImages = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  await uploadImageFiles(files)
}

const handleVideo = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  input.value = ''
  await uploadVideoFiles(files)
}

const chooseImages = async () => {
  if (!isNativeCapacitor()) {
    imageInput.value?.click()
    return
  }
  try {
    await uploadImageFiles(await pickNativeImages(
      9 - imageCount.value,
      10 * 1024 * 1024
    ))
  } catch (error) {
    alertService.error(nativeMediaErrorMessage(error, '无法打开图片选择器，请稍后重试'))
  }
}

const chooseVideo = async () => {
  if (!isNativeCapacitor()) {
    videoInput.value?.click()
    return
  }
  try {
    await uploadVideoFiles(await pickNativeVideos(1, 200 * 1024 * 1024))
  } catch (error) {
    alertService.error(nativeMediaErrorMessage(error, '无法打开视频选择器，请稍后重试'))
  }
}

const uploadSelectedMedia = async (
  files: File[],
  mediaType: 'IMAGE' | 'VIDEO'
) => {
  for (const file of files) {
    if (mediaType === 'IMAGE' && !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
      alertService.warning('仅支持 PNG、JPEG、WebP、GIF 图片')
      continue
    }
    if (mediaType === 'VIDEO' && !/^video\/(mp4|webm)$/i.test(file.type)) {
      alertService.warning('仅支持 MP4、WebM 视频')
      continue
    }
    if (mediaType === 'IMAGE' && file.size > 10 * 1024 * 1024) {
      alertService.warning('单张图片不能超过 10MB')
      continue
    }
    if (mediaType === 'VIDEO' && file.size > 200 * 1024 * 1024) {
      alertService.warning('视频不能超过 200MB')
      continue
    }
    pendingMedia.value.push({
      localId: createLocalId(),
      mediaType,
      previewUrl: URL.createObjectURL(file),
      status: 'UPLOADING',
      progress: 0
    })
    const pending = pendingMedia.value.at(-1)
    if (!pending) continue
    try {
      const response = mediaType === 'IMAGE'
        ? await uploadDynamicImage($api, accessToken.value, file, (progress) => {
            pending.progress = progress
          })
        : await uploadDynamicVideo($api, accessToken.value, file, (progress) => {
            pending.progress = progress
          })
      if (!['0', '200'].includes(String(response.code)) || !response.data) {
        throw new Error(response.message || response.msg || '媒体上传失败')
      }
      pending.uploaded = response.data
      pending.status = 'READY'
    } catch {
      URL.revokeObjectURL(pending.previewUrl)
      pendingMedia.value = pendingMedia.value.filter(item => item.localId !== pending.localId)
      alertService.error('媒体上传失败，请重试')
    }
  }
}

const removeMedia = (item: PendingMedia) => {
  URL.revokeObjectURL(item.previewUrl)
  pendingMedia.value = pendingMedia.value.filter(media => media.localId !== item.localId)
  if (item.uploaded) {
    void discardStagedAssets([item.uploaded.assetId])
  }
}

const clearLocation = () => {
  location.value = null
}

let suppressDirty = false
let allowNavigation = false

const draftPayload = (): DynamicDraft | null => {
  const media = pendingMedia.value.flatMap(item => (
    item.status === 'READY' && item.uploaded ? [item.uploaded] : []
  ))
  if (!content.value.trim() && !location.value && !media.length) return null
  return {
    content: content.value,
    location: location.value ? { ...location.value } : null,
    media,
    savedAt: new Date().toISOString()
  }
}

const persistDraft = () => {
  if (!import.meta.client) return
  const draft = draftPayload()
  if (!draft) return
  localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
  savedDraft.value = draft
}

const clearSavedDraft = () => {
  if (import.meta.client) {
    localStorage.removeItem(DRAFT_STORAGE_KEY)
  }
  savedDraft.value = null
}

const restoreDraft = async () => {
  const draft = savedDraft.value
  if (!draft) return
  suppressDirty = true
  content.value = draft.content
  location.value = draft.location ? { ...draft.location } : null
  for (const item of pendingMedia.value) URL.revokeObjectURL(item.previewUrl)
  pendingMedia.value = draft.media.map(media => ({
    localId: createLocalId(),
    mediaType: media.mediaType,
    previewUrl: media.url,
    status: 'READY',
    progress: 100,
    uploaded: media
  }))
  savedDraft.value = null
  await nextTick()
  suppressDirty = false
  dirty.value = false
}

const discardSavedDraft = () => {
  const assetIds = savedDraft.value ? uploadedAssetIds(savedDraft.value.media) : []
  clearSavedDraft()
  dirty.value = false
  void discardStagedAssets(assetIds)
}

const leaveWithoutSaving = () => {
  const assetIds = uploadedAssetIds()
  clearSavedDraft()
  dirty.value = false
  void discardStagedAssets(assetIds)
  continuePendingNavigation()
}

const saveDraftAndLeave = () => {
  persistDraft()
  dirty.value = false
  continuePendingNavigation()
}

const continueEditing = () => {
  leaveDialogOpen.value = false
  pendingPath.value = null
}

const continuePendingNavigation = () => {
  allowNavigation = true
  leaveDialogOpen.value = false
  const path = pendingPath.value
  pendingPath.value = null
  if (path) void router.push(path)
}

const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  if (!dirty.value) return
  persistDraft()
  event.preventDefault()
  event.returnValue = ''
}

onBeforeRouteLeave((to) => {
  if (allowNavigation || !dirty.value) return true
  pendingPath.value = to.fullPath
  leaveDialogOpen.value = true
  return false
})

watch([content, location, pendingMedia], () => {
  if (!suppressDirty) dirty.value = hasDraftContent.value
}, { deep: true })

watch(content, () => {
  void nextTick(resizeContentTextarea)
})

const openLocationDialog = () => {
  draftLocation.value = location.value ? { ...location.value } : null
  locationDialogOpen.value = true
}

const closeLocationDialog = () => {
  locationDialogOpen.value = false
}

const applyLocation = () => {
  location.value = draftLocation.value ? { ...draftLocation.value } : null
  locationDialogOpen.value = false
}

const clearDraftLocation = () => {
  draftLocation.value = null
}

const handleLocationDialogKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') closeLocationDialog()
}

let previousBodyOverflow = ''
watch(locationDialogOpen, (open) => {
  if (!import.meta.client) return
  if (open) {
    previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleLocationDialogKeydown)
    return
  }
  document.body.style.overflow = previousBodyOverflow
  window.removeEventListener('keydown', handleLocationDialogKeydown)
})

onMounted(() => {
  textareaMediaQuery = window.matchMedia('(max-width: 720px)')
  textareaMediaQuery.addEventListener('change', resizeContentTextarea)
  void nextTick(resizeContentTextarea)
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DynamicDraft>
      const now = Date.now()
      const validMedia = Array.isArray(parsed.media)
        ? parsed.media.filter((media): media is UploadedDynamicMedia => (
            Number.isSafeInteger(media.assetId)
            && media.assetId > 0
            && typeof media.expiresAt === 'string'
            && Date.parse(media.expiresAt) > now
            && typeof media.url === 'string'
            && (media.mediaType === 'IMAGE' || media.mediaType === 'VIDEO')
          ))
        : []
      if (typeof parsed.content === 'string'
        && Array.isArray(parsed.media)
        && (parsed.location === null || (typeof parsed.location === 'object'))) {
        savedDraft.value = {
          content: parsed.content,
          location: parsed.location as DynamicLocation | null,
          media: validMedia,
          savedAt: typeof parsed.savedAt === 'string'
            ? parsed.savedAt
            : new Date().toISOString()
        }
        if (validMedia.length !== parsed.media.length) {
          alertService.warning('部分草稿媒体已过期，需要重新上传')
        }
      }
    }
  } catch {
    localStorage.removeItem(DRAFT_STORAGE_KEY)
  }
  dirty.value = false
  window.addEventListener('beforeunload', handleBeforeUnload)
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})

onBeforeUnmount(() => {
  if (!assetsCommitted.value && allowNavigation && !leaveDialogOpen.value && dirty.value) {
    void discardStagedAssets(uploadedAssetIds())
  }
  for (const item of pendingMedia.value) {
    URL.revokeObjectURL(item.previewUrl)
  }
  if (import.meta.client) {
    textareaMediaQuery?.removeEventListener('change', resizeContentTextarea)
    window.removeEventListener('beforeunload', handleBeforeUnload)
    document.body.style.overflow = previousBodyOverflow
    window.removeEventListener('keydown', handleLocationDialogKeydown)
  }
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="publish-page">
    <div class="publish-layout">
      <header class="publish-header">
        <div class="publish-icon">
          <SquarePen :size="24" />
        </div>
        <div>
          <p>NEW MOMENT</p>
          <h1>发布动态</h1>
          <span>分享此刻的想法，可选添加高德地图定位。</span>
        </div>
      </header>

      <div
        v-if="savedDraft"
        class="draft-banner"
        role="status"
      >
        <div>
          <Save :size="18" />
          <span>
            <strong>发现一份未发布草稿</strong>
            <small v-if="draftSavedTime">保存于 {{ draftSavedTime }}</small>
          </span>
        </div>
        <div class="draft-banner-actions">
          <button
            type="button"
            class="draft-restore"
            @click="restoreDraft"
          >
            恢复草稿
          </button>
          <button
            type="button"
            @click="discardSavedDraft"
          >
            <Trash2 :size="14" />
            删除
          </button>
        </div>
      </div>

      <form
        class="publish-form"
        @submit.prevent="publish"
      >
        <section class="publish-editor">
          <header>
            <img
              :src="session?.user.avatarUrl || systemConfig?.defaultAvatarUrl || '/yuban.png'"
              :alt="session?.user.userName || '用户头像'"
            >
            <div>
              <strong>{{ session?.user.userName || '用户' }}</strong>
              <span v-if="session?.user.account">@{{ session.user.account }}</span>
            </div>
          </header>
          <div class="editor-input-shell">
            <textarea
              ref="contentTextarea"
              v-model="content"
              rows="7"
              maxlength="2000"
              placeholder="分享你的此刻…"
              aria-label="动态内容"
              :disabled="submitting"
            />
            <div
              v-if="pendingMedia.length"
              class="media-grid"
              :class="{
                'media-grid--single': pendingMedia.length === 1,
                'media-grid--pair': pendingMedia.length === 2
              }"
              aria-label="待发布的图片和视频"
            >
              <figure
                v-for="item in pendingMedia"
                :key="item.localId"
                class="media-preview"
                :class="{ 'is-video': item.mediaType === 'VIDEO' }"
              >
                <video
                  v-if="item.mediaType === 'VIDEO'"
                  :src="item.previewUrl"
                  controls
                  preload="metadata"
                />
                <img
                  v-else
                  :src="item.previewUrl"
                  alt="待发布图片"
                >
                <span
                  v-if="item.status === 'UPLOADING'"
                  class="media-uploading"
                  role="status"
                  aria-live="polite"
                >
                  <span class="media-upload-state">
                    <span
                      class="media-spinner"
                      aria-hidden="true"
                    />
                    <strong>上传中</strong>
                    <span>{{ item.progress }}%</span>
                  </span>
                  <span
                    class="media-progress-track"
                    aria-hidden="true"
                  >
                    <span :style="{ width: `${item.progress}%` }" />
                  </span>
                </span>
                <button
                  type="button"
                  class="media-remove"
                  :disabled="item.status === 'UPLOADING'"
                  aria-label="移除媒体"
                  @click="removeMedia(item)"
                >
                  <X :size="14" />
                </button>
              </figure>
            </div>
          </div>
          <div class="editor-meta">
            <div class="editor-tools">
              <button
                type="button"
                :disabled="imageCount >= 9 || uploadingMedia"
                aria-label="添加图片"
                :title="`添加图片 ${imageCount}/9`"
                @click="chooseImages"
              >
                <ImagePlus :size="17" />
                <span
                  v-if="imageCount"
                  class="tool-badge"
                >{{ imageCount }}</span>
              </button>
              <button
                type="button"
                :disabled="videoCount >= 1 || uploadingMedia"
                aria-label="添加视频"
                :title="`添加视频 ${videoCount}/1`"
                @click="chooseVideo"
              >
                <Video :size="17" />
                <span
                  v-if="videoCount"
                  class="tool-badge"
                >{{ videoCount }}</span>
              </button>
              <button
                type="button"
                :class="{ active: Boolean(location) }"
                aria-label="设置动态定位"
                :title="location ? '修改定位' : '添加定位'"
                @click="openLocationDialog"
              >
                <MapPin :size="17" />
              </button>
            </div>
            <span
              class="editor-count"
              :class="{ warning: remaining < 100 }"
            >{{ remaining }} 字</span>
            <input
              ref="imageInput"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              hidden
              @change="handleImages"
            >
            <input
              ref="videoInput"
              type="file"
              accept="video/mp4,video/webm"
              hidden
              @change="handleVideo"
            >
          </div>
          <div
            v-if="location"
            class="editor-location"
          >
            <MapPin :size="14" />
            <span>{{ location.address || `${location.province}${location.city}${location.district}` }}</span>
            <button
              type="button"
              aria-label="清除定位"
              @click="clearLocation"
            >
              <X :size="13" />
            </button>
          </div>
        </section>

        <div class="publish-actions">
          <button
            type="submit"
            :disabled="!canSubmit"
          >
            <Send :size="17" />
            {{ submitting ? '发布中…' : '发布动态' }}
          </button>
        </div>
      </form>
    </div>

    <Teleport to="body">
      <Transition name="location-dialog">
        <div
          v-if="locationDialogOpen"
          class="location-dialog-overlay"
          @click.self="closeLocationDialog"
        >
          <section
            class="location-dialog-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-dialog-title"
          >
            <header class="location-dialog-header">
              <div>
                <h2 id="location-dialog-title">
                  <MapPin :size="18" />
                  搜索附近地点与微调
                </h2>
                <p>搜索地点后，可拖动地图标记进一步微调位置。</p>
              </div>
              <button
                type="button"
                aria-label="关闭定位窗口"
                @click="closeLocationDialog"
              >
                <X :size="18" />
              </button>
            </header>

            <ClientOnly>
              <DynamicLocationPicker
                v-model="draftLocation"
                :amap-key="systemConfig?.amapKey || ''"
                :amap-security-code="systemConfig?.amapSecurityCode || ''"
              />
              <template #fallback>
                <div class="map-fallback">
                  正在加载定位组件…
                </div>
              </template>
            </ClientOnly>

            <footer class="location-dialog-actions">
              <button
                v-if="draftLocation"
                type="button"
                class="location-dialog-clear"
                @click="clearDraftLocation"
              >
                清除定位
              </button>
              <span />
              <button
                type="button"
                @click="closeLocationDialog"
              >
                取消
              </button>
              <button
                type="button"
                class="location-dialog-done"
                @click="applyLocation"
              >
                {{ draftLocation ? '使用此位置' : '不使用定位' }}
              </button>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>

    <ConfirmDialog
      v-model:show="leaveDialogOpen"
      title="有未保存的更改"
      message="是否保存草稿？保存后下次打开发布动态页面可以继续编辑。"
      confirm-text="保存草稿并离开"
      cancel-text="继续编辑"
      alternative-text="不保存"
      alternative-danger
      @confirm="saveDraftAndLeave"
      @cancel="continueEditing"
      @alternative="leaveWithoutSaving"
    />
  </main>
</template>

<style scoped>
.publish-page {
  min-height: 100vh;
  min-height: 100dvh;
  touch-action: pan-y pinch-zoom;
  padding: 2rem;
  color: var(--nn-text-soft);
}

.publish-layout {
  width: min(100%, 1200px);
  margin: 0 auto;
}

.publish-header {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding-bottom: 1.35rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.publish-icon {
  display: grid;
  width: 50px;
  height: 50px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 14%);
  border: 1px solid rgb(91 206 250 / 22%);
  border-radius: 14px;
  place-items: center;
}

.publish-header p {
  margin: 0 0 0.2rem;
  color: var(--nn-sky);
  font-size: 0.68rem;
  font-weight: 750;
  letter-spacing: 0.14em;
}

.publish-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1.55rem;
}

.publish-header span {
  display: block;
  margin-top: 0.3rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
}

.draft-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 0.9rem;
  margin-top: 1rem;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border: 1px solid rgb(91 206 250 / 18%);
  border-radius: 12px;
}

.draft-banner > div:first-child {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.55rem;
}

.draft-banner span {
  display: grid;
  min-width: 0;
  gap: 0.12rem;
}

.draft-banner strong {
  font-size: 0.8rem;
}

.draft-banner small {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.draft-banner-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 0.45rem;
}

.draft-banner-actions button {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.65rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.72rem;
  cursor: pointer;
  background: var(--nn-fill);
  border: 0;
  border-radius: 8px;
}

.draft-banner-actions .draft-restore {
  color: var(--nn-ink);
  background: var(--nn-brand);
}

.publish-form {
  display: grid;
  gap: 1rem;
  margin-top: 1.25rem;
}

.publish-editor {
  padding: 1rem;
  background: var(--nn-panel);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 16px;
}

.publish-editor > header {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.7rem;
}

.publish-editor > header img {
  width: 40px;
  height: 40px;
  object-fit: cover;
  background: var(--nn-fill);
  border-radius: 50%;
}

.publish-editor > header div {
  display: grid;
  gap: 0.15rem;
}

.publish-editor > header strong {
  color: var(--nn-text);
  font-size: 0.88rem;
}

.publish-editor > header span {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.editor-input-shell {
  padding: 0.85rem 0.9rem;
  background: var(--nn-field);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 12px;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.editor-input-shell:focus-within {
  background: var(--nn-field);
  border-color: rgb(91 206 250 / 32%);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.publish-editor textarea {
  display: block;
  width: 100%;
  min-height: 150px;
  padding: 0;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.95rem;
  line-height: 1.7;
  resize: vertical;
  background: transparent;
  border: 0;
  outline: none;
}

.publish-editor textarea::placeholder {
  color: var(--nn-text-muted);
}

.editor-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.7rem;
  margin-top: 0.55rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  border-top: 1px solid rgb(148 163 184 / 10%);
}

.editor-tools {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.editor-tools button {
  display: inline-flex;
  position: relative;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: rgb(148 163 184 / 7%);
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 8px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.editor-tools button:hover:not(:disabled),
.editor-tools button.active {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 14%);
  border-color: rgb(91 206 250 / 26%);
}

.editor-tools button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.tool-badge {
  display: grid;
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 16px;
  height: 16px;
  padding: 0 0.18rem;
  color: var(--nn-ink);
  font-size: 0.58rem;
  font-weight: 700;
  line-height: 1;
  background: var(--nn-brand);
  border: 1px solid var(--nn-well);
  border-radius: 999px;
  place-items: center;
}

.editor-count {
  display: inline-flex;
  align-items: center;
}

.editor-meta .warning {
  color: #fbbf24;
}

.editor-location {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding-top: 0.55rem;
  margin-top: 0.45rem;
  color: var(--nn-sky);
  font-size: 0.72rem;
  border-top: 1px solid rgb(148 163 184 / 8%);
}

.editor-location span {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor-location button {
  display: inline-flex;
  width: 24px;
  height: 24px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
}

.editor-location button:hover {
  color: #fca5a5;
  background: rgb(239 68 68 / 10%);
}

.media-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.55rem;
  padding-top: 0.85rem;
  margin-top: 0.85rem;
  border-top: 1px solid rgb(148 163 184 / 10%);
}

.media-grid--single {
  grid-template-columns: minmax(0, 320px);
}

.media-grid--pair {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.media-preview {
  position: relative;
  aspect-ratio: 1;
  margin: 0;
  overflow: hidden;
  background: var(--nn-well);
  border-radius: 10px;
}

.media-preview.is-video {
  grid-column: 1 / -1;
  aspect-ratio: 16 / 9;
}

.media-preview img,
.media-preview video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.media-uploading {
  display: flex;
  position: absolute;
  inset: 0;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.75rem;
  color: var(--nn-on-media);
  font-size: 0.72rem;
  background: var(--nn-media);
  backdrop-filter: blur(2px);
}

.media-upload-state {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
}

.media-upload-state strong {
  font-size: 0.72rem;
  font-weight: 650;
}

.media-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgb(91 206 250 / 28%);
  border-top-color: var(--nn-sky);
  border-radius: 50%;
  animation: media-spin 0.8s linear infinite;
}

.media-progress-track {
  width: min(72%, 180px);
  height: 4px;
  overflow: hidden;
  background: rgb(148 163 184 / 24%);
  border-radius: 999px;
}

.media-progress-track > span {
  display: block;
  height: 100%;
  background: var(--nn-brand-narrow);
  border-radius: inherit;
  transition: width 0.15s ease;
}

.media-remove {
  display: inline-flex;
  position: absolute;
  top: 0.35rem;
  right: 0.35rem;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text);
  cursor: pointer;
  background: var(--nn-panel);
  border: 0;
  border-radius: 50%;
}

.media-remove:disabled {
  cursor: wait;
  opacity: 0.48;
}

@keyframes media-spin {
  to {
    transform: rotate(360deg);
  }
}

.map-fallback {
  display: grid;
  min-height: 320px;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  background: var(--nn-panel);
  border: 1px dashed rgb(148 163 184 / 14%);
  border-radius: 12px;
  place-items: center;
}

.publish-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
}

.publish-actions p {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  overflow-wrap: anywhere;
}

.publish-actions button {
  display: inline-flex;
  min-width: 130px;
  height: 42px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 1rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.84rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.publish-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.location-dialog-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2000;
  padding: 1rem;
  overflow-y: auto;
  background: var(--nn-media);
  place-items: center;
}

.location-dialog-panel {
  width: min(100%, 1040px);
  max-height: 94dvh;
  padding: 1rem;
  overflow-y: auto;
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 20%);
  border-radius: 18px;
  box-shadow: 0 28px 80px rgb(0 0 0 / 50%);
}

.location-dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 0.2rem 0.8rem;
}

.location-dialog-header h2 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
}

.location-dialog-header p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.location-dialog-header > button {
  display: inline-flex;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-fill);
  border: 0;
  border-radius: 9px;
}

.location-dialog-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding-top: 0.85rem;
}

.location-dialog-actions span {
  flex: 1 1 auto;
}

.location-dialog-actions button {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  padding: 0 0.8rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-fill);
  border: 0;
  border-radius: 8px;
}

.location-dialog-actions button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.location-dialog-actions .location-dialog-clear {
  color: #fca5a5;
  background: rgb(239 68 68 / 10%);
}

.location-dialog-actions .location-dialog-done {
  color: var(--nn-ink);
  background: var(--nn-brand);
}

.location-dialog-enter-active,
.location-dialog-leave-active {
  transition: opacity 0.18s ease;
}

.location-dialog-enter-active .location-dialog-panel,
.location-dialog-leave-active .location-dialog-panel {
  transition: transform 0.18s ease;
}

.location-dialog-enter-from,
.location-dialog-leave-to {
  opacity: 0;
}

.location-dialog-enter-from .location-dialog-panel,
.location-dialog-leave-to .location-dialog-panel {
  transform: translateY(8px) scale(0.98);
}

@media (max-width: 720px) {
  .publish-page {
    padding: 1rem;
  }

  .publish-header {
    align-items: flex-start;
  }

  .publish-header h1 {
    font-size: 1.35rem;
  }

  .publish-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .publish-actions button {
    width: 100%;
  }

  .publish-editor textarea {
    overflow: hidden;
    resize: none;
  }

  .location-dialog-overlay {
    padding: 0.55rem;
  }

  .location-dialog-panel {
    max-height: 97dvh;
    padding: 0.65rem;
    border-radius: 14px;
  }

  .draft-banner {
    align-items: stretch;
    flex-direction: column;
  }

  .draft-banner-actions {
    width: 100%;
  }

  .draft-banner-actions button {
    flex: 1;
    justify-content: center;
  }

  .media-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.35rem;
  }

  .media-grid--single {
    grid-template-columns: minmax(0, 1fr);
  }

  .media-grid--pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
