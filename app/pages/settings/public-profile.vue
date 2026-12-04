<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { Camera, Mail, Save, UserRound, UserRoundCog } from 'lucide-vue-next'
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
import SettingsNav from '@/components/settings/SettingsNav.vue'
import { useSystemConfig } from '@/api/system'

definePageMeta({
  title: '账户-公开资料'
})

const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken, setSession } = useAuthSession()
const { data: systemConfig } = useSystemConfig()
const userInfo = computed(() => session.value?.user ?? null)
const saving = ref(false)
const avatarUploading = ref(false)
const bannerUploading = ref(false)
const avatarAssetId = ref<number | null>(null)
const bannerAssetId = ref<number | null>(null)
const avatarInput = ref<HTMLInputElement | null>(null)
const bannerInput = ref<HTMLInputElement | null>(null)
const bioTextarea = ref<HTMLTextAreaElement | null>(null)
let uploadedAssetsCommitted = false

const form = reactive<UpdateProfileRequest>({
  userName: '',
  avatarUrl: '',
  defaultUserBannerUrl: '',
  bio: '',
  birthday: null,
  sexualOrientation: '',
  avatarAssetId: null,
  bannerAssetId: null
})

useMobileAutoGrowTextarea(bioTextarea, () => form.bio)

const defaultAvatar = computed(() => systemConfig.value?.defaultAvatarUrl || '/yuban.png')
const avatarPreview = computed(() => form.avatarUrl.trim() || defaultAvatar.value)
const bannerPreview = computed(() => form.defaultUserBannerUrl.trim())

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

watch(userInfo, fillForm, { immediate: true })

const redirectToLogin = () => {
  void router.replace('/taffy?login=1')
}

const discardAsset = async (assetId: number | null) => {
  if (!assetId || !accessToken.value) return
  try {
    await discardUploadedAssets($api, accessToken.value, [assetId])
  } catch {
    // 后端定时任务会回收未能立即删除的暂存图片。
  }
}

const discardPendingAssets = async () => {
  const assetIds = [avatarAssetId.value, bannerAssetId.value]
    .filter((id): id is number => Boolean(id))
  if (!assetIds.length || uploadedAssetsCommitted) return
  try {
    await discardUploadedAssets($api, accessToken.value, assetIds)
  } catch {
    // 离开页面不因清理失败而阻塞。
  }
  avatarAssetId.value = null
  bannerAssetId.value = null
  form.avatarAssetId = null
  form.bannerAssetId = null
}

const applyUploadedAsset = (asset: UploadedProfileImage) => {
  if (asset.assetPurpose === 'AVATAR') {
    avatarAssetId.value = asset.assetId
    form.avatarAssetId = asset.assetId
    form.avatarUrl = asset.url
  } else {
    bannerAssetId.value = asset.assetId
    form.bannerAssetId = asset.assetId
    form.defaultUserBannerUrl = asset.url
  }
}

const handleUploadedAsset = async (
  file: File,
  type: 'avatar' | 'banner'
) => {
  if (!accessToken.value) return
  if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
    alertService.warning('仅支持 PNG、JPEG、WebP、GIF 图片')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    alertService.warning('图片不能超过 20MB')
    return
  }
  const uploading = type === 'avatar' ? avatarUploading : bannerUploading
  const previousAssetId = type === 'avatar' ? avatarAssetId.value : bannerAssetId.value
  uploadedAssetsCommitted = false
  uploading.value = true
  try {
    const response = type === 'avatar'
      ? await uploadCurrentUserAvatar($api, accessToken.value, file)
      : await uploadCurrentUserBanner($api, accessToken.value, file)
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '图片上传失败')
    }
    if (previousAssetId) void discardAsset(previousAssetId)
    applyUploadedAsset(response.data)
  } catch {
    alertService.error('图片上传失败，请稍后重试')
  } finally {
    uploading.value = false
  }
}

const handleAvatarFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) await handleUploadedAsset(file, 'avatar')
}

const handleBannerFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) await handleUploadedAsset(file, 'banner')
}

const removeAvatarUpload = () => {
  if (avatarAssetId.value) void discardAsset(avatarAssetId.value)
  avatarAssetId.value = null
  form.avatarAssetId = null
  form.avatarUrl = userInfo.value?.avatarUrl ?? ''
}

const removeBannerUpload = () => {
  if (bannerAssetId.value) void discardAsset(bannerAssetId.value)
  bannerAssetId.value = null
  form.bannerAssetId = null
  form.defaultUserBannerUrl = userInfo.value?.defaultUserBannerUrl ?? ''
}

onMounted(() => {
  if (!isLoggedIn.value) redirectToLogin()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})

const pendingAssetIds = () => (
  [avatarAssetId.value, bannerAssetId.value]
    .filter((id): id is number => Boolean(id))
)

const handleBeforeUnload = () => {
  const assetIds = pendingAssetIds()
  if (!assetIds.length || !accessToken.value || uploadedAssetsCommitted) return
  void fetch('/api/uploads/assets/discard', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken.value}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ assetIds }),
    keepalive: true
  })
}

onBeforeRouteLeave(() => {
  if (!uploadedAssetsCommitted) void discardPendingAssets()
  return true
})

if (import.meta.client) {
  onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload))
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', handleBeforeUnload)
    if (!uploadedAssetsCommitted) void discardPendingAssets()
  })
}

const handleSubmit = async () => {
  if (saving.value || !session.value) return
  const userName = form.userName.trim()
  if (!userName) {
    alertService.warning('昵称不能为空')
    return
  }
  if (userName.length > 64) {
    alertService.warning('昵称不能超过 64 个字符')
    return
  }
  if (form.bio.trim().length > 500) {
    alertService.warning('个人简介不能超过 500 个字符')
    return
  }

  saving.value = true
  try {
    const response = await updateCurrentUserProfile($api, accessToken.value, {
      userName,
      avatarUrl: form.avatarUrl.trim(),
      defaultUserBannerUrl: form.defaultUserBannerUrl.trim(),
      bio: form.bio.trim(),
      birthday: form.birthday || null,
      sexualOrientation: form.sexualOrientation.trim(),
      avatarAssetId: avatarAssetId.value,
      bannerAssetId: bannerAssetId.value
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '账户资料保存失败')
    }
    setSession({
      ...session.value,
      user: response.data
    })
    uploadedAssetsCommitted = true
    avatarAssetId.value = null
    bannerAssetId.value = null
    form.avatarAssetId = null
    form.bannerAssetId = null
    uploadedAssetsCommitted = false
    fillForm()
    alertService.success('账户资料已保存')
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    saving.value = false
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-page">
    <div class="settings-with-nav">
      <SettingsNav />

      <section class="settings-card">
        <header class="settings-header">
          <div class="settings-icon">
            <UserRoundCog :size="25" />
          </div>
          <div>
            <h1>公开资料</h1>
            <p>编辑你在网站上公开展示的个人资料</p>
          </div>
        </header>

        <div class="account-layout">
          <aside class="profile-preview">
            <div class="profile-banner">
              <img
                v-if="bannerPreview"
                :src="bannerPreview"
                alt="用户横幅"
              >
              <span v-else>默认横幅未配置</span>
            </div>
            <img
              :src="avatarPreview"
              :alt="userInfo?.userName || '用户头像'"
              class="profile-avatar"
            >
            <h2>{{ userInfo?.userName || '未设置昵称' }}</h2>
            <p class="profile-account">
              @{{ userInfo?.account || '—' }}
            </p>
            <p class="profile-bio">
              {{
                form.bio.trim() || '还没有填写个人简介'
              }}
            </p>

            <dl class="profile-details">
              <div>
                <dt>绑定邮箱</dt>
                <dd>{{ userInfo?.email || '—' }}</dd>
              </div>
              <div>
                <dt>生日</dt>
                <dd>{{ form.birthday || '未设置' }}</dd>
              </div>
              <div>
                <dt>性取向</dt>
                <dd>{{ form.sexualOrientation || '未设置' }}</dd>
              </div>
            </dl>
          </aside>

          <form
            class="settings-form"
            @submit.prevent="handleSubmit"
          >
            <div class="form-heading">
              <h2>编辑资料</h2>
              <p>修改后点击保存，左侧预览会同步更新</p>
            </div>

            <section class="avatar-section">
              <div class="avatar-copy">
                <h3><Camera :size="17" />头像</h3>
                <p>从本地上传图片，保存资料后正式更新</p>
                <div class="profile-upload-row">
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
                    :disabled="avatarUploading || saving"
                    @click="avatarInput?.click()"
                  >
                    {{ avatarUploading ? '上传中…' : '上传头像' }}
                  </button>
                  <button
                    v-if="avatarAssetId"
                    type="button"
                    class="profile-upload-remove"
                    :disabled="saving"
                    @click="removeAvatarUpload"
                  >
                    移除预览
                  </button>
                </div>
                <h3 class="banner-heading">
                  <Camera :size="17" />
                  横幅
                </h3>
                <div class="profile-upload-row">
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
                    :disabled="bannerUploading || saving"
                    @click="bannerInput?.click()"
                  >
                    {{ bannerUploading ? '上传中…' : '上传横幅' }}
                  </button>
                  <button
                    v-if="bannerAssetId"
                    type="button"
                    class="profile-upload-remove"
                    :disabled="saving"
                    @click="removeBannerUpload"
                  >
                    移除预览
                  </button>
                </div>
              </div>
            </section>

            <label
              for="settings-name"
              class="form-field"
            >
              <span class="field-label"><UserRound :size="15" />昵称</span>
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
              <span class="field-label">生日</span>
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
              <span class="field-label">性取向</span>
              <input
                id="settings-orientation"
                v-model="form.sexualOrientation"
                type="text"
                class="text-input"
                maxlength="32"
                placeholder="请输入"
                :disabled="saving"
              >
            </label>

            <label
              for="settings-bio"
              class="form-field"
            >
              <span class="field-label">个人简介</span>
              <textarea
                id="settings-bio"
                ref="bioTextarea"
                v-model="form.bio"
                class="text-input bio-input"
                maxlength="500"
                rows="5"
                placeholder="介绍一下自己吧"
                :disabled="saving"
              />
              <small>{{ form.bio.length }}/500</small>
            </label>

            <div class="form-actions">
              <p><Mail :size="15" />账户不支持修改</p>
              <button
                type="submit"
                class="save-btn"
                :disabled="saving"
              >
                <Save :size="17" />
                {{ saving ? '保存中…' : '保存资料' }}
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.settings-page {
  min-height: 100vh;
  min-height: 100dvh;
  touch-action: pan-y pinch-zoom;
  padding: 2rem;
  color: var(--nn-text-soft);
  background: var(--nn-canvas);
}

.settings-card {
  width: 100%;
  margin: 0;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.settings-with-nav {
  display: grid;
  width: min(100%, 1200px);
  grid-template-columns: 240px minmax(0, 1fr);
  align-items: start;
  gap: 1.4rem;
  margin: 0 auto;
}

.settings-card {
  min-width: 0;
}

.settings-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding-bottom: 1.4rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.settings-icon {
  display: grid;
  width: 50px;
  height: 50px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 20%);
  border-radius: 14px;
}

.settings-header h1 {
  margin: 0;
  font-size: 1.55rem;
}

.settings-header p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.9rem;
}

.account-layout {
  display: grid;
  grid-template-columns: minmax(240px, 0.8fr) minmax(0, 1.35fr);
  gap: 1.2rem;
  margin-top: 1.4rem;
}

.profile-preview {
  align-self: start;
  padding: 1.4rem;
  overflow: hidden;
  text-align: center;
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 16px;
}

.profile-banner {
  display: grid;
  height: 112px;
  margin: -1.4rem -1.4rem 1rem;
  overflow: hidden;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  background: var(--nn-surface);
  border-radius: 16px 16px 0 0;
  place-items: center;
}

.profile-banner img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.profile-avatar {
  display: block;
  width: 112px;
  height: 112px;
  margin: 0 auto;
  object-fit: cover;
  border: 2px solid transparent;
  border-radius: 50%;
  background-image: linear-gradient(var(--nn-canvas), var(--nn-canvas)), var(--nn-brand);
  background-origin: border-box;
  background-clip: padding-box, border-box;
  box-shadow: 0 12px 30px rgb(0 0 0 / 30%);
}

.profile-preview h2 {
  margin: 0.9rem 0 0.25rem;
  font-size: 1.2rem;
}

.profile-account {
  margin: 0;
  color: var(--nn-sky);
  font-size: 0.82rem;
}

.profile-bio {
  margin: 1rem 0;
  color: var(--nn-text-muted);
  font-size: 0.84rem;
  line-height: 1.6;
  white-space: pre-wrap;
}

.profile-details {
  display: grid;
  gap: 0.7rem;
  margin: 0;
  padding-top: 1rem;
  text-align: left;
  border-top: 1px solid rgb(148 163 184 / 12%);
}

.profile-details div {
  display: grid;
  gap: 0.18rem;
}

.profile-details dt {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.profile-details dd {
  margin: 0;
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.82rem;
  text-overflow: ellipsis;
}

.settings-form {
  display: grid;
  gap: 1rem;
  padding: 1.4rem;
  background: var(--nn-fill);
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 16px;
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
  background: var(--nn-fill);
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 14px;
}

.profile-upload-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.2rem 0 0.7rem;
}

.profile-upload-btn,
.profile-upload-remove {
  min-height: 36px;
  padding: 0 0.8rem;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: 9px;
}

.profile-upload-btn {
  color: var(--nn-ink);
  background: var(--nn-brand);
  border: 1px solid transparent;
}

.profile-upload-remove {
  color: #fca5a5;
  background: rgb(239 68 68 / 10%);
  border: 1px solid rgb(248 113 113 / 18%);
}

.profile-upload-btn:disabled,
.profile-upload-remove:disabled {
  cursor: wait;
  opacity: 0.55;
}

.banner-heading {
  margin-top: 1.1rem;
}

.avatar-copy h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.95rem;
}

.avatar-copy p {
  margin: 0.3rem 0 0.7rem;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
}

.avatar-copy .field-label {
  margin-top: 0.65rem;
}

.avatar-copy .text-input {
  margin-bottom: 0.65rem;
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
  border: 1px solid rgb(148 163 184 / 18%);
  border-radius: 10px;
  outline: none;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

input.text-input {
  height: 44px;
}

select.text-input {
  height: 44px;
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
  border-top: 1px solid rgb(148 163 184 / 14%);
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

.save-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

@media (max-width: 720px) {
  .settings-page {
    padding: 1rem;
  }

  .settings-card {
    padding: 0;
  }

  .settings-with-nav {
    grid-template-columns: 1fr;
  }

  .account-layout {
    grid-template-columns: 1fr;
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
</style>
