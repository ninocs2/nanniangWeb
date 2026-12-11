<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  CalendarHeart,
  Compass,
  ImagePlus,
  MessageCircle,
  Plus,
  ShoppingBag,
  Trash2,
  X
} from 'lucide-vue-next'
import {
  createInterestCircleMeetup,
  createInterestCirclePost,
  discardInterestCircleImageAssets,
  uploadInterestCircleImage,
  type InterestCircleContentType,
  type InterestCirclePost
} from '@/api/interestCircles'
import { alertService } from '@/utils/alertService'

const props = defineProps<{
  show: boolean
  slug: string
  type: InterestCircleContentType
  accentColor: string
}>()

const emit = defineEmits<{
  close: []
  submitted: [post: InterestCirclePost]
}>()

const { $api } = useNuxtApp()
const { accessToken } = useAuthSession()
const { t } = useI18n()
const { formatNumber } = useLocaleIntl()
const title = ref('')
const content = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const attachments = ref<Array<{
  assetId: number
  url: string
  previewUrl: string
  name: string
}>>([])
const startAt = ref('')
const location = ref('')
const capacity = ref(12)
const submitting = ref(false)
const uploadingCount = ref(0)

const isMeetup = computed(() => props.type === 'MEETUP')
const maxContentLength = computed(() => props.type === 'TALK' ? 500 : 5000)
const meta = computed(() => {
  switch (props.type) {
    case 'DISCOVERY':
      return {
        titleKey: 'circles.composer.titles.discovery',
        descriptionKey: 'circles.composer.descriptions.discovery',
        icon: Compass
      }
    case 'RECOMMENDATION':
      return {
        titleKey: 'circles.composer.titles.recommendation',
        descriptionKey: 'circles.composer.descriptions.recommendation',
        icon: ShoppingBag
      }
    case 'MEETUP':
      return {
        titleKey: 'circles.composer.titles.meetup',
        descriptionKey: 'circles.composer.descriptions.meetup',
        icon: CalendarHeart
      }
    default:
      return {
        titleKey: 'circles.composer.titles.talk',
        descriptionKey: 'circles.composer.descriptions.talk',
        icon: MessageCircle
      }
  }
})

const reset = () => {
  if (import.meta.client) {
    attachments.value.forEach(item => URL.revokeObjectURL(item.previewUrl))
  }
  title.value = ''
  content.value = ''
  attachments.value = []
  startAt.value = ''
  location.value = ''
  capacity.value = 12
  submitting.value = false
  uploadingCount.value = 0
}

// 滚动锁交给共享 composable：与帖子详情等弹窗叠加时不会互相清空锁。
const bodyScroll = useBodyScrollLock()

watch(() => props.show, (visible) => {
  if (!visible) return
  reset()
  bodyScroll.lock()
})

const discardAssets = async (assetIds: number[]) => {
  if (!accessToken.value || !assetIds.length) return
  try {
    await discardInterestCircleImageAssets($api, accessToken.value, assetIds)
  } catch {
    // 暂存资产也会由后端过期清理任务处理。
  }
}

const close = async () => {
  if (submitting.value || uploadingCount.value > 0) return
  const assetIds = attachments.value.map(item => item.assetId)
  reset()
  await discardAssets(assetIds)
  bodyScroll.unlock()
  emit('close')
}

const openFilePicker = () => {
  if (uploadingCount.value > 0 || attachments.value.length >= 9) return
  fileInput.value?.click()
}

const uploadFiles = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  if (!files.length || !accessToken.value) return
  const remaining = 9 - attachments.value.length
  if (remaining <= 0) {
    alertService.warning(t('circles.composer.warnMaxImages'))
    return
  }
  if (files.length > remaining) {
    alertService.warning(
      t('circles.composer.warnRemainingImages', { count: formatNumber(remaining) })
    )
  }

  for (const file of files.slice(0, remaining)) {
    if (!file.type.startsWith('image/')) {
      alertService.warning(t('circles.composer.warnNotImage', { name: file.name }))
      continue
    }
    if (file.size > 10 * 1024 * 1024) {
      alertService.warning(t('circles.composer.warnTooLarge', { name: file.name }))
      continue
    }
    uploadingCount.value++
    try {
      const response = await uploadInterestCircleImage(
        $api,
        accessToken.value,
        file
      )
      if (!response.data) throw new Error(t('circles.composer.warnUploadFailed'))
      attachments.value.push({
        assetId: response.data.assetId,
        url: response.data.url,
        previewUrl: URL.createObjectURL(file),
        name: file.name
      })
    } catch {
      // 全局请求层负责显示服务端错误。
    } finally {
      uploadingCount.value--
    }
  }
}

const removeAttachment = async (index: number) => {
  const [removed] = attachments.value.splice(index, 1)
  if (!removed) return
  URL.revokeObjectURL(removed.previewUrl)
  await discardAssets([removed.assetId])
}

const submit = async () => {
  if (submitting.value || uploadingCount.value > 0) return
  if (!accessToken.value) {
    alertService.warning(t('circles.composer.warnLoginRequired'))
    return
  }
  const body = content.value.trim()
  if (!body) {
    alertService.warning(
      isMeetup.value
        ? t('circles.composer.warnDescriptionRequired')
        : t('circles.composer.warnContentRequired')
    )
    return
  }
  if (body.length > maxContentLength.value) {
    alertService.warning(
      t('circles.composer.warnContentTooLong', { count: formatNumber(maxContentLength.value) })
    )
    return
  }
  if (attachments.value.length > 9) {
    alertService.warning(t('circles.composer.warnMaxAttachments'))
    return
  }

  submitting.value = true
  try {
    let post: InterestCirclePost
    if (isMeetup.value) {
      const start = new Date(startAt.value)
      if (!title.value.trim() || !location.value.trim()) {
        alertService.warning(t('circles.composer.warnMeetupMetaRequired'))
        return
      }
      if (!Number.isFinite(start.getTime()) || start.getTime() <= Date.now()) {
        alertService.warning(t('circles.composer.warnStartAtInvalid'))
        return
      }
      if (!Number.isInteger(capacity.value) || capacity.value < 1 || capacity.value > 1000) {
        alertService.warning(t('circles.composer.warnCapacityRange'))
        return
      }
      post = await createInterestCircleMeetup(
        $api,
        props.slug,
        accessToken.value,
        {
          title: title.value.trim(),
          description: body,
          startAt: start.toISOString(),
          location: location.value.trim(),
          capacity: capacity.value,
          mediaAssetIds: attachments.value.map(item => item.assetId)
        }
      )
    } else {
      post = await createInterestCirclePost(
        $api,
        props.slug,
        accessToken.value,
        {
          contentType: props.type === 'MEETUP' ? 'TALK' : props.type,
          title: title.value.trim() || null,
          content: body,
          mediaAssetIds: attachments.value.map(item => item.assetId)
        }
      )
    }
    alertService.success(
      isMeetup.value
        ? t('circles.composer.successMeetup')
        : t('circles.composer.success')
    )
    attachments.value.forEach(item => URL.revokeObjectURL(item.previewUrl))
    attachments.value = []
    bodyScroll.unlock()
    emit('submitted', post)
  } catch {
    // 全局请求层负责显示服务端错误。
  } finally {
    submitting.value = false
  }
}

onBeforeUnmount(() => {
  if (!import.meta.client) return
  bodyScroll.unlock()
  const assetIds = attachments.value.map(item => item.assetId)
  attachments.value.forEach(item => URL.revokeObjectURL(item.previewUrl))
  if (!submitting.value) void discardAssets(assetIds)
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <Teleport to="body">
    <Transition name="composer-fade">
      <div
        v-if="show"
        class="composer-backdrop"
        role="presentation"
        @click.self="close"
      >
        <section
          class="composer-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="circle-composer-title"
          :style="{ '--circle-accent': accentColor }"
        >
          <header class="composer-head">
            <span
              class="composer-icon"
              aria-hidden="true"
            >
              <component
                :is="meta.icon"
                :size="20"
              />
            </span>
            <div>
              <h2 id="circle-composer-title">
                {{ t(meta.titleKey) }}
              </h2>
              <p>{{ t(meta.descriptionKey) }}</p>
            </div>
            <button
              type="button"
              class="composer-close"
              :aria-label="t('circles.composer.close')"
              @click="close"
            >
              <X :size="18" />
            </button>
          </header>

          <form
            class="composer-form"
            @submit.prevent="submit"
          >
            <label>
              <span>{{
                isMeetup
                  ? t('circles.composer.titleMeetup')
                  : t('circles.composer.titleOptional')
              }}</span>
              <input
                v-model="title"
                maxlength="120"
                autocomplete="off"
                :placeholder="isMeetup
                  ? t('circles.composer.titleMeetupPlaceholder')
                  : t('circles.composer.titlePlaceholder')"
              >
            </label>

            <label>
              <span>{{
                isMeetup
                  ? t('circles.composer.bodyMeetup')
                  : t('circles.composer.body')
              }}</span>
              <textarea
                v-model="content"
                :maxlength="maxContentLength"
                rows="6"
                :placeholder="isMeetup
                  ? t('circles.composer.bodyMeetupPlaceholder')
                  : t('circles.composer.bodyPlaceholder')"
              />
              <small>{{ formatNumber(content.length) }} / {{ formatNumber(maxContentLength) }}</small>
            </label>

            <div
              v-if="isMeetup"
              class="composer-grid"
            >
              <label>
                <span>{{ t('circles.composer.startAt') }}</span>
                <input
                  v-model="startAt"
                  type="datetime-local"
                  required
                >
              </label>
              <label>
                <span>{{ t('circles.composer.capacity') }}</span>
                <input
                  v-model.number="capacity"
                  type="number"
                  min="1"
                  max="1000"
                  required
                >
              </label>
            </div>

            <label v-if="isMeetup">
              <span>{{ t('circles.composer.location') }}</span>
              <input
                v-model="location"
                maxlength="255"
                autocomplete="off"
                :placeholder="t('circles.composer.locationPlaceholder')"
                required
              >
            </label>

            <section
              class="composer-media"
              aria-labelledby="composer-media-title"
            >
              <header>
                <div>
                  <span id="composer-media-title">{{ t('circles.composer.mediaTitle') }}</span>
                  <small>{{
                    t('circles.composer.mediaHint', { count: formatNumber(attachments.length) })
                  }}</small>
                </div>
                <button
                  type="button"
                  :disabled="uploadingCount > 0 || attachments.length >= 9"
                  @click="openFilePicker"
                >
                  <Plus :size="15" />
                  {{
                    uploadingCount > 0
                      ? t('circles.composer.uploading', { count: formatNumber(uploadingCount) })
                      : t('circles.composer.chooseImages')
                  }}
                </button>
                <input
                  ref="fileInput"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  hidden
                  @change="uploadFiles"
                >
              </header>

              <div
                v-if="attachments.length"
                class="composer-previews"
              >
                <figure
                  v-for="(image, index) in attachments"
                  :key="image.assetId"
                >
                  <img
                    :src="image.previewUrl"
                    :alt="image.name"
                  >
                  <button
                    type="button"
                    :aria-label="t('circles.composer.removeImage', { name: image.name })"
                    @click="removeAttachment(index)"
                  >
                    <Trash2 :size="13" />
                  </button>
                </figure>
              </div>

              <button
                v-else
                type="button"
                class="composer-upload-empty"
                :disabled="uploadingCount > 0"
                @click="openFilePicker"
              >
                <ImagePlus :size="22" />
                {{ t('circles.composer.chooseImagesEmpty') }}
              </button>
            </section>

            <footer class="composer-actions">
              <button
                type="button"
                class="composer-cancel"
                :disabled="submitting"
                @click="close"
              >
                {{ t('circles.composer.cancel') }}
              </button>
              <button
                type="submit"
                class="composer-submit"
                :disabled="submitting"
              >
                {{
                  submitting
                    ? t('circles.composer.submitting')
                    : isMeetup
                      ? t('circles.composer.submitMeetup')
                      : t('circles.composer.submit')
                }}
              </button>
            </footer>
          </form>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.composer-backdrop {
  display: grid;
  position: fixed;
  z-index: 100;
  padding: 1rem;
  background: rgb(4 4 5 / 72%);
  place-items: center;
  inset: 0;
  backdrop-filter: blur(12px);
}

.composer-dialog {
  width: min(100%, 680px);
  max-height: min(88vh, 860px);
  overflow: auto;
  color: var(--nn-room-text);
  background:
    radial-gradient(
      circle at 100% 0%,
      color-mix(in srgb, var(--circle-accent) 14%, transparent),
      transparent 20rem
    ),
    var(--nn-room-panel-strong);
  border: 1px solid var(--nn-room-line-strong);
  border-radius: 22px;
  box-shadow: 0 34px 90px rgb(0 0 0 / 52%);
}

.composer-head {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) 36px;
  gap: 0.8rem;
  align-items: start;
  padding: 1.2rem 1.2rem 1rem;
  border-bottom: 1px solid var(--nn-room-line);
}

.composer-icon {
  display: grid;
  width: 40px;
  height: 40px;
  color: var(--circle-accent);
  background: color-mix(in srgb, var(--circle-accent) 12%, transparent);
  border-radius: 12px;
  place-items: center;
}

.composer-head h2,
.composer-head p {
  margin: 0;
}

.composer-head h2 {
  font-size: 1.08rem;
  font-weight: 650;
}

.composer-head p {
  margin-top: 0.25rem;
  color: var(--nn-room-text-dim);
  font-size: 0.74rem;
  line-height: 1.55;
}

.composer-close {
  display: grid;
  width: 36px;
  height: 36px;
  color: var(--nn-room-text-dim);
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 50%;
  place-items: center;
}

.composer-form {
  display: grid;
  gap: 1rem;
  padding: 1.2rem;
}

.composer-form label {
  display: grid;
  position: relative;
  gap: 0.42rem;
}

.composer-form label > span {
  color: var(--nn-room-text-soft);
  font-size: 0.72rem;
  font-weight: 620;
}

.composer-form input,
.composer-form textarea {
  width: 100%;
  padding: 0.75rem 0.85rem;
  color: var(--nn-room-text);
  font: inherit;
  font-size: 0.84rem;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line);
  border-radius: 11px;
  outline: none;
  resize: vertical;
}

.composer-form input:focus,
.composer-form textarea:focus {
  border-color: color-mix(in srgb, var(--circle-accent) 55%, var(--nn-room-line));
}

.composer-form small {
  justify-self: end;
  color: var(--nn-room-text-dim);
  font-size: 0.62rem;
}

.composer-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 130px;
  gap: 0.75rem;
}

.composer-media {
  display: grid;
  gap: 0.7rem;
}

.composer-media > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.composer-media > header > div {
  display: grid;
  gap: 0.15rem;
}

.composer-media > header span {
  color: var(--nn-room-text-soft);
  font-size: 0.72rem;
  font-weight: 620;
}

.composer-media > header small {
  justify-self: start;
}

.composer-media > header button {
  display: inline-flex;
  min-height: 32px;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.7rem;
  color: var(--nn-room-text-soft);
  font: inherit;
  font-size: 0.68rem;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--nn-room-line);
  border-radius: 999px;
}

.composer-media > header button:disabled {
  cursor: wait;
  opacity: 0.5;
}

.composer-previews {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.composer-previews figure {
  position: relative;
  margin: 0;
  overflow: hidden;
  background: var(--nn-room-field);
  border: 1px solid var(--nn-room-line);
  border-radius: 12px;
  aspect-ratio: 1;
}

.composer-previews img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.composer-previews figure button {
  display: grid;
  position: absolute;
  top: 0.35rem;
  right: 0.35rem;
  width: 28px;
  height: 28px;
  color: #fff;
  cursor: pointer;
  background: rgb(8 8 9 / 72%);
  border: 1px solid rgb(255 255 255 / 18%);
  border-radius: 50%;
  place-items: center;
}

.composer-upload-empty {
  display: grid;
  min-height: 112px;
  align-content: center;
  justify-items: center;
  gap: 0.4rem;
  color: var(--nn-room-text-dim);
  font: inherit;
  font-size: 0.7rem;
  cursor: pointer;
  background: color-mix(in srgb, var(--nn-room-text) 3%, transparent);
  border: 1px dashed var(--nn-room-line-strong);
  border-radius: 12px;
}

.composer-upload-empty:disabled {
  cursor: wait;
  opacity: 0.5;
}

.composer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  padding-top: 0.2rem;
}

.composer-actions button {
  min-height: 38px;
  padding: 0 1rem;
  color: var(--nn-room-text);
  font: inherit;
  font-size: 0.76rem;
  cursor: pointer;
  border-radius: 999px;
}

.composer-cancel {
  background: transparent;
  border: 1px solid var(--nn-room-line);
}

.composer-submit {
  color: var(--nn-room-active-text) !important;
  font-weight: 650 !important;
  background: var(--nn-room-active);
  border: 0;
}

.composer-actions button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.composer-fade-enter-active,
.composer-fade-leave-active {
  transition: opacity 0.2s ease;
}

.composer-fade-enter-from,
.composer-fade-leave-to {
  opacity: 0;
}

@media (max-width: 600px) {
  .composer-backdrop {
    align-items: end;
    padding: 0;
  }

  .composer-dialog {
    width: 100%;
    max-height: 92dvh;
    border-radius: 22px 22px 0 0;
  }

  .composer-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .composer-fade-enter-active,
  .composer-fade-leave-active {
    transition: none;
  }
}
</style>
