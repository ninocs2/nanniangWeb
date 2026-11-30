<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { alertService } from '@/utils/alertService'
import ConfirmDialog from '@/components/window/ConfirmDialog.vue'

// 顶部导航栏：首屏透明浮于背景图之上，滚动后渐变为主色背景
const scrolled = ref(false)
const menuHidden = ref(false)
const route = useRoute()
const router = useRouter()
const { session, isLoggedIn, clearSession } = useAuthSession()
const transparent = computed(() => route.path === '/' && !scrolled.value)
const userInfo = computed(() => session.value?.user ?? null)
const userLoginId = computed(() => userInfo.value?.account ?? '')
const userAvatar = computed(() => userInfo.value?.avatarUrl ?? '')
const defaultAvatarPath = '/yuban.png'
const showHoverTip = ref(false)
const showLogoutConfirm = ref(false)
let lastScrollY = 0
let scrollFrame: number | null = null

const navLinks = [
  { label: '首页', to: '/' },
  { label: '聚集地', to: '/map' }
]

const handleAvatarClick = () => {
  if (!isLoggedIn.value) {
    void router.push('/taffy')
  }
}

const handleLogoutRequest = () => {
  showLogoutConfirm.value = true
}

const confirmLogout = () => {
  clearSession()
  alertService.success('已退出登录')
}

const updateScrollState = () => {
  const currentScrollY = Math.max(0, window.scrollY)
  const firstPageHeight = window.innerHeight
  scrolled.value = currentScrollY > 10

  if (currentScrollY <= firstPageHeight) {
    menuHidden.value = false
  } else if (currentScrollY > lastScrollY) {
    menuHidden.value = true
  } else if (currentScrollY < lastScrollY) {
    menuHidden.value = false
  }

  lastScrollY = currentScrollY
  scrollFrame = null
}

const onScroll = () => {
  if (scrollFrame !== null) return
  scrollFrame = requestAnimationFrame(updateScrollState)
}

onMounted(() => {
  lastScrollY = window.scrollY
  updateScrollState()
  window.addEventListener('scroll', onScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  if (scrollFrame !== null) cancelAnimationFrame(scrollFrame)
})

watch(() => route.fullPath, () => {
  menuHidden.value = false
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <header
    class="fixed inset-x-0 top-0 z-40 w-full border-b transition-all duration-300"
    :class="[
      transparent
        ? 'border-transparent bg-transparent'
        : 'border-gray-200 bg-white/80 backdrop-blur dark:border-blue-400/20 dark:bg-slate-950/80',
      menuHidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'
    ]"
    :aria-hidden="menuHidden ? 'true' : undefined"
  >
    <div class="mx-auto flex h-16 w-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
      <!-- 左侧：Logo + 主导航 -->
      <div class="flex min-w-0 items-center gap-5">
        <NuxtLink
          to="/"
          data-logo
          aria-label="男娘网首页"
          class="shrink-0"
        >
          <img
            src="/emoji_u1f365.svg"
            alt="男娘网"
            class="w-auto"
          >
        </NuxtLink>

        <nav
          aria-label="主导航"
          class="flex items-center gap-4"
        >
          <NuxtLink
            v-for="link in navLinks"
            :key="link.to"
            :to="link.to"
            class="text-base font-semibold transition-colors"
            active-class="!text-primary"
            :class="transparent
              ? 'text-white hover:text-white/75'
              : 'text-gray-700 hover:text-primary dark:text-gray-200'"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
      </div>

      <!-- 右侧区域 -->
      <div
        class="nav-right"
        :class="{ 'nav-right--overlay': transparent }"
      >
        <!-- 用户头像 -->
        <HoverTip
          position="bottom"
          :offset="15"
          type="user-card"
          :is-logged-in="isLoggedIn"
          :user-info="userInfo"
          :user-login-id="userLoginId"
          :default-avatar="defaultAvatarPath"
          :on-logout="handleLogoutRequest"
          :force-show="!isLoggedIn && showHoverTip"
        >
          <img
            :src="userAvatar || defaultAvatarPath"
            :alt="isLoggedIn ? '用户头像' : '默认头像'"
            class="user-avatar"
            :class="{ 'user-avatar--guest': !isLoggedIn }"
            @click="handleAvatarClick"
          >
        </HoverTip>

        <!-- 登录/用户菜单 -->
        <div
          class="login-slot"
          :class="{ 'login-slot--hidden': isLoggedIn }"
          :aria-hidden="isLoggedIn ? 'true' : undefined"
        >
          <NuxtLink
            v-if="!isLoggedIn"
            to="/taffy"
            class="login-btn"
            :data-login-overlay="transparent"
          >
            登录/注册
          </NuxtLink>
        </div>
      </div>
    </div>
  </header>

  <ConfirmDialog
    v-model:show="showLogoutConfirm"
    title="退出登录"
    message="确定要退出当前账号吗？退出后需要重新登录。"
    confirm-text="退出登录"
    cancel-text="取消"
    danger
    @confirm="confirmLogout"
  />
</template>

<style scoped>
[data-logo] img {
  height: 50px;
  transition: transform 0.3s ease;
}

[data-logo]:hover img {
  transform: scale(1.05);
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: #334155;
}

.nav-right--overlay {
  color: #fff;
}

.login-slot {
  display: flex;
  min-width: 102px;
  justify-content: flex-end;
}

.login-slot--hidden {
  visibility: hidden;
  pointer-events: none;
}

.user-avatar {
  width: 48px;
  height: 48px;
  object-fit: cover;
  cursor: pointer;
  background: rgb(255 255 255 / 10%);
  border: 2px solid rgb(96 165 250 / 58%);
  border-radius: 50%;
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.user-avatar:hover {
  border-color: #ec4899;
  transform: translateY(-1px) scale(1.04);
}

.user-avatar--guest,
.user-avatar--guest:hover {
  border-color: transparent;
}

.login-btn {
  background: transparent;
  color: #5BCEFA;
  border: 3px solid #cbd5e1;
  padding: 8px 20px;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  transition: color 0.25s ease, background-color 0.25s ease, border-color 0.25s ease, transform 0.25s ease, box-shadow 0.25s ease;
  display: inline-block;
}

.login-btn:hover {
  background: #0f172a;
  color: #fff;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.login-btn[data-login-overlay="true"] {
  color: #fff;
  border-color: rgba(255, 255, 255, 0.85);
}

.login-btn[data-login-overlay="true"]:hover {
  background: #fff;
  color: #0f172a;
}

:global(.dark) .login-btn {
  color: #f8fafc;
  border-color: #60a5fa;
}

:global(.dark) .login-btn:hover {
  background: #f8fafc;
  color: #070b18;
}
</style>
