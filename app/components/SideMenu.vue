<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import {
  Home,
  LogOut,
  CloudSun,
  Moon,
  MoreHorizontal,
  Search,
  Settings,
  SquarePen,
  Sun,
  Users
} from 'lucide-vue-next'
import {
  guardSideMenuAccess,
  promptSideMenuLoginRequired,
  sideMenuItemRequiresAuth,
  sideMenuItems
} from '@/utils/side-menu'
import type { SideMenuItem } from '@/utils/side-menu'
import { useSystemConfig } from '@/api/system'
import { useNotificationUnread } from '@/composables/realtime/useNotificationUnread'
import { useOnlinePresence } from '@/composables/realtime/useOnlinePresence'

const emit = defineEmits<{
  logout: []
}>()

const { session, isLoggedIn, accessToken } = useAuthSession()
const { data: systemConfig } = useSystemConfig()
const { unread, refresh: refreshNotificationUnread } = useNotificationUnread()
const { onlineCount, connected: onlinePresenceConnected } = useOnlinePresence()
const {
  status: weatherStatus,
  summary: weatherSummary,
  load: loadWeather,
  reset: resetWeather
} = useSideMenuWeather(() => ({
  latitude: userInfo.value?.latitude ?? null,
  longitude: userInfo.value?.longitude ?? null
}))
const route = useRoute()
const router = useRouter()
const colorMode = useColorMode()
const isDark = computed(() => colorMode.value !== 'light')
const toggleColorMode = () => {
  colorMode.preference = isDark.value ? 'light' : 'dark'
}
const mobileMoreOpen = ref(false)
const mobileMoreWrap = ref<HTMLElement | null>(null)
const desktopMoreWrap = ref<HTMLElement | null>(null)
const userInfo = computed(() => session.value?.user ?? null)
const userDisplayName = computed(() => (
  isLoggedIn.value ? userInfo.value?.userName || '用户' : '未登录'
))
const userAccount = computed(() => userInfo.value?.account ?? '')
const defaultAvatarUrl = computed(() => systemConfig.value?.defaultAvatarUrl || '/yuban.png')
const userAvatar = computed(() => userInfo.value?.avatarUrl || defaultAvatarUrl.value)
const menuItems = computed<SideMenuItem[]>(() => sideMenuItems.map((item) => {
  if (!isLoggedIn.value) return { ...item, badge: 0 }
  if (item.to === '/notifications') {
    return {
      ...item,
      badge: Math.max(0, unread.value.total - unread.value.privateMessage)
    }
  }
  if (item.to === '/notifications/chat') {
    return { ...item, badge: unread.value.privateMessage }
  }
  return item
}))
const desktopMenuItems = computed(() => menuItems.value)
const onlinePresenceLabel = computed(() => {
  if (!isLoggedIn.value) return '登录后显示在线人数'
  if (!onlinePresenceConnected.value || onlineCount.value === null) {
    return '在线人数连接中'
  }
  return `${onlineCount.value} 人在线`
})
const mobileOnlinePresenceLabel = computed(() => {
  if (!isLoggedIn.value) return '登录后查看在线人数'
  return onlinePresenceConnected.value && onlineCount.value !== null
    ? `${onlineCount.value} 人在线`
    : '在线连接中'
})
const mobileProfilePath = computed(() => (
  isLoggedIn.value && userAccount.value ? `/@${userAccount.value}` : '/taffy'
))
const greeting = ref('你好')
const updateGreeting = () => {
  const hour = new Date().getHours()
  if (hour < 5) greeting.value = '夜深了'
  else if (hour < 9) greeting.value = '早上好'
  else if (hour < 11) greeting.value = '上午好'
  else if (hour < 13) greeting.value = '中午好'
  else if (hour < 18) greeting.value = '下午好'
  else if (hour < 23) greeting.value = '晚上好'
  else greeting.value = '夜深了'
}
const greetingText = computed(() => (
  `${isLoggedIn.value ? userDisplayName.value : '访客'} ${greeting.value}`
))
const weatherText = computed(() => {
  if (!isLoggedIn.value) return '登录后查看天气'
  if (weatherStatus.value === 'loading') return '正在获取天气…'
  if (weatherStatus.value === 'ready' && weatherSummary.value) {
    return weatherSummary.value
  }
  return '天气暂不可用'
})
const mobileNavItems = computed<SideMenuItem[]>(() => {
  const hiddenMobilePaths = new Set(['/', '/activities/new', '/discover'])
  const items = menuItems.value.filter(item => (
    !hiddenMobilePaths.has(item.to ?? '')
  )).flatMap(item => (
    item.to ? [item] : (item.children?.filter(child => Boolean(child.to)) ?? [])
  ))
  return isLoggedIn.value
    ? items
    : [...items, {
        label: '登录',
        icon: 'i-lucide-log-in',
        to: '/taffy',
        requiresAuth: false
      }]
})

const isMobileNavActive = (item: SideMenuItem) => {
  if (!isLoggedIn.value && sideMenuItemRequiresAuth(item)) return false
  if (!item.to) return false
  const resolvedPath = router.resolve(item.to).path
  if (resolvedPath === '/' || item.exact) return route.path === resolvedPath
  return route.path === resolvedPath || route.path.startsWith(`${resolvedPath}/`)
}
const isMobileNavLocked = (item: SideMenuItem) => (
  !isLoggedIn.value && sideMenuItemRequiresAuth(item)
)
const handleMobileNavClick = (event: MouseEvent, item: SideMenuItem) => {
  if (!guardSideMenuAccess(item, isLoggedIn.value)) {
    event.preventDefault()
  }
}
const handleProtectedNavigation = (event: MouseEvent) => {
  if (isLoggedIn.value) return
  event.preventDefault()
  promptSideMenuLoginRequired()
}

const requestLogout = () => {
  mobileMoreOpen.value = false
  emit('logout')
}
const toggleColorModeFromMenu = () => {
  toggleColorMode()
  mobileMoreOpen.value = false
}
const handleMobileMoreOutside = (event: PointerEvent) => {
  if (!mobileMoreOpen.value) return
  const target = event.target as Node
  if (mobileMoreWrap.value?.contains(target) || desktopMoreWrap.value?.contains(target)) return
  mobileMoreOpen.value = false
}
const handleMobileMoreKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') mobileMoreOpen.value = false
}

watch(() => route.fullPath, () => {
  mobileMoreOpen.value = false
})

if (import.meta.client) {
  let notificationTimer: ReturnType<typeof setInterval> | undefined
  let greetingTimer: ReturnType<typeof setInterval> | undefined
  const desktopWeatherMedia = window.matchMedia('(min-width: 901px)')
  const syncWeatherForViewport = () => {
    if (desktopWeatherMedia.matches && isLoggedIn.value) void loadWeather()
  }
  const refreshWhenVisible = () => {
    if (document.visibilityState === 'visible') void refreshNotificationUnread()
  }

  onMounted(() => {
    updateGreeting()
    if (isLoggedIn.value) void loadWeather()
    void refreshNotificationUnread()
    notificationTimer = setInterval(refreshWhenVisible, 60_000)
    greetingTimer = setInterval(updateGreeting, 60_000)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('focus', refreshWhenVisible)
    desktopWeatherMedia.addEventListener('change', syncWeatherForViewport)
    document.addEventListener('pointerdown', handleMobileMoreOutside)
    window.addEventListener('keydown', handleMobileMoreKeydown)
  })
  onBeforeUnmount(() => {
    if (notificationTimer) clearInterval(notificationTimer)
    document.removeEventListener('visibilitychange', refreshWhenVisible)
    window.removeEventListener('focus', refreshWhenVisible)
    desktopWeatherMedia.removeEventListener('change', syncWeatherForViewport)
    document.removeEventListener('pointerdown', handleMobileMoreOutside)
    window.removeEventListener('keydown', handleMobileMoreKeydown)
    clearInterval(greetingTimer)
  })
  watch([isLoggedIn, accessToken], () => {
    if (isLoggedIn.value) {
      updateGreeting()
      void loadWeather()
    } else {
      resetWeather()
    }
    void refreshNotificationUnread()
  })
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
        <span class="side-menu-brand-copy">
          <ClientOnly>
            <template #fallback>
              <span class="side-menu-greeting">
                {{ isLoggedIn ? `${userDisplayName} 你好` : '你好，访客' }}
              </span>
              <span class="side-menu-weather">天气加载中…</span>
            </template>
            <span class="side-menu-greeting">{{ greetingText }}</span>
            <span
              class="side-menu-weather"
              :class="{
                loading: weatherStatus === 'loading',
                unavailable: weatherStatus === 'unavailable'
              }"
            >
              <CloudSun :size="13" />
              <span>{{ weatherText }}</span>
            </span>
          </ClientOnly>
        </span>
      </NuxtLink>

      <nav class="side-menu-content">
        <SideMenuItem
          v-for="item in desktopMenuItems"
          :key="item.to || item.label"
          :item="item"
          :is-logged-in="isLoggedIn"
        />
      </nav>

      <div
        class="side-menu-online"
        :class="{ connected: onlinePresenceConnected }"
        role="status"
        aria-live="polite"
        :title="onlinePresenceConnected ? '实时在线连接数' : '正在连接服务器'"
      >
        <span
          class="side-menu-online-dot"
          aria-hidden="true"
        />
        <Users :size="15" />
        <span>{{ onlinePresenceLabel }}</span>
      </div>

      <NuxtLink
        to="/activities/new"
        class="side-menu-publish"
        :class="{
          active: route.path === '/activities/new' && isLoggedIn,
          locked: !isLoggedIn
        }"
        aria-label="发动态"
        :aria-disabled="!isLoggedIn || undefined"
        @click.capture="handleProtectedNavigation"
      >
        <SquarePen :size="18" />
        <span>发动态</span>
      </NuxtLink>

      <div
        class="side-menu-user"
        :title="isLoggedIn ? `${userDisplayName} (@${userAccount})` : '未登录'"
        aria-label="当前用户"
      >
        <NuxtLink
          :to="mobileProfilePath"
          class="side-menu-user-profile"
          :aria-label="isLoggedIn ? `查看${userDisplayName}的公开空间` : '登录账户'"
        >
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
        </NuxtLink>

        <div class="side-menu-user-actions">
          <div
            ref="desktopMoreWrap"
            class="mobile-more-wrap"
          >
            <button
              type="button"
              class="mobile-more"
              :class="{ active: mobileMoreOpen }"
              aria-label="更多"
              title="更多"
              :aria-expanded="mobileMoreOpen"
              aria-haspopup="menu"
              @click="mobileMoreOpen = !mobileMoreOpen"
            >
              <MoreHorizontal :size="18" />
            </button>

            <Transition name="mobile-more">
              <div
                v-if="mobileMoreOpen"
                class="mobile-more-menu side-menu-more-menu"
                role="menu"
                aria-label="账户菜单"
              >
                <button
                  type="button"
                  class="mobile-more-item"
                  role="menuitem"
                  @click="toggleColorModeFromMenu"
                >
                  <Sun
                    v-if="isDark"
                    :size="17"
                  />
                  <Moon
                    v-else
                    :size="17"
                  />
                  {{ isDark ? '浅色模式' : '深色模式' }}
                </button>
                <NuxtLink
                  v-if="isLoggedIn"
                  to="/settings"
                  class="mobile-more-item"
                  role="menuitem"
                  @click="mobileMoreOpen = false"
                >
                  <Settings :size="17" />
                  设置
                </NuxtLink>
                <button
                  v-if="isLoggedIn"
                  type="button"
                  class="mobile-more-item mobile-more-logout"
                  role="menuitem"
                  @click="requestLogout"
                >
                  <LogOut :size="17" />
                  登出
                </button>
              </div>
            </Transition>
          </div>
          <NuxtLink
            v-if="!isLoggedIn"
            to="/taffy"
            class="side-menu-login"
          >
            登录
          </NuxtLink>
        </div>
      </div>
    </aside>

    <header class="mobile-header">
      <NuxtLink
        :to="mobileProfilePath"
        class="mobile-user-profile"
        :aria-label="isLoggedIn ? `账户：${userDisplayName}` : '登录账户'"
      >
        <img
          :src="userAvatar"
          :alt="isLoggedIn ? `${userDisplayName}的头像` : '默认头像'"
          class="mobile-user-avatar"
        >
        <span class="mobile-user-copy">
          <strong>{{ userDisplayName }}</strong>
          <small
            v-if="isLoggedIn"
            class="mobile-user-meta"
          >
            <span>@{{ userAccount }}</span>
            <span aria-hidden="true">·</span>
            <span
              class="mobile-user-online"
              :class="{ connected: onlinePresenceConnected }"
            >
              <span
                class="mobile-user-online-dot"
                aria-hidden="true"
              />
              {{ mobileOnlinePresenceLabel }}
            </span>
          </small>
          <small
            v-else
            class="mobile-user-meta"
          >
            <span>点击登录账户</span>
            <span aria-hidden="true">·</span>
            <span
              class="mobile-user-online"
              :class="{ connected: onlinePresenceConnected }"
            >
              <span
                class="mobile-user-online-dot"
                aria-hidden="true"
              />
              {{ mobileOnlinePresenceLabel }}
            </span>
          </small>
        </span>
      </NuxtLink>

      <div class="mobile-header-actions">
        <NuxtLink
          v-if="!isLoggedIn"
          to="/"
          class="mobile-notification"
          :class="{ active: route.path === '/' }"
          aria-label="首页"
          title="首页"
        >
          <Home :size="19" />
        </NuxtLink>
        <NuxtLink
          to="/discover"
          class="mobile-notification"
          :class="{ active: route.path.startsWith('/discover') }"
          aria-label="搜索"
          title="搜索"
        >
          <Search :size="19" />
        </NuxtLink>
        <div
          ref="mobileMoreWrap"
          class="mobile-more-wrap"
        >
          <button
            type="button"
            class="mobile-more"
            :class="{ active: mobileMoreOpen }"
            aria-label="更多"
            title="更多"
            :aria-expanded="mobileMoreOpen"
            aria-haspopup="menu"
            @click="mobileMoreOpen = !mobileMoreOpen"
          >
            <MoreHorizontal :size="21" />
          </button>

          <Transition name="mobile-more">
            <div
              v-if="mobileMoreOpen"
              class="mobile-more-menu"
              role="menu"
              aria-label="账户菜单"
            >
              <button
                type="button"
                class="mobile-more-item"
                role="menuitem"
                @click="toggleColorModeFromMenu"
              >
                <Sun
                  v-if="isDark"
                  :size="17"
                />
                <Moon
                  v-else
                  :size="17"
                />
                {{ isDark ? '浅色模式' : '深色模式' }}
              </button>
              <NuxtLink
                v-if="isLoggedIn"
                to="/settings"
                class="mobile-more-item"
                role="menuitem"
                @click="mobileMoreOpen = false"
              >
                <Settings :size="17" />
                设置
              </NuxtLink>
              <button
                v-if="isLoggedIn"
                type="button"
                class="mobile-more-item mobile-more-logout"
                role="menuitem"
                @click="requestLogout"
              >
                <LogOut :size="17" />
                登出
              </button>
            </div>
          </Transition>
        </div>
        <NuxtLink
          v-if="!isLoggedIn"
          to="/taffy"
          class="mobile-login"
        >
          登录
        </NuxtLink>
      </div>
    </header>

    <NuxtLink
      to="/activities/new"
      class="mobile-publish-fab"
      :class="{
        active: route.path === '/activities/new' && isLoggedIn,
        locked: !isLoggedIn
      }"
      aria-label="发动态"
      title="发动态"
      :aria-disabled="!isLoggedIn || undefined"
      @click.capture="handleProtectedNavigation"
    >
      <SquarePen :size="22" />
    </NuxtLink>

    <nav
      class="mobile-bottom-nav"
      aria-label="移动端主导航"
    >
      <NuxtLink
        v-for="item in mobileNavItems"
        :key="item.to"
        :to="item.to"
        class="mobile-nav-item"
        :class="{
          active: isMobileNavActive(item),
          locked: isMobileNavLocked(item)
        }"
        :aria-label="isMobileNavLocked(item) ? `${item.label}，需要登录` : item.label"
        :aria-current="isMobileNavActive(item) ? 'page' : undefined"
        :aria-disabled="isMobileNavLocked(item) || undefined"
        @click.capture="handleMobileNavClick($event, item)"
      >
        <UIcon
          v-if="item.icon"
          :name="item.icon"
          class="mobile-nav-icon"
        />
        <span class="sr-only">{{ item.label }}</span>
        <span
          v-if="(item.badge ?? 0) > 0"
          class="mobile-nav-badge"
        >{{ item.badge }}</span>
      </NuxtLink>
    </nav>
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
  background: color-mix(in srgb, var(--nn-raised) 96%, transparent);
  border-right: 1px solid rgb(148 163 184 / 14%);
  box-shadow: 12px 0 30px rgb(0 0 0 / 14%);
}

.side-menu-brand {
  display: flex;
  position: relative;
  height: 76px;
  flex: 0 0 auto;
  align-items: center;
  padding: 0 1.25rem 12px;
  gap: 0.65rem;
}

.side-menu-brand::after {
  content: "";
  position: absolute;
  right: 1.25rem;
  bottom: 8px;
  left: 1.25rem;
  height: 3px;
  background: var(--nn-brand);
  border-radius: 999px;
}

.side-menu-brand img {
  width: auto;
  height: 44px;
  transition: transform 0.3s ease;
}

.side-menu-brand-copy {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.side-menu-greeting,
.side-menu-weather {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side-menu-greeting {
  color: var(--nn-text);
  font-size: 0.78rem;
  font-weight: 650;
}

.side-menu-weather {
  display: flex;
  align-items: center;
  gap: 0.28rem;
  color: var(--nn-text-muted);
  font-size: 0.68rem;
}

.side-menu-weather svg {
  flex: 0 0 auto;
  color: var(--nn-sky);
}

.side-menu-weather.unavailable {
  color: var(--nn-text-muted);
  opacity: 0.78;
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

.side-menu-online {
  display: flex;
  min-height: 34px;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.42rem;
  margin: 0 0.8rem 0.55rem;
  padding: 0 0.72rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  font-weight: 600;
  background: rgb(148 163 184 / 7%);
  border: 1px solid rgb(148 163 184 / 14%);
  border-radius: 9px;
}

.side-menu-online-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  background: #64748b;
  border-radius: 50%;
}

.side-menu-online.connected {
  color: var(--nn-text-soft);
  background: rgb(74 222 128 / 8%);
  border-color: rgb(74 222 128 / 20%);
}

.side-menu-online.connected .side-menu-online-dot {
  background: #4ade80;
  box-shadow: 0 0 0 3px rgb(74 222 128 / 13%);
}

.side-menu-publish {
  display: flex;
  min-height: 44px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0 1rem;
  margin: 0.25rem 0.8rem 0.75rem;
  color: var(--nn-ink);
  font-size: 0.88rem;
  font-weight: 700;
  text-decoration: none;
  background: var(--nn-brand);
  border: 0;
  border-radius: 11px;
  box-shadow: 0 8px 22px rgb(0 0 0 / 16%);
  transition:
    filter 0.18s ease,
    transform 0.18s ease;
}

.side-menu-publish:hover,
.side-menu-publish.active {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.side-menu-publish.locked,
.mobile-publish-fab.locked {
  cursor: pointer;
  filter: grayscale(0.75);
  opacity: 0.42;
}

.side-menu-publish.locked:hover,
.mobile-publish-fab.locked:hover {
  filter: grayscale(0.75);
  transform: none;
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
  color: inherit;
  text-decoration: none;
  border-radius: 10px;
}

.side-menu-user-avatar {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  object-fit: cover;
  border: 1.5px solid transparent;
  border-radius: 50%;
  background-image: linear-gradient(var(--nn-canvas), var(--nn-canvas)), var(--nn-brand);
  background-origin: border-box;
  background-clip: padding-box, border-box;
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
  color: var(--nn-text);
  font-size: 0.86rem;
  font-weight: 600;
}

.side-menu-user-account {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.side-menu-user-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 0.35rem;
}

.side-menu-user .mobile-more {
  width: 34px;
  height: 34px;
}

.side-menu-login {
  display: inline-flex;
  height: 34px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  padding: 0 0.8rem;
  color: var(--nn-sky);
  font-size: 0.78rem;
  font-weight: 600;
  text-decoration: none;
  background: rgb(91 206 250 / 12%);
  border: 1px solid rgb(91 206 250 / 28%);
  border-radius: 9px;
  transition:
    color 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease;
}

.side-menu-login:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 22%);
  border-color: rgb(91 206 250 / 48%);
}

.mobile-more-wrap {
  position: relative;
}

.mobile-more {
  display: inline-flex;
  width: 38px;
  height: 38px;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--nn-text-soft);
  cursor: pointer;
  background: rgb(148 163 184 / 8%);
  border: 1px solid rgb(148 163 184 / 18%);
  border-radius: 10px;
}

.mobile-more:hover,
.mobile-more.active {
  color: var(--nn-text);
  background: rgb(91 206 250 / 16%);
  border-color: rgb(91 206 250 / 36%);
}

.mobile-more-menu {
  display: grid;
  position: absolute;
  top: calc(100% + 0.55rem);
  right: 0;
  z-index: 70;
  width: 168px;
  gap: 0.2rem;
  padding: 0.35rem;
  background: var(--nn-well);
  border: 1px solid rgb(148 163 184 / 18%);
  border-radius: 11px;
  box-shadow: 0 16px 40px rgb(0 0 0 / 42%);
}

.mobile-more-item {
  display: flex;
  width: 100%;
  min-height: 40px;
  align-items: center;
  gap: 0.55rem;
  padding: 0 0.7rem;
  color: var(--nn-text-soft);
  font: inherit;
  font-size: 0.8rem;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}

.mobile-more-item:hover {
  color: var(--nn-text);
  background: rgb(91 206 250 / 14%);
}

.mobile-more-logout {
  color: #fca5a5;
}

.mobile-more-logout:hover {
  color: #fecaca;
  background: rgb(239 68 68 / 12%);
}

.mobile-more-enter-active,
.mobile-more-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
  transform-origin: top right;
}

.mobile-more-enter-from,
.mobile-more-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.97);
}

.side-menu-user .side-menu-more-menu {
  top: auto;
  bottom: calc(100% + 0.45rem);
}

.side-menu-user .mobile-more-enter-active,
.side-menu-user .mobile-more-leave-active {
  transform-origin: bottom right;
}

.side-menu-user .mobile-more-enter-from,
.side-menu-user .mobile-more-leave-to {
  transform: translateY(4px) scale(0.97);
}

.mobile-header,
.mobile-bottom-nav,
.mobile-publish-fab {
  display: none;
}

@media (max-width: 900px) {
  .side-menu-panel {
    display: none;
  }

  .mobile-header {
    display: flex;
    position: fixed;
    top: 0;
    right: 0;
    left: 0;
    z-index: 60;
    height: var(--nn-chrome-top);
    align-items: center;
    justify-content: space-between;
    padding: env(safe-area-inset-top) 0.9rem 0;
    pointer-events: auto;
    background: color-mix(in srgb, var(--nn-raised) 94%, transparent);
    border-bottom: 1px solid rgb(148 163 184 / 14%);
    box-shadow: 0 8px 24px rgb(0 0 0 / 16%);
    backdrop-filter: blur(16px);
  }

  .mobile-user-profile {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 0.65rem;
    color: inherit;
    text-decoration: none;
  }

  .mobile-user-avatar {
    width: 38px;
    height: 38px;
    flex: 0 0 auto;
    object-fit: cover;
    border: 1.5px solid transparent;
    border-radius: 50%;
    background-image: linear-gradient(var(--nn-canvas), var(--nn-canvas)), var(--nn-brand);
    background-origin: border-box;
    background-clip: padding-box, border-box;
  }

  .mobile-user-copy {
    display: grid;
    min-width: 0;
    gap: 1px;
  }

  .mobile-user-copy strong,
  .mobile-user-copy small {
    max-width: min(52vw, 260px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mobile-user-copy strong {
    color: var(--nn-text);
    font-size: 0.86rem;
    font-weight: 650;
  }

  .mobile-user-copy small {
    color: var(--nn-text-muted);
    font-size: 0.7rem;
  }

  .mobile-user-meta,
  .mobile-user-online {
    display: flex;
    align-items: center;
  }

  .mobile-user-meta {
    gap: 0.28rem;
  }

  .mobile-user-online {
    gap: 0.24rem;
  }

  .mobile-user-meta .mobile-user-online-dot {
    width: 6px;
    height: 6px;
    flex: 0 0 auto;
    background: #64748b;
    border-radius: 50%;
  }

  .mobile-user-online.connected {
    color: var(--nn-text-soft);
  }

  .mobile-user-online.connected .mobile-user-online-dot {
    background: #4ade80;
    box-shadow: 0 0 0 2px rgb(74 222 128 / 13%);
  }

  .mobile-header-actions {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 0.35rem;
  }

  .mobile-notification {
    display: inline-flex;
    position: relative;
    width: 38px;
    height: 38px;
    align-items: center;
    justify-content: center;
    color: var(--nn-sky);
    text-decoration: none;
    background: rgb(91 206 250 / 10%);
    border: 1px solid rgb(91 206 250 / 22%);
    border-radius: 10px;
  }

  .mobile-notification.active {
    color: var(--nn-ink);
    background: var(--nn-brand);
    border-color: transparent;
  }

  .mobile-login {
    display: inline-flex;
    height: 36px;
    align-items: center;
    justify-content: center;
    padding: 0 0.9rem;
    color: var(--nn-sky);
    font-size: 0.8rem;
    font-weight: 600;
    text-decoration: none;
    background: rgb(91 206 250 / 12%);
    border: 1px solid rgb(91 206 250 / 28%);
    border-radius: 10px;
  }

  .mobile-bottom-nav {
    display: grid;
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 60;
    height: calc(56px + env(safe-area-inset-bottom));
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    padding: 4px 0.2rem env(safe-area-inset-bottom);
    pointer-events: auto;
    background: color-mix(in srgb, var(--nn-raised) 96%, transparent);
    border-top: 1px solid rgb(148 163 184 / 14%);
    box-shadow: 0 -8px 24px rgb(0 0 0 / 18%);
    backdrop-filter: blur(16px);
  }

  .mobile-publish-fab {
    display: grid;
    position: fixed;
    right: 1rem;
    bottom: calc(64px + env(safe-area-inset-bottom));
    z-index: 65;
    width: 52px;
    height: 52px;
    color: var(--nn-ink);
    pointer-events: auto;
    text-decoration: none;
    background: var(--nn-brand);
    border-radius: 16px;
    box-shadow:
      0 10px 28px rgb(0 0 0 / 30%),
      0 0 0 1px rgb(255 255 255 / 18%);
    place-items: center;
    transition:
      filter 0.18s ease,
      transform 0.18s ease;
  }

  .mobile-publish-fab:hover,
  .mobile-publish-fab.active {
    filter: brightness(1.07);
    transform: translateY(-2px);
  }

  .mobile-nav-item {
    display: flex;
    position: relative;
    min-width: 0;
    align-items: center;
    flex-direction: column;
    justify-content: center;
    padding: 0;
    color: var(--nn-text-muted);
    font-size: 0.68rem;
    text-decoration: none;
    border-radius: 11px;
    transition:
      color 0.18s ease,
      background-color 0.18s ease;
  }

  .mobile-nav-icon,
  .mobile-nav-item :deep(svg) {
    width: 24px;
    height: 24px;
    font-size: 24px;
  }

  .mobile-nav-item.active {
    color: var(--nn-text);
    background: transparent;
  }

  .mobile-nav-item.locked {
    cursor: pointer;
    opacity: 0.42;
  }

  .mobile-nav-badge {
    position: absolute;
    top: calc(50% - 18px);
    right: calc(50% - 20px);
    min-width: 16px;
    height: 16px;
    padding: 0 0.2rem;
    color: var(--nn-ink);
    font-size: 0.56rem;
    font-weight: 750;
    line-height: 16px;
    text-align: center;
    background: var(--nn-sky);
    border: 1px solid var(--nn-canvas);
    border-radius: 999px;
  }
}
</style>
