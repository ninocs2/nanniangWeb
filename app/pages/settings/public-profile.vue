<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, provide, reactive, ref, watch } from 'vue'
import { Camera, Mail, Save, UserRound } from 'lucide-vue-next'
import {
  updateCurrentUserProfile,
  uploadCurrentUserAvatar,
  uploadCurrentUserBanner,
  type UpdateProfileRequest,
  type UploadedProfileImage
} from '@/api/users'
import { discardUploadedAssets } from '@/api/dynamics'
import { isAuthSuccess } from '@/api/auth'
import { alertService } from '@/utils/alertService'
import { useMobileAutoGrowTextarea } from '@/composables/ui/useMobileAutoGrowTextarea'
import AvatarCropDialog from '@/components/settings/AvatarCropDialog.vue'
import SettingsNav from '@/components/settings/SettingsNav.vue'
import { settingsProfilePreviewKey } from '@/components/settings/profile-preview'

definePageMeta({
  titleKey: 'settings.profile.pageTitle',
  middleware: 'require-auth'
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken, setSession } = useAuthSession()
const userInfo = computed(() => session.value?.user ?? null)
const saving = ref(false)
const avatarUploading = ref(false)
const bannerUploading = ref(false)
const avatarInput = ref<HTMLInputElement | null>(null)
const bannerInput = ref<HTMLInputElement | null>(null)
const cropSrc = ref('')
const bioTextarea = ref<HTMLTextAreaElement | null>(null)
const imageBusy = computed(() => avatarUploading.value || bannerUploading.value)
let preserveFormOnNextUserSync = false

const form = reactive<Omit<UpdateProfileRequest, 'avatarAssetId' | 'bannerAssetId'>>({
  userName: '',
  avatarUrl: '',
  defaultUserBannerUrl: '',
  bio: '',
  birthday: null,
  sexualOrientation: ''
})

useMobileAutoGrowTextarea(bioTextarea, () => form.bio)

provide(settingsProfilePreviewKey, computed(() => ({
  userName: form.userName,
  account: userInfo.value?.account ?? '',
  email: userInfo.value?.email ?? '',
  avatarUrl: form.avatarUrl,
  bannerUrl: form.defaultUserBannerUrl,
  bio: form.bio,
  birthday: form.birthday ?? '',
  sexualOrientation: form.sexualOrientation
})))

const fillForm = () => {
  const user = userInfo.value
  if (!user) return
  form.userName = user.userName ?? ''
  form.avatarUrl = user.avatarUrl ?? ''
  form.defaultUserBannerUrl = user.defaultUserBannerUrl ?? ''
  form.bio = user.bio ?? ''
  form.birthday = user.birthday ?? null
  form.sexualOrientation = user.sexualOrientation ?? ''
}

watch(userInfo, (user) => {
  if (!user) return
  if (preserveFormOnNextUserSync) {
    preserveFormOnNextUserSync = false
    return
  }
  fillForm()
}, { immediate: true })

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
}, { immediate: true })

const profilePayload = (
  overrides: Partial<UpdateProfileRequest> = {}
): UpdateProfileRequest => {
  const user = userInfo.value
  return {
    userName: user?.userName ?? '',
    avatarUrl: user?.avatarUrl ?? '',
    defaultUserBannerUrl: user?.defaultUserBannerUrl ?? '',
    bio: user?.bio ?? '',
    birthday: user?.birthday ?? null,
    sexualOrientation: user?.sexualOrientation ?? '',
    avatarAssetId: null,
    bannerAssetId: null,
    ...overrides
  }
}

const discardAsset = async (assetId: number | null) => {
  if (!assetId || !accessToken.value) return
  try {
    await discardUploadedAssets($api, accessToken.value, [assetId])
  } catch {
    // 后端定时任务会回收未能立即删除的暂存图片。
  }
}

const commitUploadedAsset = async (
  asset: UploadedProfileImage,
  type: 'avatar' | 'banner'
) => {
  if (!userInfo.value || !session.value || !accessToken.value) {
    throw new Error(t('settings.profile.errors.sessionExpired'))
  }

  const response = await updateCurrentUserProfile($api, accessToken.value, profilePayload({
    avatarUrl: type === 'avatar' ? asset.url : userInfo.value.avatarUrl ?? '',
    defaultUserBannerUrl: type === 'banner'
      ? asset.url
      : userInfo.value.defaultUserBannerUrl ?? '',
    avatarAssetId: type === 'avatar' ? asset.assetId : null,
    bannerAssetId: type === 'banner' ? asset.assetId : null
  }))
  if (!isAuthSuccess(response) || !response.data) {
    throw new Error(response.message || response.msg || t('settings.profile.errors.imageSave'))
  }

  preserveFormOnNextUserSync = true
  setSession({
    ...session.value,
    user: response.data
  })
  form.avatarUrl = response.data.avatarUrl ?? ''
  form.defaultUserBannerUrl = response.data.defaultUserBannerUrl ?? ''
}

const validateImage = (file: File) => {
  if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
    alertService.warning(t('settings.profile.toast.imageType'))
    return false
  }
  if (file.size > 20 * 1024 * 1024) {
    alertService.warning(t('settings.profile.toast.imageSize'))
    return false
  }
  return true
}

const handleUploadedAsset = async (
  file: File,
  type: 'avatar' | 'banner'
) => {
  if (!accessToken.value) return
  if (!validateImage(file) || imageBusy.value) return
  const uploading = type === 'avatar' ? avatarUploading : bannerUploading
  let uploadedAsset: UploadedProfileImage | null = null
  uploading.value = true
  try {
    const response = type === 'avatar'
      ? await uploadCurrentUserAvatar($api, accessToken.value, file)
      : await uploadCurrentUserBanner($api, accessToken.value, file)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.profile.errors.imageUpload'))
    }
    uploadedAsset = response.data
    await commitUploadedAsset(uploadedAsset, type)
    alertService.success(type === 'avatar'
      ? t('settings.profile.toast.avatarSaved')
      : t('settings.profile.toast.bannerSaved'))
  } catch {
    if (uploadedAsset) await discardAsset(uploadedAsset.assetId)
    alertService.error(t('settings.profile.toast.imageFailed'))
  } finally {
    uploading.value = false
  }
}

const revokeCropSrc = () => {
  if (!cropSrc.value) return
  URL.revokeObjectURL(cropSrc.value)
  cropSrc.value = ''
}

const selectAvatarFile = (file: File | undefined) => {
  if (!file || !validateImage(file)) return
  revokeCropSrc()
  cropSrc.value = URL.createObjectURL(file)
}

const handleAvatarFile = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  selectAvatarFile(file)
}

const confirmAvatarCrop = async (file: File) => {
  revokeCropSrc()
  await handleUploadedAsset(file, 'avatar')
}

const uploadBannerFile = async (file: File | undefined) => {
  if (file) await handleUploadedAsset(file, 'banner')
}

const handleBannerFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  await uploadBannerFile(file)
}

const chooseAvatar = () => {
  avatarInput.value?.click()
}

const chooseBanner = () => {
  bannerInput.value?.click()
}

if (import.meta.client) {
  onBeforeUnmount(() => {
    revokeCropSrc()
  })
}

const handleSubmit = async () => {
  if (saving.value || imageBusy.value || !session.value) {
    return
  }
  const userName = form.userName.trim()
  if (!userName) {
    alertService.warning(t('settings.profile.toast.nicknameRequired'))
    return
  }
  if (userName.length > 64) {
    alertService.warning(t('settings.profile.toast.nicknameTooLong'))
    return
  }
  if (form.bio.trim().length > 500) {
    alertService.warning(t('settings.profile.toast.bioTooLong'))
    return
  }

  saving.value = true
  try {
    const response = await updateCurrentUserProfile($api, accessToken.value, profilePayload({
      userName,
      avatarUrl: form.avatarUrl.trim(),
      defaultUserBannerUrl: form.defaultUserBannerUrl.trim(),
      bio: form.bio.trim(),
      birthday: form.birthday || null,
      sexualOrientation: form.sexualOrientation.trim()
    }))
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.profile.errors.profileSave'))
    }
    setSession({
      ...session.value,
      user: response.data
    })
    fillForm()
    alertService.success(t('settings.profile.toast.saved'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    saving.value = false
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-shell">
    <div class="settings-shell-layout">
      <SettingsNav />
      <section class="settings-card settings-shell-content">
        <ClientOnly>
          <AvatarCropDialog
            v-if="cropSrc"
            :src="cropSrc"
            @confirm="confirmAvatarCrop"
            @cancel="revokeCropSrc"
          />
        </ClientOnly>

        <header class="settings-header">
          <p>Profile</p>
          <h1>{{ t('settings.profile.title') }}</h1>
          <span>{{ t('settings.profile.lead') }}</span>
        </header>

        <div class="account-layout">
          <form
            class="settings-form"
            @submit.prevent="handleSubmit"
          >
            <div class="form-heading">
              <h2>{{ t('settings.profile.formTitle') }}</h2>
              <p>{{ t('settings.profile.formLead') }}</p>
            </div>

            <section class="avatar-section">
              <div class="avatar-copy">
                <div class="media-setting-row">
                  <div class="media-setting-copy">
                    <h3><Camera :size="17" />{{ t('settings.profile.avatarTitle') }}</h3>
                    <p>{{ t('settings.profile.avatarLead') }}</p>
                  </div>
                  <input
                    ref="avatarInput"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    hidden
                    @change="handleAvatarFile"
                  >
                  <button
                    type="button"
                    class="profile-upload-btn"
                    :disabled="imageBusy || saving"
                    @click="chooseAvatar"
                  >
                    {{ avatarUploading ? t('common.saving') : t('settings.profile.avatarChange') }}
                  </button>
                </div>
                <div class="media-setting-row banner-heading">
                  <div class="media-setting-copy">
                    <h3>
                      <Camera :size="17" />
                      {{ t('settings.profile.bannerTitle') }}
                    </h3>
                    <p>{{ t('settings.profile.bannerLead') }}</p>
                  </div>
                  <input
                    ref="bannerInput"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    hidden
                    @change="handleBannerFile"
                  >
                  <button
                    type="button"
                    class="profile-upload-btn"
                    :disabled="imageBusy || saving"
                    @click="chooseBanner"
                  >
                    {{ bannerUploading ? t('common.saving') : t('settings.profile.bannerChange') }}
                  </button>
                </div>
              </div>
            </section>

            <label
              for="settings-name"
              class="form-field"
            >
              <span class="field-label"><UserRound :size="15" />{{ t('settings.profile.nickname') }}</span>
              <input
                id="settings-name"
                v-model="form.userName"
                type="text"
                class="text-input"
                maxlength="64"
                autocomplete="nickname"
                :disabled="saving"
              >
            </label>

            <label
              for="settings-birthday"
              class="form-field"
            >
              <span class="field-label">{{ t('settings.profile.birthday') }}</span>
              <input
                id="settings-birthday"
                v-model="form.birthday"
                type="date"
                class="text-input"
                :disabled="saving"
              >
            </label>

            <label
              for="settings-orientation"
              class="form-field"
            >
              <span class="field-label">{{ t('settings.profile.orientation') }}</span>
              <input
                id="settings-orientation"
                v-model="form.sexualOrientation"
                type="text"
                class="text-input"
                maxlength="32"
                :placeholder="t('settings.profile.orientationPlaceholder')"
                :disabled="saving"
              >
            </label>

            <label
              for="settings-bio"
              class="form-field"
            >
              <span class="field-label">{{ t('settings.profile.bio') }}</span>
              <textarea
                id="settings-bio"
                ref="bioTextarea"
                v-model="form.bio"
                class="text-input bio-input"
                maxlength="500"
                rows="5"
                :placeholder="t('settings.profile.bioPlaceholder')"
                :disabled="saving"
              />
              <small>{{ t('settings.profile.bioCounter', { count: form.bio.length }) }}</small>
            </label>

            <div class="form-actions">
              <p><Mail :size="15" />{{ t('settings.profile.accountLocked') }}</p>
              <button
                type="submit"
                class="save-btn"
                :disabled="saving || imageBusy"
              >
                <Save :size="17" />
                {{ saving ? t('common.saving') : t('settings.profile.submit') }}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.settings-card {
  width: 100%;
  margin: 0;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.settings-card {
  min-width: 0;
}

.settings-header {
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--nn-line);
}

.settings-header p {
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.settings-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 3vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.settings-header span {
  display: block;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.94rem;
  line-height: 1.65;
}

.account-layout {
  margin-top: 1.25rem;
}

.settings-form {
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.form-heading h2 {
  margin: 0;
  font-size: 1.05rem;
}

.form-heading p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.avatar-section {
  padding: 1rem;
  background: var(--nn-well);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-sm);
}

.media-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.media-setting-copy {
  min-width: 0;
}

.profile-upload-btn {
  min-height: 36px;
  flex: 0 0 auto;
  padding: 0 0.8rem;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: 9px;
}

.profile-upload-btn {
  color: var(--nn-sky);
  background: transparent;
  border: 1px solid var(--nn-line-sky);
}

.profile-upload-btn:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
}

.profile-upload-btn:disabled {
  cursor: wait;
  opacity: 0.55;
}

.banner-heading {
  padding-top: 1rem;
  margin-top: 1rem;
  border-top: 1px solid var(--nn-line);
}

.avatar-copy h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.95rem;
}

.avatar-copy p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
}

.form-field {
  display: grid;
  gap: 0.45rem;
}

.field-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--nn-text-soft);
  font-size: 0.82rem;
  font-weight: 600;
}

.text-input {
  width: 100%;
  padding: 0 0.9rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.9rem;
  background: var(--nn-field);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-sm);
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

input.text-input,
select.text-input {
  height: 46px;
}

.text-input:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.text-input:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.bio-input {
  min-height: 112px;
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
  line-height: 1.6;
  resize: vertical;
}

.form-field small {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  text-align: right;
}

.form-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--nn-line);
}

.form-actions p {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.save-btn {
  display: inline-flex;
  min-width: 132px;
  height: 42px;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0 1rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.save-btn,
.profile-upload-btn {
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    opacity 0.16s ease;
}

.save-btn:focus-visible,
.profile-upload-btn:focus-visible,
.text-input:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.save-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

@media (max-width: 900px) {
  .settings-form {
    gap: 0.85rem;
    padding: 0.85rem;
  }

  .avatar-section {
    padding: 0.75rem;
  }

  .media-setting-row {
    gap: 0.65rem;
  }

  .profile-upload-btn {
    min-height: 40px;
    padding-inline: 0.65rem;
    white-space: nowrap;
  }

  .avatar-copy p {
    font-size: 0.76rem;
    line-height: 1.55;
  }

  .banner-heading {
    margin-top: 0.9rem;
  }

  .form-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .save-btn {
    width: 100%;
  }

  .bio-input {
    overflow: hidden;
    resize: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .save-btn,
  .profile-upload-btn,
  .text-input {
    transition: none;
  }
}
</style>
