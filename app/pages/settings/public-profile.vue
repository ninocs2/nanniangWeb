<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Camera, Mail, Save, UserRound, UserRoundCog } from 'lucide-vue-next'
import {
  updateCurrentUserProfile,
  type UpdateProfileRequest
} from '@/api/users'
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

const form = reactive<UpdateProfileRequest>({
  userName: '',
  avatarUrl: '',
  defaultUserBannerUrl: '',
  bio: '',
  birthday: null,
  gender: '',
  sexualOrientation: ''
})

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
  form.gender = user.gender ?? ''
  form.sexualOrientation = user.sexualOrientation ?? ''
}

watch(userInfo, fillForm, { immediate: true })

const redirectToLogin = () => {
  void router.replace('/taffy?login=1')
}

onMounted(() => {
  if (!isLoggedIn.value) redirectToLogin()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})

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
  if (form.avatarUrl.trim() && !/^https:\/\//i.test(form.avatarUrl.trim())) {
    alertService.warning('头像地址必须是 HTTPS URL')
    return
  }
  if (form.defaultUserBannerUrl.trim()
    && !/^https:\/\//i.test(form.defaultUserBannerUrl.trim())) {
    alertService.warning('横幅地址必须是 HTTPS URL')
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
      gender: form.gender.trim(),
      sexualOrientation: form.sexualOrientation.trim()
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '账户资料保存失败')
    }
    setSession({
      ...session.value,
      user: response.data
    })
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
                <dt>性别</dt>
                <dd>{{ form.gender || '未设置' }}</dd>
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
                <p>填写公开可访问的 HTTPS 图片地址</p>
                <label
                  for="settings-avatar"
                  class="field-label"
                >头像地址</label>
                <input
                  id="settings-avatar"
                  v-model="form.avatarUrl"
                  type="url"
                  class="text-input"
                  placeholder="https://example.com/avatar.png"
                  autocomplete="photo"
                  :disabled="saving"
                >
                <label
                  for="settings-banner"
                  class="field-label"
                >横幅地址</label>
                <input
                  id="settings-banner"
                  v-model="form.defaultUserBannerUrl"
                  type="url"
                  class="text-input"
                  placeholder="https://example.com/banner.jpg"
                  :disabled="saving"
                >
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

            <div class="two-column-grid">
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
                for="settings-gender"
                class="form-field"
              >
                <span class="field-label">性别</span>
                <select
                  id="settings-gender"
                  v-model="form.gender"
                  class="text-input"
                  :disabled="saving"
                >
                  <option value="">
                    请选择
                  </option>
                  <option value="男">
                    男
                  </option>
                  <option value="女">
                    女
                  </option>
                  <option value="跨性别">
                    跨性别
                  </option>
                  <option value="男娘">
                    男娘
                  </option>
                  <option value="非二元">
                    非二元
                  </option>
                  <option value="不公开">
                    不公开
                  </option>
                </select>
              </label>
            </div>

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
  padding: 2rem;
  color: #e2e8f0;
  background: #070b18;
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
  width: min(100%, 1200px);
  margin: 0 auto;
  padding-left: calc(240px + 1.4rem);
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
  color: #93c5fd;
  background: rgb(59 130 246 / 12%);
  border: 1px solid rgb(96 165 250 / 20%);
  border-radius: 14px;
}

.settings-header h1 {
  margin: 0;
  font-size: 1.55rem;
}

.settings-header p {
  margin: 0.3rem 0 0;
  color: #94a3b8;
  font-size: 0.9rem;
}

.two-column-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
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
  background: #0b1220;
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 16px;
}

.profile-banner {
  display: grid;
  height: 112px;
  margin: -1.4rem -1.4rem 1rem;
  overflow: hidden;
  color: #64748b;
  font-size: 0.78rem;
  background: #111c31;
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
  background: #0f172a;
  border: 2px solid rgb(96 165 250 / 48%);
  border-radius: 50%;
  box-shadow: 0 12px 30px rgb(0 0 0 / 30%);
}

.profile-preview h2 {
  margin: 0.9rem 0 0.25rem;
  font-size: 1.2rem;
}

.profile-account {
  margin: 0;
  color: #93c5fd;
  font-size: 0.82rem;
}

.profile-bio {
  margin: 1rem 0;
  color: #94a3b8;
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
  color: #64748b;
  font-size: 0.72rem;
}

.profile-details dd {
  margin: 0;
  overflow: hidden;
  color: #f8fafc;
  font-size: 0.82rem;
  text-overflow: ellipsis;
}

.settings-form {
  display: grid;
  gap: 1rem;
  padding: 1.4rem;
  background: rgb(255 255 255 / 2.5%);
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 16px;
}

.form-heading h2 {
  margin: 0;
  font-size: 1.05rem;
}

.form-heading p {
  margin: 0.3rem 0 0;
  color: #64748b;
  font-size: 0.78rem;
}

.avatar-section {
  padding: 1rem;
  background: rgb(255 255 255 / 3%);
  border: 1px solid rgb(148 163 184 / 12%);
  border-radius: 14px;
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
  color: #94a3b8;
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
  color: #cbd5e1;
  font-size: 0.82rem;
  font-weight: 600;
}

.text-input {
  width: 100%;
  padding: 0 0.9rem;
  color: #f8fafc;
  font: inherit;
  font-size: 0.9rem;
  background: rgb(2 6 23 / 52%);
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
  border-color: #60a5fa;
  box-shadow: 0 0 0 3px rgb(59 130 246 / 14%);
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
  color: #64748b;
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
  color: #64748b;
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
  color: #fff;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
  background: #2563eb;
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
    padding-left: 0;
  }

  .two-column-grid,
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
}
</style>
