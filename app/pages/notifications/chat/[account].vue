<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  ArrowLeft,
  ImagePlus,
  MapPin,
  Maximize2,
  MessageCircle,
  Send,
  ShieldAlert,
  Video,
  X
} from 'lucide-vue-next'
import {
  fetchPrivateConversation,
  sendPrivateMessage,
  type PrivateChatMessage,
  type PrivateConversation
} from '@/api/notifications'
import {
  discardUploadedAssets,
  uploadDynamicImage,
  uploadDynamicVideo,
  type DynamicLocation,
  type UploadedDynamicMedia
} from '@/api/dynamics'
import ChatMessageSkeleton from '@/components/notifications/ChatMessageSkeleton.vue'
import { normalizePublicAccount, publicProfilePath } from '@/api/users'
import { useNotificationUnread } from '@/composables/realtime/useNotificationUnread'
import { useSystemConfig } from '@/api/system'
import { parseApiDate } from '@/utils/api-time'
import { isVerificationRequiredError, verificationRequiredMessage } from '@/utils/verificationError'

definePageMeta({
  titleKey: 'notifications.chat.title'
})

const { t } = useI18n()
const { formatDateTime, formatNumber } = useLocaleIntl()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { refresh: refreshUnread } = useNotificationUnread()
const { data: systemConfig } = await useSystemConfig()
const conversation = ref<PrivateConversation | null>(null)
const content = ref('')
const loading = ref(true)
const sending = ref(false)
const errorMessage = ref('')
/** 后端 403 + COMMUNITY_VERIFICATION_REQUIRED（兼容旧码 KYC_REQUIRED）的持久提示：文案来自后端 message。 */
const verificationNotice = ref('')
const messageList = ref<HTMLElement | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)
const locationDialogOpen = ref(false)
const location = ref<DynamicLocation | null>(null)
const draftLocation = ref<DynamicLocation | null>(null)
const account = normalizePublicAccount(String(route.params.account ?? ''))

interface ChatMedia {
  localId: string
  mediaType: 'IMAGE' | 'VIDEO'
  file: File
  previewUrl: string
  status: 'PENDING' | 'UPLOADING' | 'READY'
  progress: number
  uploaded?: UploadedDynamicMedia
}

interface OptimisticChatMessage extends PrivateChatMessage {
  uploadStatus: 'UPLOADING' | 'SENDING' | 'FAILED'
  progress: number
  uploadedAssetId?: number
}

const pendingMedia = ref<ChatMedia | null>(null)
const optimisticMessage = ref<OptimisticChatMessage | null>(null)
const mediaViewerOpen = ref(false)
const mediaViewer = ref<{ src: string, mediaType: 'IMAGE' | 'VIDEO', alt: string } | null>(null)

const messages = computed(() => conversation.value?.messages ?? [])
const displayMessages = computed<PrivateChatMessage[]>(() => (
  optimisticMessage.value
    ? [...messages.value, optimisticMessage.value]
    : messages.value
))
const optimisticFor = (message: PrivateChatMessage) => (
  optimisticMessage.value?.id === message.id ? optimisticMessage.value : null
)
const peer = computed(() => conversation.value?.peer ?? null)
const uploadingMedia = computed(() => pendingMedia.value?.status === 'UPLOADING')
const mediaUploadEnabled = computed(() => systemConfig.value.mediaUploadEnabled === true)
const canSend = computed(() => (
  !sending.value
  && !optimisticMessage.value
  && (
    Boolean(content.value.trim())
    || Boolean(pendingMedia.value)
    || Boolean(location.value)
  )
))

/** 后端时间不带时区，展示时沿用原来的 Asia/Shanghai 时区与字段顺序，月份文字交给 Intl。 */
const TIME_DISPLAY_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Shanghai'
}
const formatTime = (value: string) => (
  formatDateTime(parseApiDate(value), TIME_DISPLAY_OPTIONS) || t('notifications.timeUnknown')
)

const scrollToLatest = async () => {
  await nextTick()
  messageList.value?.scrollTo({
    top: messageList.value.scrollHeight,
    behavior: 'smooth'
  })
}

const loadConversation = async () => {
  if (!account || !isLoggedIn.value || !accessToken.value) return
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await fetchPrivateConversation(
      $api,
      accessToken.value,
      account
    )
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || t('notifications.chat.errors.conversation'))
    }
    conversation.value = response.data
    verificationNotice.value = ''
    await refreshUnread()
    await scrollToLatest()
  } catch (error) {
    if (isVerificationRequiredError(error)) {
      // 后端在部分场景会直接拦截私聊读取，这里不当作通用加载失败。
      verificationNotice.value = verificationRequiredMessage(error, t('message.verificationRequired'))
      errorMessage.value = ''
    } else {
      errorMessage.value = t('notifications.chat.errors.conversation')
    }
  } finally {
    loading.value = false
  }
}

const sendMessage = async () => {
  const text = content.value.trim()
  if (!canSend.value || !accessToken.value || !account) return
  if (text.length > 5000) {
    errorMessage.value = t('notifications.chat.errors.contentTooLong', { max: formatNumber(5000) })
    return
  }
  sending.value = true
  errorMessage.value = ''
  let activeMedia: ChatMedia | null = null
  let optimistic: OptimisticChatMessage | null = null
  try {
    if (pendingMedia.value) {
      activeMedia = pendingMedia.value
      optimistic = {
        id: `local-${activeMedia.localId}`,
        senderAccount: '',
        senderName: t('notifications.chat.me'),
        senderAvatarUrl: '',
        content: text,
        messageType: activeMedia.mediaType,
        mediaUrl: activeMedia.previewUrl,
        mediaMimeType: activeMedia.file.type,
        mediaSizeBytes: activeMedia.file.size,
        latitude: null,
        longitude: null,
        address: null,
        occurredAt: new Date().toISOString(),
        read: false,
        mine: true,
        uploadStatus: 'UPLOADING',
        progress: activeMedia.progress
      }
      optimisticMessage.value = optimistic
      pendingMedia.value = null
      await scrollToLatest()
    }
    let uploaded = activeMedia?.uploaded
    if (activeMedia && !uploaded) {
      uploaded = activeMedia.uploaded ?? await uploadChatMedia(activeMedia, (progress) => {
        const current = optimisticMessage.value
        if (current && optimistic && current.id === optimistic.id) {
          current.progress = progress
        }
      })
      const current = optimisticMessage.value
      if (current && optimistic && current.id === optimistic.id && uploaded) {
        current.uploadedAssetId = uploaded.assetId
        current.progress = 100
        current.uploadStatus = 'SENDING'
      }
    }
    const response = await sendPrivateMessage(
      $api,
      accessToken.value,
      account,
      {
        content: text,
        ...(activeMedia && uploaded
          ? {
              assetId: uploaded.assetId,
              mediaType: activeMedia.mediaType
            }
          : {}),
        ...(location.value
          ? {
              latitude: location.value.latitude,
              longitude: location.value.longitude,
              address: location.value.address
            }
          : {})
      }
    )
    if (!['0', '200'].includes(String(response.code))) {
      throw new Error(response.message || response.msg || t('notifications.chat.errors.send'))
    }
    content.value = ''
    location.value = null
    verificationNotice.value = ''
    await loadConversation()
    if (optimistic?.mediaUrl) URL.revokeObjectURL(optimistic.mediaUrl)
    optimisticMessage.value = null
    await scrollToLatest()
  } catch (error) {
    if (optimisticMessage.value) optimisticMessage.value.uploadStatus = 'FAILED'
    if (isVerificationRequiredError(error)) {
      // 同好认证门槛拦截：保留已输入内容与待发送媒体，只提示去认证。
      verificationNotice.value = verificationRequiredMessage(error, t('message.verificationRequired'))
      errorMessage.value = ''
      return
    }
    errorMessage.value = error instanceof Error
      ? error.message
      : t('notifications.chat.errors.send')
  } finally {
    sending.value = false
  }
}

const clearMedia = (discardUploaded = true) => {
  const media = pendingMedia.value
  if (!media) return
  URL.revokeObjectURL(media.previewUrl)
  if (discardUploaded && media.uploaded) {
    void discardUploadedAssets($api, accessToken.value, [media.uploaded.assetId])
  }
  pendingMedia.value = null
}

const dismissOptimisticMessage = () => {
  const message = optimisticMessage.value
  if (!message) return
  if (message.mediaUrl) URL.revokeObjectURL(message.mediaUrl)
  if (message.uploadedAssetId) {
    void discardUploadedAssets($api, accessToken.value, [message.uploadedAssetId])
  }
  optimisticMessage.value = null
  errorMessage.value = ''
}

const selectMedia = (file: File, mediaType: 'IMAGE' | 'VIDEO') => {
  clearMedia()
  pendingMedia.value = {
    localId: globalThis.crypto?.randomUUID?.()
      || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    mediaType,
    file,
    previewUrl: URL.createObjectURL(file),
    status: 'PENDING',
    progress: 0
  }
  location.value = null
  errorMessage.value = ''
}

const uploadChatMedia = async (
  media: ChatMedia,
  onProgress?: (progress: number) => void
) => {
  if (!accessToken.value) throw new Error(t('notifications.chat.errors.loginExpired'))
  media.status = 'UPLOADING'
  media.progress = 0
  try {
    const response = media.mediaType === 'IMAGE'
      ? await uploadDynamicImage($api, accessToken.value, media.file, (progress) => {
          media.progress = progress
          onProgress?.(progress)
        })
      : await uploadDynamicVideo($api, accessToken.value, media.file, (progress) => {
          media.progress = progress
          onProgress?.(progress)
        })
    if (!['0', '200'].includes(String(response.code)) || !response.data) {
      throw new Error(response.message || response.msg || t('notifications.chat.errors.mediaUpload'))
    }
    media.uploaded = response.data
    media.status = 'READY'
    media.progress = 100
    return response.data
  } catch {
    media.status = 'PENDING'
    media.progress = 0
    throw new Error(t('notifications.chat.errors.mediaUpload'))
  }
}

const handleImage = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  selectImageFile(file)
}

const selectImageFile = (file: File | undefined) => {
  if (!file) return
  if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
    errorMessage.value = t('notifications.chat.errors.imageType')
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    errorMessage.value = t('notifications.chat.errors.imageSize', { size: formatNumber(10) })
    return
  }
  selectMedia(file, 'IMAGE')
}

const handleVideo = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  selectVideoFile(file)
}

const selectVideoFile = (file: File | undefined) => {
  if (!file) return
  if (!/^video\/(mp4|webm)$/i.test(file.type)) {
    errorMessage.value = t('notifications.chat.errors.videoType')
    return
  }
  if (file.size > 200 * 1024 * 1024) {
    errorMessage.value = t('notifications.chat.errors.videoSize', { size: formatNumber(200) })
    return
  }
  selectMedia(file, 'VIDEO')
}

const chooseImage = () => {
  imageInput.value?.click()
}

const chooseVideo = () => {
  videoInput.value?.click()
}

const openLocationDialog = () => {
  draftLocation.value = location.value ? { ...location.value } : null
  locationDialogOpen.value = true
}

const closeLocationDialog = () => {
  locationDialogOpen.value = false
}

const applyLocation = () => {
  clearMedia()
  location.value = draftLocation.value ? { ...draftLocation.value } : null
  locationDialogOpen.value = false
}

const messageLocationUrl = (latitude: number | null, longitude: number | null) => {
  if (latitude === null || longitude === null) return ''
  return `https://uri.amap.com/marker?position=${longitude},${latitude}&src=nanniang&coordinate=gaode&callnative=1`
}

const openMessageMedia = (message: PrivateChatMessage) => {
  if (!message.mediaUrl || (message.messageType !== 'IMAGE' && message.messageType !== 'VIDEO')) {
    return
  }
  mediaViewer.value = {
    src: message.mediaUrl,
    mediaType: message.messageType,
    alt: message.messageType === 'VIDEO'
      ? t('notifications.chat.message.videoAlt')
      : t('notifications.chat.message.imageAlt')
  }
  mediaViewerOpen.value = true
}

const handleComposerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    void sendMessage()
  }
}

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

// 滚动锁与 Esc 关闭都收敛到共享 composable，跟随弹窗开关挂载/卸载。
useBodyScrollLock(() => locationDialogOpen.value)
useEscapeKey(closeLocationDialog, () => locationDialogOpen.value)

onMounted(() => {
  if (!account) {
    errorMessage.value = t('notifications.chat.userMissing')
    return
  }
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  void loadConversation()
})

onBeforeUnmount(() => {
  if (pendingMedia.value?.uploaded) {
    void discardUploadedAssets(
      $api,
      accessToken.value,
      [pendingMedia.value.uploaded.assetId]
    )
  }
  if (pendingMedia.value) URL.revokeObjectURL(pendingMedia.value.previewUrl)
  if (optimisticMessage.value) {
    if (optimisticMessage.value.mediaUrl) {
      URL.revokeObjectURL(optimisticMessage.value.mediaUrl)
    }
    if (optimisticMessage.value.uploadedAssetId) {
      void discardUploadedAssets(
        $api,
        accessToken.value,
        [optimisticMessage.value.uploadedAssetId]
      )
    }
  }
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) {
    redirectToLogin()
    return
  }
  void loadConversation()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="chat-page">
    <section class="chat-shell">
      <header class="chat-header">
        <NuxtLink
          to="/notifications/chat"
          class="chat-back"
          :aria-label="t('notifications.chat.backToList')"
        >
          <ArrowLeft :size="19" />
        </NuxtLink>

        <NuxtLink
          v-if="peer"
          :to="publicProfilePath(peer.account)"
          target="_blank"
          rel="noopener noreferrer"
          class="chat-peer"
        >
          <img
            class="nn-ring"
            :src="peer.avatarUrl || '/yuban.png'"
            :alt="t('notifications.chat.avatarAlt', { name: peer.userName || peer.account })"
          >
          <span>
            <strong>{{ peer.userName || peer.account }}</strong>
            <small>@{{ peer.account }} · {{ t('notifications.chat.viewSpace') }}</small>
          </span>
        </NuxtLink>
        <span
          v-else-if="loading"
          class="chat-peer chat-peer--skeleton"
          role="status"
          :aria-label="t('notifications.chat.loadingPeer')"
        >
          <span class="nn-skeleton chat-peer-skeleton-avatar" />
          <span class="chat-peer-skeleton-copy">
            <span class="nn-skeleton chat-peer-skeleton-name" />
            <span class="nn-skeleton chat-peer-skeleton-handle" />
          </span>
        </span>
        <span
          v-else
          class="chat-peer chat-peer--placeholder"
        >{{ t('notifications.chat.title') }}</span>
      </header>

      <section
        v-if="verificationNotice"
        class="chat-verification-notice"
        role="alert"
      >
        <ShieldAlert :size="17" />
        <p>{{ verificationNotice }}</p>
        <NuxtLink
          to="/settings/verification"
          class="chat-verification-notice-link"
        >
          {{ t('notifications.chat.startVerification') }}
        </NuxtLink>
      </section>

      <div
        ref="messageList"
        class="chat-messages"
        aria-live="polite"
      >
        <ChatMessageSkeleton
          v-if="loading && !displayMessages.length"
          :count="6"
        />

        <div
          v-else-if="errorMessage && !displayMessages.length"
          class="chat-empty"
          role="alert"
        >
          <p>{{ errorMessage }}</p>
          <button
            type="button"
            @click="loadConversation"
          >
            {{ t('common.reload') }}
          </button>
        </div>

        <div
          v-else-if="!displayMessages.length && !verificationNotice"
          class="chat-empty"
        >
          <MessageCircle :size="28" />
          <p>{{ t('notifications.chat.emptyMessages') }}</p>
        </div>

        <ol
          v-else
          class="chat-message-list"
        >
          <li
            v-for="message in displayMessages"
            :key="message.id"
            class="chat-message"
            :class="{ mine: message.mine }"
          >
            <NuxtLink
              v-if="!message.mine && peer"
              :to="publicProfilePath(peer.account)"
              target="_blank"
              rel="noopener noreferrer"
              class="chat-message-avatar"
              :aria-label="t('notifications.chat.viewUserSpace', { name: peer.userName || peer.account })"
            >
              <img
                class="nn-ring"
                :src="message.senderAvatarUrl || '/yuban.png'"
                :alt="t('notifications.chat.avatarAlt', { name: message.senderName || message.senderAccount })"
              >
            </NuxtLink>
            <div class="chat-message-body">
              <div
                v-if="message.content"
                class="chat-message-bubble"
              >
                {{ message.content }}
              </div>
              <div
                v-if="message.messageType === 'IMAGE' && message.mediaUrl"
                class="chat-message-media"
              >
                <button
                  type="button"
                  class="chat-message-media-trigger"
                  :disabled="Boolean(optimisticFor(message))"
                  :aria-label="optimisticFor(message) ? t('notifications.chat.message.uploadingImage') : t('notifications.chat.message.zoomImage')"
                  @click="openMessageMedia(message)"
                >
                  <img
                    :src="message.mediaUrl"
                    :alt="optimisticFor(message) ? t('notifications.chat.message.uploadingImageAlt') : t('notifications.chat.message.imageAlt')"
                    loading="lazy"
                  >
                  <span
                    v-if="!optimisticFor(message)"
                    class="chat-media-open-hint"
                  >
                    <Maximize2 :size="14" />
                    {{ t('notifications.chat.message.zoom') }}
                  </span>
                </button>
                <span
                  v-if="optimisticFor(message)
                    && optimisticFor(message)?.uploadStatus !== 'FAILED'"
                  class="chat-media-upload-state"
                  role="status"
                >
                  <span class="chat-media-upload-spinner" />
                  <span>
                    {{ optimisticFor(message)?.uploadStatus === 'UPLOADING'
                      ? `${formatNumber(optimisticFor(message)?.progress ?? 0)}%`
                      : t('notifications.chat.message.sending') }}
                  </span>
                </span>
                <button
                  v-if="optimisticFor(message)?.uploadStatus === 'FAILED'"
                  type="button"
                  class="chat-media-upload-failed"
                  @click="dismissOptimisticMessage"
                >
                  {{ t('notifications.chat.message.sendFailed') }}
                </button>
              </div>
              <div
                v-else-if="message.messageType === 'VIDEO' && message.mediaUrl"
                class="chat-message-media"
              >
                <button
                  type="button"
                  class="chat-message-media-trigger"
                  :disabled="Boolean(optimisticFor(message))"
                  :aria-label="optimisticFor(message) ? t('notifications.chat.message.uploadingVideo') : t('notifications.chat.message.zoomVideo')"
                  @click="openMessageMedia(message)"
                >
                  <video
                    :src="message.mediaUrl"
                    muted
                    playsinline
                    preload="metadata"
                  />
                  <span
                    v-if="!optimisticFor(message)"
                    class="chat-media-open-hint"
                  >
                    <Maximize2 :size="14" />
                    {{ t('notifications.chat.message.play') }}
                  </span>
                </button>
                <span
                  v-if="optimisticFor(message)
                    && optimisticFor(message)?.uploadStatus !== 'FAILED'"
                  class="chat-media-upload-state"
                  role="status"
                >
                  <span class="chat-media-upload-spinner" />
                  <span>
                    {{ optimisticFor(message)?.uploadStatus === 'UPLOADING'
                      ? `${formatNumber(optimisticFor(message)?.progress ?? 0)}%`
                      : t('notifications.chat.message.sending') }}
                  </span>
                </span>
                <button
                  v-if="optimisticFor(message)?.uploadStatus === 'FAILED'"
                  type="button"
                  class="chat-media-upload-failed"
                  @click="dismissOptimisticMessage"
                >
                  {{ t('notifications.chat.message.sendFailed') }}
                </button>
              </div>
              <a
                v-else-if="message.messageType === 'LOCATION'"
                :href="messageLocationUrl(message.latitude, message.longitude)"
                target="_blank"
                rel="noopener noreferrer"
                class="chat-message-location"
              >
                <MapPin :size="17" />
                <span>
                  <small>{{ t('notifications.chat.message.locationShared') }}</small>
                  <strong>{{ message.address || t('notifications.chat.message.viewLocation') }}</strong>
                </span>
              </a>
              <time :datetime="message.occurredAt">
                {{ formatTime(message.occurredAt) }}
              </time>
            </div>
          </li>
        </ol>
      </div>

      <p
        v-if="errorMessage && displayMessages.length"
        class="chat-inline-error"
        role="alert"
      >
        {{ errorMessage }}
      </p>

      <form
        class="chat-composer"
        @submit.prevent="sendMessage"
      >
        <div
          v-if="pendingMedia || location"
          class="chat-attachment-preview"
        >
          <div
            v-if="pendingMedia"
            class="chat-media-preview"
          >
            <video
              v-if="pendingMedia.mediaType === 'VIDEO'"
              :src="pendingMedia.previewUrl"
              muted
              playsinline
            />
            <img
              v-else
              :src="pendingMedia.previewUrl"
              :alt="t('notifications.chat.composer.pendingImageAlt')"
            >
            <span
              v-if="pendingMedia.status === 'UPLOADING'"
              class="chat-upload-progress"
            >
              {{ t('notifications.chat.composer.uploadProgress', { progress: formatNumber(pendingMedia.progress) }) }}
            </span>
            <button
              v-if="mediaUploadEnabled"
              type="button"
              :aria-label="t('notifications.chat.composer.removeMedia')"
              :disabled="pendingMedia.status === 'UPLOADING'"
              @click="clearMedia()"
            >
              <X :size="14" />
            </button>
          </div>

          <div
            v-else-if="location"
            class="chat-location-preview"
          >
            <MapPin :size="16" />
            <span>{{ location.address || `${location.province}${location.city}${location.district}` }}</span>
            <button
              v-if="mediaUploadEnabled"
              type="button"
              :aria-label="t('notifications.chat.composer.removeLocation')"
              @click="location = null"
            >
              <X :size="14" />
            </button>
          </div>
        </div>

        <div class="chat-composer-main">
          <div class="chat-compose-tools">
            <button
              type="button"
              :aria-label="t('notifications.chat.composer.sendImage')"
              :title="t('notifications.chat.composer.sendImage')"
              :disabled="uploadingMedia || sending"
              @click="chooseImage"
            >
              <ImagePlus :size="17" />
            </button>
            <button
              type="button"
              :aria-label="t('notifications.chat.composer.sendVideo')"
              :title="t('notifications.chat.composer.sendVideo')"
              :disabled="uploadingMedia || sending"
              @click="chooseVideo"
            >
              <Video :size="17" />
            </button>
            <button
              type="button"
              :aria-label="t('notifications.chat.composer.shareLocation')"
              :title="t('notifications.chat.composer.shareLocation')"
              :disabled="uploadingMedia || sending"
              @click="openLocationDialog"
            >
              <MapPin :size="17" />
            </button>
          </div>
          <textarea
            v-model="content"
            rows="1"
            maxlength="5000"
            :placeholder="t('notifications.chat.composer.placeholder')"
            :aria-label="t('notifications.chat.composer.label')"
            :disabled="sending"
            @keydown="handleComposerKeydown"
          />
          <button
            type="submit"
            class="chat-send"
            :disabled="!canSend"
            :aria-label="t('notifications.chat.composer.sendLabel')"
            :title="t('notifications.chat.composer.send')"
          >
            <Send :size="18" />
            <span>{{ sending ? t('notifications.chat.composer.sending') : t('notifications.chat.composer.send') }}</span>
          </button>
          <input
            ref="imageInput"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            @change="handleImage"
          >
          <input
            ref="videoInput"
            type="file"
            accept="video/mp4,video/webm"
            hidden
            @change="handleVideo"
          >
        </div>
      </form>
    </section>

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
            aria-labelledby="chat-location-title"
          >
            <header>
              <div>
                <h2 id="chat-location-title">
                  <MapPin :size="18" />
                  {{ t('notifications.chat.location.title') }}
                </h2>
                <p>{{ t('notifications.chat.location.description') }}</p>
              </div>
              <button
                type="button"
                :aria-label="t('notifications.chat.location.close')"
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
                  {{ t('notifications.chat.location.loading') }}
                </div>
              </template>
            </ClientOnly>

            <footer>
              <button
                v-if="draftLocation"
                type="button"
                class="location-clear"
                @click="draftLocation = null"
              >
                {{ t('notifications.chat.location.clear') }}
              </button>
              <span />
              <button
                type="button"
                @click="closeLocationDialog"
              >
                {{ t('common.cancel') }}
              </button>
              <button
                type="button"
                class="location-done"
                @click="applyLocation"
              >
                {{ draftLocation ? t('notifications.chat.location.share') : t('notifications.chat.location.noShare') }}
              </button>
            </footer>
          </section>
        </div>
      </Transition>
    </Teleport>

    <MediaLightbox
      v-model:show="mediaViewerOpen"
      :src="mediaViewer?.src"
      :media-type="mediaViewer?.mediaType"
      :alt="mediaViewer?.alt"
    />
  </main>
</template>

<style scoped>
.chat-page {
  height: calc(100dvh - 4rem - var(--nn-announcement-height, 0px));
  min-height: 480px;
  padding: 1.5rem;
  color: var(--nn-text-soft);
}

.chat-shell {
  display: flex;
  width: min(100%, 920px);
  height: 100%;
  flex-direction: column;
  margin: 0 auto;
  overflow: hidden;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 16px;
}

.chat-header {
  display: flex;
  min-height: 66px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.8rem;
  padding: 0.7rem 1rem;
  background: var(--nn-surface);
  border-bottom: 1px solid var(--nn-line);
}

.chat-back {
  display: inline-flex;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  color: var(--nn-text-soft);
  text-decoration: none;
  background: var(--nn-fill);
  border-radius: 10px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.chat-back:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
}

.chat-peer {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.7rem;
  color: inherit;
  text-decoration: none;
}

.chat-peer img {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  object-fit: cover;
  border-radius: 50%;
}

.chat-peer span {
  display: grid;
  min-width: 0;
  gap: 0.15rem;
}

.chat-peer strong,
.chat-peer small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-peer strong {
  color: var(--nn-text);
  font-size: 0.92rem;
}

.chat-peer small {
  color: var(--nn-text-muted);
  font-size: 0.7rem;
}

.chat-peer:hover strong {
  color: var(--nn-sky);
}

.chat-peer--placeholder {
  color: var(--nn-text-muted);
}

.chat-peer-skeleton-avatar {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.chat-peer-skeleton-copy {
  display: grid;
  min-width: 0;
  gap: 0.38rem;
}

.chat-peer-skeleton-name {
  width: 6.2rem;
  height: 0.78rem;
}

.chat-peer-skeleton-handle {
  width: 9.2rem;
  max-width: 42vw;
  height: 0.62rem;
}

.chat-messages {
  min-height: 0;
  flex: 1 1 auto;
  padding: 1rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.chat-verification-notice {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem 0.6rem;
  padding: 0.6rem 0.85rem;
  color: #fecaca;
  background: rgb(127 29 29 / 18%);
  border-bottom: 1px solid rgb(248 113 113 / 26%);
}

.chat-verification-notice > svg {
  flex: 0 0 auto;
  color: var(--nn-danger);
}

.chat-verification-notice p {
  min-width: 0;
  flex: 1 1 auto;
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.chat-verification-notice-link {
  flex: 0 0 auto;
  color: var(--nn-sky);
  font-size: 0.78rem;
  font-weight: 650;
  text-decoration: none;
  border-bottom: 1px solid var(--nn-line-sky);
}

.chat-verification-notice-link:hover {
  color: var(--nn-text);
}

.chat-empty {
  display: grid;
  height: 100%;
  align-content: center;
  justify-items: center;
  gap: 0.6rem;
  color: var(--nn-text-muted);
  text-align: center;
}

.chat-empty p {
  margin: 0;
  font-size: 0.84rem;
}

.chat-empty button {
  padding: 0.35rem 0.7rem;
  color: var(--nn-sky);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  background: rgb(91 206 250 / 14%);
  border: 0;
  border-radius: 8px;
}

.chat-message-list {
  display: grid;
  gap: 0.85rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chat-message {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
}

.chat-message.mine {
  justify-content: flex-end;
}

.chat-message-avatar {
  display: block;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
}

.chat-message-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.chat-message-body {
  display: grid;
  max-width: min(76%, 620px);
  gap: 0.2rem;
}

.chat-message.mine .chat-message-body {
  justify-items: end;
}

.chat-message-bubble {
  padding: 0.7rem 0.85rem;
  color: var(--nn-text-soft);
  font-size: 0.86rem;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 4px 14px 14px;
}

.chat-message.mine .chat-message-bubble {
  color: var(--nn-text);
  background: rgb(91 206 250 / 16%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 14px 4px 14px 14px;
}

.chat-message-media {
  display: block;
  position: relative;
  width: fit-content;
  max-width: min(100%, 320px);
  overflow: hidden;
  border: 1px solid var(--nn-line);
  border-radius: 12px;
}

.chat-message.mine .chat-message-media {
  border-color: var(--nn-line-sky);
}

.chat-message-media img,
.chat-message-media video {
  display: block;
  width: auto;
  max-width: min(100%, 320px);
  height: auto;
  max-height: 320px;
  object-fit: contain;
  border-radius: 12px;
}

.chat-message-media-trigger {
  display: block;
  position: relative;
  width: auto;
  max-width: 100%;
  padding: 0;
  cursor: zoom-in;
  background: transparent;
  border: 0;
}

.chat-message-media-trigger:disabled {
  cursor: default;
}

.chat-message-media-trigger:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: -2px;
}

.chat-media-open-hint {
  display: inline-flex;
  position: absolute;
  right: 0.45rem;
  bottom: 0.45rem;
  align-items: center;
  gap: 0.25rem;
  padding: 0.28rem 0.48rem;
  color: var(--nn-on-media);
  font-size: 0.66rem;
  font-weight: 650;
  background: var(--nn-media);
  border-radius: 999px;
  pointer-events: none;
}

.chat-media-upload-state,
.chat-media-upload-failed {
  display: flex;
  position: absolute;
  inset: 0;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.75rem;
  color: var(--nn-on-media);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 650;
  background: var(--nn-media);
  backdrop-filter: blur(2px);
}

.chat-media-upload-state {
  pointer-events: none;
}

.chat-media-upload-spinner {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  border: 2px solid rgb(255 255 255 / 30%);
  border-top-color: var(--nn-on-media);
  border-radius: 50%;
  animation: chat-spin 0.7s linear infinite;
}

.chat-media-upload-failed {
  cursor: pointer;
  border: 0;
  background: rgb(127 29 29 / 72%);
}

.chat-message-location {
  display: flex;
  width: min(100%, 320px);
  align-items: center;
  gap: 0.55rem;
  padding: 0.7rem 0.8rem;
  color: var(--nn-sky);
  text-decoration: none;
  background: rgb(91 206 250 / 10%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 12px;
}

.chat-message-location span {
  display: grid;
  min-width: 0;
  gap: 0.12rem;
}

.chat-message-location small {
  color: var(--nn-text-muted);
  font-size: 0.64rem;
}

.chat-message-location strong {
  overflow: hidden;
  font-size: 0.78rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-message-body time {
  color: var(--nn-text-muted);
  font-size: 0.65rem;
}

.chat-composer {
  display: flex;
  flex: 0 0 auto;
  align-items: stretch;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.75rem;
  background: var(--nn-surface);
  border-top: 1px solid var(--nn-line);
}

.chat-inline-error {
  padding: 0.55rem 0.75rem;
  margin: 0;
  color: #fecaca;
  font-size: 0.74rem;
  background: rgb(127 29 29 / 15%);
  border-top: 1px solid rgb(248 113 113 / 18%);
}

.chat-composer-main {
  display: flex;
  align-items: flex-end;
  gap: 0.55rem;
}

.chat-compose-tools {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.3rem;
}

.chat-compose-tools button {
  display: inline-flex;
  width: 36px;
  height: 44px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-muted);
  cursor: pointer;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.chat-compose-tools button:hover:not(:disabled) {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border-color: var(--nn-line-sky);
}

.chat-compose-tools button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}

.chat-attachment-preview {
  display: flex;
  animation: chat-message-in 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.chat-media-preview {
  display: block;
  position: relative;
  width: 112px;
  height: 84px;
  overflow: hidden;
  background: var(--nn-panel);
  border: 1px solid var(--nn-line);
  border-radius: 11px;
}

.chat-media-preview img,
.chat-media-preview video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.chat-media-preview > button,
.chat-location-preview > button {
  display: inline-flex;
  position: absolute;
  top: 0.3rem;
  right: 0.3rem;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-on-media);
  cursor: pointer;
  background: var(--nn-media);
  border: 0;
  border-radius: 50%;
}

.chat-upload-progress {
  display: grid;
  position: absolute;
  inset: 0;
  color: var(--nn-on-media);
  font-size: 0.68rem;
  background: var(--nn-media);
  place-items: center;
}

.chat-location-preview {
  display: flex;
  position: relative;
  width: min(100%, 340px);
  min-height: 44px;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 2.4rem 0.55rem 0.7rem;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 11px;
}

.chat-location-preview span {
  overflow: hidden;
  font-size: 0.74rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chat-location-preview > button {
  top: 50%;
  transform: translateY(-50%);
}

.chat-composer textarea {
  width: 100%;
  min-height: 44px;
  max-height: 140px;
  flex: 1 1 auto;
  padding: 0.7rem 0.8rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.86rem;
  line-height: 1.55;
  resize: vertical;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.chat-composer textarea:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.chat-send {
  display: inline-flex;
  min-width: 82px;
  height: 44px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.85rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.chat-send:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.location-dialog-overlay {
  display: grid;
  position: fixed;
  inset: 0;
  z-index: 2100;
  padding: 1rem;
  overflow-y: auto;
  background: var(--nn-overlay);
  backdrop-filter: blur(6px);
  place-items: center;
}

.location-dialog-panel {
  width: min(100%, 1040px);
  max-height: 94dvh;
  padding: 1rem;
  overflow-y: auto;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 18px;
  box-shadow: var(--nn-shadow);
}

.location-dialog-panel > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 0 0.2rem 0.8rem;
}

.location-dialog-panel h2 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
}

.location-dialog-panel header p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.location-dialog-panel > header > button {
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

.location-dialog-panel > footer {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding-top: 0.85rem;
}

.location-dialog-panel > footer span {
  flex: 1 1 auto;
}

.location-dialog-panel > footer button {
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

.location-dialog-panel > footer .location-clear {
  color: #fca5a5;
  background: rgb(239 68 68 / 10%);
}

.location-dialog-panel > footer .location-done {
  color: var(--nn-ink);
  background: var(--nn-brand);
}

.map-fallback {
  display: grid;
  min-height: 320px;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  background: var(--nn-panel);
  border: 1px dashed var(--nn-line);
  border-radius: 12px;
  place-items: center;
}

.location-dialog-enter-active,
.location-dialog-leave-active {
  transition: opacity 0.18s ease;
}

.location-dialog-enter-active .location-dialog-panel,
.location-dialog-leave-active .location-dialog-panel {
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}

.location-dialog-enter-from,
.location-dialog-leave-to {
  opacity: 0;
}

.location-dialog-enter-from .location-dialog-panel,
.location-dialog-leave-to .location-dialog-panel {
  transform: translateY(4px);
}

@keyframes chat-message-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

@media (max-width: 900px) {
  .chat-page {
    height: calc(100dvh - var(--nn-chrome-top) - 56px - env(safe-area-inset-bottom) - var(--nn-announcement-height, 0px));
    min-height: 420px;
    padding: 0;
  }

  .chat-shell {
    border-right: 0;
    border-left: 0;
    border-radius: 0;
  }
}

@media (max-width: 480px) {
  .chat-header {
    min-height: 60px;
    padding: 0.6rem 0.75rem;
  }

  .chat-messages {
    padding: 0.75rem;
  }

  .chat-message-body {
    max-width: 82%;
  }

  .chat-composer {
    padding: 0.6rem;
  }

  .chat-send {
    min-width: 44px;
    width: 44px;
    padding: 0;
  }

  .chat-send span {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .chat-message,
  .chat-attachment-preview,
  .chat-media-upload-spinner {
    animation: none;
  }

  .chat-back,
  .chat-compose-tools button,
  .chat-composer textarea,
  .location-dialog-enter-active,
  .location-dialog-leave-active,
  .location-dialog-enter-active .location-dialog-panel,
  .location-dialog-leave-active .location-dialog-panel {
    transition: none;
  }
}
</style>
