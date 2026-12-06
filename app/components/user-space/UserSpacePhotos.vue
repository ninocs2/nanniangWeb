<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Image, ImagePlus, Trash2 } from 'lucide-vue-next'
import {
  deleteUserPhoto,
  fetchPublicUserPhotos,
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

onMounted(loadPhotos)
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
      class="photo-grid"
    >
      <figure
        v-for="(photo, index) in photos"
        :key="photo.id"
        class="photo-card"
      >
        <button
          type="button"
          class="photo-open"
          :aria-label="`查看第 ${index + 1} 张照片`"
          @click="openPhoto(photo)"
        >
          <img
            :src="photo.url"
            :alt="`${account} 的照片 ${index + 1}`"
            loading="lazy"
          >
        </button>
        <button
          v-if="isOwner"
          type="button"
          class="photo-delete"
          title="删除照片"
          aria-label="删除照片"
          @click="deleteTarget = photo"
        >
          <Trash2 :size="16" />
        </button>
      </figure>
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
  columns: 4 220px;
  column-gap: 4px;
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

.photo-open,
.photo-card img {
  display: block;
  width: 100%;
  height: 100%;
}

.photo-open {
  padding: 0;
  cursor: zoom-in;
  background: transparent;
  border: 0;
}

.photo-card img {
  transition: transform 0.22s ease;
}

.photo-card:hover img {
  transform: scale(1.025);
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
  .photo-upload-progress span {
    transition: none;
  }
}
</style>
