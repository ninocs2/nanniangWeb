<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { LogOut, Settings } from 'lucide-vue-next'
import { sideMenuItems } from '@/utils/side-menu'
import { useSystemConfig } from '@/api/system'

const emit = defineEmits<{
  logout: []
}>()

const { session, isLoggedIn } = useAuthSession()
const { data: systemConfig } = useSystemConfig()
const userInfo = computed(() => session.value?.user ?? null)
const userDisplayName = computed(() => (
  isLoggedIn.value ? userInfo.value?.userName || '用户' : '未登录'
))
const userAccount = computed(() => userInfo.value?.account ?? '')
const defaultAvatarUrl = computed(() => systemConfig.value?.defaultAvatarUrl || '/yuban.png')
const userAvatar = computed(() => userInfo.value?.avatarUrl || defaultAvatarUrl.value)

const requestLogout = () => {
  emit('logout')
}
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <div class="side-menu-shell">
    <aside
      id="app-side-menu"
      class="side-menu-panel"
      aria-label="侧边菜单"
    >
      <NuxtLink
        to="/"
        class="side-menu-brand"
        aria-label="男娘网首页"
        title="男娘网首页"
      >
        <img
          src="/emoji_u1f365.svg"
          alt="男娘网"
        >
      </NuxtLink>

      <nav class="side-menu-content">
        <SideMenuItem
          v-for="item in sideMenuItems"
          :key="item.to || item.label"
          :item="item"
        />
      </nav>

      <div
        class="side-menu-user"
        :title="isLoggedIn ? `${userDisplayName} (@${userAccount})` : '未登录'"
        aria-label="当前用户"
      >
        <div class="side-menu-user-profile">
          <img
            :src="userAvatar"
            :alt="isLoggedIn ? `${userDisplayName}的头像` : '默认头像'"
            class="side-menu-user-avatar"
          >
          <div class="side-menu-user-details">
            <strong class="side-menu-user-name">{{ userDisplayName }}</strong>
            <span
              v-if="isLoggedIn"
              class="side-menu-user-account"
            >@{{ userAccount }}</span>
          </div>
        </div>

        <div
          v-if="isLoggedIn"
          class="side-menu-user-actions"
        >
          <NuxtLink
            to="/settings"
            class="side-menu-settings"
            aria-label="设置"
            title="设置"
          >
            <Settings :size="17" />
          </NuxtLink>
          <button
            type="button"
            class="side-menu-logout"
            aria-label="退出登录"
            title="退出登录"
            @click="requestLogout"
          >
            <LogOut :size="17" />
          </button>
        </div>
        <NuxtLink
          v-else
          to="/taffy"
          class="side-menu-login"
        >
          登录
        </NuxtLink>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.side-menu-shell {
  position: fixed;
  inset: 0;
  z-index: 50;
  pointer-events: none;
}

.side-menu-panel {
  display: flex;
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: var(--side-menu-width, 240px);
  flex-direction: column;
  pointer-events: auto;
  overflow: hidden;
  background: rgb(7 11 24 / 96%);
  border-right: 1px solid rgb(148 163 184 / 14%);
  box-shadow: 12px 0 30px rgb(0 0 0 / 14%);
}

.side-menu-brand {
  display: flex;
  height: 64px;
  flex: 0 0 auto;
  align-items: center;
  padding: 0 1.25rem;
}

.side-menu-brand img {
  width: auto;
  height: 50px;
  transition: transform 0.3s ease;
}

.side-menu-brand:hover img {
  transform: scale(1.05);
}

.side-menu-content {
  display: grid;
  width: 100%;
  min-height: 0;
  flex: 1 1 auto;
  align-content: start;
  gap: 3px;
  padding: 1rem 0.8rem;
  overflow-y: auto;
}

.side-menu-user {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  margin: 0 0.8rem;
  padding: 0.8rem 0 1rem;
  border-top: 1px solid rgb(148 163 184 / 16%);
}

.side-menu-user-profile {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.65rem;
}

.side-menu-user-avatar {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  object-fit: cover;
  background: rgb(255 255 255 / 8%);
  border: 1px solid rgb(96 165 250 / 45%);
  border-radius: 50%;
}

.side-menu-user-details {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.side-menu-user-name,
.side-menu-user-account {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side-menu-user-name {
  color: #f8fafc;
  font-size: 0.86rem;
  font-weight: 600;
}

.side-menu-user-account {
  color: #94a3b8;
  font-size: 0.72rem;
}

.side-menu-logout {
  display: inline-flex;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: #fca5a5;
  cursor: pointer;
  background: rgb(239 68 68 / 8%);
  border: 1px solid rgb(248 113 113 / 22%);
  border-radius: 9px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.side-menu-user-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.35rem;
}

.side-menu-settings {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  color: #cbd5e1;
  background: rgb(148 163 184 / 8%);
  border: 1px solid rgb(148 163 184 / 18%);
  border-radius: 9px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.side-menu-settings:hover {
  color: #eff6ff;
  background: rgb(59 130 246 / 16%);
  border-color: rgb(96 165 250 / 36%);
}

.side-menu-logout:hover {
  color: #fecaca;
  background: rgb(239 68 68 / 16%);
  border-color: rgb(248 113 113 / 42%);
}

.side-menu-login {
  display: inline-flex;
  height: 34px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0 0.8rem;
  color: #bfdbfe;
  font-size: 0.78rem;
  font-weight: 600;
  text-decoration: none;
  background: rgb(59 130 246 / 12%);
  border: 1px solid rgb(96 165 250 / 28%);
  border-radius: 9px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.side-menu-login:hover {
  color: #eff6ff;
  background: rgb(59 130 246 / 22%);
  border-color: rgb(96 165 250 / 48%);
}
</style>
