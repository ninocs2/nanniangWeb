<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { LockKeyhole, Settings, UserRoundCog } from 'lucide-vue-next'
import SettingsNav from '@/components/settings/SettingsNav.vue'

definePageMeta({
  title: '账户-设置'
})

const router = useRouter()
const { isLoggedIn } = useAuthSession()

const redirectToLogin = () => {
  void router.replace('/taffy?login=1')
}

onMounted(() => {
  if (!isLoggedIn.value) redirectToLogin()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) redirectToLogin()
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-home">
    <div class="settings-home-layout">
      <SettingsNav />

      <section class="settings-home-content">
        <header class="settings-home-header">
          <div class="settings-home-icon">
            <Settings :size="25" />
          </div>
          <div>
            <h1>设置</h1>
            <p>管理你的公开资料、登录账户和安全设置</p>
          </div>
        </header>

        <div class="settings-entry-grid">
          <NuxtLink
            to="/settings/public-profile"
            class="settings-entry"
          >
            <div class="entry-icon">
              <UserRoundCog :size="22" />
            </div>
            <div>
              <h2>公开资料</h2>
              <p>修改头像、昵称、简介和其他公开资料。</p>
            </div>
          </NuxtLink>

          <NuxtLink
            to="/settings/account"
            class="settings-entry"
          >
            <div class="entry-icon">
              <Settings :size="22" />
            </div>
            <div>
              <h2>账户</h2>
              <p>管理第三方绑定、邮箱和登录密码。</p>
            </div>
          </NuxtLink>

          <NuxtLink
            to="/settings/privacy"
            class="settings-entry"
          >
            <div class="entry-icon">
              <LockKeyhole :size="22" />
            </div>
            <div>
              <h2>隐私设置</h2>
              <p>分别控制其他用户能否查看你的喜欢和收藏。</p>
            </div>
          </NuxtLink>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.settings-home {
  min-height: 100vh;
  padding: 2rem;
  color: var(--nn-text-soft);
  background: var(--nn-canvas);
}

.settings-home-layout {
  display: grid;
  width: min(100%, 1200px);
  grid-template-columns: 240px minmax(0, 1fr);
  align-items: start;
  gap: 1.4rem;
  margin: 0 auto;
}

.settings-home-content {
  min-width: 0;
}

.settings-home-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.4rem;
  padding-bottom: 1.4rem;
  border-bottom: 1px solid rgb(148 163 184 / 14%);
}

.settings-home-icon {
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

.settings-home-header h1 {
  margin: 0;
  font-size: 1.55rem;
}

.settings-home-header p {
  margin: 0.3rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.9rem;
}

.settings-entry-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.settings-entry {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  padding: 1.2rem;
  color: var(--nn-text-soft);
  text-decoration: none;
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 14px;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.settings-entry:hover {
  background: var(--nn-surface-hover);
  border-color: rgb(91 206 250 / 28%);
}

.entry-icon {
  display: grid;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  place-items: center;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-radius: 11px;
}

.settings-entry h2 {
  margin: 0;
  font-size: 1rem;
}

.settings-entry p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.6;
}

@media (max-width: 720px) {
  .settings-home {
    padding: 1rem;
  }

  .settings-home-layout {
    grid-template-columns: 1fr;
  }

  .settings-entry-grid {
    grid-template-columns: 1fr;
  }
}
</style>
