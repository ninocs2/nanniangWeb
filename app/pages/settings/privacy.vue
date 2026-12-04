<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { Heart, LockKeyhole, Save, Star, UserPlus, Users } from 'lucide-vue-next'
import {
  updateCurrentUserPrivacy,
  type PrivacySettingsRequest
} from '@/api/users'
import { isAuthSuccess } from '@/api/auth'
import { alertService } from '@/utils/alertService'
import SettingsNav from '@/components/settings/SettingsNav.vue'

definePageMeta({
  title: '账户-隐私设置'
})

const router = useRouter()
const { $api } = useNuxtApp()
const { session, isLoggedIn, accessToken, setSession } = useAuthSession()
const userInfo = computed(() => session.value?.user ?? null)
const saving = ref(false)
const form = reactive<PrivacySettingsRequest>({
  showLikes: true,
  showFavorites: true,
  showFollowers: true,
  showFollowing: true
})

const fillForm = () => {
  if (!userInfo.value) return
  form.showLikes = userInfo.value.showLikes !== false
  form.showFavorites = userInfo.value.showFavorites !== false
  form.showFollowers = userInfo.value.showFollowers !== false
  form.showFollowing = userInfo.value.showFollowing !== false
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

const handleSave = async () => {
  if (saving.value || !session.value || !accessToken.value) return
  saving.value = true
  try {
    const response = await updateCurrentUserPrivacy($api, accessToken.value, {
      showLikes: form.showLikes,
      showFavorites: form.showFavorites,
      showFollowers: form.showFollowers,
      showFollowing: form.showFollowing
    })
    if (!isAuthSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || '隐私设置保存失败')
    }
    setSession({
      ...session.value,
      user: response.data
    })
    fillForm()
    alertService.success('隐私设置已保存')
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    saving.value = false
  }
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="privacy-page">
    <div class="privacy-layout">
      <SettingsNav />

      <section class="privacy-card">
        <header class="privacy-header">
          <div class="privacy-icon">
            <LockKeyhole :size="25" />
          </div>
          <div>
            <h1>隐私设置</h1>
            <p>分别决定其他用户能否查看你的关系列表与公开内容</p>
          </div>
        </header>

        <div class="privacy-options">
          <section class="privacy-option">
            <span class="option-icon likes">
              <Heart :size="20" />
            </span>
            <div class="option-copy">
              <h2>允许查看我的喜欢</h2>
              <p>开启后，其他用户可以查看你公开喜欢的动态；关闭后仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showLikes }"
              role="switch"
              :aria-checked="form.showLikes"
              aria-label="允许查看我的喜欢"
              :disabled="saving"
              @click="form.showLikes = !form.showLikes"
            >
              <span />
            </button>
          </section>

          <section class="privacy-option">
            <span class="option-icon favorites">
              <Star :size="20" />
            </span>
            <div class="option-copy">
              <h2>允许查看我的收藏</h2>
              <p>开启后，其他用户可以查看你公开收藏的动态；关闭后仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFavorites }"
              role="switch"
              :aria-checked="form.showFavorites"
              aria-label="允许查看我的收藏"
              :disabled="saving"
              @click="form.showFavorites = !form.showFavorites"
            >
              <span />
            </button>
          </section>

          <section class="privacy-option">
            <span class="option-icon following">
              <UserPlus :size="20" />
            </span>
            <div class="option-copy">
              <h2>允许查看我的关注列表</h2>
              <p>关闭后，其他用户无法查看你关注了哪些用户，仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFollowing }"
              role="switch"
              :aria-checked="form.showFollowing"
              aria-label="允许查看我的关注列表"
              :disabled="saving"
              @click="form.showFollowing = !form.showFollowing"
            >
              <span />
            </button>
          </section>

          <section class="privacy-option">
            <span class="option-icon followers">
              <Users :size="20" />
            </span>
            <div class="option-copy">
              <h2>允许查看我的粉丝列表</h2>
              <p>关闭后，其他用户无法查看关注你的用户列表，仅你自己可见。</p>
            </div>
            <button
              type="button"
              class="privacy-switch"
              :class="{ active: form.showFollowers }"
              role="switch"
              :aria-checked="form.showFollowers"
              aria-label="允许查看我的粉丝列表"
              :disabled="saving"
              @click="form.showFollowers = !form.showFollowers"
            >
              <span />
            </button>
          </section>
        </div>

        <footer class="privacy-actions">
          <p>四个开关互相独立，保存后立即生效。</p>
          <button
            type="button"
            class="save-btn"
            :disabled="saving"
            @click="handleSave"
          >
            <Save :size="17" />
            {{ saving ? '保存中…' : '保存隐私设置' }}
          </button>
        </footer>
      </section>
    </div>
  </main>
</template>

<style scoped>
.privacy-page {
  min-height: 100vh;
  padding: 2rem;
  color: var(--nn-text-soft);
  background: var(--nn-canvas);
}

.privacy-layout {
  display: grid;
  width: min(100%, 1200px);
  grid-template-columns: 240px minmax(0, 1fr);
  align-items: start;
  gap: 1.4rem;
  margin: 0 auto;
}

.privacy-card {
  min-width: 0;
}

.privacy-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding-bottom: 1.4rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.privacy-icon {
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

.privacy-header h1 {
  margin: 0;
  font-size: 1.55rem;
}

.privacy-header p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.9rem;
}

.privacy-options {
  display: grid;
  gap: 0.8rem;
  margin-top: 1.4rem;
}

.privacy-option {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.9rem;
  padding: 1.15rem;
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 15px;
}

.option-icon {
  display: grid;
  width: 42px;
  height: 42px;
  color: var(--nn-pink);
  background: rgb(245 169 184 / 10%);
  border: 1px solid rgb(245 169 184 / 18%);
  border-radius: 11px;
  place-items: center;
}

.option-icon.favorites {
  color: #fde68a;
  background: rgb(245 158 11 / 10%);
  border-color: rgb(245 158 11 / 18%);
}

.option-icon.following {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 10%);
  border-color: rgb(91 206 250 / 18%);
}

.option-icon.followers {
  color: #a7f3d0;
  background: rgb(52 211 153 / 10%);
  border-color: rgb(52 211 153 / 18%);
}

:global(html.light) .privacy-icon {
  color: var(--nn-sky-deep);
  background: rgb(31 143 191 / 13%);
  border-color: rgb(31 143 191 / 28%);
}

:global(html.light) .option-icon {
  color: var(--nn-pink-deep);
  background: rgb(201 120 138 / 14%);
  border-color: rgb(201 120 138 / 26%);
}

:global(html.light) .option-icon.favorites {
  color: #b45309;
  background: rgb(245 158 11 / 14%);
  border-color: rgb(180 83 9 / 24%);
}

:global(html.light) .option-icon.following {
  color: var(--nn-sky-deep);
  background: rgb(31 143 191 / 14%);
  border-color: rgb(31 143 191 / 26%);
}

:global(html.light) .option-icon.followers {
  color: #047857;
  background: rgb(5 150 105 / 13%);
  border-color: rgb(4 120 87 / 24%);
}

.option-copy h2 {
  margin: 0;
  font-size: 0.95rem;
}

.option-copy p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.6;
}

.privacy-switch {
  display: flex;
  width: 46px;
  height: 26px;
  align-items: center;
  padding: 3px;
  cursor: pointer;
  background: var(--nn-surface-hover);
  border: 0;
  border-radius: 999px;
  transition: background-color 0.18s ease;
}

.privacy-switch span {
  display: block;
  width: 20px;
  height: 20px;
  background: var(--nn-white);
  border-radius: 50%;
  box-shadow: 0 1px 4px rgb(0 0 0 / 28%);
  transition: transform 0.18s ease;
}

.privacy-switch.active {
  background: var(--nn-brand);
}

.privacy-switch.active span {
  transform: translateX(20px);
}

.privacy-switch:disabled {
  cursor: wait;
  opacity: 0.6;
}

.privacy-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 1.2rem;
  margin-top: 1.2rem;
  border-top: 1px solid rgb(148 163 184 / 14%);
}

.privacy-actions p {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
}

.save-btn {
  display: inline-flex;
  min-width: 150px;
  height: 42px;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0 1rem;
  color: var(--nn-ink);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 650;
  cursor: pointer;
  background: var(--nn-brand);
  border: 0;
  border-radius: 10px;
}

.save-btn:disabled {
  cursor: wait;
  opacity: 0.55;
}

@media (max-width: 720px) {
  .privacy-page {
    padding: 1rem;
  }

  .privacy-layout {
    grid-template-columns: 1fr;
  }

  .privacy-option {
    grid-template-columns: 38px minmax(0, 1fr) auto;
    gap: 0.65rem;
    padding: 0.9rem;
  }

  .option-icon {
    width: 38px;
    height: 38px;
  }

  .privacy-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .save-btn {
    width: 100%;
  }
}
</style>
